"""Fail-closed run limits and budget tracker for bounded coordinator runs."""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Mapping

from .errors import LimitExceededError, PolicyViolationError, ValidationError

_REQUIRED_LIMIT_KEYS = frozenset(
    {
        "max_wall_seconds",
        "max_handoffs",
        "max_retries",
        "max_tool_calls",
        "max_changed_files",
        "max_budget_usd",
    }
)

MAX_ALLOWED_WALL_SECONDS = 86_400.0
MAX_ALLOWED_HANDOFFS = 50
MAX_ALLOWED_RETRIES = 20
MAX_ALLOWED_TOOL_CALLS = 500
MAX_ALLOWED_CHANGED_FILES = 500
MAX_ALLOWED_BUDGET_USD = 100.0


def _is_strict_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_strict_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


@dataclass(frozen=True)
class RunLimits:
    """Explicit, mandatory bounds for a single bounded coordinator task run."""

    max_wall_seconds: float
    max_handoffs: int
    max_retries: int
    max_tool_calls: int
    max_changed_files: int
    max_budget_usd: float

    @classmethod
    def from_mapping(cls, raw: Any) -> "RunLimits":
        """Parse and validate limits, failing closed if any limit is missing or out of bounds."""
        if not isinstance(raw, Mapping):
            raise ValidationError("Run limits must be a JSON object and cannot be omitted.")

        keys = set(raw.keys())
        missing = sorted(_REQUIRED_LIMIT_KEYS - keys)
        if missing:
            raise ValidationError(f"Missing required run limit(s): {', '.join(missing)}.")
        extra = sorted(keys - _REQUIRED_LIMIT_KEYS)
        if extra:
            raise ValidationError(f"Unknown run limit field(s): {', '.join(extra)}.")

        wall = raw["max_wall_seconds"]
        if not _is_strict_number(wall) or wall <= 0 or wall > MAX_ALLOWED_WALL_SECONDS:
            raise ValidationError(
                f"max_wall_seconds must be a finite number in (0, {MAX_ALLOWED_WALL_SECONDS}]."
            )

        handoffs = raw["max_handoffs"]
        if not _is_strict_int(handoffs) or handoffs < 1 or handoffs > MAX_ALLOWED_HANDOFFS:
            raise ValidationError(
                f"max_handoffs must be an integer in [1, {MAX_ALLOWED_HANDOFFS}]."
            )

        retries = raw["max_retries"]
        if not _is_strict_int(retries) or retries < 0 or retries > MAX_ALLOWED_RETRIES:
            raise ValidationError(
                f"max_retries must be an integer in [0, {MAX_ALLOWED_RETRIES}]."
            )

        tool_calls = raw["max_tool_calls"]
        if not _is_strict_int(tool_calls) or tool_calls < 1 or tool_calls > MAX_ALLOWED_TOOL_CALLS:
            raise ValidationError(
                f"max_tool_calls must be an integer in [1, {MAX_ALLOWED_TOOL_CALLS}]."
            )

        changed_files = raw["max_changed_files"]
        if (
            not _is_strict_int(changed_files)
            or changed_files < 0
            or changed_files > MAX_ALLOWED_CHANGED_FILES
        ):
            raise ValidationError(
                f"max_changed_files must be an integer in [0, {MAX_ALLOWED_CHANGED_FILES}]."
            )

        budget = raw["max_budget_usd"]
        if not _is_strict_number(budget) or budget < 0 or budget > MAX_ALLOWED_BUDGET_USD:
            raise ValidationError(
                f"max_budget_usd must be a finite number in [0, {MAX_ALLOWED_BUDGET_USD}]."
            )

        return cls(
            max_wall_seconds=float(wall),
            max_handoffs=handoffs,
            max_retries=retries,
            max_tool_calls=tool_calls,
            max_changed_files=changed_files,
            max_budget_usd=float(budget),
        )

    def to_dict(self) -> dict[str, int | float]:
        return {
            "max_wall_seconds": self.max_wall_seconds,
            "max_handoffs": self.max_handoffs,
            "max_retries": self.max_retries,
            "max_tool_calls": self.max_tool_calls,
            "max_changed_files": self.max_changed_files,
            "max_budget_usd": self.max_budget_usd,
        }


class RunBudgetTracker:
    """Enforces RunLimits fail-closed across wall time, handoffs, retries, tools, files, and spend."""

    def __init__(
        self,
        limits: RunLimits | None,
        *,
        dry_run: bool = True,
        now_fn: Callable[[], datetime] | None = None,
    ) -> None:
        if limits is None or not isinstance(limits, RunLimits):
            raise LimitExceededError("RunLimits are mandatory; refusing to execute without limits.")
        self.limits = limits
        self.dry_run = dry_run
        self._now_fn = now_fn or (lambda: datetime.now(timezone.utc))
        self.started_at = self._now_fn()
        self.handoffs = 0
        self.retries = 0
        self.tool_calls = 0
        self.changed_files: set[str] = set()
        self.spent_usd = 0.0

    def elapsed_seconds(self) -> float:
        delta = (self._now_fn() - self.started_at).total_seconds()
        return max(0.0, delta)

    def check_wall_time(self) -> float:
        elapsed = self.elapsed_seconds()
        if elapsed > self.limits.max_wall_seconds:
            raise LimitExceededError(
                f"Wall-time limit exceeded: {elapsed:.2f}s > {self.limits.max_wall_seconds:.2f}s."
            )
        return elapsed

    def record_handoff(self) -> int:
        self.check_wall_time()
        next_val = self.handoffs + 1
        if next_val > self.limits.max_handoffs:
            raise LimitExceededError(
                f"Handoff limit exceeded: {next_val} > {self.limits.max_handoffs}."
            )
        self.handoffs = next_val
        return self.handoffs

    def record_retry(self) -> int:
        self.check_wall_time()
        next_val = self.retries + 1
        if next_val > self.limits.max_retries:
            raise LimitExceededError(
                f"Retry limit exceeded: {next_val} > {self.limits.max_retries}."
            )
        self.retries = next_val
        return self.retries

    def record_tool_call(self, count: int = 1) -> int:
        self.check_wall_time()
        if not _is_strict_int(count) or count < 1:
            raise ValidationError("Tool call increment must be a positive integer.")
        next_val = self.tool_calls + count
        if next_val > self.limits.max_tool_calls:
            raise LimitExceededError(
                f"Tool-call limit exceeded: {next_val} > {self.limits.max_tool_calls}."
            )
        self.tool_calls = next_val
        return self.tool_calls

    def record_changed_file(self, relative_path: str) -> int:
        self.check_wall_time()
        if self.dry_run:
            raise PolicyViolationError(
                f"Dry-run mode forbids file modifications (attempted '{relative_path}')."
            )
        candidate = self.changed_files | {relative_path}
        if len(candidate) > self.limits.max_changed_files:
            raise LimitExceededError(
                f"Changed-file limit exceeded: {len(candidate)} > {self.limits.max_changed_files}."
            )
        self.changed_files = candidate
        return len(self.changed_files)

    def record_spend(self, amount_usd: float) -> float:
        self.check_wall_time()
        if not _is_strict_number(amount_usd) or amount_usd < 0:
            raise ValidationError("Spend amount must be a non-negative finite number.")
        if self.dry_run and amount_usd > 0:
            raise PolicyViolationError(
                f"Dry-run mode forbids billable API spend (attempted ${amount_usd:.4f})."
            )
        next_total = self.spent_usd + float(amount_usd)
        if next_total > self.limits.max_budget_usd + 1e-9:
            raise LimitExceededError(
                f"Budget limit exceeded: ${next_total:.4f} > ${self.limits.max_budget_usd:.4f}."
            )
        self.spent_usd = next_total
        return self.spent_usd

    def snapshot(self) -> dict[str, Any]:
        return {
            "dry_run": self.dry_run,
            "elapsed_seconds": round(self.elapsed_seconds(), 4),
            "handoffs": self.handoffs,
            "retries": self.retries,
            "tool_calls": self.tool_calls,
            "changed_files": len(self.changed_files),
            "spent_usd": round(self.spent_usd, 6),
            "limits": self.limits.to_dict(),
        }
