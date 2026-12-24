"""Security guards, secret scanning/redaction, branch protection, and dry-run policy."""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Sequence

from .errors import PolicyViolationError

REDACTED_PLACEHOLDER = "[REDACTED_SECRET]"

# Patterns targeting common raw credentials/tokens that must never appear in envelopes,
# logs, reports, or repository source files.
_SECRET_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("openai_api_key", re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b")),
    ("github_pat", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b")),
    ("github_fine_grained_pat", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
    ("google_api_key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("aws_access_key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    (
        "private_key_block",
        re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    ),
    (
        "env_secret_assignment",
        re.compile(
            r"(?im)\b(?:OPENAI_API_KEY|GEMINI_API_KEY|GH_TOKEN|GITHUB_TOKEN)\s*=\s*['\"]?"
            r"(?!<|\$\{|your[_-]|changeme|placeholder|example|REDACTED)[A-Za-z0-9_./+:-]{12,}['\"]?"
        ),
    ),
)

_PROTECTED_BRANCHES = frozenset({"main", "master", "HEAD"})
_AGENT_BRANCH_RE = re.compile(r"^agent/[A-Za-z0-9._-]+$")

# Default directories skipped during local repo secret scans.
_DEFAULT_SKIP_DIRS = frozenset({".git", "node_modules", "__pycache__", ".venv", "dist"})


@dataclass(frozen=True)
class SecretFinding:
    """Represents a detected potential secret match without exposing the raw value."""

    source: str
    line_number: int
    rule: str
    redacted_excerpt: str


def redact_secrets(text: str) -> str:
    """Replace any detected secret patterns in text with a safe redaction marker."""
    redacted = text
    for _, pattern in _SECRET_PATTERNS:
        redacted = pattern.sub(REDACTED_PLACEHOLDER, redacted)
    return redacted


def detect_secrets_in_text(text: str, *, source: str = "<memory>") -> list[SecretFinding]:
    """Scan text line-by-line for raw secrets and return redacted findings."""
    findings: list[SecretFinding] = []
    for line_idx, line in enumerate(text.splitlines(), start=1):
        for rule_name, pattern in _SECRET_PATTERNS:
            if pattern.search(line):
                excerpt = redact_secrets(line).strip()
                if len(excerpt) > 120:
                    excerpt = excerpt[:117] + "..."
                findings.append(
                    SecretFinding(
                        source=source,
                        line_number=line_idx,
                        rule=rule_name,
                        redacted_excerpt=excerpt,
                    )
                )
    return findings


def scan_directory_for_secrets(
    root: Path,
    *,
    skip_dirs: frozenset[str] = _DEFAULT_SKIP_DIRS,
    max_file_bytes: int = 1_048_576,
) -> list[SecretFinding]:
    """Scan UTF-8 text files under root for accidental credentials."""
    resolved_root = root.resolve()
    findings: list[SecretFinding] = []

    for dirpath, dirnames, filenames in os.walk(resolved_root):
        dirnames[:] = sorted(d for d in dirnames if d not in skip_dirs)
        for filename in sorted(filenames):
            file_path = Path(dirpath) / filename
            if file_path.is_symlink():
                continue
            try:
                if file_path.stat().st_size > max_file_bytes:
                    continue
                raw = file_path.read_bytes()
            except OSError:
                continue
            if b"\x00" in raw:
                continue  # Binary file
            text = raw.decode("utf-8", errors="replace")
            rel_path = file_path.relative_to(resolved_root).as_posix()
            findings.extend(detect_secrets_in_text(text, source=rel_path))

    return findings


def assert_safe_feature_branch(branch: str) -> str:
    """Enforce that autonomous tasks only target isolated agent/* branches, never main."""
    if not isinstance(branch, str) or not branch.strip():
        raise PolicyViolationError("Branch name must be a non-empty string.")
    if branch in _PROTECTED_BRANCHES:
        raise PolicyViolationError(f"Direct work on protected branch '{branch}' is forbidden.")
    if ".." in branch or branch.endswith("/") or branch.endswith(".lock"):
        raise PolicyViolationError(f"Unsafe git branch reference: '{branch}'.")
    if not _AGENT_BRANCH_RE.match(branch):
        raise PolicyViolationError(
            f"Branch '{branch}' must follow the isolated 'agent/<short-task-name>' convention."
        )
    return branch


def assert_within_workspace(workspace_root: Path, candidate_path: str | Path) -> Path:
    """Resolve candidate_path under workspace_root and fail closed on path traversal."""
    root_resolved = workspace_root.resolve()
    raw = Path(candidate_path)
    if raw.is_absolute():
        raise PolicyViolationError(f"Absolute path outside relative workspace policy: '{candidate_path}'.")
    if ".." in raw.parts:
        raise PolicyViolationError(f"Path traversal ('..') is forbidden: '{candidate_path}'.")
    resolved = (root_resolved / raw).resolve()
    try:
        resolved.relative_to(root_resolved)
    except ValueError as exc:
        raise PolicyViolationError(
            f"Path '{candidate_path}' escapes workspace root '{root_resolved}'."
        ) from exc
    return resolved


class DryRunPolicy:
    """Fail-closed policy guard enforced during Milestone M0 dry-run execution."""

    def __init__(self, *, allowed_prefixes: Sequence[str] = ("orchestration/",)) -> None:
        self.allowed_prefixes = tuple(allowed_prefixes)

    def forbid_model_api_call(self, provider: str, endpoint: str) -> None:
        raise PolicyViolationError(
            f"Dry-run mode forbids outbound model API calls (attempted {provider}:{endpoint})."
        )

    def forbid_agent_shell_command(self, command: str) -> None:
        raise PolicyViolationError(
            "Dry-run mode forbids executing agent-provided shell commands "
            f"(blocked: {redact_secrets(command)[:80]})."
        )

    def forbid_game_source_write(self, relative_path: str) -> None:
        normalized = relative_path.replace("\\", "/").lstrip("./")
        if not any(normalized.startswith(prefix) for prefix in self.allowed_prefixes):
            raise PolicyViolationError(
                f"Dry-run mode forbids modifying paths outside {self.allowed_prefixes}: '{relative_path}'."
            )
        raise PolicyViolationError(
            f"Dry-run mode is strictly non-mutating and forbids writing '{relative_path}'."
        )

    def forbid_merge_or_release(self, target_branch: str, action: str = "merge") -> None:
        raise PolicyViolationError(
            f"Dry-run mode forbids '{action}' on '{target_branch}'; owner approval is required for release."
        )

    def validate_allowed_paths(self, workspace_root: Path, paths: Iterable[str]) -> list[str]:
        validated: list[str] = []
        for path in paths:
            assert_within_workspace(workspace_root, path)
            normalized = path.replace("\\", "/").lstrip("./")
            validated.append(normalized)
        return validated
