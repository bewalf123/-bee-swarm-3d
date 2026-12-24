"""Expiring task lease/lock managers (in-memory and atomic file-backed) to prevent duplicate execution."""

from __future__ import annotations

import json
import os
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Iterator

try:
    import fcntl
except ImportError:  # pragma: no cover - non-POSIX fallback
    fcntl = None  # type: ignore[assignment]

from .errors import LeaseError, ValidationError
from .schemas import SCHEMA_VERSION, TASK_ID_RE, VALID_LEASE_HOLDERS, LeaseRecord
from .security import assert_safe_feature_branch

MIN_LEASE_TTL_SECONDS = 1
MAX_LEASE_TTL_SECONDS = 3600


def _validate_lease_args(task_id: str, holder: str, branch: str, ttl_seconds: int) -> None:
    if not isinstance(task_id, str) or not TASK_ID_RE.match(task_id):
        raise ValidationError(f"Invalid task_id for lease: {task_id!r}.")
    if not isinstance(holder, str) or holder not in VALID_LEASE_HOLDERS:
        raise ValidationError(f"Invalid lease holder: {holder!r}.")
    assert_safe_feature_branch(branch)
    if (
        not isinstance(ttl_seconds, int)
        or isinstance(ttl_seconds, bool)
        or ttl_seconds < MIN_LEASE_TTL_SECONDS
        or ttl_seconds > MAX_LEASE_TTL_SECONDS
    ):
        raise ValidationError(
            f"ttl_seconds must be an integer in [{MIN_LEASE_TTL_SECONDS}, {MAX_LEASE_TTL_SECONDS}]."
        )


def _new_lease_record(
    *,
    task_id: str,
    holder: str,
    branch: str,
    ttl_seconds: int,
    now: datetime,
) -> LeaseRecord:
    acquired_at = now.astimezone(timezone.utc)
    expires_at = acquired_at + timedelta(seconds=ttl_seconds)
    return LeaseRecord(
        schema_version=SCHEMA_VERSION,
        lease_id=f"lease-{uuid.uuid4().hex[:16]}",
        task_id=task_id,
        holder=holder,
        branch=branch,
        acquired_at=acquired_at,
        expires_at=expires_at,
        ttl_seconds=ttl_seconds,
    )


class InMemoryLeaseManager:
    """Deterministic in-memory expiring lease manager (zero filesystem side effects)."""

    def __init__(self, *, now_fn: Callable[[], datetime] | None = None) -> None:
        self._now_fn = now_fn or (lambda: datetime.now(timezone.utc))
        self._leases: dict[str, LeaseRecord] = {}
        self.reclaimed_expired_count = 0

    def get(self, task_id: str) -> LeaseRecord | None:
        return self._leases.get(task_id)

    def acquire(
        self,
        *,
        task_id: str,
        holder: str,
        branch: str,
        ttl_seconds: int,
    ) -> LeaseRecord:
        _validate_lease_args(task_id, holder, branch, ttl_seconds)
        now = self._now_fn().astimezone(timezone.utc)
        existing = self._leases.get(task_id)
        if existing is not None:
            if existing.expires_at > now:
                raise LeaseError(
                    f"Active lease '{existing.lease_id}' already held by '{existing.holder}' "
                    f"for {task_id} until {existing.expires_at.isoformat()}."
                )
            self.reclaimed_expired_count += 1

        lease = _new_lease_record(
            task_id=task_id,
            holder=holder,
            branch=branch,
            ttl_seconds=ttl_seconds,
            now=now,
        )
        self._leases[task_id] = lease
        return lease

    def renew(
        self,
        *,
        task_id: str,
        lease_id: str,
        holder: str,
        ttl_seconds: int,
    ) -> LeaseRecord:
        existing = self._leases.get(task_id)
        if existing is None:
            raise LeaseError(f"No lease exists for {task_id}.")
        _validate_lease_args(task_id, holder, existing.branch, ttl_seconds)
        now = self._now_fn().astimezone(timezone.utc)
        if existing.expires_at <= now:
            raise LeaseError(f"Lease '{existing.lease_id}' for {task_id} has expired and cannot be renewed.")
        if existing.lease_id != lease_id or existing.holder != holder:
            raise LeaseError(
                f"Lease ownership mismatch for {task_id}: cannot renew with holder='{holder}'."
            )
        renewed = LeaseRecord(
            schema_version=SCHEMA_VERSION,
            lease_id=existing.lease_id,
            task_id=existing.task_id,
            holder=existing.holder,
            branch=existing.branch,
            acquired_at=existing.acquired_at,
            expires_at=now + timedelta(seconds=ttl_seconds),
            ttl_seconds=ttl_seconds,
        )
        self._leases[task_id] = renewed
        return renewed

    def release(self, *, task_id: str, lease_id: str, holder: str) -> None:
        existing = self._leases.get(task_id)
        if existing is None:
            raise LeaseError(f"No lease exists for {task_id}.")
        if existing.lease_id != lease_id or existing.holder != holder:
            raise LeaseError(
                f"Lease ownership mismatch for {task_id}: cannot release with holder='{holder}'."
            )
        del self._leases[task_id]


class FileLeaseManager:
    """Atomic filesystem-backed expiring lease manager failing closed without OS locking."""

    def __init__(
        self,
        lease_dir: Path,
        *,
        now_fn: Callable[[], datetime] | None = None,
    ) -> None:
        self._require_locking_support()
        self.lease_dir = lease_dir.resolve()
        self._now_fn = now_fn or (lambda: datetime.now(timezone.utc))
        self.reclaimed_expired_count = 0

    @staticmethod
    def _require_locking_support() -> Any:
        if (
            fcntl is None
            or not hasattr(fcntl, "flock")
            or not hasattr(fcntl, "LOCK_EX")
            or not hasattr(fcntl, "LOCK_UN")
        ):
            raise LeaseError(
                "FileLeaseManager requires POSIX fcntl.flock inter-process locking, which is "
                "unavailable on this platform; failing closed instead of running unlocked."
            )
        return fcntl

    def _lease_path(self, task_id: str) -> Path:
        if not isinstance(task_id, str) or not TASK_ID_RE.match(task_id):
            raise ValidationError(f"Invalid task_id for lease file: {task_id!r}.")
        return self.lease_dir / f"{task_id}.lease.json"

    def _read_existing(self, path: Path) -> LeaseRecord:
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise LeaseError(
                f"Corrupt or unreadable lease file '{path.name}'; failing closed without deleting it."
            ) from exc
        try:
            return LeaseRecord.from_dict(raw, source=path.name)
        except Exception as exc:
            raise LeaseError(
                f"Invalid lease record in '{path.name}'; failing closed: {exc}"
            ) from exc

    def _atomic_create(self, path: Path, lease: LeaseRecord) -> None:
        self.lease_dir.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(lease.to_dict(), indent=2, sort_keys=True) + "\n"
        fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                handle.write(payload)
                handle.flush()
                os.fsync(handle.fileno())
        except Exception:
            try:
                path.unlink(missing_ok=True)
            except OSError:
                pass
            raise

    @contextmanager
    def _task_lock(self, task_id: str) -> Iterator[None]:
        lock_mod = self._require_locking_support()
        self.lease_dir.mkdir(parents=True, exist_ok=True)
        lock_path = self.lease_dir / f".{task_id}.lock"
        fd = os.open(lock_path, os.O_CREAT | os.O_RDWR, 0o600)
        locked = False
        try:
            try:
                lock_mod.flock(fd, lock_mod.LOCK_EX)
                locked = True
            except OSError as exc:
                raise LeaseError(
                    f"Failed to acquire OS inter-process lock for {task_id}; failing closed: {exc}"
                ) from exc
            yield
        finally:
            try:
                if locked:
                    lock_mod.flock(fd, lock_mod.LOCK_UN)
            finally:
                os.close(fd)

    def get(self, task_id: str) -> LeaseRecord | None:
        path = self._lease_path(task_id)
        if not path.exists():
            return None
        return self._read_existing(path)

    def acquire(
        self,
        *,
        task_id: str,
        holder: str,
        branch: str,
        ttl_seconds: int,
    ) -> LeaseRecord:
        _validate_lease_args(task_id, holder, branch, ttl_seconds)
        path = self._lease_path(task_id)
        with self._task_lock(task_id):
            now = self._now_fn().astimezone(timezone.utc)
            lease = _new_lease_record(
                task_id=task_id,
                holder=holder,
                branch=branch,
                ttl_seconds=ttl_seconds,
                now=now,
            )

            try:
                self._atomic_create(path, lease)
                return lease
            except FileExistsError:
                existing = self._read_existing(path)
                if existing.expires_at > now:
                    raise LeaseError(
                        f"Active lease '{existing.lease_id}' already held by '{existing.holder}' "
                        f"for {task_id} until {existing.expires_at.isoformat()}."
                    )
                path.unlink()
                self.reclaimed_expired_count += 1
                self._atomic_create(path, lease)
                return lease

    def renew(
        self,
        *,
        task_id: str,
        lease_id: str,
        holder: str,
        ttl_seconds: int,
    ) -> LeaseRecord:
        path = self._lease_path(task_id)
        with self._task_lock(task_id):
            if not path.exists():
                raise LeaseError(f"No lease file exists for {task_id}.")
            existing = self._read_existing(path)
            _validate_lease_args(task_id, holder, existing.branch, ttl_seconds)
            now = self._now_fn().astimezone(timezone.utc)
            if existing.expires_at <= now:
                raise LeaseError(
                    f"Lease '{existing.lease_id}' for {task_id} has expired and cannot be renewed."
                )
            if existing.lease_id != lease_id or existing.holder != holder:
                raise LeaseError(
                    f"Lease ownership mismatch for {task_id}: cannot renew with holder='{holder}'."
                )
            renewed = LeaseRecord(
                schema_version=SCHEMA_VERSION,
                lease_id=existing.lease_id,
                task_id=existing.task_id,
                holder=existing.holder,
                branch=existing.branch,
                acquired_at=existing.acquired_at,
                expires_at=now + timedelta(seconds=ttl_seconds),
                ttl_seconds=ttl_seconds,
            )
            tmp_path = self.lease_dir / f".{task_id}.{uuid.uuid4().hex[:8]}.tmp"
            payload = json.dumps(renewed.to_dict(), indent=2, sort_keys=True) + "\n"
            fd = os.open(tmp_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as handle:
                    handle.write(payload)
                    handle.flush()
                    os.fsync(handle.fileno())
                os.replace(tmp_path, path)
            finally:
                tmp_path.unlink(missing_ok=True)
            return renewed

    def release(self, *, task_id: str, lease_id: str, holder: str) -> None:
        path = self._lease_path(task_id)
        with self._task_lock(task_id):
            if not path.exists():
                raise LeaseError(f"No lease file exists for {task_id}.")
            existing = self._read_existing(path)
            if existing.lease_id != lease_id or existing.holder != holder:
                raise LeaseError(
                    f"Lease ownership mismatch for {task_id}: cannot release with holder='{holder}'."
                )
            path.unlink()
