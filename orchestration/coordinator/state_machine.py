"""Explicit finite task state machine with role guards, self-approval prevention, and audit trail."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum
from typing import Callable

from .errors import PolicyViolationError, StateTransitionError, ValidationError
from .limits import RunBudgetTracker
from .schemas import VALID_ACTORS


class TaskState(str, Enum):
    """Finite states for a task managed by the two-agent coordinator."""

    READY = "READY"
    IN_PROGRESS = "IN_PROGRESS"
    IN_REVIEW = "IN_REVIEW"
    CHANGES_REQUESTED = "CHANGES_REQUESTED"
    READY_FOR_OWNER_RELEASE = "READY_FOR_OWNER_RELEASE"
    BLOCKED = "BLOCKED"
    FAILED = "FAILED"
    DONE = "DONE"


# Explicit finite transition table: (from_state, to_state) -> allowed actor roles.
ALLOWED_TRANSITIONS: dict[tuple[TaskState, TaskState], frozenset[str]] = {
    (TaskState.READY, TaskState.IN_PROGRESS): frozenset({"coordinator"}),
    (TaskState.READY, TaskState.BLOCKED): frozenset({"coordinator", "owner"}),
    (TaskState.IN_PROGRESS, TaskState.IN_REVIEW): frozenset({"coordinator", "gemini_implementer"}),
    (TaskState.IN_PROGRESS, TaskState.BLOCKED): frozenset({"coordinator", "gemini_implementer", "owner"}),
    (TaskState.IN_PROGRESS, TaskState.FAILED): frozenset({"coordinator", "owner"}),
    (TaskState.IN_REVIEW, TaskState.READY_FOR_OWNER_RELEASE): frozenset({"gpt_reviewer"}),
    (TaskState.IN_REVIEW, TaskState.CHANGES_REQUESTED): frozenset({"gpt_reviewer", "owner"}),
    (TaskState.IN_REVIEW, TaskState.BLOCKED): frozenset({"coordinator", "gpt_reviewer", "owner"}),
    (TaskState.CHANGES_REQUESTED, TaskState.IN_PROGRESS): frozenset({"coordinator"}),
    (TaskState.CHANGES_REQUESTED, TaskState.BLOCKED): frozenset({"coordinator", "owner"}),
    (TaskState.CHANGES_REQUESTED, TaskState.FAILED): frozenset({"coordinator", "owner"}),
    (TaskState.READY_FOR_OWNER_RELEASE, TaskState.DONE): frozenset({"owner"}),
    (TaskState.READY_FOR_OWNER_RELEASE, TaskState.CHANGES_REQUESTED): frozenset({"owner"}),
    (TaskState.READY_FOR_OWNER_RELEASE, TaskState.BLOCKED): frozenset({"coordinator", "owner"}),
    (TaskState.BLOCKED, TaskState.READY): frozenset({"coordinator", "owner"}),
    (TaskState.BLOCKED, TaskState.FAILED): frozenset({"coordinator", "owner"}),
    (TaskState.FAILED, TaskState.READY): frozenset({"owner"}),
}


@dataclass(frozen=True)
class TransitionRecord:
    """Immutable audit log entry for a single state transition."""

    from_state: TaskState
    to_state: TaskState
    actor: str
    reason: str
    timestamp_utc: str


class TaskStateMachine:
    """Enforces legal task transitions, independent review, and owner-only release."""

    def __init__(
        self,
        task_id: str,
        initial_state: TaskState | str = TaskState.READY,
        *,
        dry_run: bool = True,
        implementer: str = "gemini_implementer",
        budget_tracker: RunBudgetTracker | None = None,
        now_fn: Callable[[], datetime] | None = None,
    ) -> None:
        self.task_id = task_id
        self.state = initial_state if isinstance(initial_state, TaskState) else TaskState(initial_state)
        self.dry_run = dry_run
        self.implementer = implementer
        self.budget_tracker = budget_tracker
        self._now_fn = now_fn or (lambda: datetime.now(timezone.utc))
        self._history: list[TransitionRecord] = []

    @property
    def history(self) -> tuple[TransitionRecord, ...]:
        return tuple(self._history)

    def transition(
        self,
        to_state: TaskState | str,
        *,
        actor: str,
        reason: str,
        checks_passed: bool = False,
        unresolved_blockers: int | None = None,
    ) -> TransitionRecord:
        """Advance task state only if the transition, actor, and policy invariants are valid."""
        target = to_state if isinstance(to_state, TaskState) else TaskState(to_state)

        if actor not in VALID_ACTORS:
            raise ValidationError(f"Unknown actor role: {actor!r}.")
        if not isinstance(reason, str) or not reason.strip():
            raise ValidationError("Transition reason must be a non-empty string.")

        if self.state == TaskState.DONE:
            raise StateTransitionError("Task is already in terminal state DONE.")

        if self.state == target:
            raise StateTransitionError(f"No-op self-transition {self.state.value} -> {target.value} is illegal.")

        # Explicit policy checks before generic transition lookup so security violations are clear.
        if target == TaskState.DONE:
            if self.dry_run:
                raise PolicyViolationError(
                    "Dry-run mode forbids transitioning a task to DONE (merge/release blocked)."
                )
            if actor != "owner":
                raise PolicyViolationError(
                    f"Only 'owner' may approve release transition to DONE (attempted by '{actor}')."
                )

        if self.state == TaskState.IN_REVIEW and target == TaskState.READY_FOR_OWNER_RELEASE:
            if actor == self.implementer:
                raise PolicyViolationError(
                    f"Self-approval is forbidden: implementer '{actor}' cannot approve its own review."
                )

        allowed_actors = ALLOWED_TRANSITIONS.get((self.state, target))
        if allowed_actors is None:
            raise StateTransitionError(
                f"Illegal state transition for {self.task_id}: {self.state.value} -> {target.value}."
            )
        if actor not in allowed_actors:
            raise PolicyViolationError(
                f"Actor '{actor}' is not authorized for transition "
                f"{self.state.value} -> {target.value} (allowed: {sorted(allowed_actors)})."
            )

        if self.state == TaskState.IN_PROGRESS and target == TaskState.IN_REVIEW:
            if not checks_passed:
                raise StateTransitionError(
                    "Cannot move task IN_PROGRESS -> IN_REVIEW unless required checks_passed is True."
                )

        if self.state == TaskState.IN_REVIEW and target == TaskState.READY_FOR_OWNER_RELEASE:
            if not checks_passed:
                raise StateTransitionError(
                    "Cannot move task to READY_FOR_OWNER_RELEASE without checks_passed=True."
                )
            if unresolved_blockers is None or unresolved_blockers != 0:
                raise StateTransitionError(
                    "Cannot move task to READY_FOR_OWNER_RELEASE with unresolved blockers."
                )

        # Track bounded handoffs when moving work between agents.
        if self.budget_tracker is not None:
            if (self.state, target) in {
                (TaskState.READY, TaskState.IN_PROGRESS),
                (TaskState.IN_PROGRESS, TaskState.IN_REVIEW),
                (TaskState.IN_REVIEW, TaskState.CHANGES_REQUESTED),
                (TaskState.CHANGES_REQUESTED, TaskState.IN_PROGRESS),
                (TaskState.IN_REVIEW, TaskState.READY_FOR_OWNER_RELEASE),
            }:
                self.budget_tracker.record_handoff()
            else:
                self.budget_tracker.check_wall_time()

        record = TransitionRecord(
            from_state=self.state,
            to_state=target,
            actor=actor,
            reason=reason.strip(),
            timestamp_utc=self._now_fn().astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        )
        self.state = target
        self._history.append(record)
        return record
