# Orchestration Dry-Run Foundation (Milestone M0) — Setup & Usage Guide

This package implements **Task T-002 / Milestone M0** from [`orchestration/README.md`](README.md) and [`orchestration/SECURITY_CHECKLIST.md`](SECURITY_CHECKLIST.md).

It provides a strictly non-mutating, zero-API-call dry-run coordinator foundation to validate envelopes, finite task state transitions, expiring leases, fail-closed limits, and security guards before any model SDK or API credentials are introduced.

---

## Prerequisites & Pinned Dependencies

- **Python:** `>=3.12,<3.13` (verified on `Python 3.12.16`)
- **Third-party runtime dependencies:** **None** (pinned in [`orchestration/pyproject.toml`](pyproject.toml) and [`orchestration/requirements.txt`](requirements.txt)).
- Milestone M0 intentionally uses the Python 3.12 standard library only. Model SDKs (`openai`, `google-antigravity`) and credentials (`OPENAI_API_KEY`, `GEMINI_API_KEY`) are **not** required and **not** used in M0.

---

## Local Commands

Run all commands from the repository root (`bewalf123/-bee-swarm-3d`):

### 1. Run Unit Tests
```bash
python3 -m unittest discover -s orchestration/tests -v
```

### 2. Run Safe Local Dry-Run
```bash
python3 -m orchestration.coordinator.cli dry-run
```
Optional flags:
- `--workspace <path>` (default: `.`)
- `--queue-dir <path>` (default: `orchestration/queue`)
- `--messages-dir <path>` (default: `orchestration/messages`)
- `--task-id T-002` (default: first `READY` task)
- `--lease-ttl 300` (1–3600 seconds)

### 3. Run Local Secret Scan
```bash
python3 -m orchestration.coordinator.cli scan-secrets --root .
```

---

## Package Layout

- `orchestration/schemas/` — Draft 2020-12 JSON Schemas (`task_envelope.schema.json`, `agent_message.schema.json`, `lease.schema.json`, `run_limits.schema.json`) with `additionalProperties: false`. Untrusted task envelopes do **not** contain a self-asserted `owner_authorized` boolean.
- `orchestration/coordinator/authorization.py` — Out-of-band HMAC-SHA256 `OwnerApprovalRecord` verifier bound strictly to `(task_id, branch, allowlisted_owner)` plus `require_live_execution_authorization`, which unconditionally disables live execution in M0.
- `orchestration/coordinator/schemas.py` — Strict envelope validators (rejects self-asserted `owner_authorized`, unknown keys, bool-as-int traps, non-UTC timestamps, path traversal, raw secrets, self-addressed messages, and attempts to disable `requires_owner_release_approval`).
- `orchestration/coordinator/state_machine.py` — Explicit finite task state machine (`READY`, `IN_PROGRESS`, `IN_REVIEW`, `CHANGES_REQUESTED`, `READY_FOR_OWNER_RELEASE`, `BLOCKED`, `FAILED`, `DONE`) enforcing independent review (blocks self-approval), finite handoff caps, and owner-only release (`DONE` is always blocked in dry-run).
- `orchestration/coordinator/leases.py` — `InMemoryLeaseManager` and atomic POSIX `FileLeaseManager` (`O_CREAT | O_EXCL` + mandatory `fcntl.flock` — fails closed with `LeaseError` on platforms without real inter-process locking) with duplicate-acquisition prevention, ownership-checked renew/release, expiry reclamation, and fail-closed handling on corrupt lockfiles.
- `orchestration/coordinator/limits.py` — Fail-closed `RunLimits` and `RunBudgetTracker` enforcing `max_wall_seconds`, `max_handoffs`, `max_retries`, `max_tool_calls`, `max_changed_files`, and `max_budget_usd` (missing or invalid limits always fail closed).
- `orchestration/coordinator/security.py` — Bounded-chunk streaming secret scanner (scans >1 MB text files up to 50 MiB in 64 KB chunks with overlap and marks `complete=False`/`ok=False` if any file exceeds the cap or cannot be read), secret redactor, protected-branch guard, workspace confinement, and `DryRunPolicy`.
- `orchestration/coordinator/dry_run.py` & `cli.py` — Non-mutating dry-run orchestrator and CLI.
- `orchestration/queue/example-T-002.dryrun.json` & `orchestration/messages/example-msg-001.dryrun.json` — Sample valid envelopes for local dry-run testing.

---

## Security & Scope Guarantees (M0)

- **No untrusted queue self-authorization:** Any task JSON attempting to set `owner_authorized` is rejected; live execution is unconditionally disabled in M0.
- **Fail-closed inter-process locking:** `FileLeaseManager` refuses to run without real POSIX `fcntl.flock` support.
- **No silent secret-scan skips:** Text files larger than 1 MB are scanned in bounded 64 KB chunks; any unreadable file or file above the hard byte cap marks the scan incomplete (`ok: false`, non-zero exit).
- **No model API calls:** Zero outbound calls to OpenAI, Gemini, or any external endpoint.
- **No agent shell execution:** Agent-provided commands are unconditionally blocked.
- **No game-source modifications:** Dry-run never writes to game source, assets, or git branches.
- **No merges or releases:** Transition to `DONE` and merge/release actions are blocked; owner approval remains mandatory.
- **No credentials committed:** All checks run with zero API keys configured; `scan-secrets` verifies zero raw secrets in the repository.
