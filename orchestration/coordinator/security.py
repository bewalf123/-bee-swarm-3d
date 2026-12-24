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
            r"(?!<|\$\{|MY[_-]|your[_-]|changeme|placeholder|example|REDACTED)[A-Za-z0-9_./+:-]{12,}['\"]?"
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


@dataclass(frozen=True)
class SkippedFile:
    """Represents a file that could not be scanned, causing the scan to be incomplete."""

    source: str
    reason: str
    size_bytes: int | None = None


@dataclass(frozen=True)
class SecretScanReport:
    """Structured result of a directory secret scan; ok is True only when complete and clean."""

    findings: tuple[SecretFinding, ...]
    scanned_files: int
    skipped_files: tuple[SkippedFile, ...]
    complete: bool

    @property
    def ok(self) -> bool:
        return self.complete and len(self.findings) == 0


def redact_secrets(text: str) -> str:
    """Replace any detected secret patterns in text with a safe redaction marker."""
    redacted = text
    for _, pattern in _SECRET_PATTERNS:
        redacted = pattern.sub(REDACTED_PLACEHOLDER, redacted)
    return redacted


def _scan_line_segment(
    segment: str,
    *,
    source: str,
    line_number: int,
    seen_rules: set[str],
    findings: list[SecretFinding],
) -> None:
    for rule_name, pattern in _SECRET_PATTERNS:
        if rule_name in seen_rules:
            continue
        match = pattern.search(segment)
        if match:
            seen_rules.add(rule_name)
            start = max(0, match.start() - 32)
            end = min(len(segment), match.end() + 32)
            excerpt = redact_secrets(segment[start:end]).strip()
            if len(excerpt) > 120:
                excerpt = excerpt[:117] + "..."
            findings.append(
                SecretFinding(
                    source=source,
                    line_number=line_number,
                    rule=rule_name,
                    redacted_excerpt=excerpt,
                )
            )


def detect_secrets_in_text(text: str, *, source: str = "<memory>") -> list[SecretFinding]:
    """Scan text line-by-line for raw secrets and return redacted findings."""
    findings: list[SecretFinding] = []
    for line_idx, line in enumerate(text.splitlines(), start=1):
        seen_rules: set[str] = set()
        _scan_line_segment(
            line,
            source=source,
            line_number=line_idx,
            seen_rules=seen_rules,
            findings=findings,
        )
    return findings


def _scan_text_file_chunked(
    file_path: Path,
    *,
    rel_path: str,
    chunk_bytes: int = 65_536,
    overlap_chars: int = 256,
) -> tuple[bool, list[SecretFinding]]:
    """Stream-scan a file in bounded chunks. Returns (is_text, findings)."""
    import codecs

    findings: list[SecretFinding] = []
    with file_path.open("rb") as handle:
        header = handle.read(min(8192, chunk_bytes))
        if b"\x00" in header:
            return False, findings
        handle.seek(0)

        decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
        line_number = 1
        carry = ""
        current_line_seen_rules: set[str] = set()

        while True:
            raw_chunk = handle.read(chunk_bytes)
            if not raw_chunk:
                break
            text_chunk = decoder.decode(raw_chunk, final=False)
            buf = carry + text_chunk
            lines = buf.split("\n")

            for complete_line in lines[:-1]:
                _scan_line_segment(
                    complete_line,
                    source=rel_path,
                    line_number=line_number,
                    seen_rules=current_line_seen_rules,
                    findings=findings,
                )
                line_number += 1
                current_line_seen_rules = set()

            tail = lines[-1]
            if len(tail) > chunk_bytes:
                _scan_line_segment(
                    tail,
                    source=rel_path,
                    line_number=line_number,
                    seen_rules=current_line_seen_rules,
                    findings=findings,
                )
                carry = tail[-overlap_chars:]
            else:
                carry = tail

        final_text = carry + decoder.decode(b"", final=True)
        if final_text:
            for last_line in final_text.split("\n"):
                _scan_line_segment(
                    last_line,
                    source=rel_path,
                    line_number=line_number,
                    seen_rules=current_line_seen_rules,
                    findings=findings,
                )
                line_number += 1
                current_line_seen_rules = set()

    return True, findings


def scan_directory_for_secrets(
    root: Path,
    *,
    skip_dirs: frozenset[str] = _DEFAULT_SKIP_DIRS,
    max_file_bytes: int = 50 * 1024 * 1024,
    chunk_bytes: int = 65_536,
) -> SecretScanReport:
    """Scan UTF-8 text files under root in bounded chunks, never silently skipping files.

    Text files larger than 1 MB (up to max_file_bytes, default 50 MiB) are scanned in
    bounded 64 KB chunks so memory stays small without missing secrets. Any file that
    exceeds max_file_bytes or cannot be read is recorded in skipped_files and marks the
    report incomplete (complete=False, ok=False).
    """
    resolved_root = root.resolve()
    findings: list[SecretFinding] = []
    skipped_files: list[SkippedFile] = []
    scanned_files = 0

    for dirpath, dirnames, filenames in os.walk(resolved_root):
        dirnames[:] = sorted(d for d in dirnames if d not in skip_dirs)
        for filename in sorted(filenames):
            file_path = Path(dirpath) / filename
            if file_path.is_symlink():
                continue
            rel_path = file_path.relative_to(resolved_root).as_posix()
            try:
                size = file_path.stat().st_size
            except OSError as exc:
                skipped_files.append(
                    SkippedFile(source=rel_path, reason=f"stat_failed: {exc}", size_bytes=None)
                )
                continue

            if size > max_file_bytes:
                skipped_files.append(
                    SkippedFile(
                        source=rel_path,
                        reason=f"exceeds_max_file_bytes ({size} > {max_file_bytes})",
                        size_bytes=size,
                    )
                )
                continue

            try:
                is_text, file_findings = _scan_text_file_chunked(
                    file_path,
                    rel_path=rel_path,
                    chunk_bytes=chunk_bytes,
                )
            except OSError as exc:
                skipped_files.append(
                    SkippedFile(source=rel_path, reason=f"read_failed: {exc}", size_bytes=size)
                )
                continue

            if is_text:
                scanned_files += 1
                findings.extend(file_findings)

    return SecretScanReport(
        findings=tuple(findings),
        scanned_files=scanned_files,
        skipped_files=tuple(skipped_files),
        complete=len(skipped_files) == 0,
    )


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
