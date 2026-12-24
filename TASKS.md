# Project Task Queue & Recovered Original Roadmap

Tasks are ordered by priority. The coordinator must read `AGENT_BRIDGE.md` before acting.
For the full forensic audit of what was recovered vs. what could not be recovered, see [`ROADMAP_RECOVERY_REPORT.md`](ROADMAP_RECOVERY_REPORT.md).

---

## Completed Bridge Tasks (Verified Merged on `main`)

## T-001 — Import and audit the existing Honeycomb Valley project
- **Status:** DONE
- **Owner authorization:** APPROVED on 2026-12-24.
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
- **Evidence:** Inventory (`docs/IMPORT_INVENTORY.md`), build/lint/28-test outputs, headless Chrome title & playing screenshots.
- **Branch:** `agent/T-001-project-import-audit`
- **PR:** https://github.com/bewalf123/-bee-swarm-3d/pull/3 (merged into `main` at commit `1cc41f5` on 2026-12-24).

## T-002 — Implement safe orchestration dry-run foundation
- **Status:** DONE
- **Owner authorization:** APPROVED to implement the orchestration foundation; model API calls and autonomous game-code writes were NOT authorized by this task.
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
- **Evidence:** PR #2, 45/45 passing unit tests, dry-run output, complete secret scan, independent re-review in `CHATGPT_REVIEW.md`.
- **Branch:** `agent/T-002-orchestration-dry-run` (preserved).
- **PR:** https://github.com/bewalf123/-bee-swarm-3d/pull/2 (merged into `main` at commit `b57ca67` on 2026-12-24).

---

## T-003 — Stage 2: Flower Fields and Environment (Tasks 2.1–2.3)
- **Status:** DONE — merged into `main` by PR #7 at `e0b4354788ed010c143d006721a28aa1cfd58dc8` on 2026-12-24.
- **Goal:** Reconcile the 23-field catalog and gate metadata, implement the individual flower tile system, and populate the five Starter Meadow fields with interactive flowers.
- **Full specification:** [`docs/T-003_STAGE_2_SPEC.md`](docs/T-003_STAGE_2_SPEC.md).
- **Implementation branch:** `agent/T-003-stage-2-fields-implementation`.
- **PR:** https://github.com/bewalf123/-bee-swarm-3d/pull/7
- **Evidence reported by the implementation PR:** 39/39 TS tests, 46/46 Python orchestration tests, lint/build/secret scan passed, 3,406 interactive Starter flowers across 15 draw calls, desktop/mobile browser checks and harvest/regrowth verification.

## T-004 — Stage 2.4: Mid & Upper Mountain Fields, Gates and Biomes
- **Status:** IN_PROGRESS — owner explicitly authorized implementation on 2026-12-24; dependency audit confirms saved `hive.bees` array and HUD `beeCount` are available as the current bee-count source. All seven gate thresholds now have physical collision pieces derived from the calibrated arch geometry; final traversal/bypass verification remains pending.
- **Original roadmap task:** “Mid & upper mountain fields, field gates, bee-count unlock checks & field-specific biomes.”
- **Full specification:** [`docs/T-004_STAGE_2_4_SPEC.md`](docs/T-004_STAGE_2_4_SPEC.md).
- **Scope:** Populate the 12 remaining regular overworld fields plus enclosed Ant Field using the shared T-003 flower system; complete source-grounded field biomes; audit all seven gates and implement bee-count checks only if an authoritative bee-count source already exists.
- **Critical dependency:** If the game has no authoritative bee-count provider, implementation must stop and request owner direction. Do not invent a bee inventory or modify Stage 6 systems.
- **Implementation branch:** `agent/T-004-upper-mountain-fields-implementation` (created from latest `main`).
- **Dependency audit:** `SaveData.hive.bees` is persisted in `saveSchema.ts`; hive claiming seeds the starter Basic Bee; `EngineHudSnapshot.beeCount` reads `save.hive.bees.length`. Current gate interaction only displays the count, and collision definitions do not yet enforce all seven thresholds.
- **Next step:** Resolve CI findings, execute the complete game test suite, verify all upper-field visuals and gate traversal on desktop/mobile, profile full-world performance, then request independent review.

## T-005 through T-009 — Unrecovered Task Specifications
- **Status:** BLOCKED — original specifications not found; do not invent or start them.
- T-005, T-006, T-007, T-008 and T-009 remain `UNRECOVERED` pending owner-provided source material or separately approved mapping.

---

## Recovered Original Plan A — Nine-Stage Honeycomb Valley Game Roadmap

> **Source (Verbatim):** [`docs/PROJECT_PROGRESS.md`](docs/PROJECT_PROGRESS.md) (imported verbatim from `BSS_01_Core_Source_and_Documentation.zip`).
> **Note:** Original task order, IDs (`1.1`–`9.5`), descriptions, and statuses are preserved verbatim below. Per-task formal acceptance criteria, explicit dependencies, and file scopes were not present in `docs/PROJECT_PROGRESS.md` and are intentionally not invented here.

### Research & Visual Reference Mission (`COMPLETED` — 2026-12-23)
- **Audit:** Reference library audit & source URL repair (`COMPLETED`)
- **Batch 1:** Test all 11 supplied Fandom URLs + 11 supplied images; deep research **Bees, Fields, Items, Hive** (`COMPLETED`)
- **Batch 2:** Deep research **Mobs & Bosses, Bears & NPCs, Shops** (`COMPLETED`)
- **Batch 3:** Deep research **Beequips, Badges, Mechanics, Stickers, Amulets** (`COMPLETED`)

### Stage 1 — Core Engine, World and Player (`COMPLETED` — 2026-12-23)
- **1.1** (`COMPLETED`): Project initialization, modular architecture, Three.js renderer, authoritative game loop, versioned save foundation, starter showcase scene & game shell
- **1.2** (`COMPLETED`): 3D Environment: BSS Starter Meadow flat-grid terrain, 4 stepped tan mountain tiers, color-coded ramps, Six-Hive Row, Noob Shop, 5/10/25-Bee Gates, Blue HQ, Moon Crescent, Red Cannon, Ticket Tent, Global Leaderboard & blocky clouds
- **1.3** (`COMPLETED`): Third-person blocky Roblox Beekeeper character with Scooper tool swing, Pouch backpack with live 3D left-to-right pollen fill gauge, companion Cube Basic Bee, camera-relative WASD movement, jumping, gravity, AABB collision & respawning
- **1.4** (`COMPLETED`): Third-person Follow Camera: exponentially damped follow, drag/keyboard orbit, scroll zoom, analytic ray-AABB wall pull-in & terrain cliff collision avoidance
- **1.5** (`COMPLETED`): Starting Area & Modern BSS HUD: Spawn terrace, claimable Six-Hive Row (persisted to `localStorage`), interactive landmarks (Black Bear, Noob Shop, Honey Dispenser, Red Cannon, Ticket Tent, Leaderboard, 5/10-Bee Gates), top-center Honey/Pollen bars & cool-blue side drawer

### Stage 2 — Flower Fields and Environment (`IN PROGRESS` — Tasks 2.1–2.3 `IN REVIEW` on PR #7)
- **2.1** (`IN REVIEW` — PR #7): Research & build data tables for all 23 documented fields (standard, hub, challenge, special) & unlock gates
- **2.2** (`IN REVIEW` — PR #7): Individual flower system (red/blue/white models, sizes, pollen health, instanced rendering & regeneration)
- **2.3** (`IN REVIEW` — PR #7): Starter meadow fields placement (Sunflower, Dandelion, Mushroom, Blue Flower, Clover) & boundaries
- **2.4** (`NOT STARTED`): Mid & upper mountain fields, field gates, bee-count unlock checks & field-specific biomes

> **Original Next Recommended Task (`docs/PROJECT_PROGRESS.md:100`):** Stage 2 — Tasks 2.1–2.3 (currently `IN REVIEW` on PR #7; Task 2.4 remains `NOT STARTED` and out of scope for `T-003`).

### Stage 3 — Pollen Collection, Tools and Backpack (`NOT STARTED`)
- **3.1** (`NOT STARTED`): Research & define data tables for all 19 collection tools and 12 backpacks
- **3.2** (`NOT STARTED`): Tool activation, pattern targeting, pollen collection math (red/blue/white), particles & animations
- **3.3** (`NOT STARTED`): Backpack capacity system, fill HUD meter, full-bag alerts & starter equipment shop

### Stage 4 — Hive, Honey and Economy (`NOT STARTED`)
- **4.1** (`NOT STARTED`): Personal 3D hive with 25 default hexagonal cells, claim/interaction & expandable slot progression (up to 50)
- **4.2** (`NOT STARTED`): Pollen-to-honey conversion system (per-bee conversion rate, instant conversion, honey tokens & animations)
- **4.3** (`NOT STARTED`): Core economy & currency ledger (Honey, Tickets, Eggs, Treats, Royal Jelly, crafting items) + reusable shop/reward engine

### Stage 5 — Complete Bee Database, Models and Swarm AI (`NOT STARTED`)
- **5.1** (`NOT STARTED`): Research & author complete 46-bee structured database (Common through Event, gifted bonuses, stats)
- **5.2** (`NOT STARTED`): Reusable `BeeModelFactory` with shared animation rigs and distinct procedural accessories per bee
- **5.3** (`NOT STARTED`): Swarm AI state machine (follow formation, independent flower gathering, energy/sleep, hive conversion, combat hook)

### Stage 6 — Bee Collection, Eggs, Progression and Abilities (`NOT STARTED`)
- **6.1** (`NOT STARTED`): Bee inventory UI, hive cell assignment, inspection & persistence
- **6.2** (`NOT STARTED`): Eggs & hatching system (Basic/Silver/Gold/Diamond/Star/Mythic/Event odds, hive-aware Star Egg rules, hatch animation)
- **6.3** (`NOT STARTED`): Bee bond, XP, levels, treat feeding, gifted status & mutations
- **6.4** (`NOT STARTED`): Modular ability & floating token system (Bombs, Boosts, Haste, Melody, Marks, plus all 6 Mythic signature mechanics)

### Stage 7 — NPCs, Quests, Unlocks and Progression (`NOT STARTED`)
- **7.1** (`NOT STARTED`): NPC roster, dialogue system & quest giver architecture
- **7.2** (`NOT STARTED`): Flexible quest engine (objectives, chains, tracking, pins, rewards & completion feedback)
- **7.3** (`NOT STARTED`): Progression gates, badges (obtainable vs inactive) & data-driven Amulets system

### Stage 8 — Combat, Mobs, Bosses and Challenges (`NOT STARTED`)
- **8.1** (`NOT STARTED`): Mob database & field enemies (Ladybug, Rhino Beetle, Spider, Mantis, Scorpion, Werewolf) with combat AI
- **8.2** (`NOT STARTED`): Boss encounters (King Beetle, Tunnel Bear, Mondo Chick, Coconut Crab, Stump Snail, Rogue Vicious, Wild Windy, etc.)
- **8.3** (`NOT STARTED`): Challenges (Ant, Stick Bug, Robo Bear, Retro Swarm) & world encounters (Sprouts, Puffshrooms, Fireflies, Aphids)

### Stage 9 — Equipment, Advanced Systems and Endgame (`NOT STARTED`)
- **9.1** (`NOT STARTED`): Full equipment categories (Masks, Guards, Belts, Boots, Gliders) & stat bonuses
- **9.2** (`NOT STARTED`): Sprinklers, Planters & 5-Nectar system
- **9.3** (`NOT STARTED`): Stickers, Sticker Stack, Beequips & Mutations refinement
- **9.4** (`NOT STARTED`): Crafting machines (Blender, Wind Shrine, Dispensers, Memory Match, Wealth Clock) & Field Boosts
- **9.5** (`NOT STARTED`): Configurable seasonal events architecture, audio/VFX polish, settings & full regression QA

---

## Recovered Original Plan B — Two-Agent Orchestration Milestones

> **Source (Verbatim):** [`orchestration/README.md`](orchestration/README.md) (Lines 66–72, added in PR #1).

1. **M0 — Dry-run protocol** (`DONE` via `T-002` / PR #2 at `b57ca67`): validate queue/message schemas, state transitions, leases, budgets, and permissions without calling model APIs or changing game files.
2. **M1 — Read-only GPT review** (`NOT STARTED`): read a test PR/diff and produce a structured review; no code writes.
3. **M2 — Gemini task execution** (`NOT STARTED`): run one explicitly scoped non-destructive task in a feature branch, create PR, and write report.
4. **M3 — Automated handoff** (`NOT STARTED`): coordinator routes PR to GPT reviewer, posts findings, and returns task to Gemini for fixes.
5. **M4 — Unattended bounded operation** (`NOT STARTED`): scheduled/triggered runs with quotas, alerts, audit trail, and owner-only release gate.

---

## Recovered Original Plan C — 4-Phase 3D Map Reconstruction Plan

> **Source (Verbatim):** [`docs/MAP_ACCURACY_AUDIT.md`](docs/MAP_ACCURACY_AUDIT.md) (Lines 61–69, imported from `BSS_01`).
> **Audit Note:** Existing `worldTerrain.ts`, `worldLandmarksUpper.ts`, and `worldTerrain.test.ts` (28/28 tests passing) already reflect calibrated terrain/landmarks from Phases 1–3; Phase 4 formal visual verification status is unconfirmed in `docs/PROJECT_PROGRESS.md`.

1. **Phase 1:** Calibrated Asymmetric Terrain & Multi-Direction Ramps (`src/game/world/worldTerrain.ts`)
2. **Phase 2:** Starter Zone Full Re-Alignment (`WorldEnvironment.ts`)
3. **Phase 3:** All 7 Gates, Upper Mountain Wings & Outer Wings (`WorldEnvironment.ts`)
4. **Phase 4:** Automated Tests, Build & Visual Top-Down + Hive-Roof Verification
