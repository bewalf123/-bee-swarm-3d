# Project Task Queue

Tasks are ordered by priority. The coordinator must read `AGENT_BRIDGE.md` before acting.

## T-001 — Import and audit the existing Honeycomb Valley project
- **Status:** IN_REVIEW
- **Owner authorization:** APPROVED to begin on 2026-12-24. Antigravity may start this task autonomously.
- **Goal:** Locate and import the user's existing Google AI Studio export and all four prepared asset/reference packages into this repository without losing or rewriting any existing work.
- **Acceptance criteria:**
  - Confirm the actual project source and all four archives are available.
  - Inventory source files, documentation, tests, configuration, map references, screenshots, and other assets.
  - Preserve the existing folder structure where practical; document any changes.
  - Identify the current working game entry point and how to run/build/test it.
  - Create a concise project inventory and baseline status report.
  - Verify that the imported project can be installed, built, and launched, if its dependencies and environment permit.
- **Scope:** Import, inspect, document, and validate only. Do not redesign or rewrite gameplay.
- **Out of scope:** Rebuilding the map, replacing assets, changing game mechanics, large refactors, or releasing.
- **Evidence:** Inventory (`docs/IMPORT_INVENTORY.md`), exact commands and outputs, launch/build result, screenshots of the running existing game.
- **Branch:** `agent/T-001-project-import-audit`; never push directly to `main`.
- **PR:** https://github.com/bewalf123/-bee-swarm-3d/pull/3
- **Next:** Submit PR for independent review and await owner approval before merging or starting any game modifications or T-003.

## T-002 — Implement safe orchestration dry-run foundation
- **Status:** DONE
- **Owner authorization:** APPROVED to implement the orchestration foundation; model API calls and autonomous game-code writes are NOT yet authorized by this task.
- **Goal:** Build a small, testable coordinator package in `orchestration/` that validates task/message envelopes, task state transitions, leases, and run limits in dry-run mode.
- **Acceptance criteria:**
  - Inspect the existing project and repository before adding files; do not overwrite existing project code.
  - Implement strict JSON schemas or equivalent validation for task and agent-message envelopes.
  - Implement an explicit finite task state machine and expiring task lease/lock.
  - Implement configurable limits for run duration, handoffs, retries, tool calls, and budget; fail closed when limits are absent or exceeded.
  - Dry-run mode must not call model APIs, execute agent-provided shell commands, modify game source, or merge/publish.
  - Add unit tests for valid/invalid envelopes, illegal state transitions, expired/duplicate leases, and limit enforcement.
  - Document setup and a local dry-run command. Pin dependencies.
  - Scan for secrets and ensure no credentials are added.
- **Scope:** Orchestration package and its tests/docs only.
- **Out of scope:** Calling OpenAI/Gemini APIs, modifying game source/assets, production deployment, automatic merge, release, or granting broad credentials.
- **Evidence:** PR, test output, dry-run output, changed-file list, security notes.
- **Branch:** `agent/T-002-orchestration-dry-run` (preserved; merged into `main` at `b57ca67`).
- **PR:** https://github.com/bewalf123/-bee-swarm-3d/pull/2 (merged into `main` via commit `b57ca67` on 2026-12-24).
- **Next:** Complete. Do not start T-003 through T-009 without separate owner authorization.
