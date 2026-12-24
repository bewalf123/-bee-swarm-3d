# Project Task Queue

Tasks are ordered by priority. The coordinator must read `AGENT_BRIDGE.md` before acting.

## T-001 — Import and audit the existing Honeycomb Valley project
- **Status:** READY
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
- **Evidence:** Inventory, exact commands and outputs, launch/build result, screenshots of the running existing game if possible.
- **Branch:** Create `agent/T-001-project-import-audit`; do not commit directly to `main`.
- **Next:** Report blockers if the archives are not accessible. Do not fabricate an import or invent file contents.
