"""Out-of-band verifiable owner authorization and fail-closed M0 live-execution guard.

Untrusted task queue JSON files MUST NEVER self-assert owner authorization.
In Milestone M0:
- Live execution (model API calls, repo writes, merges, releases) is unconditionally disabled.
- Out-of-band owner approval records can be cryptographically verified against an explicit
  allowlist of owner identities, a single task_id, and a single isolated branch using
  HMAC-SHA256, failing closed on any mismatch or missing verification key.
"""

from __future__ import annotations

import hashlib
import hmac
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import AbstractSet, Mapping

from .errors import PolicyViolationError, ValidationError
from .schemas import TASK_ID_RE, parse_utc_timestamp
from .security import assert_safe_feature_branch

VALID_APPROVAL_SOURCES = frozenset(
    {
        "github_owner_review",
        "github_owner_comment",
        "signed_owner_token",
    }
)


@dataclass(frozen=True)
class OwnerApprovalRecord:
    """Out-of-band owner approval record bound to a single task and branch."""

    task_id: str
    branch: str
    approved_by: str
    approved_at: datetime
    approval_source: str
    signature_hex: str

    def canonical_payload(self) -> bytes:
        ts = self.approved_at.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
        canonical = "|".join(
            [
                "v1",
                self.task_id,
                self.branch,
                self.approved_by,
                ts,
                self.approval_source,
            ]
        )
        return canonical.encode("utf-8")

    @classmethod
    def from_mapping(cls, raw: Mapping[str, object]) -> "OwnerApprovalRecord":
        if not isinstance(raw, Mapping):
            raise ValidationError("OwnerApprovalRecord must be a mapping.")
        required = {
            "task_id",
            "branch",
            "approved_by",
            "approved_at",
            "approval_source",
            "signature_hex",
        }
        keys = set(raw.keys())
        missing = sorted(required - keys)
        if missing:
            raise ValidationError(f"OwnerApprovalRecord missing field(s): {', '.join(missing)}.")
        extra = sorted(keys - required)
        if extra:
            raise ValidationError(f"OwnerApprovalRecord has unknown field(s): {', '.join(extra)}.")

        task_id = raw["task_id"]
        if not isinstance(task_id, str) or not TASK_ID_RE.match(task_id):
            raise ValidationError(f"Invalid task_id in approval record: {task_id!r}.")
        branch = assert_safe_feature_branch(str(raw["branch"]))
        approved_by = raw["approved_by"]
        if not isinstance(approved_by, str) or not approved_by.strip():
            raise ValidationError("approved_by must be a non-empty owner identity.")
        approved_at = parse_utc_timestamp(raw["approved_at"], field_name="approved_at")
        approval_source = raw["approval_source"]
        if not isinstance(approval_source, str) or approval_source not in VALID_APPROVAL_SOURCES:
            raise ValidationError(f"Invalid approval_source: {approval_source!r}.")
        signature_hex = raw["signature_hex"]
        if not isinstance(signature_hex, str) or len(signature_hex) != 64:
            raise ValidationError("signature_hex must be a 64-character hex SHA-256 HMAC digest.")
        try:
            bytes.fromhex(signature_hex)
        except ValueError as exc:
            raise ValidationError("signature_hex is not valid hexadecimal.") from exc

        return cls(
            task_id=task_id,
            branch=branch,
            approved_by=approved_by.strip(),
            approved_at=approved_at,
            approval_source=approval_source,
            signature_hex=signature_hex.lower(),
        )


def sign_owner_approval(
    *,
    task_id: str,
    branch: str,
    approved_by: str,
    approved_at: datetime | str,
    approval_source: str,
    verification_key: bytes,
) -> OwnerApprovalRecord:
    """Create an HMAC-SHA256 signed out-of-band owner approval record (for testing/verifiers)."""
    if not isinstance(verification_key, (bytes, bytearray)) or len(verification_key) < 16:
        raise ValidationError("verification_key must be at least 16 bytes.")
    dt = (
        approved_at.astimezone(timezone.utc)
        if isinstance(approved_at, datetime)
        else parse_utc_timestamp(approved_at, field_name="approved_at")
    )
    unsigned = OwnerApprovalRecord(
        task_id=task_id,
        branch=assert_safe_feature_branch(branch),
        approved_by=approved_by.strip(),
        approved_at=dt,
        approval_source=approval_source,
        signature_hex="0" * 64,
    )
    digest = hmac.new(bytes(verification_key), unsigned.canonical_payload(), hashlib.sha256).hexdigest()
    return OwnerApprovalRecord.from_mapping(
        {
            "task_id": unsigned.task_id,
            "branch": unsigned.branch,
            "approved_by": unsigned.approved_by,
            "approved_at": dt.isoformat().replace("+00:00", "Z"),
            "approval_source": unsigned.approval_source,
            "signature_hex": digest,
        }
    )


def verify_signed_owner_approval(
    record: OwnerApprovalRecord | None,
    *,
    expected_task_id: str,
    expected_branch: str,
    allowlisted_owners: AbstractSet[str],
    verification_key: bytes | None,
) -> OwnerApprovalRecord:
    """Verify an out-of-band owner approval strictly bound to one task and branch.

    Fails closed if the record, verification key, or allowlist is missing, if the signer
    is not allowlisted, if task_id or branch differs, or if the HMAC signature fails.
    """
    if record is None or not isinstance(record, OwnerApprovalRecord):
        raise PolicyViolationError(
            "Missing verifiable out-of-band OwnerApprovalRecord; untrusted queue JSON cannot authorize execution."
        )
    if not allowlisted_owners:
        raise PolicyViolationError("Allowlisted owner set is empty; failing closed.")
    if not isinstance(verification_key, (bytes, bytearray)) or len(verification_key) < 16:
        raise PolicyViolationError("Out-of-band verification key is missing or too short; failing closed.")
    if record.approved_by not in allowlisted_owners:
        raise PolicyViolationError(
            f"Approval signer '{record.approved_by}' is not in the allowlisted owners set."
        )
    if record.task_id != expected_task_id:
        raise PolicyViolationError(
            f"Approval record is bound to task '{record.task_id}', not '{expected_task_id}'."
        )
    if record.branch != expected_branch:
        raise PolicyViolationError(
            f"Approval record is bound to branch '{record.branch}', not '{expected_branch}'."
        )

    expected_sig = hmac.new(
        bytes(verification_key),
        record.canonical_payload(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected_sig, record.signature_hex.lower()):
        raise PolicyViolationError("Owner approval signature verification failed.")

    return record


def require_live_execution_authorization(
    *,
    task_id: str,
    branch: str,
    approval: OwnerApprovalRecord | None = None,
    allowlisted_owners: AbstractSet[str] = frozenset(),
    verification_key: bytes | None = None,
) -> None:
    """Fail-closed live execution gate.

    Milestone M0 unconditionally disables live execution even if a queue JSON or caller
    attempts to invoke it. Future milestones (M1+) must replace this only after
    authenticated out-of-band GitHub/owner approval and reviewed SDK adapters are added.
    """
    if approval is not None:
        # Still validate any supplied record so bad/forged records surface clearly.
        verify_signed_owner_approval(
            approval,
            expected_task_id=task_id,
            expected_branch=branch,
            allowlisted_owners=allowlisted_owners,
            verification_key=verification_key,
        )
    raise PolicyViolationError(
        "Live execution is disabled in Milestone M0; out-of-band authenticated owner "
        "approval and reviewed model adapters are required before live runs are permitted."
    )
