# Map Accuracy Audit — Current 3D World vs. Calibrated Top-Down BSS Reference

**Audit Date:** 2026-12-23 *(Final Technical Audit — World-Unit `wu` Convention & 4K Panorama Cross-Check)*  
**Inspected Codebase Files:** `src/game/world/worldTerrain.ts` & `src/game/world/WorldEnvironment.ts` *(read-only audit — ZERO game source files modified)*  
**Primary Spatial References:** `public/references/world-map/full-map/bss-topdown-primary.png` (`1080×1080`), `bss-topdown-annotated.png`, `bss-hive-roof-4k-panorama.png` (`3613×2007`), `docs/MAP_REFERENCE_DATABASE.md`, and `docs/VISUAL_REFERENCE_MANIFEST.md`.  
**Coordinate Standard:** Origin `(0.0, 0.0, 0.0)` = **Starter Spawn Pad** (`px 447, 742`); arbitrary Three.js world-unit scale **`0.20 wu / px`** (`3.3546 px / flower` → **`0.67 wu / flower tile`**; NOT physical metres).

---

## 1. Executive Summary

Comparing our Stage 1 terrain (`worldTerrain.ts`) directly against the pixel-calibrated `1080 × 1080` orthographic render AND the `3613 × 2007` 4K Hive-roof panorama confirms that **only the Six-Hive Row width (`36.0 wu` vs `35.4 wu`) and general North/South facing match**. Every macro-terrace, field proportion, ramp topology, and upper-zone layout diverges significantly from the real Bee Swarm Simulator world:

| Audit Dimension | Current `worldTerrain.ts` (`wu`) | Calibrated Top-Down & 4K Truth (`wu`) | Severity |
| :--- | :--- | :--- | :---: |
| **Macro-World Shape** | 4 centered nested rectangles (`[-42..42]`, `[-34..34]`, `[-24..24]`, `[-16..16]`) stacked symmetrically | Asymmetric branching world spanning **`200.0 × 215.6 wu`** (`X∈[-75.8,+124.2]`, `Z∈[-148.4,+67.2]`): wide `5-Bee` bar branching to **East `10-Bee`** & **West `15-Bee`**, **dead-center North `25-Bee`/`30-Bee` summit**, plus ground-level **SE `20-Bee`** and **SW `35-Bee`** wings | **CRITICAL** |
| **Zones Present** | `3 / 8` built (`0`, `5`, `10` stub); `35-Bee` wrongly placed atop `25-Bee`; `15`, `20`, `30` omitted | All **8 Zones** (`0`, `5`, `10`, `15`, `20`, `25`, `30` with **0 flower fields**, `35` SW wing) | **CRITICAL** |
| **Playable Bounds** | Clamped to `X∈[-42,+42], Z∈[-102,+31.5]` (`84 × 133.5 wu`) | Active overworld spans **`200.0 × 215.6 wu`** (`2.4×` wider E–W, `1.6×` deeper N–S) | **CRITICAL** |
| **23-Field Coverage** | `5` Starter plots only (all misplaced/mis-scaled); `0` upper plots; no instanced portal anchors | All **23 BSS fields** accounted for: `17` regular open-world + `1` enclosed overworld (`Ant Field`) + `5` strictly instanced via portals (`Hub Field` + `4` Retro Brick Fields) | **CRITICAL** |
| **Progression Gates (7)** | `2` interactive (`5`, `10`), `1` visual (`25` misplaced); `4` completely missing (`15`, `20`, `30`, `35`) | All **7 gates** pixel-calibrated, including South-facing **`25` Lion Gate at `(+33.4, -63.6, +18.5)`** atop the West→East central cliff ramp | **CRITICAL** |
| **Ramps & Connectivity** | `2` duplicate Starter→5 ramps; invalid straight-North `10→25` & `25→35` ramps | **1** `0→5` yellow ramp (`X∈[+12.0,+19.6]`); `5→10` East blue ramp; `5→15` West blue ramp; **L-shaped `15→25` stone ramp** climbing South past Polar Bear then **West→East** straight up the central cliff face into `25` Lion Gate; `30-Bee` narrow bridge | **CRITICAL** |
| **Buildings & NPCs** | Blue HQ wrong zone/elevation (`5-Bee` instead of Starter `Y=0`); Ticket Tent mirrored to East (`+24.6`) instead of SW (`-23.3`); Panda & Moon Amulet on West instead of East/Center | Exact calibrated footprints for all major shops, HQs, cannons, Slingshot, NPCs, caves, and platforms | **HIGH** |

---

## 2. Side-by-Side Numeric Discrepancy Audit (Unified Three.js `wu`, Origin = Spawn)

### 2.1 Starter Zone (`0 Bees`)

| Element | Current `worldTerrain.ts` (`X, Z, Y, W×D` in `wu`) | Calibrated Top-Down Truth (`X, Z, Y, W×D` in `wu`) | Exact Error / Required Fix |
| :--- | :--- | :--- | :--- |
| **Spawn Pad** | `(0.0, 0.0, 0.0)` | `(0.0, 0.0, 0.0)` *(Origin `px 447, 742`)* | **MATCH** — keep `(0, 0, 0)` as sole world anchor. |
| **Six-Hive Row** | `X[-18,+18], Z=+24.8, W=36.0` (pads `Z=+20.8`) | `X[-17.8,+17.6], Z[+9.2,+13.4], W=35.4` (pads `Z=+6.8`) | Width matches (`36.0` vs `35.4 wu`), but **currently `13.5 wu` too far South**! Pull North to `Z = +11.3` (pads `+6.8`). |
| **Dandelion Field** | `X[-6.5,+6.5], Z[-7.5,+3.5], 13.0×11.0` | `X[-1.0,+23.2], Z[-16.8,-4.8], 24.2×12.0` | Currently centered over Spawn and **half the true width** (`13.0` vs `24.2 wu`); shift NE to true `2:1` aspect (`36×18`). |
| **Mushroom Field** | `X[-29.5,-15.5], Z[-15.5,-8.5], 14.0×7.0` | `X[-10.2,+11.4], Z[-37.2,-21.6], 21.6×15.6` | **Displaced `23 wu` too far West** & `17 wu` too far South; belongs directly North of Spawn & West of `0→5` Yellow Ramp. |
| **Sunflower Field** | `X[-30.5,-16.5], Z[-5.5,+7.5], 14.0×13.0` | `X[-26.2,-12.8], Z[-29.4,-7.2], 13.4×22.2` | Width matches, but **currently square and `19 wu` too far South**; stretch to true `20×33` N–S corridor (`13.4×22.2 wu`). |
| **Blue Flower Field** | `X[+20,+32], Z[-15.5,-7.5], 12.0×8.0` | `X[+26.6,+55.4], Z[-37.8,-26.4], 28.8×11.4` | Correct E–W axis, but **less than half true length** (`12.0` vs `28.8 wu`) and **`20 wu` too far South/West**; must run East into Blue HQ. |
| **Clover Field** | `X[+29,+39], Z[-5,+6], Y=0.0, 10.0×11.0` | `X[+33.6,+51.2], Z[-25.6,-6.6], Y=+3.5, 17.6×19.0` | **Wrong elevation (`Y=0` vs `+3.5` plateau)**, `17 wu` too far South, and undersized. |
| **Noob Shop & Star Hall** | `X[+19.5,+27.5], Z[-2,+7.6]` (`Star Hall` missing) | `X[+26.6,+45.6], Z[-6.0,+5.6]` (`Star Hall` roof `Y=+7.5`) | Correct East side; shift `~12 wu` East, enlarge footprint, add **Star Hall** on roof. |
| **Ticket Tent** | `X[+21.8,+27.4], Z[+14.2,+19.8]` (**EAST!**) | `X[-28.8,-17.8], Z[+12.4,+22.4]` (**SOUTHWEST!**) | **Mirrored `48 wu` to the wrong side!** Belongs SW behind Red Cannon & directly North of `35-Bee` Coconut Field. |
| **Red Cannon** | `(-24.2, 0.0, +15.0)` | `(-24.2, 0.0, +6.4)` | Exact X coordinate! Pull `8.6 wu` North between Black Bear (`-0.8`) and Ticket Tent (`+12.4`). |
| **Black Bear** | `(-11.5, 0.0, +13.0)` | `(-24.8, 0.0, -0.8)` | Currently `13.3 wu` too far East & `13.8 wu` too far South; belongs South of Sunflower & North of Red Cannon. |
| **Blue HQ** | `X[+20,+31], Z[-34,-22.5], Y=+4.5` (**5-BEE!**) | `X[+58.6,+85.6], Z[-40.4,-21.4], Y=0.0` (**STARTER!**) | **Wrong zone, wrong elevation (`+4.5` vs `0.0`), `46 wu` too far West!** Must sit at East end of Blue Flower Field at `Y=0`. |
| **Missing Starter Landmarks** | Absent | **Basic Egg/Converter** `(-7,-10)`, **Mother Bear/Treat** `(-18.7,-33.7)`, **Slingshot** `(+29,-24,Y=+1.5)`, **King Beetle Door** `(+55.4,-26.8)`, **Brown Bear/Wealth Clock/Commando** `(+64,-15,Y=+3.5)` | Add on exact calibrated footprints. |

### 2.2 Progression Gates, Ramps & Upper/Outer Zones (`5` through `35` Bees)

| Zone / Element | Current `worldTerrain.ts` (`wu`) | Calibrated Top-Down & 4K Truth (`wu`) | Exact Error / Required Fix |
| :--- | :--- | :--- | :--- |
| **`0→5` Ramps & `5` Gate** | **2 ramps** (`X=-6` & `X=+14`, `Z[-17.5,-8.5]`); `5` Gate `(-6, +4.5, -18.2)` | **1 yellow ramp** (`X[+12.0,+19.6], Z[-38.0,-21.6]`); `5` Gate `(+15.6, +4.5, -38.4)` | Delete duplicate ramp; shift sole yellow ramp & `5` Gate right beside Mushroom Field. |
| **`5-Bee` Terrace (`Y=+4.5`)** | `X[-42,+42], Z[-40,-17]`, green grass, 0 fields, Panda West, Moon West | `X[-43.4,+61.6], Z[-59.6,-38.0]`, **solid bright yellow floor**, **Strawberry** `(-14,-49.8)`, **Vicious** `(-4.4,-54.4)`, **Spider** `(+8.4,-49.8)`, **Moon Obby** `(+20.6,-60)`, **Bamboo** `(+38.1,-52.9)`, **Panda** `(+36.6,-42.8)` | Shift `20 wu` North, widen East to `+61.6`, paint full deck yellow, add 3 fields, move Panda & Moon to true positions. |
| **`10-Bee` NE Wing (`Y=+9.5..+12.5`)** | Centered `X[-34,+34], Z[-64,-40]`; `10` Gate `(+4,-41)`; 0 fields | **East/NE Wing**: `10` Gate `(+55.8,-61.6)` → **Science Bear/Yellow Cannon** `(+65,-49,Y=+11.5)` directly above Blue HQ, **Pro Shop** `(+46,-80)`, **Pineapple** `(+61.1,-83.0)`, **Circular Stump** `(+86.2,-77.8, r=9)`, **Dapper Shop & Retro Portal** `(+101,-102,Y=+12.5)` | Replace centered tier with true East/NE wing (`X[+37.8,+123.6]`); relocate `10` Gate `+52 wu` East. |
| **`15-Bee` NW/W Wing (`Y=+9.5..+14.0`)** | **COMPLETELY MISSING** | **West/NW Wing**: `15` Gate `(-23.8,-59.6)` → **Cactus** `(-15.7,-65.6)`, **Pumpkin** `(-15.7,-79.5)`, **Werewolf** `(-5.8,-73.4)`, **Polar Bear** `(-1.4,-62.8,Y=+14)`, **Pine Tree** `(-39.2,-80.2)`, **Sticker Stack** `(-55.6,-79)`, **Badge Guild** `(-53.4,-48)`, **Blue Cannon/RJ** `(-32.8,-47.6)`, **Rose** `(-38.7,-26.3)`, **Robo Bear** `(-56.8,-26.4)`, **Red HQ** `(-39,-11.4)` | Build complete West/NW wing (`X[-63.8,-4.6]`) off `5-Bee` West blue ramp. |
| **`20-Bee` SE Wing (`Y=+1.0..+5.5`)** | **COMPLETELY MISSING** | **SE Ground Wing**: `20` Gate `(+25.6,+24.4)` → **Gummy Claim** `(+17,+32,Y=+5.5)`, **Hive Hub Portal** `(+51.6,+38.0)`, **Ant Field Box** `(+31.9,+56.7, 23.4×21.0)` | Build complete SE ground wing extending to `Z = +67.2`. |
| **`25-Bee` Summit (`Y=+18.5`)** | Centered `X[-24,+24], Z[-86,-64], Y=+15`; `25` Gate `(-10,-65)` off `10-Bee` | **Dead-Center North Summit**: **L-shaped `15→25` stone ramp** `(+4.2,-85.4)→(+4.2,-61.6)→(+33.4,-61.6)` climbing **West→East** into **`25` Lion Gate** `(+33.4,-63.6)` → **Mountain Top Field** `(+28.8,-76.3)` & **Mountain Top Shop + striped wing** `(+14.4,-75.4)` | Rebuild summit at `Y=+18.5` with true L-shaped wrap-around ramp from `15-Bee` (NOT `10-Bee`) and South-facing Lion Gate. |
| **`30-Bee` Platform (`Y=+18.5`)** | **COMPLETELY MISSING** | **`30` Bear Gate** `(+22.6,-96.8)` + red/blue walls → **Stone Bridge** `(+22.5,-108.7, 6.2×13.4)` over void chasm → **Onett's Platform** `(+22.7,-131.9, 21.0×33.0, 0 fields)` | Build golden Bear Gate, narrow bridge, void chasm, and Onett's platform (**no flower field**). |
| **`35-Bee` SW Wing (`Y=0..+7.5`)** | **WRONG LOCATION:** Placed atop `25-Bee` summit (`Y=+20.5, Z[-104,-86]`)! | **SW Wing**: **`35` Windy Gate** `(-45.8,+18.6)` beside Ticket Tent → **Coconut Field** `(-27.1,+30.4, Y=+2 est.)` South of Ticket Tent, **Spirit Bear** `(-45.8,+34, Y=+4.5 est.)`, **Pepper Patch** `(-65.7,+41.3, Y=+6 est.)`, **Wind Shrine/Petal Cave** `(-66.2,+19.9, Y=0/+7.5)` | **Delete fake `tier_35_bee` summit**; build authentic SW wing extending to `X=-75.2, Z=+50.4`. |

---

## 3. Phased 3D Reconstruction Plan (Awaiting Explicit Approval)

**Zero files in `/src/` have been modified.** Once approved, reconstruction proceeds in 4 unit-tested phases:
1. **Phase 1 — Calibrated Asymmetric Terrain & Multi-Direction Ramps (`src/game/world/worldTerrain.ts`):** Replace concentric tiers with calibrated plateaus (`wu`), upgrade `WorldRampDef` to support cardinal ramp axes (`N/S/E/W`) for the L-shaped `15→25` ramp, register all `17` regular open-world fields + `1` Ant Field box + portal anchors for the `5` instanced fields.
2. **Phase 2 — Starter Zone Full Re-Alignment (`WorldEnvironment.ts`):** Re-place Six-Hive Row (`Z=+11.3`), all 5 Starter fields, Noob Shop + rooftop Star Hall, Blue HQ (`Y=0`), SW Ticket Tent, Red Cannon, Black Bear, Mother Bear/Treat Shop, Basic Egg/Converter, Slingshot, King Beetle Door, and Brown Bear/Wealth Clock plaza.
3. **Phase 3 — All 7 Gates, Upper Mountain Wings & Outer Wings (`WorldEnvironment.ts`):** Construct all 7 gates, `10-Bee`, `15-Bee`, `20-Bee`, `25-Bee`, `30-Bee`, and `35-Bee` architectural silhouettes using default daytime non-Beesmas materials verified in `bss-hive-roof-4k-panorama.png`.
4. **Phase 4 — Automated Tests, Build & Visual Top-Down + Hive-Roof Verification:** Update unit tests, run `compile_applet` + `lint_applet`, and visually compare both an overhead orthographic render against `bss-topdown-annotated.png` and a Hive-roof north-facing render against `bss-hive-roof-4k-panorama.png`.

**Status: STOPPED — ZERO game code modified. Awaiting your explicit approval to begin Phase 1.**
