"""Unit tests for in-memory and atomic file-backed expiring task leases."""

from __future__ import annotations

import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from orchestration.coordinator import (
    FileLeaseManager,
    InMemoryLeaseManager,
    LeaseError,
    PolicyViolationError,
    ValidationError,
)


class _MutableClock:
    def __init__(self, start: datetime) -> None:
        self.current = start

    def now(self) -> datetime:
        return self.current

    def advance(self, seconds: int) -> None:
        self.current += timedelta(seconds=seconds)


class TestLeases(unittest.TestCase):
    def _exercise_lease_lifecycle(self, manager, clock: _MutableClock) -> None:
        lease1 = manager.acquire(
            task_id="T-002",
            holder="coordinator",
            branch="agent/T-002-orchestration-dry-run",
            ttl_seconds=60,
        )
        self.assertEqual(lease1.task_id, "T-002")

        # Duplicate acquire while active must fail (both other holder and same holder).
        with self.assertRaises(LeaseError):
            manager.acquire(
                task_id="T-002",
                holder="gemini_implementer",
                branch="agent/T-002-orchestration-dry-run",
                ttl_seconds=60,
            )
        with self.assertRaises(LeaseError):
            manager.acquire(
                task_id="T-002",
                holder="coordinator",
                branch="agent/T-002-orchestration-dry-run",
                ttl_seconds=60,
            )

        # Wrong holder cannot renew or release.
        with self.assertRaises(LeaseError):
            manager.renew(task_id="T-002", lease_id=lease1.lease_id, holder="gpt_reviewer", ttl_seconds=60)
        with self.assertRaises(LeaseError):
            manager.release(task_id="T-002", lease_id=lease1.lease_id, holder="gpt_reviewer")

        # Valid renewal before expiry extends expiration.
        clock.advance(30)
        renewed = manager.renew(
            task_id="T-002",
            lease_id=lease1.lease_id,
            holder="coordinator",
            ttl_seconds=90,
        )
        self.assertEqual(renewed.lease_id, lease1.lease_id)
        self.assertGreater(renewed.expires_at, lease1.expires_at)

        # Advance past expiry: renewal must fail, new acquisition must reclaim cleanly.
        clock.advance(91)
        with self.assertRaises(LeaseError):
            manager.renew(task_id="T-002", lease_id=lease1.lease_id, holder="coordinator", ttl_seconds=60)

        lease2 = manager.acquire(
            task_id="T-002",
            holder="gemini_implementer",
            branch="agent/T-002-orchestration-dry-run",
            ttl_seconds=60,
        )
        self.assertNotEqual(lease2.lease_id, lease1.lease_id)
        self.assertEqual(manager.reclaimed_expired_count, 1)

        # Release allows immediate clean re-acquisition without expiry reclamation.
        manager.release(task_id="T-002", lease_id=lease2.lease_id, holder="gemini_implementer")
        self.assertIsNone(manager.get("T-002"))

        lease3 = manager.acquire(
            task_id="T-002",
            holder="coordinator",
            branch="agent/T-002-orchestration-dry-run",
            ttl_seconds=60,
        )
        self.assertEqual(lease3.holder, "coordinator")
        manager.release(task_id="T-002", lease_id=lease3.lease_id, holder="coordinator")

    def test_in_memory_lease_manager(self) -> None:
        clock = _MutableClock(datetime(2026, 12, 24, 0, 15, 0, tzinfo=timezone.utc))
        manager = InMemoryLeaseManager(now_fn=clock.now)
        self._exercise_lease_lifecycle(manager, clock)

    def test_file_lease_manager(self) -> None:
        clock = _MutableClock(datetime(2026, 12, 24, 0, 15, 0, tzinfo=timezone.utc))
        with tempfile.TemporaryDirectory() as tmp:
            manager = FileLeaseManager(Path(tmp), now_fn=clock.now)
            self._exercise_lease_lifecycle(manager, clock)

    def test_file_lease_manager_fails_closed_on_corrupt_lockfile(self) -> None:
        clock = _MutableClock(datetime(2026, 12, 24, 0, 15, 0, tzinfo=timezone.utc))
        with tempfile.TemporaryDirectory() as tmp:
            lease_dir = Path(tmp)
            corrupt = lease_dir / "T-002.lease.json"
            corrupt.write_text("{corrupt json", encoding="utf-8")

            manager = FileLeaseManager(lease_dir, now_fn=clock.now)
            with self.assertRaises(LeaseError):
                manager.acquire(
                    task_id="T-002",
                    holder="coordinator",
                    branch="agent/T-002-orchestration-dry-run",
                    ttl_seconds=60,
                )
            # Corrupt lockfile must not be silently deleted.
            self.assertTrue(corrupt.exists())

    def test_lease_rejects_invalid_ttl_branch_and_task_id(self) -> None:
        manager = InMemoryLeaseManager()
        for bad_ttl in (0, -10, 3601, True):
            with self.assertRaises(ValidationError):
                manager.acquire(
                    task_id="T-002",
                    holder="coordinator",
                    branch="agent/T-002-orchestration-dry-run",
                    ttl_seconds=bad_ttl,  # type: ignore[arg-type]
                )
        with self.assertRaises(PolicyViolationError):
            manager.acquire(
                task_id="T-002",
                holder="coordinator",
                branch="main",
                ttl_seconds=60,
            )
        with self.assertRaises(ValidationError):
            manager.acquire(
                task_id="../T-002",
                holder="coordinator",
                branch="agent/T-002-orchestration-dry-run",
                ttl_seconds=60,
            )

    def test_file_lease_manager_fails_closed_without_os_locking(self) -> None:
        import fcntl as real_fcntl
        from unittest.mock import patch
        from orchestration.coordinator import leases as leases_mod

        with tempfile.TemporaryDirectory() as tmp:
            lease_dir = Path(tmp)

            # 1. Construction must fail closed when fcntl is unavailable.
            with patch.object(leases_mod, "fcntl", None):
                with self.assertRaises(LeaseError):
                    FileLeaseManager(lease_dir)

            # 2. Acquire, renew, and release must fail closed if locking becomes unavailable.
            manager = FileLeaseManager(lease_dir)
            with patch.object(leases_mod, "fcntl", None):
                with self.assertRaises(LeaseError):
                    manager.acquire(
                        task_id="T-002",
                        holder="coordinator",
                        branch="agent/T-002-orchestration-dry-run",
                        ttl_seconds=60,
                    )
            self.assertFalse((lease_dir / "T-002.lease.json").exists())

            lease = manager.acquire(
                task_id="T-002",
                holder="coordinator",
                branch="agent/T-002-orchestration-dry-run",
                ttl_seconds=60,
            )
            with patch.object(leases_mod, "fcntl", None):
                with self.assertRaises(LeaseError):
                    manager.renew(
                        task_id="T-002",
                        lease_id=lease.lease_id,
                        holder="coordinator",
                        ttl_seconds=60,
                    )
                with self.assertRaises(LeaseError):
                    manager.release(
                        task_id="T-002",
                        lease_id=lease.lease_id,
                        holder="coordinator",
                    )
            # Lease file must still exist untouched after failed-closed calls.
            self.assertTrue((lease_dir / "T-002.lease.json").exists())

            # 3. OS-level flock error must fail closed without entering critical section.
            class _FailingFcntl:
                LOCK_EX = real_fcntl.LOCK_EX
                LOCK_UN = real_fcntl.LOCK_UN

                @staticmethod
                def flock(fd: int, op: int) -> None:
                    raise OSError("locking unsupported on filesystem")

            with patch.object(leases_mod, "fcntl", _FailingFcntl):
                with self.assertRaises(LeaseError):
                    manager.release(
                        task_id="T-002",
                        lease_id=lease.lease_id,
                        holder="coordinator",
                    )
            self.assertTrue((lease_dir / "T-002.lease.json").exists())

            # Clean release once locking is available.
            manager.release(task_id="T-002", lease_id=lease.lease_id, holder="coordinator")

    def test_file_lease_manager_holds_real_os_interprocess_lock(self) -> None:
        import fcntl as real_fcntl
        import os

        with tempfile.TemporaryDirectory() as tmp:
            lease_dir = Path(tmp)
            manager = FileLeaseManager(lease_dir)
            with manager._task_lock("T-002"):
                lock_path = lease_dir / ".T-002.lock"
                self.assertTrue(lock_path.exists())
                fd2 = os.open(lock_path, os.O_RDWR)
                try:
                    with self.assertRaises(BlockingIOError):
                        real_fcntl.flock(fd2, real_fcntl.LOCK_EX | real_fcntl.LOCK_NB)
                finally:
                    os.close(fd2)


if __name__ == "__main__":
    unittest.main()
