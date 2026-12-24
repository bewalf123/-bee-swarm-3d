"""Domain exceptions for the orchestration dry-run coordinator."""

from __future__ import annotations


class OrchestrationError(Exception):
    """Base exception for all orchestration failures."""


class ValidationError(OrchestrationError):
    """Raised when an envelope, schema field, or limit configuration is invalid."""


class StateTransitionError(OrchestrationError):
    """Raised when a task state transition is illegal or violates role rules."""


class LeaseError(OrchestrationError):
    """Raised when a task lease cannot be acquired, renewed, validated, or released."""


class LimitExceededError(OrchestrationError):
    """Raised when any configured run limit or budget is missing or exceeded."""


class PolicyViolationError(OrchestrationError):
    """Raised when a security, branch, workspace, or dry-run policy is violated."""
