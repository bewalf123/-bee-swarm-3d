"""Strict validation for task envelopes, agent-to-agent messages, and lease records."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Mapping

from .errors import PolicyViolationError, ValidationError
from .limits import RunLimits
from .security import assert_safe_feature_branch, detect_secrets_in_text

SCHEMA_VERSION = "1.0"

TASK_ID_RE = re.compile(r"^T-[0-9]{3,}$")
MESSAGE_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$")
LEASE_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{7,63}$")

VALID_TASK_STATUSES = frozenset(
    {
        "READY",
        "IN_PROGRESS",
        "IN_REVIEW",
        "CHANGES_REQUESTED",
        "READY_FOR_OWNER_RELEASE",
        "BLOCKED",
        "FAILED",
        "DONE",
    }
)

VALID_ACTORS = frozenset({"coordinator", "gemini_implementer", "gpt_reviewer", "owner"})
VALID_LEASE_HOLDERS = frozenset({"coordinator", "gemini_implementer", "gpt_reviewer"})

VALID_MESSAGE_TYPES = frozenset(
    {
        "task_assignment",
        "implementation_report",
        "review_request",
        "review_findings",
        "fix_request",
        "status_update",
        "escalation",
        "owner_approval_request",
    }
)

_TASK_KEYS = frozenset(
    {
        "schema_version",
        "task_id",
        "title",
        "status",
        "branch",
        "created_at",
        "goal",
        "acceptance_criteria",
        "allowed_paths",
        "out_of_scope",
        "requires_owner_release_approval",
        "limits",
    }
)

_MESSAGE_KEYS = frozenset(
    {
        "schema_version",
        "message_id",
        "task_id",
        "sender",
        "recipient",
        "created_at",
        "message_type",
        "body",
        "payload",
    }
)

_LEASE_KEYS = frozenset(
    {
        "schema_version",
        "lease_id",
        "task_id",
        "holder",
        "branch",
        "acquired_at",
        "expires_at",
        "ttl_seconds",
    }
)


def parse_utc_timestamp(value: Any, *, field_name: str) -> datetime:
    """Parse an ISO-8601 UTC timestamp string, rejecting naive or non-UTC values."""
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"{field_name} must be a non-empty ISO-8601 UTC timestamp string.")
    normalized = value[:-1] + "+00:00" if value.endswith("Z") else value
    try:
        dt = datetime.fromisoformat(normalized)
    except ValueError as exc:
        raise ValidationError(f"{field_name} is not a valid ISO-8601 timestamp: '{value}'.") from exc
    if dt.tzinfo is None or dt.utcoffset() != timezone.utc.utcoffset(dt):
        raise ValidationError(f"{field_name} must be an explicit UTC timestamp (e.g. ending in 'Z').")
    return dt.astimezone(timezone.utc)


def _assert_exact_keys(raw: Mapping[str, Any], expected: frozenset[str], label: str) -> None:
    keys = set(raw.keys())
    missing = sorted(expected - keys)
    if missing:
        raise ValidationError(f"{label} missing required field(s): {', '.join(missing)}.")
    extra = sorted(keys - expected)
    if extra:
        raise ValidationError(f"{label} contains unknown field(s): {', '.join(extra)}.")


def _assert_non_empty_str(value: Any, *, field_name: str, min_len: int = 1, max_len: int = 2000) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"{field_name} must be a non-empty string.")
    if len(value) < min_len or len(value) > max_len:
        raise ValidationError(f"{field_name} length must be between {min_len} and {max_len}.")
    return value


def _assert_string_list(
    value: Any,
    *,
    field_name: str,
    min_items: int,
    item_min_len: int = 1,
    item_max_len: int = 500,
) -> tuple[str, ...]:
    if not isinstance(value, list) or len(value) < min_items:
        raise ValidationError(f"{field_name} must be a list with at least {min_items} item(s).")
    items: list[str] = []
    for idx, item in enumerate(value):
        items.append(
            _assert_non_empty_str(
                item,
                field_name=f"{field_name}[{idx}]",
                min_len=item_min_len,
                max_len=item_max_len,
            )
        )
    return tuple(items)


def _assert_no_raw_secrets(obj: Any, *, source: str) -> None:
    try:
        serialized = json.dumps(obj, sort_keys=True, ensure_ascii=True, allow_nan=False)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"Envelope {source} contains non-standard JSON value: {exc}") from exc
    findings = detect_secrets_in_text(serialized, source=source)
    if findings:
        rules = ", ".join(sorted({f.rule for f in findings}))
        raise PolicyViolationError(
            f"Secret pattern(s) detected in {source} ({rules}); refusing to accept untrusted payload."
        )


def _validate_relative_path(path_value: str, *, field_name: str) -> str:
    if path_value.startswith("/") or path_value.startswith("\\"):
        raise ValidationError(f"{field_name} must be a relative path: '{path_value}'.")
    parts = path_value.replace("\\", "/").split("/")
    if ".." in parts:
        raise ValidationError(f"{field_name} must not contain '..': '{path_value}'.")
    return path_value


@dataclass(frozen=True)
class TaskEnvelope:
    """Validated machine-readable task envelope (untrusted queue data; never self-authorizes)."""

    schema_version: str
    task_id: str
    title: str
    status: str
    branch: str
    created_at: datetime
    goal: str
    acceptance_criteria: tuple[str, ...]
    allowed_paths: tuple[str, ...]
    out_of_scope: tuple[str, ...]
    requires_owner_release_approval: bool
    limits: RunLimits

    @classmethod
    def from_dict(cls, raw: Any, *, source: str = "<task_envelope>") -> "TaskEnvelope":
        if not isinstance(raw, Mapping):
            raise ValidationError("TaskEnvelope must be a JSON object.")
        if "owner_authorized" in raw:
            raise PolicyViolationError(
                "Self-asserted 'owner_authorized' field is forbidden in untrusted task JSON; "
                "owner authorization must be verified out-of-band."
            )
        _assert_exact_keys(raw, _TASK_KEYS, "TaskEnvelope")
        _assert_no_raw_secrets(raw, source=source)

        if raw["schema_version"] != SCHEMA_VERSION:
            raise ValidationError(f"Unsupported schema_version: {raw['schema_version']!r}.")

        task_id = raw["task_id"]
        if not isinstance(task_id, str) or not TASK_ID_RE.match(task_id):
            raise ValidationError(f"Invalid task_id: {task_id!r} (expected pattern T-001).")

        title = _assert_non_empty_str(raw["title"], field_name="title", min_len=3, max_len=200)

        status = raw["status"]
        if not isinstance(status, str) or status not in VALID_TASK_STATUSES:
            raise ValidationError(f"Invalid task status: {status!r}.")

        branch = assert_safe_feature_branch(raw["branch"])
        created_at = parse_utc_timestamp(raw["created_at"], field_name="created_at")
        goal = _assert_non_empty_str(raw["goal"], field_name="goal", min_len=5, max_len=2000)

        acceptance_criteria = _assert_string_list(
            raw["acceptance_criteria"],
            field_name="acceptance_criteria",
            min_items=1,
            item_min_len=3,
            item_max_len=500,
        )
        raw_paths = _assert_string_list(
            raw["allowed_paths"],
            field_name="allowed_paths",
            min_items=1,
            item_min_len=1,
            item_max_len=260,
        )
        allowed_paths = tuple(
            _validate_relative_path(p, field_name=f"allowed_paths[{idx}]")
            for idx, p in enumerate(raw_paths)
        )
        out_of_scope = _assert_string_list(
            raw["out_of_scope"],
            field_name="out_of_scope",
            min_items=0,
            item_min_len=1,
            item_max_len=500,
        )

        if raw["requires_owner_release_approval"] is not True:
            raise PolicyViolationError(
                "requires_owner_release_approval must be true; owner release approval cannot be bypassed."
            )

        limits = RunLimits.from_mapping(raw["limits"])

        return cls(
            schema_version=SCHEMA_VERSION,
            task_id=task_id,
            title=title,
            status=status,
            branch=branch,
            created_at=created_at,
            goal=goal,
            acceptance_criteria=acceptance_criteria,
            allowed_paths=allowed_paths,
            out_of_scope=out_of_scope,
            requires_owner_release_approval=True,
            limits=limits,
        )


@dataclass(frozen=True)
class AgentMessageEnvelope:
    """Validated machine-readable agent-to-agent message envelope."""

    schema_version: str
    message_id: str
    task_id: str
    sender: str
    recipient: str
    created_at: datetime
    message_type: str
    body: str
    payload: Mapping[str, Any]

    @classmethod
    def from_dict(cls, raw: Any, *, source: str = "<agent_message>") -> "AgentMessageEnvelope":
        if not isinstance(raw, Mapping):
            raise ValidationError("AgentMessageEnvelope must be a JSON object.")
        _assert_exact_keys(raw, _MESSAGE_KEYS, "AgentMessageEnvelope")
        _assert_no_raw_secrets(raw, source=source)

        if raw["schema_version"] != SCHEMA_VERSION:
            raise ValidationError(f"Unsupported schema_version: {raw['schema_version']!r}.")

        message_id = raw["message_id"]
        if not isinstance(message_id, str) or not MESSAGE_ID_RE.match(message_id):
            raise ValidationError(f"Invalid message_id: {message_id!r}.")

        task_id = raw["task_id"]
        if not isinstance(task_id, str) or not TASK_ID_RE.match(task_id):
            raise ValidationError(f"Invalid task_id: {task_id!r}.")

        sender = raw["sender"]
        recipient = raw["recipient"]
        if not isinstance(sender, str) or sender not in VALID_ACTORS:
            raise ValidationError(f"Invalid sender: {sender!r}.")
        if not isinstance(recipient, str) or recipient not in VALID_ACTORS:
            raise ValidationError(f"Invalid recipient: {recipient!r}.")
        if sender == recipient:
            raise PolicyViolationError(
                f"Self-addressed agent message is forbidden (sender == recipient == '{sender}')."
            )

        created_at = parse_utc_timestamp(raw["created_at"], field_name="created_at")

        message_type = raw["message_type"]
        if not isinstance(message_type, str) or message_type not in VALID_MESSAGE_TYPES:
            raise ValidationError(f"Invalid message_type: {message_type!r}.")

        body = _assert_non_empty_str(raw["body"], field_name="body", min_len=1, max_len=8000)

        payload = raw["payload"]
        if not isinstance(payload, dict):
            raise ValidationError("payload must be a JSON object.")

        return cls(
            schema_version=SCHEMA_VERSION,
            message_id=message_id,
            task_id=task_id,
            sender=sender,
            recipient=recipient,
            created_at=created_at,
            message_type=message_type,
            body=body,
            payload=dict(payload),
        )


@dataclass(frozen=True)
class LeaseRecord:
    """Validated expiring lease record for a single task."""

    schema_version: str
    lease_id: str
    task_id: str
    holder: str
    branch: str
    acquired_at: datetime
    expires_at: datetime
    ttl_seconds: int

    @classmethod
    def from_dict(cls, raw: Any, *, source: str = "<lease>") -> "LeaseRecord":
        if not isinstance(raw, Mapping):
            raise ValidationError("LeaseRecord must be a JSON object.")
        _assert_exact_keys(raw, _LEASE_KEYS, "LeaseRecord")
        _assert_no_raw_secrets(raw, source=source)

        if raw["schema_version"] != SCHEMA_VERSION:
            raise ValidationError(f"Unsupported schema_version: {raw['schema_version']!r}.")

        lease_id = raw["lease_id"]
        if not isinstance(lease_id, str) or not LEASE_ID_RE.match(lease_id):
            raise ValidationError(f"Invalid lease_id: {lease_id!r}.")

        task_id = raw["task_id"]
        if not isinstance(task_id, str) or not TASK_ID_RE.match(task_id):
            raise ValidationError(f"Invalid task_id: {task_id!r}.")

        holder = raw["holder"]
        if not isinstance(holder, str) or holder not in VALID_LEASE_HOLDERS:
            raise ValidationError(f"Invalid lease holder: {holder!r}.")

        branch = assert_safe_feature_branch(raw["branch"])
        acquired_at = parse_utc_timestamp(raw["acquired_at"], field_name="acquired_at")
        expires_at = parse_utc_timestamp(raw["expires_at"], field_name="expires_at")

        ttl = raw["ttl_seconds"]
        if not isinstance(ttl, int) or isinstance(ttl, bool) or ttl < 1 or ttl > 3600:
            raise ValidationError("ttl_seconds must be an integer in [1, 3600].")

        if expires_at <= acquired_at:
            raise ValidationError("expires_at must be strictly after acquired_at.")

        return cls(
            schema_version=SCHEMA_VERSION,
            lease_id=lease_id,
            task_id=task_id,
            holder=holder,
            branch=branch,
            acquired_at=acquired_at,
            expires_at=expires_at,
            ttl_seconds=ttl,
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "schema_version": self.schema_version,
            "lease_id": self.lease_id,
            "task_id": self.task_id,
            "holder": self.holder,
            "branch": self.branch,
            "acquired_at": self.acquired_at.isoformat().replace("+00:00", "Z"),
            "expires_at": self.expires_at.isoformat().replace("+00:00", "Z"),
            "ttl_seconds": self.ttl_seconds,
        }


def load_json_file(path: Path) -> Any:
    """Load and parse a UTF-8 JSON file, raising ValidationError on syntax/IO failure."""
    try:
        raw_text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise ValidationError(f"Unable to read JSON file '{path}': {exc}") from exc
    try:
        return json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise ValidationError(f"Malformed JSON in '{path}': {exc}") from exc
