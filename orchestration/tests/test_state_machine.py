"""Unit tests for the explicit finite task state machine and policy guards."""

from __future__ import annotations

import unittest
from datetime import datetime, timezone

from orchestration.coordinator import (
    LimitExceededError,
    PolicyViolationError,
    RunBudgetTracker,
    RunLimits,
    StateTransitionError,
    TaskState,
    TaskStateMachine,
)


def _limits(*, max_handoffs: int = 6) -> RunLimits:
    return RunLimits.from_mapping(
        {
            "max_wall_seconds": 300,
            "max_handoffs": max_handoffs,
            "max_retries": 2,
            "max_tool_calls": 20,
            "max_changed_files": 0,
            "max_budget_usd": 0.0,
        }
    )


class TestTaskStateMachine(unittest.TestCase):
    def test_full_valid_lifecycle_and_owner_release_when_not_dry_run(self) -> None:
        clock = lambda: datetime(2026, 12, 24, 0, 15, 0, tzinfo=timezone.utc)
        tracker = RunBudgetTracker(_limits(max_handoffs=6), dry_run=False, now_fn=clock)
        fsm = TaskStateMachine("T-002", dry_run=False, budget_tracker=tracker, now_fn=clock)

        fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Claimed task")
        fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Tests pass", checks_passed=True)
        fsm.transition(TaskState.CHANGES_REQUESTED, actor="gpt_reviewer", reason="1 HIGH finding")
        fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Returned for fix")
        fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Fixed finding", checks_passed=True)
        fsm.transition(
            TaskState.READY_FOR_OWNER_RELEASE,
            actor="gpt_reviewer",
            reason="Clean re-review",
            checks_passed=True,
            unresolved_blockers=0,
        )
        fsm.transition(TaskState.DONE, actor="owner", reason="Owner approved release")

        self.assertEqual(fsm.state, TaskState.DONE)
        self.assertEqual(len(fsm.history), 7)
        self.assertEqual(tracker.handoffs, 6)

        # DONE is terminal.
        with self.assertRaises(StateTransitionError):
            fsm.transition(TaskState.READY, actor="owner", reason="Cannot reopen DONE")

    def test_illegal_state_transitions_rejected(self) -> None:
        fsm = TaskStateMachine("T-002", dry_run=True)

        with self.assertRaises(StateTransitionError):
            fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Skip work", checks_passed=True)

        with self.assertRaises(StateTransitionError):
            fsm.transition(TaskState.READY, actor="coordinator", reason="Self-transition")

        fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Claimed")

        # Cannot enter review without checks_passed=True.
        with self.assertRaises(StateTransitionError):
            fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Unverified", checks_passed=False)

        # Cannot skip review directly to READY_FOR_OWNER_RELEASE.
        with self.assertRaises(StateTransitionError):
            fsm.transition(
                TaskState.READY_FOR_OWNER_RELEASE,
                actor="gpt_reviewer",
                reason="Skip review",
                checks_passed=True,
                unresolved_blockers=0,
            )

    def test_self_approval_and_non_owner_release_blocked(self) -> None:
        fsm = TaskStateMachine("T-002", dry_run=False, implementer="gemini_implementer")
        fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Claimed")
        fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Ready", checks_passed=True)

        # Implementer cannot approve own work.
        with self.assertRaises(PolicyViolationError):
            fsm.transition(
                TaskState.READY_FOR_OWNER_RELEASE,
                actor="gemini_implementer",
                reason="Self-approve",
                checks_passed=True,
                unresolved_blockers=0,
            )

        # Coordinator cannot bypass independent GPT review.
        with self.assertRaises(PolicyViolationError):
            fsm.transition(
                TaskState.READY_FOR_OWNER_RELEASE,
                actor="coordinator",
                reason="Skip GPT review",
                checks_passed=True,
                unresolved_blockers=0,
            )

        # Unresolved blockers must block READY_FOR_OWNER_RELEASE.
        with self.assertRaises(StateTransitionError):
            fsm.transition(
                TaskState.READY_FOR_OWNER_RELEASE,
                actor="gpt_reviewer",
                reason="Still has blocker",
                checks_passed=True,
                unresolved_blockers=1,
            )

        fsm.transition(
            TaskState.READY_FOR_OWNER_RELEASE,
            actor="gpt_reviewer",
            reason="0 blockers",
            checks_passed=True,
            unresolved_blockers=0,
        )

        # Non-owner roles cannot transition to DONE.
        for bad_actor in ("coordinator", "gemini_implementer", "gpt_reviewer"):
            with self.assertRaises(PolicyViolationError):
                fsm.transition(TaskState.DONE, actor=bad_actor, reason="Unauthorized release")

    def test_dry_run_forbids_done_even_for_owner(self) -> None:
        fsm = TaskStateMachine("T-002", dry_run=True)
        fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Claimed")
        fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Checked", checks_passed=True)
        fsm.transition(
            TaskState.READY_FOR_OWNER_RELEASE,
            actor="gpt_reviewer",
            reason="Reviewed",
            checks_passed=True,
            unresolved_blockers=0,
        )
        with self.assertRaises(PolicyViolationError):
            fsm.transition(TaskState.DONE, actor="owner", reason="Release in dry-run")

    def test_finite_handoff_limit_prevents_infinite_review_loop(self) -> None:
        tracker = RunBudgetTracker(_limits(max_handoffs=3), dry_run=True)
        fsm = TaskStateMachine("T-002", dry_run=True, budget_tracker=tracker)

        fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Handoff 1")
        fsm.transition(TaskState.IN_REVIEW, actor="gemini_implementer", reason="Handoff 2", checks_passed=True)
        fsm.transition(TaskState.CHANGES_REQUESTED, actor="gpt_reviewer", reason="Handoff 3")

        with self.assertRaises(LimitExceededError):
            fsm.transition(TaskState.IN_PROGRESS, actor="coordinator", reason="Handoff 4 exceeds limit")


if __name__ == "__main__":
    unittest.main()
