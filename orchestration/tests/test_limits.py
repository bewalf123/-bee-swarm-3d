"""Unit tests for fail-closed run limits and budget tracking."""

from __future__ import annotations

import math
import unittest
from datetime import datetime, timedelta, timezone

from orchestration.coordinator import (
    LimitExceededError,
    PolicyViolationError,
    RunBudgetTracker,
    RunLimits,
    ValidationError,
)


def _valid_limits_dict() -> dict:
    return {
        "max_wall_seconds": 120,
        "max_handoffs": 2,
        "max_retries": 1,
        "max_tool_calls": 3,
        "max_changed_files": 2,
        "max_budget_usd": 0.50,
    }


class TestRunLimits(unittest.TestCase):
    def test_absent_or_partial_limits_fail_closed(self) -> None:
        with self.assertRaises(ValidationError):
            RunLimits.from_mapping(None)
        with self.assertRaises(ValidationError):
            RunLimits.from_mapping({})

        for key in _valid_limits_dict():
            partial = _valid_limits_dict()
            del partial[key]
            with self.assertRaises(ValidationError):
                RunLimits.from_mapping(partial)

        with self.assertRaises(LimitExceededError):
            RunBudgetTracker(None)

    def test_invalid_limit_values_fail_closed(self) -> None:
        bad_cases = [
            ("max_wall_seconds", 0),
            ("max_wall_seconds", -5),
            ("max_wall_seconds", math.nan),
            ("max_wall_seconds", math.inf),
            ("max_wall_seconds", True),
            ("max_handoffs", 0),
            ("max_handoffs", True),
            ("max_retries", -1),
            ("max_tool_calls", 0),
            ("max_changed_files", -1),
            ("max_budget_usd", -0.01),
            ("max_budget_usd", math.inf),
        ]
        for key, bad_val in bad_cases:
            cfg = _valid_limits_dict()
            cfg[key] = bad_val
            with self.assertRaises(ValidationError, msg=f"Failed to reject {key}={bad_val!r}"):
                RunLimits.from_mapping(cfg)

    def test_wall_time_handoff_retry_tool_file_and_budget_enforcement(self) -> None:
        now = [datetime(2026, 12, 24, 0, 15, 0, tzinfo=timezone.utc)]
        limits = RunLimits.from_mapping(_valid_limits_dict())
        tracker = RunBudgetTracker(limits, dry_run=False, now_fn=lambda: now[0])

        # Handoffs: max 2
        self.assertEqual(tracker.record_handoff(), 1)
        self.assertEqual(tracker.record_handoff(), 2)
        with self.assertRaises(LimitExceededError):
            tracker.record_handoff()

        # Retries: max 1
        self.assertEqual(tracker.record_retry(), 1)
        with self.assertRaises(LimitExceededError):
            tracker.record_retry()

        # Tool calls: max 3
        self.assertEqual(tracker.record_tool_call(2), 2)
        self.assertEqual(tracker.record_tool_call(1), 3)
        with self.assertRaises(LimitExceededError):
            tracker.record_tool_call(1)

        # Changed files: max 2 (same file twice counts once)
        self.assertEqual(tracker.record_changed_file("orchestration/a.py"), 1)
        self.assertEqual(tracker.record_changed_file("orchestration/a.py"), 1)
        self.assertEqual(tracker.record_changed_file("orchestration/b.py"), 2)
        with self.assertRaises(LimitExceededError):
            tracker.record_changed_file("orchestration/c.py")

        # Budget USD: max 0.50
        self.assertAlmostEqual(tracker.record_spend(0.30), 0.30)
        self.assertAlmostEqual(tracker.record_spend(0.20), 0.50)
        with self.assertRaises(LimitExceededError):
            tracker.record_spend(0.01)

        # Wall time: max 120s
        now[0] += timedelta(seconds=121)
        with self.assertRaises(LimitExceededError):
            tracker.check_wall_time()

    def test_dry_run_forbids_any_file_write_or_positive_spend(self) -> None:
        limits = RunLimits.from_mapping(_valid_limits_dict())
        tracker = RunBudgetTracker(limits, dry_run=True)

        self.assertEqual(tracker.record_spend(0.0), 0.0)
        with self.assertRaises(PolicyViolationError):
            tracker.record_spend(0.001)
        with self.assertRaises(PolicyViolationError):
            tracker.record_changed_file("orchestration/anything.py")


if __name__ == "__main__":
    unittest.main()
