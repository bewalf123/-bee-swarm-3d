# BSS Agent Communication Bridge

This repository is the shared source of truth for the Bee Swarm Simulator-inspired 3D game project.

## Participants
- **User / project owner:** sets product goals and approves production releases.
- **Antigravity / Gemini:** primary implementation agent. Reads tasks, implements, tests, and reports.
- **Independent reviewer:** reviews the exact PR head and submits an APPROVED review only after resolving findings. The reviewer must not be the PR author.
- **GitHub Actions:** runs tests/security checks and performs guarded routine merges.

## Communication loop
1. The coordinator reads `TASKS.md` and selects the next task with status `READY`.
2. Before coding, it reads this file, `PROJECT_STATE.json`, and the relevant project documentation/assets.
3. It creates a feature branch named `agent/<short-task-name>`. Never implement directly on `main`.
4. It updates the task status to `IN_PROGRESS`, records the branch, and commits the work in small, reviewable changes.
5. It runs relevant tests/build checks and captures visual evidence for game/world changes.
6. It opens a pull request to `main` and writes a report to `GEMINI_REPORTS.md` with changed files, tests, screenshots, known issues, and decisions needed.
7. An independent reviewer reviews the exact current PR head. The reviewer records findings and submits an APPROVED review only when no unresolved blockers remain.
8. GitHub Actions runs repository checks. It merges eligible `agent/*` PRs into `main` only when all checks pass and a non-author APPROVED review exists for the exact current head commit.
9. After a successful merge, the coordinator may proceed to the next READY task, subject to task scope, budgets, and stop conditions.
10. Production releases, deployment, publication, paid services, and destructive external actions remain owner-controlled and require explicit owner approval.

## Non-negotiable engineering rules
- Preserve the existing project. Do not restart, replace, or rewrite functioning systems without a task explicitly requiring it.
- Inspect the repository and current project state before changing anything.
- Make a backup/checkpoint before risky structural changes.
- Work in isolated feature branches; never push directly to `main`.
- Do not claim a feature works unless it has been run and tested. Distinguish implemented, tested, partially tested, and unverified.
- For visual changes, provide before/after screenshots from the running game and validate both top-down layout and player-level perspective where relevant.
- Treat Bee Swarm Simulator reference research as a versioned evidence base. Do not invent mechanics, stats, field coordinates, or assets. Mark uncertain details as unverified and cite source URLs in project documentation.
- Keep public-release content separate from test-realm, experimental, or unreleased content.
- Never commit secrets, API keys, access tokens, passwords, private user data, or local environment files. Use environment variables / GitHub Actions secrets.
- Do not use proprietary Bee Swarm Simulator game files or extracted assets. Use original or properly licensed assets.

## Automated merge policy
- Routine task PRs may merge automatically only after required CI jobs pass.
- A non-author independent reviewer must submit an APPROVED review against the exact current head SHA.
- Any failing, skipped-required, cancelled, stale, or ambiguous check blocks merging.
- Draft PRs, non-`agent/*` branches, and PRs not targeting `main` are never auto-merged.
- The workflow does not deploy, publish releases, or authorize production operations.
- Workflow changes themselves require review; do not weaken these safeguards to make a PR pass.

## Task format
Each task in `TASKS.md` should include ID/title, status, goal and acceptance criteria, scope, out-of-scope items, test/evidence requirements, branch and PR links.

## Reporting format
Append dated entries to `GEMINI_REPORTS.md` with task status, summary, changed files, branch/commit/PR, exact test results, visual evidence, remaining risks, and next action.
