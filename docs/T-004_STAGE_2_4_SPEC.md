# T-004 — Stage 2.4: Mid & Upper Mountain Fields, Gates and Biomes

**Status:** SPECIFICATION PREPARED — owner approved the T-004 → original Stage 2 task 2.4 mapping on 2026-12-24. This approval establishes the mapping; implementation must wait for a separate explicit start instruction.
**Roadmap source:** `docs/PROJECT_PROGRESS.md`, Stage 2, original task 2.4: “Mid & upper mountain fields, field gates, bee-count unlock checks & field-specific biomes.”
**Predecessor:** T-003, merged to `main` by PR #7 at `e0b4354788ed010c143d006721a28aa1cfd58dc8`.

## 1. Goal

Complete original Stage 2 task 2.4 by making the non-starter overworld playable across its mid- and upper-mountain zones: populate the remaining 12 regular overworld fields and the enclosed Ant Field with the existing flower system; verify and complete all seven bee-count progression gates and their zone access checks; and provide distinct, source-grounded field biomes.

T-004 is a **new owner-approved mapping**, not a recovered original T-004 specification. The historical T-004 task definition was not found during roadmap recovery. This document formalizes the newly approved mapping without claiming otherwise.

## 2. Repository baseline and source of truth

Before implementation, read:
- `AGENT_BRIDGE.md`, `PROJECT_STATE.json`, `TASKS.md`, `docs/PROJECT_PROGRESS.md`, and this specification.
- `docs/MAP_ACCURACY_AUDIT.md`, especially the calibrated map, gate and connectivity analysis.
- `docs/MAP_REFERENCE_DATABASE.md`, `docs/GAME_MECHANICS_DATABASE.md`, `docs/VISUAL_DESIGN_GUIDE.md`, and `docs/VISUAL_REFERENCE_MANIFEST.md`.
- `src/game/world/worldTerrain.ts`, `src/game/world/worldLandmarksUpper.ts`, `src/game/world/WorldEnvironment.ts`, `src/game/core/GameEngine.ts`, `src/data/fieldCatalog.ts`, `src/game/world/FlowerFieldSystem.ts`, `src/game/world/FlowerFieldRenderer.ts`, and related tests.
- Relevant local assets in `public/references/world-map/` and field-specific reference folders.

Spatial source of truth remains `ALL_OVERWORLD_FIELDS`, `INTERACTIVE_LANDMARKS`, terrain/ramp definitions, and collider definitions in `worldTerrain.ts`. Do not duplicate or silently replace calibrated coordinates. The map database documents 17 regular fields + 1 enclosed Ant Field + 5 instanced portal fields. T-003 already populated the five Starter fields. T-004 therefore targets the **12 remaining regular continuous-overworld fields plus the enclosed Ant Field**; do not build the five instanced portal dimensions.

## 3. Work package 2.4-A — Mid/upper field population

Populate these 12 remaining regular fields using the existing T-003 flower simulation and renderer:
- 5-Bee zone: Spider, Strawberry, Bamboo.
- 10-Bee zone: Pineapple, Stump (circular boundary).
- 15-Bee zone: Cactus, Pumpkin, Pine Tree, Rose.
- 25-Bee zone: Mountain Top.
- 35-Bee zone: Coconut, Pepper.

Also populate the enclosed 20-Bee Ant Field plot as a distinct enclosed challenge field, but do not implement Ant Challenge waves, enemies, rewards, combat, or challenge rules.

Requirements:
- Use each plot's existing ID, shape, calibrated bounds, elevation and required-bee metadata from `ALL_OVERWORLD_FIELDS`; preserve the circular Stump boundary and all irregular/stepped terrain relationships.
- Reuse the T-003 typed flower definitions, deterministic depletion/regeneration, harvest interface, and InstancedMesh renderer. Do not fork a second flower implementation.
- Use documented grid dimensions and distributions only where supported by the local reference database. Mark unknown ratios, weights, or timings as unverified defaults; do not fabricate “exact BSS” values.
- Keep flowers inside their plot, clear of colliders, props, structures, ramps and player access paths. Confirm no flowers float, clip, or appear beneath obstructing geometry.
- Ensure fields remain harvestable and regenerate deterministically. Keep the existing Stage 3 pollen/backpack/economy boundary unchanged.

## 4. Work package 2.4-B — Seven progression gates and bee-count access

Audit and implement the seven existing progression gates:
- 5-Bee Basic Bee Gate
- 10-Bee Brave Bee Gate
- 15-Bee Honey Bee Gate
- 20-Bee Ant Gate
- 25-Bee Lion Bee Gate
- 30-Bee Bear Gate
- 35-Bee Windy Bee Gate

Requirements:
- Use the existing gate IDs, positions, elevations, facing, collision geometry and required-bee metadata. Reconcile visual gate barriers, physical traversal/collision, and logical access so they agree.
- Add a small, testable gate-access policy that consumes an authoritative current bee-count provider and compares it with the gate's documented `requiredBees`. No hard-coded player count, fabricated inventory, client-editable unlock flag, or gate-specific magic number.
- Before coding, determine whether the current save/player state exposes an authoritative bee count. If it does not, STOP and report the missing dependency for owner decision. Do not invent a fake bee inventory or pull Stage 6 bee collection into this task. A pure policy/interface and unit tests may be prepared only if they do not imply that live access is functional.
- Locked/unlocked feedback must be legible and consistent, but do not add a new progression economy, quest system, bee collection UI, or persistent unlock schema.
- Confirm a player cannot bypass a locked gate through gaps, ramps, collision seams, or alternate routes. Preserve legitimate routes between zones.

## 5. Work package 2.4-C — Field-specific biomes

Give the 13 target fields recognizable, distinct visual identities grounded in the local references (e.g. vegetation, ground treatment, surrounding props, palette and ambient details).
- Reuse existing procedural asset/material patterns where possible.
- Keep field floors and flower beds aligned to calibrated elevations and plot shapes.
- Do not use proprietary extracted Bee Swarm Simulator assets. Use existing original/properly licensed project assets.
- Avoid heavy per-flower meshes or expensive per-frame work; measure draw calls and frame cost.
- Biome decoration must not obstruct flower harvesting, player movement, gates, NPCs, landmarks, camera visibility or routes.

## 6. Acceptance criteria

- [ ] All 12 non-starter regular overworld fields above contain live flowers using the shared T-003 system.
- [ ] Enclosed Ant Field is populated within its exact plot bounds; challenge gameplay remains out of scope.
- [ ] Rectangular and circular field boundaries are tested; no tile crosses a plot boundary or overlaps a blocking collider/prop.
- [ ] All seven gates have consistent visual, collision and logical requirements sourced from the existing gate metadata.
- [ ] Bee-count checks use an authoritative source. If none exists, implementation stops at the documented dependency and requests owner direction; no mock live unlock is accepted.
- [ ] Zone connectivity and intended ramps/bridges are traversable; locked gates cannot be bypassed.
- [ ] Each target field has a distinct source-grounded biome treatment, without blocking play.
- [ ] Deterministic tests cover field population/bounds, harvest/regrowth integration, gate threshold boundaries (required-1, required, required+1), and relevant traversal/collision cases.
- [ ] Existing T-003, engine, player physics, camera, terrain and save tests remain passing.
- [ ] `npm run lint`, `npm run build`, full unit tests, orchestration tests and complete secret scan pass.
- [ ] Desktop and mobile browser checks include top-down and player-level screenshots, all target zones, gate states, field harvest/regrowth, no horizontal overflow, and no new console/page errors.
- [ ] Performance is measured at representative full-world flower populations; report instance counts, draw calls, frame timing and hardware/software-rendering limitations.
- [ ] PR report lists exact changed files, commands, results, screenshots, unverified values and remaining risks.

## 7. Scope and protected systems

Expected scope: upper-zone field population, narrowly necessary world/game-loop integration, field biome decoration, gate-access policy and collision/interaction integration, tests, and factual progress/evidence documentation.

Protected: calibrated world coordinates and terrain unless a demonstrated defect is directly necessary to task 2.4; Starter fields and T-003 flower behavior; renderer setup; player movement and camera; save schema; HUD; existing landmarks; Stage 3 pollen/backpack/economy.

Any protected-system modification must be narrowly justified with before/after evidence and tests.

## 8. Explicitly out of scope

- The five Starter fields already completed in T-003.
- Hub Field and four Retro Brick instanced fields.
- Ant Challenge gameplay, waves, enemies, mobs, combat, rewards or leaderboards.
- Stage 3 tools, pollen collection math, backpack capacity, honey conversion or economy.
- Stage 5/6 bee database, inventory, hatching, bee count persistence or bee abilities. If no authoritative bee count exists, stop and request a decision rather than implementing a substitute.
- NPC quest logic, badges, amulets, shops/equipment, planters, crafting, seasonal events.
- Full map redesign, speculative coordinate changes, proprietary assets, deployment, release, publication, paid services or credential/permission changes.

## 9. Execution and guarded workflow

1. Wait for explicit owner instruction to start T-004 implementation.
2. Re-read `AGENT_BRIDGE.md`, project state, this specification and cited source files; confirm latest `main`.
3. Perform a read-only dependency audit first, especially authoritative bee-count availability and current gate collision/interaction behavior.
4. If the bee-count dependency is missing, stop and report before making game-code changes.
5. Create `agent/T-004-upper-mountain-fields-implementation` from latest `main`; never push directly to `main`.
6. Implement in small commits with a checkpoint; update trackers only with verified results.
7. Run all required tests, security scan, browser checks and performance measurements.
8. Open a PR. Only an independent non-author approval of the exact current PR head plus all required passing CI/security checks can trigger the guarded merge workflow.
9. Do not deploy, publish or release.

## 10. Stop conditions

Stop and report if source references conflict on field identity, coordinates or required behavior; the authoritative bee-count dependency is absent; gate behavior requires an out-of-scope bee inventory/save rewrite; existing traversal cannot be preserved; tests/security checks fail; visual/performance verification is unavailable; or credentials, elevated permissions, destructive actions or release are requested.
