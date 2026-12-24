"""Unit tests for verifiable out-of-band owner authorization and M0 live-execution block."""

from __future__ import annotations

import copy
import unittest
from datetime import datetime, timezone

from orchestration.coordinator import (
    OwnerApprovalRecord,
    PolicyViolationError,
    TaskEnvelope,
    ValidationError,
    require_live_execution_authorization,
    sign_owner_approval,
    verify_signed_owner_approval,
)

TEST_VERIFICATION_KEY = b"unit-test-hmac-key-not-a-prod-secret"


def _base_task_dict() -> dict:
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


class TestOwnerAuthorization(unittest.TestCase):
    def test_setting_json_owner_authorized_true_cannot_authorize_task(self) -> None:
        raw = _base_task_dict()
        raw["owner_authorized"] = True
        with self.assertRaises(PolicyViolationError):
            TaskEnvelope.from_dict(raw)

        # Even setting owner_authorized=False is rejected: untrusted queue JSON must not carry auth flags.
        raw_false = _base_task_dict()
        raw_false["owner_authorized"] = False
        with self.assertRaises(PolicyViolationError):
            TaskEnvelope.from_dict(raw_false)

    def test_signed_out_of_band_approval_verified_and_strictly_bound(self) -> None:
        record = sign_owner_approval(
            task_id="T-002",
            branch="agent/T-002-orchestration-dry-run",
            approved_by="bewalf123",
            approved_at=datetime(2026, 12, 24, 0, 25, 0, tzinfo=timezone.utc),
            approval_source="github_owner_comment",
            verification_key=TEST_VERIFICATION_KEY,
        )

        verified = verify_signed_owner_approval(
            record,
            expected_task_id="T-002",
            expected_branch="agent/T-002-orchestration-dry-run",
            allowlisted_owners={"bewalf123"},
            verification_key=TEST_VERIFICATION_KEY,
        )
        self.assertEqual(verified.approved_by, "bewalf123")

        # Missing record fails closed.
        with self.assertRaises(PolicyViolationError):
            verify_signed_owner_approval(
                None,
                expected_task_id="T-002",
                expected_branch="agent/T-002-orchestration-dry-run",
                allowlisted_owners={"bewalf123"},
                verification_key=TEST_VERIFICATION_KEY,
            )

        # Non-allowlisted signer fails closed.
        with self.assertRaises(PolicyViolationError):
            verify_signed_owner_approval(
                record,
                expected_task_id="T-002",
                expected_branch="agent/T-002-orchestration-dry-run",
                allowlisted_owners={"different-owner"},
                verification_key=TEST_VERIFICATION_KEY,
            )

        # Approval bound to T-002 cannot authorize T-003.
        with self.assertRaises(PolicyViolationError):
            verify_signed_owner_approval(
                record,
                expected_task_id="T-003",
                expected_branch="agent/T-002-orchestration-dry-run",
                allowlisted_owners={"bewalf123"},
                verification_key=TEST_VERIFICATION_KEY,
            )

        # Approval bound to one branch cannot authorize another branch.
        with self.assertRaises(PolicyViolationError):
            verify_signed_owner_approval(
                record,
                expected_task_id="T-002",
                expected_branch="agent/T-002-different-branch",
                allowlisted_owners={"bewalf123"},
                verification_key=TEST_VERIFICATION_KEY,
            )

        # Wrong verification key / tampered signature fails closed.
        with self.assertRaises(PolicyViolationError):
            verify_signed_owner_approval(
                record,
                expected_task_id="T-002",
                expected_branch="agent/T-002-orchestration-dry-run",
                allowlisted_owners={"bewalf123"},
                verification_key=b"wrong-verification-key-123456",
            )

        tampered = OwnerApprovalRecord(
            task_id=record.task_id,
            branch=record.branch,
            approved_by=record.approved_by,
            approved_at=record.approved_at,
            approval_source=record.approval_source,
            signature_hex="0" * 64,
        )
        with self.assertRaises(PolicyViolationError):
            verify_signed_owner_approval(
                tampered,
                expected_task_id="T-002",
                expected_branch="agent/T-002-orchestration-dry-run",
                allowlisted_owners={"bewalf123"},
                verification_key=TEST_VERIFICATION_KEY,
            )

    def test_live_execution_is_unconditionally_disabled_in_m0(self) -> None:
        valid_record = sign_owner_approval(
            task_id="T-002",
            branch="agent/T-002-orchestration-dry-run",
            approved_by="bewalf123",
            approved_at="2026-12-24T00:25:00Z",
            approval_source="github_owner_review",
            verification_key=TEST_VERIFICATION_KEY,
        )
        # Even with a valid signed record, M0 refuses live execution.
        with self.assertRaises(PolicyViolationError):
            require_live_execution_authorization(
                task_id="T-002",
                branch="agent/T-002-orchestration-dry-run",
                approval=valid_record,
                allowlisted_owners={"bewalf123"},
                verification_key=TEST_VERIFICATION_KEY,
            )

        # Without any approval, M0 also refuses live execution.
        with self.assertRaises(PolicyViolationError):
            require_live_execution_authorization(
                task_id="T-002",
                branch="agent/T-002-orchestration-dry-run",
            )

    def test_approval_record_rejects_invalid_fields(self) -> None:
        with self.assertRaises(ValidationError):
            OwnerApprovalRecord.from_mapping({"task_id": "T-002"})

        bad = copy.deepcopy(
            {
                "task_id": "T-002",
                "branch": "agent/T-002-orchestration-dry-run",
                "approved_by": "bewalf123",
                "approved_at": "2026-12-24T00:25:00Z",
                "approval_source": "queue_json_boolean",
                "signature_hex": "a" * 64,
            }
        )
        with self.assertRaises(ValidationError):
            OwnerApprovalRecord.from_mapping(bad)


if __name__ == "__main__":
    unittest.main()
