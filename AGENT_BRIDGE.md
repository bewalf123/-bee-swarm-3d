# BSS Agent Communication Bridge

This repository is the shared source of truth for the Bee Swarm Simulator-inspired 3D game project.

## Participants
- **User / project owner:** sets product goals and approves releases.
- **Antigravity / Gemini:** primary implementation agent. Reads tasks, researches, implements, tests, and reports.
- **ChatGPT:** planning, independent technical review, requirements verification, and review of implementation reports through the connected GitHub repository.

## Communication loop
1. The coordinator reads `TASKS.md` and selects the next task with status `READY`.
2. Before coding, it reads this file, `PROJECT_STATE.json`, and the relevant project documentation/assets.
3. It creates a feature branch named `agent/<short-task-name>`. Never implement directly on `main`.
4. It updates the task status to `IN_PROGRESS`, records the branch, and commits the work in small, reviewable changes.
5. It runs relevant tests/build checks and captures visual evidence for game/world changes.
6. It opens a pull request to `main` and writes a report to `GEMINI_REPORTS.md` with changed files, commit/PR links, tests, screenshots, known issues, and decisions needed.
7. ChatGPT reviews the PR and posts findings in `CHATGPT_REVIEW.md`. Findings must identify severity, exact file/line, impact, and a concrete fix.
8. The implementation agent addresses findings and requests another review.
9. **Do not merge or publish a release without the project owner's explicit approval.** The owner approves releases only; routine task execution and iteration may proceed autonomously.

## Non-negotiable engineering rules
- Preserve the existing project. Do not restart, replace, or rewrite functioning systems without a task explicitly requiring it.
- Inspect the repository and current project state before changing anything. Never assume the repository is empty of local work just because a task is new.
- Make a backup/checkpoint before risky structural changes.
- Work in isolated feature branches; never push directly to `main`.
- Do not claim a feature works unless it has been run and tested. Distinguish implemented, tested, partially tested, and unverified.
- For visual changes, provide before/after screenshots from the running game and validate both top-down layout and player-level perspective where relevant.
- Treat Bee Swarm Simulator reference research as a versioned evidence base. Do not invent mechanics, stats, field coordinates, or assets. Mark uncertain details as unverified and cite source URLs in project documentation.
- Keep public-release content separate from test-realm, experimental, or unreleased content.
- Never commit secrets, API keys, access tokens, passwords, private user data, or local environment files. Use environment variables / GitHub Actions secrets.
- Do not use proprietary Bee Swarm Simulator game files or extracted assets. Use original or properly licensed assets.

## Task format
Each task in `TASKS.md` should include:
- ID and title
- Status: `READY`, `IN_PROGRESS`, `BLOCKED`, `IN_REVIEW`, or `DONE`
- Goal and acceptance criteria
- Scope / files allowed to change
- Explicit out-of-scope items
- Test and evidence requirements
- Branch and PR links once created

## Reporting format
Append a dated entry to `GEMINI_REPORTS.md` after each task milestone. Include:
- Task ID and status
- Summary of work
- Files changed
- Branch, commit, and PR
- Commands/tests run and actual results
- Visual evidence links (if applicable)
- Remaining risks, unverified assumptions, and blockers
- Exact next action

## Review format
ChatGPT records review findings in `CHATGPT_REVIEW.md`. A review is not approval to merge or release. Only the project owner can authorize release.
