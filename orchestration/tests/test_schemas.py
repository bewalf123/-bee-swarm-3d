"""Unit tests for strict task, message, and lease envelope schema validation."""

from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path

from orchestration.coordinator import (
    AgentMessageEnvelope,
    LeaseRecord,
    PolicyViolationError,
    TaskEnvelope,
    ValidationError,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
SCHEMAS_DIR = REPO_ROOT / "orchestration" / "schemas"


def _valid_task_dict() -> dict:
    return {
        "schema_version": "1.0",
        "task_id": "T-002",
        "title": "Implement safe orchestration dry-run foundation",
        "status": "READY",
        "branch": "agent/T-002-orchestration-dry-run",
        "created_at": "2026-12-24T00:15:00Z",
        "goal": "Validate envelopes, state machine, leases, and limits in dry-run mode.",
        "acceptance_criteria": ["All unit tests pass."],
        "allowed_paths": ["orchestration/"],
        "out_of_scope": ["Model API calls"],
        "owner_authorized": True,
        "requires_owner_release_approval": True,
        "limits": {
            "max_wall_seconds": 300,
            "max_handoffs": 6,
            "max_retries": 2,
            "max_tool_calls": 25,
            "max_changed_files": 0,
            "max_budget_usd": 0.0,
        },
    }


def _valid_message_dict() -> dict:
    return {
        "schema_version": "1.0",
        "message_id": "msg-T-002-001",
        "task_id": "T-002",
        "sender": "coordinator",
        "recipient": "gemini_implementer",
        "created_at": "2026-12-24T00:15:05Z",
        "message_type": "task_assignment",
        "body": "Run M0 dry-run checks.",
        "payload": {"dry_run": True},
    }


def _valid_lease_dict() -> dict:
    return {
        "schema_version": "1.0",
        "lease_id": "lease-1234567890abcdef",
        "task_id": "T-002",
        "holder": "coordinator",
        "branch": "agent/T-002-orchestration-dry-run",
        "acquired_at": "2026-12-24T00:15:00Z",
        "expires_at": "2026-12-24T00:20:00Z",
        "ttl_seconds": 300,
    }


class TestSchemas(unittest.TestCase):
    def test_json_schema_files_are_valid_json(self) -> None:
        expected = {
            "run_limits.schema.json",
            "task_envelope.schema.json",
            "agent_message.schema.json",
            "lease.schema.json",
        }
        actual = {p.name for p in SCHEMAS_DIR.glob("*.schema.json")}
        self.assertEqual(actual, expected)
        for name in expected:
            doc = json.loads((SCHEMAS_DIR / name).read_text(encoding="utf-8"))
            self.assertEqual(doc["$schema"], "https://json-schema.org/draft/2020-12/schema")
            self.assertIs(doc["additionalProperties"], False)

    def test_valid_task_envelope(self) -> None:
        env = TaskEnvelope.from_dict(_valid_task_dict())
        self.assertEqual(env.task_id, "T-002")
        self.assertEqual(env.branch, "agent/T-002-orchestration-dry-run")
        self.assertTrue(env.requires_owner_release_approval)

    def test_task_envelope_rejects_unknown_field(self) -> None:
        data = _valid_task_dict()
        data["unexpected_key"] = "nope"
        with self.assertRaises(ValidationError):
            TaskEnvelope.from_dict(data)

    def test_task_envelope_rejects_missing_limits(self) -> None:
        data = _valid_task_dict()
        del data["limits"]
        with self.assertRaises(ValidationError):
            TaskEnvelope.from_dict(data)

    def test_task_envelope_rejects_main_branch(self) -> None:
        data = _valid_task_dict()
        data["branch"] = "main"
        with self.assertRaises(PolicyViolationError):
            TaskEnvelope.from_dict(data)

    def test_task_envelope_rejects_bypassing_owner_release_approval(self) -> None:
        data = _valid_task_dict()
        data["requires_owner_release_approval"] = False
        with self.assertRaises(PolicyViolationError):
            TaskEnvelope.from_dict(data)

    def test_task_envelope_rejects_path_traversal_and_absolute_paths(self) -> None:
        for bad_path in ("../src/", "/etc/passwd", "orchestration/../../secret"):
            data = _valid_task_dict()
            data["allowed_paths"] = [bad_path]
            with self.assertRaises(ValidationError):
                TaskEnvelope.from_dict(data)

    def test_task_envelope_rejects_naive_or_non_utc_timestamp(self) -> None:
        for ts in ("2026-12-24T00:15:00", "2026-12-24T00:15:00+02:00", "not-a-date"):
            data = _valid_task_dict()
            data["created_at"] = ts
            with self.assertRaises(ValidationError):
                TaskEnvelope.from_dict(data)

    def test_valid_message_envelope(self) -> None:
        msg = AgentMessageEnvelope.from_dict(_valid_message_dict())
        self.assertEqual(msg.message_id, "msg-T-002-001")
        self.assertEqual(msg.sender, "coordinator")
        self.assertEqual(msg.recipient, "gemini_implementer")

    def test_message_envelope_rejects_self_addressed(self) -> None:
        data = _valid_message_dict()
        data["sender"] = "gemini_implementer"
        data["recipient"] = "gemini_implementer"
        with self.assertRaises(PolicyViolationError):
            AgentMessageEnvelope.from_dict(data)

    def test_message_envelope_rejects_invalid_type_and_unknown_key(self) -> None:
        bad_type = _valid_message_dict()
        bad_type["message_type"] = "auto_merge_now"
        with self.assertRaises(ValidationError):
            AgentMessageEnvelope.from_dict(bad_type)

        extra = _valid_message_dict()
        extra["shell_command"] = "rm -rf /"
        with self.assertRaises(ValidationError):
            AgentMessageEnvelope.from_dict(extra)

    def test_envelopes_reject_embedded_raw_secrets(self) -> None:
        synthetic_openai = "sk-" + "proj-" + ("A1b2C3d4" * 4)
        msg = _valid_message_dict()
        msg["body"] = f"Accidentally pasted key {synthetic_openai}"
        with self.assertRaises(PolicyViolationError):
            AgentMessageEnvelope.from_dict(msg)

        synthetic_gh = "ghp_" + ("X9y8Z7w6" * 4)
        task = _valid_task_dict()
        task["goal"] = f"Use token {synthetic_gh} to push"
        with self.assertRaises(PolicyViolationError):
            TaskEnvelope.from_dict(task)

    def test_valid_and_invalid_lease_record(self) -> None:
        lease = LeaseRecord.from_dict(_valid_lease_dict())
        self.assertEqual(lease.ttl_seconds, 300)

        # Bool-as-int trap must be rejected.
        bad_bool = copy.deepcopy(_valid_lease_dict())
        bad_bool["ttl_seconds"] = True
        with self.assertRaises(ValidationError):
            LeaseRecord.from_dict(bad_bool)

        # expires_at <= acquired_at must be rejected.
        bad_window = copy.deepcopy(_valid_lease_dict())
        bad_window["expires_at"] = bad_window["acquired_at"]
        with self.assertRaises(ValidationError):
            LeaseRecord.from_dict(bad_window)


if __name__ == "__main__":
    unittest.main()
