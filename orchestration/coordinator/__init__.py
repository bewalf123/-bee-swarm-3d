"""Public exports for the Milestone M0 dry-run coordinator package."""

from .authorization import (
    OwnerApprovalRecord,
    require_live_execution_authorization,
    sign_owner_approval,
    verify_signed_owner_approval,
)
from .dry_run import DryRunResult, load_message_envelopes, load_queue_envelopes, run_dry_run
from .errors import (
    LeaseError,
    LimitExceededError,
    OrchestrationError,
    PolicyViolationError,
    StateTransitionError,
    ValidationError,
)
from .leases import FileLeaseManager, InMemoryLeaseManager
from .limits import RunBudgetTracker, RunLimits
from .schemas import AgentMessageEnvelope, LeaseRecord, TaskEnvelope
from .security import (
    DryRunPolicy,
    SecretFinding,
    SecretScanReport,
    SkippedFile,
    assert_safe_feature_branch,
    assert_within_workspace,
    detect_secrets_in_text,
    redact_secrets,
    scan_directory_for_secrets,
)
from .state_machine import ALLOWED_TRANSITIONS, TaskState, TaskStateMachine, TransitionRecord

__all__ = [
    "ALLOWED_TRANSITIONS",
    "AgentMessageEnvelope",
    "DryRunPolicy",
    "DryRunResult",
    "FileLeaseManager",
    "InMemoryLeaseManager",
    "LeaseError",
    "LeaseRecord",
    "LimitExceededError",
    "OrchestrationError",
    "OwnerApprovalRecord",
    "PolicyViolationError",
    "RunBudgetTracker",
    "RunLimits",
    "SecretFinding",
    "SecretScanReport",
    "SkippedFile",
    "StateTransitionError",
    "TaskEnvelope",
    "TaskState",
    "TaskStateMachine",
    "TransitionRecord",
    "ValidationError",
    "assert_safe_feature_branch",
    "assert_within_workspace",
    "detect_secrets_in_text",
    "load_message_envelopes",
    "load_queue_envelopes",
    "redact_secrets",
    "require_live_execution_authorization",
    "run_dry_run",
    "scan_directory_for_secrets",
    "sign_owner_approval",
    "verify_signed_owner_approval",
]
