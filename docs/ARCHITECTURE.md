# Honeycomb Valley — System Architecture

## 1. Guiding Principles

- **Engine Independence**: The Three.js WebGL simulation (`src/game/`) runs inside an isolated DOM container (`<div ref={mountRef} />`) and never triggers 60 Hz React re-renders.
- **Single Authoritative Loop**: `GameEngine` owns one `THREE.Clock`-based simulation loop with clamped delta time (`dt <= 0.05s`) and automatic software-WebGL pacing (`afterDraw()`).
- **Data-Driven Design**: All game tables (bees, fields, tools, backpacks, quests, mobs, equipment) live in `src/data/` as typed records so values can be tuned or updated against verified references without rewriting gameplay logic.
- **Zero-Allocation Render Loop**: Scratch `THREE.Vector3`, `THREE.Quaternion`, and `THREE.Matrix4` objects are pre-allocated outside per-frame ticks.
- **Zero External Asset Dependencies**: All textures, materials, 3D models, environment reflections (`RoomEnvironment`), and audio synthesis (`Web Audio API`) are generated procedurally.

## 2. Directory Structure

```
src/
  game/
    core/          # Authoritative GameEngine, Renderer setup, Loop math, Audio synthesizer
    world/         # Deterministic worldTerrain height/zone queries, WorldEnvironment (tiers, ramps, paths, props, sky), StarterShowcaseScene
    save/          # Versioned SaveManager, schema & forward migrations (localStorage)
  data/            # Data-driven configuration tables (expanded progressively per stage)
  ui/
    hud/           # World-matched HUD overlays (Title, Playing HUD, Pause modal)
docs/
  PROJECT_PROGRESS.md
  ARCHITECTURE.md
  REFERENCE_SOURCES.md
  KNOWN_ISSUES.md
  CHANGELOG.md
```

## 3. Lifecycle & State Machine

`GameState` mirrors directly onto `document.body.dataset.state`:

- `title` — Live orbital camera tour over the sunlit starter meadow; gameplay HUD hidden; `Enter` / `Space` or clicking Play transitions immediately (`t = 0ms`) to `playing`.
- `playing` — Active simulation with world-matched perimeter HUD (`>= 85%` clear viewport).
- `paused` — Simulation frozen (`Escape` / `P` / Pause button); single focused Pause modal with Resume, Save Progress, and Title actions.

## 4. Save Data Architecture

`SaveManager` persists versioned JSON under `honeycomb_valley_save_v1` in `localStorage`. Every payload carries `schemaVersion`, `savedAt`, `player`, `economy`, `equipment`, `hive`, `progression`, and `settings`. Loading runs `migrateSaveData()` to safely upgrade older schemas without discarding player progress.
