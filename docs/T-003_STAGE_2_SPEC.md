# T-003 — Stage 2: Flower Fields and Environment (Tasks 2.1–2.3)

**Status:** READY — owner authorized execution on 2026-12-24  
**Source roadmap:** `docs/PROJECT_PROGRESS.md`, Stage 2, original tasks 2.1–2.3.

## Goal
Complete original Stage 2 tasks 2.1–2.3: reconcile the data catalog for all 23 documented fields and gate metadata; implement the individual flower tile system; and populate the five Starter Meadow fields with live interactive flowers. Extend the existing game. Do not rebuild or replace functioning systems.

## Source material
Read and cite `docs/MAP_REFERENCE_DATABASE.md`, `docs/GAME_MECHANICS_DATABASE.md`, `docs/MAP_ACCURACY_AUDIT.md`, `docs/VISUAL_DESIGN_GUIDE.md`, `docs/VISUAL_REFERENCE_MANIFEST.md`, `docs/PROJECT_PROGRESS.md`, and relevant assets in `public/references/`. Treat repository evidence as the project baseline; distinguish verified facts from unverified values.

## Mandatory baseline audit
The imported source already contains `ALL_OVERWORLD_FIELDS`, `STARTER_FIELD_PLOTS`, `PORTAL_INSTANCED_FIELDS` in `src/game/world/worldTerrain.ts`, and existing field-bed / prop rendering in `src/game/world/WorldEnvironment.ts`. Audit these before editing. The map database classifies 23 fields as 17 regular overworld + 1 enclosed Ant + 1 instanced Hub + 4 instanced Retro Brick fields. The mechanics reference describes white/red/blue flowers, five sizes, colour matching, depletion and regrowth. Do not duplicate existing work or assume metadata is complete merely because arrays exist.

## Work package 2.1 — 23-field catalog and gate metadata
- Reconcile existing definitions against the local reference database and manifest.
- Account for exactly 23 distinct fields with explicit categories: 17 regular, 1 Ant, 1 Hub, 4 Retro Brick.
- Keep continuous overworld fields separate from instanced/portal fields.
- For each field, retain stable ID, canonical name, zone, category, required bee count, shape/dimensions or radius, elevation/coordinates, flower-grid dimensions/count, primary colour/distribution, and evidence/confidence only where documented.
- Reconcile all seven progression gate metadata records from sources. Do not invent coordinates, requirements or behaviour; mark conflicts/missing values unverified.
- Add validation for unique IDs, expected category counts, valid dimensions/metadata and valid gate references. Do not silently coerce unknown data.

## Work package 2.2 — Individual flower tile system
- Implement or complete reusable flower tile data and rendering for white, red and blue flowers.
- Support five documented sizes (single, double, triple, large, star) and source-backed pollen multipliers/base values in one typed data definition.
- Implement per-flower pollen health/depletion and deterministic timed regeneration. Harvesting visibly depletes/sinks the tile; regeneration restores it smoothly.
- Use instanced rendering or an equivalent measured approach suitable for dense fields; avoid thousands of high-overhead independent meshes.
- Bound lifecycle and memory use; reuse/dispose resources correctly and avoid per-frame allocations where practical.
- Expose a narrow harvest/depletion interface for later collection-tool work. Do not implement tools, backpack capacity, honey conversion, bee abilities or economy.

## Work package 2.3 — Five interactive Starter Meadow fields
- Populate Sunflower, Dandelion, Mushroom, Blue Flower and Clover fields with live flower tiles using existing calibrated plot bounds and elevations.
- Use documented grid dimensions/distributions only when verified. Mark gaps/conflicts unverified; do not claim exact parity without evidence.
- Keep instances inside field boundaries and clear of blocking structures/colliders.
- Make flowers interactable through the narrow 2.2 interface and test a full depletion/regeneration cycle.
- Preserve existing field IDs, names, positions, themes and landmarks unless evidence proves a defect directly in scope.

## Acceptance criteria
- [ ] Exactly 23 distinct catalog entries with 17 regular + 1 Ant + 1 Hub + 4 Retro Brick classification.
- [ ] Seven gate metadata records reconciled with source docs; unknowns/conflicts remain unverified.
- [ ] Typed, centralized flower colour and five-size definitions backed by imported mechanics references.
- [ ] Deterministic unit tests for depletion, visible state and regeneration (injectable clock/tick; no flaky wall-clock tests).
- [ ] Five Starter Meadow fields populated with dense interactive instances bounded by their calibrated plots.
- [ ] Existing engine, physics, camera, terrain and save tests remain passing; TypeScript validation and production build pass.
- [ ] Desktop and mobile browser verification includes harvest/regrowth, field boundaries, no console errors and before/after screenshots.
- [ ] Performance measured at representative field populations; report instance counts and limitations, not unmeasured claims.
- [ ] Complete clean secret scan; PR lists changed files and exact test commands/results.

## Scope / protected systems
Expected: field catalog/data modules, flower data/state/rendering modules, narrowly necessary world/game-loop integration, tests and evidence docs. Protect existing engine, renderer setup, player movement/camera, save schema, HUD, calibrated terrain and plot coordinates. Any out-of-scope file change must be justified and minimized.

## Explicitly out of scope
- Original task 2.4 (mid/upper field placement, field gates and bee-count unlock checks) — separate follow-up.
- Collector tools/patterns, backpack, pollen-to-honey conversion, economy, bee AI/abilities, NPC quests, combat/mobs, equipment/planters, seasonal events.
- Map rebuild, coordinate changes based on assumptions, replacing references, proprietary game assets.
- Production deployment, release, publishing, paid services or credential/permission changes.

## Execution protocol
1. Read `AGENT_BRIDGE.md`, `PROJECT_STATE.json`, this specification and cited docs/assets.
2. Ensure PR #5's roadmap recovery is merged before treating its tracker edits as canonical; do not race that PR.
3. Create implementation branch `agent/T-003-stage-2-fields-implementation` from latest main; never push directly to main.
4. Record baseline and inspect all field/flower code; checkpoint before edits.
5. Implement in small commits; update progress/report docs only with verified facts.
6. Run targeted tests, full unit tests, lint, build, complete secret scan, browser visual and performance checks.
7. Open PR; independent reviewer must approve exact current head SHA. Guarded Actions may merge only after required checks and independent approval.
8. No deployment or release.

## Stop conditions
Stop and report if sources conflict; required behaviour needs protected-system rewrites; existing functionality cannot be verified; tests/security checks fail; visual/performance verification is unavailable; or credentials, elevated permissions, destructive actions or release are requested.
