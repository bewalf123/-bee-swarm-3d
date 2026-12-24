# Honeycomb Valley — Autonomy Roadmap

**Owner-approved scope:** Build a bounded development workflow that reduces routine owner supervision. This does not authorize public deployment, production release, paid-service activation, or uncontrolled model execution.

## Operating principle

Automate repeatable engineering work; retain human authority over product direction, new task scope, credentials, destructive actions, and releases. An agent must report evidence, not merely claim success.

## Milestones

### A-001 — Reliable verification gate
- Add one canonical command that executes every TypeScript game test.
- Run it in GitHub Actions on the exact PR head before typecheck/build and guarded merge.
- A missing test command when test files exist is a hard failure.
- Keep orchestration tests and complete secret scanning mandatory.
- Status: implementation submitted in PR (see PR link in task tracker).

### A-002 — Post-merge task-state reconciliation
- Update task state only from verified GitHub merge/check evidence.
- Distinguish implemented, CI-tested, browser-tested, independently reviewed, and merged.
- Never mark a task complete solely because its PR merged.
- Add a reconciliation command and tests for stale/missing task metadata.

### A-003 — Read-only independent review
- Implement a bounded reviewer adapter that reads the exact PR diff, task specification, test evidence, and project rules.
- Emit structured findings with severity, file/line, evidence, and suggested remediation.
- Reviewer cannot write code, approve its own work, or merge.
- Require explicit API budget, wall-time, tool-call and retry limits.
- Do not assume ChatGPT subscription includes API credits.

### A-004 — One-task implementation runner
- Add a Gemini/Antigravity adapter behind a replaceable interface.
- Claim only one explicitly READY and owner-authorized task using the existing lease mechanism.
- Work only in a task-specific feature branch.
- Require a bounded task envelope, acceptance criteria, test plan, changed-file limit, and stop conditions.
- Open a PR and attach factual implementation/test evidence.
- No direct writes to main.

### A-005 — Review/fix handoff
- Coordinator routes PR to independent reviewer.
- Block on unresolved BLOCKER/HIGH findings or missing evidence.
- Return concrete findings to implementation agent for a bounded fix attempt.
- Enforce finite handoff/retry count; escalate repeated failures.

### A-006 — Browser QA and evidence
- Launch the built game in a controlled browser environment.
- Capture desktop and mobile screenshots and browser console/page errors.
- Exercise required interactions and progression gates using deterministic test scenarios.
- Store evidence as PR artifacts; fail closed when visual checks cannot run.
- Performance thresholds must be established from measured baselines, not guessed.

### A-007 — Bounded unattended operation
- Add scheduled/manual triggers, run quotas, notifications, audit logs, lease recovery, and duplicate-run prevention.
- Start with one task per run; no infinite task loops.
- Stop on secrets, destructive changes, ambiguous requirements, conflicting edits, budget/time exhaustion, or repeated failures.
- Owner retains authority over task mapping, major scope changes, credential setup, and every public release/deployment.

## Definition of routine autonomy

A task may be considered autonomously prepared for merge only when:
1. It was explicitly authorized and has a complete acceptance specification.
2. The agent used an isolated feature branch and stayed within scope.
3. Required unit, orchestration, security, typecheck, build, and applicable browser checks passed on the exact PR head.
4. An independent reviewer examined that exact head and found no unresolved blockers.
5. The guarded merge policy confirmed all conditions.

A merge is not proof of browser correctness or full task completion unless those checks were actually run. Any skipped, stale, unavailable, or ambiguous required check blocks completion.

## Current limitations

- The existing coordinator is a dry-run foundation; it is not currently a live Gemini/Antigravity runner.
- No model credentials are configured by this roadmap. Credentials must be configured by the owner in the host environment or GitHub secrets; never paste them into chat or commit them.
- GitHub Actions currently provides repository CI/guarded merge, not a persistent agent process.
- Browser QA and performance profiling are not yet wired into the workflow.
- T-005 through T-009 remain unrecovered; do not invent their original specifications. New mappings require owner approval.
- Releases and deployment remain owner-controlled.
