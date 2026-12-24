# Bee Swarm Simulator — Master Spatial & Map Reference Database

**Project:** Honeycomb Valley (3D Browser Game Inspired by Roblox Bee Swarm Simulator by Onett)  
**Updated:** 2026-12-23 *(Final Technical Audit — World-Unit Calibration, 4-Layer Coordinates, 23-Field Coverage & 4K Panorama Cross-Check)*  
**Primary Spatial Authorities:**
1. **`public/references/world-map/full-map/bss-topdown-primary.png`** — User-supplied `1080 × 1080` orthographic top-down render (exact 2D X/Z footprints, proportions, orientations, corridors, platform boundaries; captured during Beesmas).
2. **`public/references/world-map/full-map/bss-hive-roof-4k-panorama.png`** — User-supplied `3613 × 2007` 4K daytime Hive-wall panorama looking straight North (verifies default non-Beesmas materials, 3D elevation hierarchy, West→East `15 → 25` stone ramp climbing directly into `25` Lion Bee Gate, central Moon Amulet wall, Red HQ, Blue HQ, Science Bear/Yellow Cannon, and Dapper Bear hilltop).
3. **`public/references/world-map/full-map/bss-topdown-annotated.png`** — Generated engineering overlay matching the pixel boxes in this database (**not** counted as an original gameplay screenshot).
4. **`docs/VISUAL_REFERENCE_MANIFEST.md`** — Full 75-image verified manifest (`75` original downloaded gameplay/official references + `2` user-supplied originals + `1` generated overlay).

---

## 1. Authoritative Coordinate Convention (Single Unified Origin & 4-Layer Separation)

> **Origin Decision:** Earlier Stage 1 prototypes assumed a Hive-Row-centered origin (`HIVE_ROW_Z = +24.8`). That convention is **formally retired**. Every landmark, field, gate, ramp, and building in this database uses **one single authoritative origin**:
> - **Origin `(worldX = 0.0, worldY = 0.0, worldZ = 0.0)` = Starter Spawn Pad** at exact pixel **`(pxX = 447, pxY = 742)`** on `bss-topdown-primary.png` (`1080 × 1080`).

To prevent mixing Roblox studs, pixels, and Three.js units, **four distinct coordinate layers** are kept strictly separate:

| Layer | Symbol / Units | Exact Formula / Source | Role |
| :--- | :--- | :--- | :--- |
| **1. Source Image Pixels** | `(pxX, pxY)` in `px` | Direct pixel coordinates on `1080 × 1080` `bss-topdown-primary.png` (`pxX` increases East/right; `pxY` increases South/down) | Raw reproducible measurement from primary image |
| **2. Relative Map Coordinates** | `(relTileX, relTileZ)` in **flower tiles** | `relTileX = (pxX - 447) / 3.3546`, `relTileZ = (pxY - 742) / 3.3546` | Scale-independent BSS map distance from Spawn (`1 tile = 1 BSS flower patch`) |
| **3. Three.js World X/Z** | `(worldX, worldZ)` in **`wu`** (world units) | `worldX = (pxX - 447) * 0.20`, `worldZ = (pxY - 742) * 0.20` (`+X` East, `-Z` North, `+Z` South) | Arbitrary Three.js playable world units (NOT real-world physical metres!) |
| **4. Vertical Elevation Y** | `worldY` in **`wu`** (world units) | Triangulated strictly from 3D gameplay screenshots (`bss-hive-roof-4k-panorama.png`, `day-cycle-world-panorama.webp`, gate/ramp captures) — **never** derived from the flat 2D render | 3D terrain terrace & roof heights above Starter ground (`worldY = 0.0`) |

*(Roblox stud dimensions — e.g., `1 flower patch = 4 × 4 Roblox studs` — are NEVER mixed into Three.js coordinate columns.)*

---

## 2. Reproducible Calibration Proof & World-Unit Scaling Disclosure

### 2.1 Measured Pixel-to-Flower Ratio (Reproducible from `bss-topdown-primary.png`)

Measuring the rectangular green flower grids of **16 open-world fields (`31` independent axes)** directly on `bss-topdown-primary.png` (`1080 × 1080`) against published BSS flower grid counts yields an ultra-tight uniform orthographic scale:

| Field | Official BSS Grid | Measured Pixel Box (`1080×1080`) | Pixel Size (`W×H`) | `px / flower` (E–W) | `px / flower` (N–S) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Dandelion Field** | `36 × 18` (`648`) | `X∈[442, 563], Y∈[658, 718]` | `121 × 60` | `3.3611` | `3.3333` |
| **Blue Flower Field** | `43 × 17` (`731`, E–W) | `X∈[580, 724], Y∈[553, 610]` | `144 × 57` | `3.3488` | `3.3529` |
| **Sunflower Field** | `20 × 33` (`660`, N–S) | `X∈[316, 383], Y∈[595, 706]` | `67 × 111` | `3.3500` | `3.3636` |
| **Mushroom Field** | `32 × 23` (`736`) | `X∈[396, 504], Y∈[556, 634]` | `108 × 78` | `3.3750` | `3.3913` |
| **Clover Field** | `26 × 29` (`754`, N–S) | `X∈[615, 703], Y∈[614, 709]` | `88 × 95` | `3.3846` | `3.2759` |
| **Spider Field** | `28 × 26` (`728`) | `X∈[442, 536], Y∈[450, 536]` | `94 × 86` | `3.3571` | `3.3077` |
| **Bamboo Field** | `39 × 18` (`702`, E–W) | `X∈[572, 703], Y∈[447, 508]` | `131 × 61` | `3.3590` | `3.3889` |
| **Strawberry Field** | `22 × 26` (`572`) | `X∈[340, 414], Y∈[450, 536]` | `74 × 86` | `3.3636` | `3.3077` |
| **Cactus Field** | `33 × 18` (`594`) | `X∈[313, 424], Y∈[384, 444]` | `111 × 60` | `3.3636` | `3.3333` |
| **Pumpkin Patch** | `33 × 17` (`561`) | `X∈[313, 424], Y∈[316, 373]` | `111 × 57` | `3.3636` | `3.3529` |
| **Pine Tree Forest** | `23 × 31` (`713`, N–S) | `X∈[212, 290], Y∈[289, 393]` | `78 × 104` | `3.3913` | `3.3548` |
| **Rose Field** | `31 × 20` (`620`) | `X∈[202, 305], Y∈[577, 644]` | `103 × 67` | `3.3226` | `3.3500` |
| **Mountain Top Field** | `24 × 28` (`672`, N–S) | `X∈[551, 631], Y∈[313, 408]` | `80 × 95` | `3.3333` | `3.3929` |
| **Coconut Field** | `30 × 21` (`630`) | `X∈[261, 362], Y∈[859, 929]` | `101 × 70` | `3.3667` | `3.3333` |
| **Pepper Patch** | `21 × 27` (`567`, N–S) | `X∈[83, 154], Y∈[903, 994]` | `71 × 91` | `3.3810` | `3.3704` |
| **Stump Field (Circular)** | `563` flowers (`d = 26.774`) | Center `(878, 353)`, `r = 45 px` | `90 px` diam | `3.3615` | `3.3615` |
| **Pineapple Patch\*** | `33 × 23` (`759`, clipped/overhung) | Unobstructed `X∈[710, 795]`, full SW corner to `704..798`, `Y∈[288, 366]` | `94 × 78` (vis) | Overhung NW/NE\* | `3.3913` |

- **Verified Reproducible Orthographic Constant (`31` axes across `16` unobstructed fields):**
  - **Mean:** **`3.3546 px / flower tile`** (rounded **`3.35 px / flower`**)
  - **Standard Deviation:** **`± 0.0269 px`** (`0.8%` variance; `min = 3.2759`, `max = 3.3929`)
- **\*Pineapple Patch Overhang Finding (3× Zoom Confirmed):** On the N–S axis (`78 px / 23 = 3.3913 px/flower`), Pineapple Patch matches the exact scale. On the E–W axis, `3×` zoomed inspection proves Pro Shop's angled dark-grey roof overhangs its NW corner (`px 685..722`) and the Instant Converter pad roof overhangs its NE corner (`px 786..820`), leaving `X∈[704, 798]` (`~28` tiles) visible from straight above.

### 2.2 Explicit World-Unit Scaling Choice Disclosure (`wu`, NOT Real-World Metres)

- **Important Correction:** The multiplier **`0.20 wu / px`** is an **arbitrary Three.js world-unit (`wu`) design scaling choice** — **NOT** a real-world physical metre measurement.
- **Why `0.20 wu / px` was chosen:**
  - The Six-Hive Row spans `177 px` (`px X∈[358, 535]`). At `0.20 wu / px`, `177 × 0.20 = 35.4 wu` (`5.9 wu` per hive slab), which aligns within `1.6%` of our existing Stage 1 Six-Hive Row (`36.0 wu` / `6.0 wu` per slab), player avatar (`~1.8 wu` tall), and camera rig (`~10.4 wu` orbit radius).
  - Multiplying the measured pixel ratio by this chosen scale gives: **`3.3546 px/flower × 0.20 wu/px = 0.6709 wu / flower tile`** (rounded **`0.67 wu / flower tile`**).
  - *(For transparency: Roblox Studio's nominal stud conversion `4 studs × 0.28 m/stud` would yield `1.12 m/flower`, proving `0.67 wu` is a game-scale world unit, not physical metres.)*
- **Resulting Total World Dimensions (`wu`):**
  - **Full `1080 × 1080` Source Image Canvas:** `1080 × 0.20 = 216.0 wu × 216.0 wu` (`X ∈ [-89.4, +126.6] wu`, `Z ∈ [-148.4, +67.6] wu`).
  - **Active Playable Overworld Footprint** (`px X∈[68, 1068]`, `px Y∈[0, 1078]`): **`200.0 wu` (E–W) × `215.6 wu` (N–S)** (`worldX ∈ [-75.8, +124.2] wu`, `worldZ ∈ [-148.4, +67.2] wu`, `worldY ∈ [0.0, +18.5] wu`).

---

## 3. Complete 23-Field Coverage Matrix (Continuous Overworld vs. Challenge & Instanced Dimensions)

All **23 documented Bee Swarm Simulator fields** are explicitly accounted for and cleanly partitioned by spatial placement:

| # | Field Name | Classification | Zone / Access | Grid / Flowers | Source Pixels (`px`) | Rel Tiles from Spawn (`X, Z` center) | Three.js World (`wu`) `X`, `Z` Range | Size (`wu`) | Elev `Y` (`wu`) | On Continuous Overworld? |
| :---: | :--- | :--- | :---: | :---: | :--- | :---: | :--- | :---: | :---: | :---: |
| 1 | **Dandelion Field** | Regular Open-World | Starter (`0`) | `36×18` (`648`) | `[442..563, 658..718]` | `(+16.5, -16.1)` | `X[-1.0,+23.2]`, `Z[-16.8,-4.8]` | `24.2 × 12.0` | `0.0` | **YES** |
| 2 | **Sunflower Field** | Regular Open-World | Starter (`0`) | `20×33` (`660`) | `[316..383, 595..706]` | `(-29.1, -27.3)` | `X[-26.2,-12.8]`, `Z[-29.4,-7.2]` | `13.4 × 22.2` | `0.0` | **YES** |
| 3 | **Mushroom Field** | Regular Open-World | Starter (`0`) | `32×23` (`736`) | `[396..504, 556..634]` | `(+0.9, -43.8)` | `X[-10.2,+11.4]`, `Z[-37.2,-21.6]` | `21.6 × 15.6` | `0.0` | **YES** |
| 4 | **Blue Flower Field** | Regular Open-World | Starter (`0`) | `43×17` (`731`) | `[580..724, 553..610]` | `(+61.1, -47.8)` | `X[+26.6,+55.4]`, `Z[-37.8,-26.4]` | `28.8 × 11.4` | `0.0` | **YES** |
| 5 | **Clover Field** | Regular Open-World | Starter (`0`) | `26×29` (`754`) | `[615..703, 614..709]` | `(+63.2, -24.0)` | `X[+33.6,+51.2]`, `Z[-25.6,-6.6]` | `17.6 × 19.0` | `+3.5` | **YES** |
| 6 | **Spider Field** | Regular Open-World | 5-Bee (`5`) | `28×26` (`728`) | `[442..536, 450..536]` | `(+12.5, -74.2)` | `X[-1.0,+17.8]`, `Z[-58.4,-41.2]` | `18.8 × 17.2` | `+4.5` | **YES** |
| 7 | **Strawberry Field** | Regular Open-World | 5-Bee (`5`) | `22×26` (`572`) | `[340..414, 450..536]` | `(-20.9, -74.2)` | `X[-21.4,-6.6]`, `Z[-58.4,-41.2]` | `14.8 × 17.2` | `+4.5` | **YES** |
| 8 | **Bamboo Field** | Regular Open-World | 5-Bee (`5`) | `39×18` (`702`) | `[572..703, 447..508]` | `(+56.8, -78.8)` | `X[+25.0,+51.2]`, `Z[-59.0,-46.8]` | `26.2 × 12.2` | `+4.5` | **YES** |
| 9 | **Pineapple Patch** | Regular Open-World | 10-Bee (`10`) | `33×23` (`759`, overhung NW/NE) | `[710..795, 288..366]` *(full W to `704`)* | `(+91.1, -123.7)` | `X[+52.6,+69.6]`, `Z[-90.8,-75.2]` | `17.0 × 15.6` *(vis)* | `+9.5` | **YES** |
| 10 | **Stump Field** | Regular Open-World (Circular) | 10-Bee (`10`) | Circular (`563`) | Center `(878, 353)`, `r=45` | `(+128.5, -116.0)` | `X[+77.2,+95.2]`, `Z[-86.8,-68.8]` | `18.0` diam | `+9.5` | **YES** |
| 11 | **Cactus Field** | Regular Open-World | 15-Bee (`15`) | `33×18` (`594`) | `[313..424, 384..444]` | `(-23.4, -97.8)` | `X[-26.8,-4.6]`, `Z[-71.6,-59.6]` | `22.2 × 12.0` | `+9.5` | **YES** |
| 12 | **Pumpkin Patch** | Regular Open-World | 15-Bee (`15`) | `33×17` (`561`) | `[313..424, 316..373]` | `(-23.4, -118.5)` | `X[-26.8,-4.6]`, `Z[-85.2,-73.8]` | `22.2 × 11.4` | `+9.5` | **YES** |
| 13 | **Pine Tree Forest** | Regular Open-World | 15-Bee (`15`) | `23×31` (`713`) | `[212..290, 289..393]` | `(-58.4, -119.5)` | `X[-47.0,-31.4]`, `Z[-90.6,-69.8]` | `15.6 × 20.8` | `+9.5` | **YES** |
| 14 | **Rose Field** | Regular Open-World | 15-Bee (`15`) | `31×20` (`620`) | `[202..305, 577..644]` | `(-57.7, -39.2)` | `X[-49.0,-28.4]`, `Z[-33.0,-19.6]` | `20.6 × 13.4` | `+9.5` | **YES** |
| 15 | **Mountain Top Field** | Regular Open-World | 25-Bee (`25`) | `24×28` (`672`) | `[551..631, 313..408]` | `(+42.9, -113.7)` | `X[+20.8,+36.8]`, `Z[-85.8,-66.8]` | `16.0 × 19.0` | `+18.5` | **YES** |
| 16 | **Coconut Field** | Regular Open-World | 35-Bee (`35`) | `30×21` (`630`) | `[261..362, 859..929]` | `(-40.4, +45.3)` | `X[-37.2,-17.0]`, `Z[+23.4,+37.4]` | `20.2 × 14.0` | `+2.0` *(est.)* | **YES** |
| 17 | **Pepper Patch** | Regular Open-World | 35-Bee (`35`) | `21×27` (`567`) | `[83..154, 903..994]` | `(-97.9, +61.6)` | `X[-72.8,-58.6]`, `Z[+32.2,+50.4]` | `14.2 × 18.2` | `+6.0` *(est.)* | **YES** |
| 18 | **Ant Field** | **Overworld Enclosed Challenge** | 20-Bee (`20`) | `32×12` (`384`, arena box) | `[548..665, 973..1078]` | `(+47.5, +84.5)` | `X[+20.2,+43.6]`, `Z[+46.2,+67.2]` | `23.4 × 21.0` *(box)* | `+1.0` | **YES (Enclosed Box)** |
| 19 | **Hub Field** | **Separate Instanced Dimension** | Hive Hub Portal (`20-Bee`) | `697` flowers | Portal at `(705, 932)` | Portal `(+76.9, +56.6)` | Portal `(+51.6, +38.0)` | Separate Scene | `N/A` | **NO (Portal Instance)** |
| 20 | **Mixed Brick Field** | **Separate Instanced Challenge** | Retro Portal (`10-Bee`) | `19×19` (`361`) | Portal at `(895, 224)` | Portal `(+133.5, -154.4)` | Portal `(+89.6, -103.6)` | Separate Scene | `N/A` | **NO (Portal Instance)** |
| 21 | **Blue Brick Field** | **Separate Instanced Challenge** | Retro Portal (`10-Bee`) | Retro Arena | Portal at `(895, 224)` | Portal `(+133.5, -154.4)` | Portal `(+89.6, -103.6)` | Separate Scene | `N/A` | **NO (Portal Instance)** |
| 22 | **Red Brick Field** | **Separate Instanced Challenge** | Retro Portal (`10-Bee`) | Retro Arena | Portal at `(895, 224)` | Portal `(+133.5, -154.4)` | Portal `(+89.6, -103.6)` | Separate Scene | `N/A` | **NO (Portal Instance)** |
| 23 | **White Brick Field** | **Separate Instanced Challenge** | Retro Portal (`10-Bee`) | Retro Arena | Portal at `(895, 224)` | Portal `(+133.5, -154.4)` | Portal `(+89.6, -103.6)` | Separate Scene | `N/A` | **NO (Portal Instance)** |

**Summary:** `17` regular open-world fields + `1` enclosed overworld challenge field (`Ant Field`) + `1` instanced Hive Hub field (`Hub Field`) + `4` instanced Retro Swarm fields (`Mixed/Blue/Red/White Brick`) = **23 / 23 fields accounted for**. *(Note: `30-Bee` Onett's Platform has **0** normal flower fields.)*

---

## 4. Complete Landmarks, Hives, Gates, Shops, NPCs, Cannons, Paths & Caves Database

*(All rows use the single Spawn origin `(447, 742)` → `(0.0, 0.0, 0.0) wu` with all 4 coordinate layers separated.)*

### 4.1 Six Hives & All 7 Progression Gates

| ID | Landmark | Source Pixels (`px`) | Rel Tiles `(X, Z)` | Three.js World (`wu`) | Elev `Y` (`wu`) | Facing / Notes | Confidence |
| :--- | :--- | :--- | :---: | :--- | :---: | :--- | :--- |
| `S00_SPAWN` | **Starter Spawn Pad** *(Origin)* | `(447, 742)` | `(0.0, 0.0)` | `(0.0, 0.0)` | `0.0` | Faces North (`-Z`) | `VERIFIED-ORTHO` |
| `S00_HIVES` | **Six-Hive Row (Hives 1–6)** | `[358..535, 788..809]` | `[-26.5..+26.2, +13.7..+20.0]` | `X[-17.8,+17.6]`, `Z[+9.2,+13.4]` (`35.4×4.2`) | `0.0` | 6 slabs at `X ≈ -14.8, -8.9, -3.0, +2.9, +8.8, +14.7`; claim pads `Z = +6.8` | `VERIFIED-ORTHO` |
| `G05_BASIC` | **Gate 5 — Basic Bee Gate** | `(525, 550)` | `(+23.3, -57.2)` | `(+15.6, -38.4)` | `+4.5` | Faces South (`+Z`) atop sole `0→5` yellow ramp | `VERIFIED-ORTHO` |
| `G10_BRAVE` | **Gate 10 — Brave Bee Gate** | `(726, 434)` | `(+83.2, -91.8)` | `(+55.8, -61.6)` | `+9.5` | Faces South (`+Z`) atop East blue ramp past Bamboo | `VERIFIED-ORTHO` |
| `G15_HONEY` | **Gate 15 — Honey Bee Gate** | `(328, 444)` | `(-35.5, -88.8)` | `(-23.8, -59.6)` | `+9.5` | Faces South (`+Z`) atop West blue ramp into Cactus | `VERIFIED-ORTHO` |
| `G20_ANT` | **Gate 20 — Ant Gate** | `(575, 864)` | `(+38.2, +36.4)` | `(+25.6, +24.4)` | `+1.0` | Faces North-West (`-Z/-X`) behind Noob Shop / East Hives | `VERIFIED-ORTHO` |
| `G25_LION` | **Gate 25 — Lion Bee Gate** | `(614, 424)` | `(+49.8, -94.8)` | `(+33.4, -63.6)` | `+18.5` | Faces South (`+Z`) at East top of L-shaped `15→25` ramp | `VERIFIED-ORTHO` |
| `G30_BEAR` | **Gate 30 — Bear Gate** | `(560, 258)` | `(+33.7, -144.3)` | `(+22.6, -96.8)` | `+18.5` | Giant golden Bear-head arch + red/blue flanking walls | `VERIFIED-ORTHO` |
| `G35_WINDY` | **Gate 35 — Windy Bee Gate** | `(218, 835)` | `(-68.3, +27.7)` | `(-45.8, +18.6)` | `0.0` | Faces North-East (`+X/-Z`) immediately West of Ticket Tent | `VERIFIED-ORTHO` |

### 4.2 Important Shops, HQs & Crafting Halls

| ID | Shop / Building | Zone | Source Pixels (`px`) | Rel Tiles `(X, Z)` | Three.js World (`wu`) | Size (`wu`) | Elev `Y` (`wu`) | Confidence |
| :--- | :--- | :---: | :--- | :---: | :--- | :---: | :---: | :--- |
| `L00_NOOB` | **Noob Shop** | Starter | `[580..675, 712..770]` | `(+53.8, -0.3)` | `X[+26.6,+45.6]`, `Z[-6.0,+5.6]` | `19.0 × 11.6` | `0.0` | `VERIFIED-ORTHO` |
| `L00_STAR` | **Star Hall** *(Noob Shop Roof)* | Starter | `[580..675, 712..770]` | `(+53.8, -0.3)` | `X[+26.6,+45.6]`, `Z[-6.0,+5.6]` | Roof | `+7.5` | `VERIFIED-ORTHO` |
| `L00_HONEY` | **Honey Dispenser** | Starter | `(568, 764)` | `(+36.1, +6.6)` | `(+24.2, +4.4)` | `3.2 × 3.2` | `0.0` | `VERIFIED-ORTHO` |
| `L00_EGG` | **Basic Egg Shop + Converter** | Starter | `(412, 680..705)` | `(-10.4, -14.8)` | `X=-7.0`, `Z[-12.4,-7.4]` | `4.4 × 5.0` | `0.0` | `VERIFIED-ORTHO` |
| `L00_TREAT` | **Treat Shop** *(beside Mother)* | Starter | `[315..355, 555..592]` | `(-33.4, -50.2)` | `X[-26.4,-18.4]`, `Z[-37.4,-30.0]` | `8.0 × 7.4` | `0.0` | `VERIFIED-ORTHO` |
| `L00_TICKET` | **Ticket Tent + Blue Maze** | Starter | `[303..358, 804..854]` | `(-34.7, +25.9)` | `X[-28.8,-17.8]`, `Z[+12.4,+22.4]` | `11.0 × 10.0` | `0.0` | `VERIFIED-ORTHO` |
| `L00_BLUEHQ` | **Blue HQ** *(+ Bucko, Teleporter)* | Starter | `[740..875, 540..635]` | `(+107.5, -46.1)` | `X[+58.6,+85.6]`, `Z[-40.4,-21.4]` | `27.0 × 19.0` | `0.0` | `VERIFIED-ORTHO` |
| `L10_PRO` | **Pro Shop + Memory Match** | 10-Bee | `[636..720, 292..390]` | `(+68.9, -119.5)` | `X[+37.8,+54.6]`, `Z[-90.0,-70.4]` | `16.8 × 19.6` | `+9.5` | `VERIFIED-ORTHO` |
| `L10_DAPPER` | **Dapper Bear's Shop** *(angled)* | 10-Bee | `[840..1065, 170..290]` | `(+150.7, -152.6)` | `X[+78.6,+123.6]`, `Z[-114.4,-90.4]` | `45.0 × 24.0` | `+12.5` *(est.)* | `VERIFIED-ORTHO / EST-Y` |
| `L15_BADGE` | **Badge Bearer's Guild** | 15-Bee | `[128..232, 438..565]` | `(-79.6, -71.7)` | `X[-63.8,-43.0]`, `Z[-60.8,-35.4]` | `20.8 × 25.4` | `+11.0` | `VERIFIED-ORTHO` |
| `L15_RJ` | **Royal Jelly Shop** *(under Blue Cannon)* | 15-Bee | `[256..310, 490..560]` | `(-48.9, -64.7)` | `X[-38.2,-27.4]`, `Z[-50.4,-36.4]` | `10.8 × 14.0` | `+9.5` | `VERIFIED-ORTHO` |
| `L15_REDHQ` | **Red HQ** *(+ Riley, Sprout Summ.)* | 15-Bee | `[206..298, 648..722]` | `(-58.1, -17.0)` | `X[-48.2,-29.8]`, `Z[-18.8,-4.0]` | `18.4 × 14.8` | `+9.5` | `VERIFIED-ORTHO` |
| `L25_TOP` | **Mountain Top Shop** *(+ Wing)* | 25-Bee | `[488..550, 310..420]` | `(+21.5, -112.4)` | `X[+8.2,+20.6]`, `Z[-86.4,-64.4]` | `12.4 × 22.0` | `+18.5` | `VERIFIED-ORTHO` |
| `L35_PETAL` | **Petal Shop** *(under Wind Shrine)* | 35-Bee | `[71..161, 795..888]` | `(-98.7, +29.7)` | `X[-75.2,-57.2]`, `Z[+10.6,+29.2]` | `18.0 × 18.6` | `0.0` | `VERIFIED-ORTHO` |

### 4.3 Major NPCs & Quest Givers

| ID | NPC | Zone | Source Pixels (`px`) | Rel Tiles `(X, Z)` | Three.js World (`wu`) | Elev `Y` (`wu`) | Confidence |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `N00_BLACK` | **Black Bear** | Starter | `(323, 738)` | `(-37.0, -1.2)` | `(-24.8, -0.8)` | `0.0` | `VERIFIED-ORTHO` |
| `N00_MOTHER` | **Mother Bear** *(Striped Tent)* | Starter | `(374, 574)` | `(-21.8, -50.1)` | `(-14.6, -33.6)` | `0.0` | `VERIFIED-ORTHO` |
| `N00_BROWN` | **Brown Bear** *(+ Wealth Clock)* | Starter | `(755, 665)` | `(+91.8, -23.0)` | `(+61.6, -15.4)` | `+3.5` | `VERIFIED-ORTHO` |
| `N05_PANDA` | **Panda Bear** *(+ Gumdrop Shop)* | 5-Bee | `(630, 528)` | `(+54.6, -63.8)` | `(+36.6, -42.8)` | `+4.5` | `VERIFIED-ORTHO` |
| `N10_SCIENCE` | **Science Bear** *(above Blue HQ)* | 10-Bee | `(772, 495)` | `(+96.9, -73.6)` | `(+65.0, -49.4)` | `+11.5` | `VERIFIED-ORTHO` |
| `N10_DAPPER` | **Dapper Bear** *(in Dapper Shop)* | 10-Bee | `(950, 230)` | `(+149.9, -152.6)` | `(+100.6, -102.4)` | `+12.5` *(est.)* | `VERIFIED-ORTHO / EST-Y` |
| `N15_POLAR` | **Polar Bear** *(15→25 Ledge)* | 15-Bee | `(440, 428)` | `(-2.1, -93.6)` | `(-1.4, -62.8)` | `+14.0` | `VERIFIED-ORTHO` |
| `N15_HONEY` | **Honey Bee NPC** *(by Sticker Stack)* | 15-Bee | `(168, 345)` | `(-83.2, -118.3)` | `(-55.8, -79.4)` | `+11.5` | `VERIFIED-ORTHO` |
| `N15_ROBO` | **Robo Bear** *(+ Shop Bay)* | 15-Bee | `(163, 610)` | `(-84.7, -39.3)` | `(-56.8, -26.4)` | `+10.0` | `VERIFIED-ORTHO` |
| `N30_ONETT` | **Onett** *(30-Bee Platform)* | 30-Bee | `(560, 82)` | `(+33.7, -196.7)` | `(+22.6, -132.0)` | `+18.5` | `VERIFIED-ORTHO` |
| `N35_SPIRIT` | **Spirit Bear** *(+ Extreme MM)* | 35-Bee | `(218, 912)` | `(-68.3, +50.7)` | `(-45.8, +34.0)` | `+4.5` *(est.)* | `VERIFIED-ORTHO / EST-Y` |

### 4.4 Cannons, Slingshot, Teleporters & Portals

| ID | Transport Device | Zone | Source Pixels (`px`) | Rel Tiles `(X, Z)` | Three.js World (`wu`) | Elev `Y` (`wu`) | Destination |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `T00_RED_CAN` | **Red Cannon** | Starter | `(326, 774)` | `(-36.1, +9.5)` | `(-24.2, +6.4)` | `0.0` | Mountain Top Field (`25-Bee`) |
| `T00_SLING` | **Slingshot** | Starter | `(592, 622)` | `(+43.2, -35.8)` | `(+29.0, -24.0)` | `+1.5` | 10-Bee Pro Shop / 5-Bee Panda Bear |
| `T10_YEL_CAN` | **Yellow Cannon** | 10-Bee | `(775, 470)` | `(+97.8, -81.1)` | `(+65.6, -54.4)` | `+11.5` | Starter Spawn Pad `(0, 0)` |
| `T15_BLU_CAN` | **Blue Cannon** | 15-Bee | `(283, 475)` | `(-48.9, -79.6)` | `(-32.8, -53.4)` | `+12.0` | Starter Clover Field (`+42.4, -16.1`) |
| `T00_BLU_TEL` | **Blue Teleporter** | Starter | Inside Blue HQ `(805, 585)` | `(+106.7, -46.8)` | `(+71.6, -31.4)` | `0.0` | Behind Red Cannon / Ticket Tent |
| `T15_RED_TEL` | **Red Teleporter** | 15-Bee | Inside Red HQ `(250, 685)` | `(-58.7, -17.0)` | `(-39.4, -11.4)` | `+9.5` | Rock behind Science Bear (`10-Bee`) |
| `T10_RETRO` | **Retro Swarm Portal** | 10-Bee | `(895, 224)` | `(+133.5, -154.4)` | `(+89.6, -103.6)` | `+12.5` *(est.)* | Instanced Retro Lobby (4 Brick Fields) |
| `T20_HUB` | **Hive Hub Portal** | 20-Bee | `(705, 932)` | `(+76.9, +56.6)` | `(+51.6, +38.0)` | `+1.0` | Instanced Hive Hub (`Hub Field`) |

### 4.5 Major Paths, Ramps, Caves & Special Platforms

| ID | Feature | Source Pixels (`px`) | Three.js World (`wu`) | Dimensions / Grade | Elev `Y` (`wu`) | Confidence |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `P00_RAMP05` | **Single `0→5` Yellow Ramp** | `[507..545, 552..634]` | `X[+12.0,+19.6]`, `Z[-38.0,-21.6]` | `7.6 wu` wide × `16.4 wu` long (North) | `0.0 → +4.5` | `VERIFIED-ORTHO` |
| `P05_TERRACE` | **5-Bee Bright Yellow Terrace** | `[230..755, 444..552]` | `X[-43.4,+61.6]`, `Z[-59.6,-38.0]` | `105.0 × 21.6 wu` | `+4.5` | `VERIFIED-ORTHO` |
| `P05_MOON` | **Moon Amulet Cliff & Obby** | `(550, 442)` | `(+20.6, -60.0)` | Central cliff face between Spider & Bamboo | `+4.5 → +11.0` | `VERIFIED-ORTHO` |
| `P05_VICIOUS` | **Vicious Bee Egg Claim** | `(425, 470)` | `(-4.4, -54.4)` | `5.0 × 5.0 wu` between Spider & Strawberry | `+4.5` | `VERIFIED-ORTHO` |
| `P15_RAMP25` | **L-Shaped `15→25` Stone Ramp** | `(468,315)→(468,434)→(614,434)` | `(+4.2,-85.4)→(+4.2,-61.6)→(+33.4,-61.6)` | `5.6 wu` wide; climbs South then **West→East** directly into `25` Lion Gate *(confirmed in 4K panorama!)* | `+9.5 → +18.5` | `VERIFIED-ORTHO` |
| `P30_BRIDGE` | **30-Bee Narrow Stone Bridge** | `[544..575, 165..232]` | `X[+19.4,+25.6]`, `Z[-115.4,-102.0]` | `6.2 × 13.4 wu` over black void chasm | `+18.5` | `VERIFIED-ORTHO` |
| `P30_ONETT` | **Onett's Semicircular Platform** | `[508..613, 0..165]` | `X[+12.2,+33.2]`, `Z[-148.4,-115.4]` | `21.0 × 33.0 wu` (**0 flower fields**) | `+18.5` | `VERIFIED-ORTHO` |
| `C00_KING` | **King Beetle's Lair Doorway** | `(724, 608)` | `(+55.4, -26.8)` | Hidden door under Clover cliff at East Blue Flower | `0.0` | `VERIFIED-ORTHO` |
| `C00_COMM` | **Commando Chick Hideout** | `(765, 628)` | `(+63.6, -22.8)` | Vine cave between Blue HQ & Wealth Clock | `+3.5` | `VERIFIED-ORTHO` |
| `C10_TUNNEL` | **White Tunnel (Tunnel Bear)** | `(804, 340)` | `(+71.4, -80.4)` | Behind 10-Bee Instant Converter between Pineapple & Stump | `+9.5` | `VERIFIED-ORTHO` |
| `C15_WOLF` | **Werewolf's Cave** | `(418, 375)` | `(-5.8, -73.4)` | Rock cave between Cactus & Pumpkin below Polar Bear | `+9.5` | `VERIFIED-ORTHO` |
| `C20_GUMMY` | **Gummy Bee Egg Claim Ledge** | `(540, 888)..(524, 916)` | `X[+15.4,+18.6]`, `Z[+29.2,+34.8]` | Raised brown ledge linking to Six-Hive roof (→ Lair) | `+5.5` | `VERIFIED-ORTHO` |
| `C35_COCO` | **Coconut Cave** | `(260, 912)` | `(-37.4, +34.0)` | Rock cave behind Coconut Field (Coconut Crab) | `+2.0` *(est.)* | `VERIFIED-ORTHO / EST-Y` |
| `C35_SHRINE` | **Wind Shrine** *(atop Petal Cave)* | `[71..161, 795..888]` | `X[-75.2,-57.2]`, `Z[+10.6,+29.2]` | Shrine plateau directly above Petal Shop Cave | `+7.5` | `VERIFIED-ORTHO` |

---

## 5. Uncertain, Off-Map, Estimated & Seasonal Items (Explicit Honesty Log)

| Item | Location (`px` / `wu`) | Classification | Exact Status |
| :--- | :--- | :--- | :--- |
| **Beesmas Snowy Starter Floor, Red 5-Bee Floor & Honey Wreath** | Starter, 5-Bee, & `(565, 822)` | **SEASONAL SKIN** | Present only because `bss-topdown-primary.png` was captured during Beesmas. Default daytime palette verified from `bss-hive-roof-4k-panorama.png`: bright green Starter (`#58bf40`), bright yellow 5-Bee (`#edd02f`), no wreath. |
| **Detached Tan Square East of Blue HQ** | `px [916..1034, 582..695]` (`X[+93.8,+117.4]`) | **UNCERTAIN / OFF-MAP** | Detached room exterior with no surface path; most likely King Beetle's Lair interior chamber in Roblox Workspace. Keep off-overworld. |
| **Black Polygonal Void Behind Noob Shop (SE)** | `px [607..815, 715..905]` (`X[+32.0,+73.6]`) | **UNCERTAIN / INTERIOR** | Dark interior roof / cavity (hidden Demon Mask obby & tunnel behind Honey Dispenser). Render exterior cliff wall until secret-cave stage. |
| **Black Chasms Flanking 30-Bee Bridge** | `px X[200..508]` & `[613..835], Y[0..280]` | **VERIFIED VOID** | Abyss flanking `30-Bee` bridge & Moon Obby. |
| **Sky-Blue Outer Ribbons & Strips** | Far West `px X<128`, South of Hives, NE rim | **BOUNDARY / SKIRT** | Outer cliff borders, invisible walls, and West Cloud Obby ledges. |
| **Ant Field Southern Edge Crop** | `px Y = 1078..1080` (`Z ≈ +67.2 wu`) | **MINOR EDGE CROP** | Bottom border of `1080×1080` image grazes South wall of Ant Field box (`±1 wu` margin). |
| **Elevations of Dapper Hilltop, Coconut, Spirit & Pepper** | `10-Bee NE` & `35-Bee SW` | **ESTIMATED Y (`EST-Y`)** | X/Z are pixel-verified (`±0.2 wu`), while Y heights (`Dapper +12.5`, `Coconut +2.0`, `Spirit +4.5`, `Pepper +6.0 wu`) are estimated from perspective screenshots. |
| **Minor Label Shorthand on `bss-topdown-annotated.png`** | `CLOVER +3.5m` & Pineapple box `[710..795]` | **COSMETIC NOTE** | Existing PNG prints `+3.5m` (meaning `+3.5 wu`) and outlines Pineapple's unobstructed core `[710..795]` (excluding NW/NE roof overhangs to `[704..798]`). All other pixel coordinates match this database 1-to-1. |

---

## 6. Top-Down 3D Reconstruction Principles (Pending Phase 1 Approval)

- **Blueprint Only:** `bss-topdown-primary.png` is NEVER projected or applied as a ground texture.
- **Default Non-Beesmas Materials:** Directly match `bss-hive-roof-4k-panorama.png` (bright lime-green Starter & Clover grass, solid bright-yellow 5-Bee floor & `0→5` ramp, bright royal-blue `5→10` & `5→15` ramps, stepped tan/khaki mountain cliffs, bright blue glass Blue HQ, red-and-white barn Red HQ, yellow-green Badge Guild with chimney, dark charcoal Mountain Top Shop, golden Bear Gate with red/blue walls).
- **Multi-Axis Ramps:** Upgrade `WorldRampDef` to support cardinal directions (`N/S/E/W`) so the **L-shaped `15→25` stone ramp** (climbing South past Polar Bear, then **West→East** straight up the central cliff face into `25` Lion Bee Gate) works cleanly in physics and camera collision.
