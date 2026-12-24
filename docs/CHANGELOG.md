# Changelog

All notable changes to Honeycomb Valley are documented here by stage and task.

## [0.1.1] - 2026-12-23

### Stage 1 — Task 1.2: 3D Environment (Terrain, Hills, Mountain Tiers, Paths, Clouds & Props)
- Added deterministic terrain query module (`src/game/world/worldTerrain.ts`) with `sampleGroundHeight(x, z)`, `sampleFoothillHeight(x, z)`, `getZoneNameAt(x, z)`, and `clampToPlayableBounds(x, z)` covering the Starter Meadow, 5-Bee Terrace, 10-Bee Ridge, 25-Bee Mountain Top, 35-Bee High Summit, 5 walkable ramps, and rolling outer foothills.
- Built `WorldEnvironment` (`src/game/world/WorldEnvironment.ts`) featuring sculpted rolling perimeter hills, stepped grass-capped mountain cliff terraces, snow-tipped alpine horizon spires, triangular-prism walkable ramps with timber curbs, flagstone meadow trails, instanced oak & alpine pine trees, boulder clusters, split-rail wooden fences, and drifting layered sky clouds.
- Preserved the Task 1.1 Honeycomb Monument, animated showcase bees, and golden pollen motes inside the expanded world and refined mobile/desktop camera framing.
- Added deterministic terrain unit tests (`src/game/world/worldTerrain.test.ts`).

## [0.1.0] - 2026-12-23

### Stage 1 — Task 1.1: Project Initialization, Core Engine & Full-Screen 3D Canvas
- Initialized React + TypeScript + Three.js modular architecture (`src/game/core`, `src/game/world`, `src/game/save`, `src/data`, `src/ui/hud`).
- Configured Three.js `WebGLRenderer` with `ACESFilmicToneMapping`, `SRGBColorSpace`, procedural `RoomEnvironment` PBR reflections, automatic software-WebGL detection with `afterDraw()` pacing, responsive resize handling, and WebGL context-loss recovery.
- Built authoritative `GameEngine` single animation loop with clamped delta time (`<= 0.05s`) and zero-GC scratch math helpers.
- Added starter sunlit meadow clearing, procedural daytime sky dome, warm/cool lighting rig, composite procedural Honeycomb Monument, and three animated multi-part showcase bees to validate the engine loop.
- Built versioned `SaveManager` (`localStorage` + migration pipeline) and unit-tested core loop math and save persistence via `node:test`.
- Added Game Shell (`Title` -> `Playing` -> `Paused`), bespoke SVG Honeycomb Valley title crest, world-matched minimal HUD, and procedural Web Audio UI feedback.
- Created project documentation (`docs/PROJECT_PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/REFERENCE_SOURCES.md`, `docs/KNOWN_ISSUES.md`, `docs/CHANGELOG.md`).
