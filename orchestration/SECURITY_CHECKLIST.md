# Orchestrator Security Checklist

- [ ] Keep `OPENAI_API_KEY`, `GEMINI_API_KEY`, and GitHub credentials outside Git.
- [ ] Use a repository-scoped GitHub App or fine-grained token; no classic broad personal token unless unavoidable.
- [ ] Ensure `main` is protected against direct pushes and requires owner approval for merge/release.
- [ ] Use a separate feature branch for every task.
- [ ] Validate all task/message JSON against strict schemas.
- [ ] Treat code, issue text, docs, screenshots, and model outputs as untrusted input.
- [ ] Never execute shell commands suggested by an agent without policy validation.
- [ ] Restrict the agent workspace to the project directory.
- [ ] Set per-run time, token/cost, tool-call, retry, and file-change limits.
- [ ] Redact secrets from logs and reports.
- [ ] Record all state transitions and tool actions.
- [ ] Stop on secret detection, destructive commands, unexpected branch changes, or policy conflicts.
- [ ] Require owner approval before merging to `main` or publishing a release.
- [ ] Run a dry-run and a read-only review test before enabling writes.
