"""Dry-run coordinator engine (Milestone M0): validates envelopes, leases, limits, and FSM safely."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from .errors import PolicyViolationError, ValidationError
from .leases import InMemoryLeaseManager
from .limits import RunBudgetTracker
from .schemas import AgentMessageEnvelope, TaskEnvelope, load_json_file
from .security import DryRunPolicy, redact_secrets, scan_directory_for_secrets
from .state_machine import TaskState, TaskStateMachine

DEFAULT_DRY_RUN_LEASE_TTL_SECONDS = 300


@dataclass(frozen=True)
class DryRunResult:
    """Structured output of a safe Milestone M0 dry-run execution."""

    ok: bool
    workspace_root: str
    validated_tasks: tuple[str, ...]
    validated_messages: tuple[str, ...]
    selected_task_id: str
    selected_branch: str
    final_state: str
    transitions: tuple[dict[str, str], ...]
    budget_snapshot: dict[str, Any]
    policy_checks: dict[str, bool]
    secret_findings_count: int

    def to_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "mode": "dry-run",
            "workspace_root": self.workspace_root,
            "validated_tasks": list(self.validated_tasks),
            "validated_messages": list(self.validated_messages),
            "selected_task_id": self.selected_task_id,
            "selected_branch": self.selected_branch,
            "final_state": self.final_state,
            "transitions": list(self.transitions),
            "budget_snapshot": self.budget_snapshot,
            "policy_checks": self.policy_checks,
            "secret_findings_count": self.secret_findings_count,
        }


def load_queue_envelopes(queue_dir: Path) -> list[TaskEnvelope]:
    """Load and strictly validate all task envelopes in queue_dir/*.json."""
    if not queue_dir.exists() or not queue_dir.is_dir():
        raise ValidationError(f"Queue directory does not exist: '{queue_dir}'.")
    json_files = sorted(queue_dir.glob("*.json"))
    if not json_files:
        raise ValidationError(f"No task envelope JSON files found in '{queue_dir}'.")
    envelopes: list[TaskEnvelope] = []
    seen_task_ids: set[str] = set()
    for path in json_files:
        raw = load_json_file(path)
        envelope = TaskEnvelope.from_dict(raw, source=path.name)
        if envelope.task_id in seen_task_ids:
            raise ValidationError(f"Duplicate task_id '{envelope.task_id}' found in queue.")
        seen_task_ids.add(envelope.task_id)
        envelopes.append(envelope)
    return envelopes


def load_message_envelopes(messages_dir: Path) -> list[AgentMessageEnvelope]:
    """Load and strictly validate all agent messages in messages_dir/*.json."""
    if not messages_dir.exists() or not messages_dir.is_dir():
        raise ValidationError(f"Messages directory does not exist: '{messages_dir}'.")
    envelopes: list[AgentMessageEnvelope] = []
    seen_ids: set[str] = set()
    for path in sorted(messages_dir.glob("*.json")):
        raw = load_json_file(path)
        msg = AgentMessageEnvelope.from_dict(raw, source=path.name)
        if msg.message_id in seen_ids:
            raise ValidationError(f"Duplicate message_id '{msg.message_id}' found in messages.")
        seen_ids.add(msg.message_id)
        envelopes.append(msg)
    return envelopes


def run_dry_run(
    *,
    workspace_root: Path,
    queue_dir: Path,
    messages_dir: Path,
    task_id: str | None = None,
    lease_ttl_seconds: int = DEFAULT_DRY_RUN_LEASE_TTL_SECONDS,
    scan_secrets: bool = True,
    now_fn: Callable[[], datetime] | None = None,
) -> DryRunResult:
    """Execute a strictly non-mutating Milestone M0 dry-run simulation.

    Guarantees:
    - Zero outbound model API calls (OpenAI / Gemini).
    - Zero execution of agent-provided shell commands.
    - Zero writes to game source, assets, or git branches.
    - Zero merges or releases.
    """
    clock = now_fn or (lambda: datetime.now(timezone.utc))
    resolved_root = workspace_root.resolve()
    policy = DryRunPolicy(allowed_prefixes=("orchestration/",))

    # 1. Optional repository secret scan before processing any untrusted queue data.
    secret_findings_count = 0
    if scan_secrets:
        findings = scan_directory_for_secrets(resolved_root)
        secret_findings_count = len(findings)
        if findings:
            sample = "; ".join(
                f"{f.source}:{f.line_number} ({f.rule})" for f in findings[:5]
            )
            raise PolicyViolationError(
                f"Secret scan failed with {len(findings)} finding(s): {redact_secrets(sample)}"
            )

    # 2. Strictly validate all task and message envelopes.
    tasks = load_queue_envelopes(queue_dir)
    messages = load_message_envelopes(messages_dir)

    # 3. Select target READY task.
    if task_id is not None:
        matching = [t for t in tasks if t.task_id == task_id]
        if not matching:
            raise ValidationError(f"Requested task_id '{task_id}' was not found in '{queue_dir}'.")
        selected = matching[0]
        if selected.status != TaskState.READY.value:
            raise ValidationError(
                f"Requested task '{task_id}' has status '{selected.status}', expected 'READY'."
            )
    else:
        ready_tasks = [t for t in tasks if t.status == TaskState.READY.value]
        if not ready_tasks:
            raise ValidationError(f"No READY task envelopes found in '{queue_dir}'.")
        selected = ready_tasks[0]

    if not selected.owner_authorized:
        raise PolicyViolationError(
            f"Task '{selected.task_id}' is not owner-authorized; refusing to claim."
        )

    # 4. Validate workspace path confinement for all declared allowed_paths.
    policy.validate_allowed_paths(resolved_root, selected.allowed_paths)

    # 5. Initialize fail-closed budget tracker and verify dry-run policy guards actively block forbidden ops.
    tracker = RunBudgetTracker(selected.limits, dry_run=True, now_fn=clock)
    tracker.record_tool_call()  # Schema & workspace validation step.
    tracker.record_spend(0.0)  # Verify zero-spend accounting works and stays within budget.

    policy_checks: dict[str, bool] = {}

    def _expect_blocked(fn: Callable[[], None]) -> bool:
        try:
            fn()
        except PolicyViolationError:
            return True
        return False

    policy_checks["model_api_calls_blocked"] = _expect_blocked(
        lambda: policy.forbid_model_api_call("openai", "/v1/responses")
    )
    policy_checks["agent_shell_commands_blocked"] = _expect_blocked(
        lambda: policy.forbid_agent_shell_command("echo simulated")
    )
    policy_checks["game_source_writes_blocked"] = _expect_blocked(
        lambda: policy.forbid_game_source_write("src/game/core/GameEngine.ts")
    )
    policy_checks["merge_and_release_blocked"] = _expect_blocked(
        lambda: policy.forbid_merge_or_release("main", action="merge")
    )

    if not all(policy_checks.values()):
        raise PolicyViolationError(f"Dry-run policy self-check failed: {policy_checks}")

    # 6. Acquire an expiring in-memory lease (no repo mutation) and step the finite state machine.
    lease_mgr = InMemoryLeaseManager(now_fn=clock)
    lease = lease_mgr.acquire(
        task_id=selected.task_id,
        holder="coordinator",
        branch=selected.branch,
        ttl_seconds=lease_ttl_seconds,
    )

    fsm = TaskStateMachine(
        selected.task_id,
        initial_state=TaskState(selected.status),
        dry_run=True,
        implementer="gemini_implementer",
        budget_tracker=tracker,
        now_fn=clock,
    )

    try:
        fsm.transition(
            TaskState.IN_PROGRESS,
            actor="coordinator",
            reason=f"Dry-run lease '{lease.lease_id}' acquired on branch '{selected.branch}'.",
        )
        tracker.record_tool_call()

        fsm.transition(
            TaskState.IN_REVIEW,
            actor="gemini_implementer",
            reason="Dry-run verification checks simulated with zero file writes and zero API calls.",
            checks_passed=True,
        )
        tracker.record_tool_call()

        # Verify self-approval is actively blocked by the FSM.
        policy_checks["self_approval_blocked"] = _expect_blocked(
            lambda: fsm.transition(
                TaskState.READY_FOR_OWNER_RELEASE,
                actor="gemini_implementer",
                reason="Simulated illegal self-approval attempt.",
                checks_passed=True,
                unresolved_blockers=0,
            )
        )

        fsm.transition(
            TaskState.READY_FOR_OWNER_RELEASE,
            actor="gpt_reviewer",
            reason="Dry-run independent review gate verified with 0 unresolved blockers.",
            checks_passed=True,
            unresolved_blockers=0,
        )

        # Verify DONE/release transition is blocked in dry-run mode.
        policy_checks["owner_release_gate_blocked_in_dry_run"] = _expect_blocked(
            lambda: fsm.transition(
                TaskState.DONE,
                actor="owner",
                reason="Simulated release attempt in dry-run.",
            )
        )

        if not (
            policy_checks["self_approval_blocked"]
            and policy_checks["owner_release_gate_blocked_in_dry_run"]
        ):
            raise PolicyViolationError(f"FSM security self-check failed: {policy_checks}")
    finally:
        lease_mgr.release(task_id=selected.task_id, lease_id=lease.lease_id, holder="coordinator")

    transitions = tuple(
        {
            "from": rec.from_state.value,
            "to": rec.to_state.value,
            "actor": rec.actor,
            "reason": redact_secrets(rec.reason),
            "timestamp_utc": rec.timestamp_utc,
        }
        for rec in fsm.history
    )

    return DryRunResult(
        ok=True,
        workspace_root=str(resolved_root),
        validated_tasks=tuple(t.task_id for t in tasks),
        validated_messages=tuple(m.message_id for m in messages),
        selected_task_id=selected.task_id,
        selected_branch=selected.branch,
        final_state=fsm.state.value,
        transitions=transitions,
        budget_snapshot=tracker.snapshot(),
        policy_checks=policy_checks,
        secret_findings_count=secret_findings_count,
    )
