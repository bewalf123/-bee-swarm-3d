# Reference Asset Audit (`docs/REFERENCE_ASSET_AUDIT.md`)

**Audit Date:** 2026-12-23  
**Scope:** Full inspection of all existing reference images in the workspace (`.playwright-cli/ref-*.png`) plus verification of the newly downloaded local reference library (`public/references/`).  
**Preservation Rule:** No original images were deleted or overwritten during this audit.

---

## Classification Legend

- **VALID GAMEPLAY REFERENCE** — Direct in-game screenshot, 3D model render, or real in-game UI capture from Roblox *Bee Swarm Simulator*.
- **VALID DOCUMENTATION REFERENCE** — Clean webpage capture of a verified Bee Swarm Simulator wiki article or fan reference containing mechanics tables, field dimensions, and embedded thumbnails (useful for specs, not a substitute for raw in-game visual assets).
- **BROKEN / 404** — Screenshot of a 404 error page, failed media shimmer/placeholder, or an obstructed cookie-consent modal blocking the page.
- **DUPLICATE** — Byte-for-byte duplicate of another image (verified via SHA-256 hash).
- **UNCERTAIN** — Ambiguous or unverified visual origin.

---

## Part 1 — Audit of Existing Reference Library (`.playwright-cli/ref-*.png`)

Total existing reference images inspected: **18**  
*(Note: `.playwright-cli/r1-*`, `r2-*`, `t12-*`, and `t13-*` are internal test screenshots of our own browser applet, not external Bee Swarm Simulator references, and are excluded from this external reference count.)*

| # | Filename | Bytes | SHA-256 (first 12) | What It Actually Depicts | Genuine BSS Ref? | Wiki Article vs In-Game? | 404 / Failed Load? | Duplicate? | Classification |
| :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `.playwright-cli/ref-basic-bee.png` | 452,283 | `d45f21cf3deb` | `beeswarmsimulatorwiki.com` **"404 — Page not found"** error page | No | Error page | **Yes (404)** | Primary of 5 identical 404s | **BROKEN / 404** |
| 2 | `.playwright-cli/ref-dandelion.png` | 452,283 | `d45f21cf3deb` | Identical **"404 — Page not found"** error page | No | Error page | **Yes (404)** | **Yes** (same SHA-256 as #1) | **BROKEN / 404** *(also DUPLICATE)* |
| 3 | `.playwright-cli/ref-map-clean.png` | 452,283 | `d45f21cf3deb` | Identical **"404 — Page not found"** error page | No | Error page | **Yes (404)** | **Yes** (same SHA-256 as #1) | **BROKEN / 404** *(also DUPLICATE)* |
| 4 | `.playwright-cli/ref-noob-shop.png` | 452,283 | `d45f21cf3deb` | Identical **"404 — Page not found"** error page | No | Error page | **Yes (404)** | **Yes** (same SHA-256 as #1) | **BROKEN / 404** *(also DUPLICATE)* |
| 5 | `.playwright-cli/ref-sunflower.png` | 452,283 | `d45f21cf3deb` | Identical **"404 — Page not found"** error page | No | Error page | **Yes (404)** | **Yes** (same SHA-256 as #1) | **BROKEN / 404** *(also DUPLICATE)* |
| 6 | `.playwright-cli/ref-roblox-bss.png` | 138,613 | `c7a093759a06` | Official Roblox game page metadata, but **media carousel is a grey loading shimmer** + cookie banner; zero gameplay art visible | Partial (text only) | Storefront webpage (failed media) | **Yes (failed image load)** | No | **BROKEN / 404** |
| 7 | `.playwright-cli/ref-wiki-bees.png` | 356,565 | `1aa932152357` | Dark **"Your privacy choices" cookie consent modal** completely covering blurred Bees wiki article | No (obstructed) | Obstructed wiki webpage | **Yes (blocked capture)** | No (superseded by #10) | **BROKEN / 404** |
| 8 | `.playwright-cli/ref-wiki-fields.png` | 257,636 | `4723010615dd` | Dark **"Your privacy choices" cookie consent modal** completely covering blurred Fields wiki article | No (obstructed) | Obstructed wiki webpage | **Yes (blocked capture)** | No (superseded by #13) | **BROKEN / 404** |
| 9 | `.playwright-cli/ref-basic-bee-real.png` | 444,550 | `ae5abc25ffd5` | Clean wiki article for *Basic Bee* showing stats, traits, and small embedded Basic Bee 3D render | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 10 | `.playwright-cli/ref-bees-clean.png` | 659,013 | `9bbcb721b3d1` | Clean wiki article for *Bees* showing overview text, egg icons, and small 46-bee grid thumbnail | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 11 | `.playwright-cli/ref-bssmeta.png` | 831,978 | `1679d43cde1f` | Clean homepage of *BSSMeta.org* (community guide hub with stylized fan artwork) | Yes (fan guide) | Community site screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 12 | `.playwright-cli/ref-dandelion-v2.png` | 532,840 | `6822daff4d8e` | Clean wiki article for *Dandelion Field* showing `36×18` dimensions, drops, and embedded infobox photo | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 13 | `.playwright-cli/ref-fields-clean.png` | 425,071 | `f7f00fdefa00` | Clean bottom section of *Fields* wiki page showing field list and related thumbnails (Pine Tree Forest, Flowers, Honey, Ant Challenge) | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 14 | `.playwright-cli/ref-flowers-v2.png` | 404,677 | `5a37a67fcdbe` | Clean wiki article for *Flowers* showing 5 flower tiers and Single/Double/Triple white, red, and blue tile graphics | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 15 | `.playwright-cli/ref-hive-clean.png` | 627,014 | `82efbaf14283` | Clean wiki article for *Hive* showing hive mechanics and cropped gallery thumbnails of 6-hive row and occupied hives | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 16 | `.playwright-cli/ref-mtn-top-v2.png` | 624,420 | `89e4789878fc` | Clean wiki article for *Mountain Top Field* showing `24×28` triple red/blue flower table and embedded infobox photo | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 17 | `.playwright-cli/ref-shop-real.png` | 403,844 | `fb8e16a999e4` | Clean wiki article for *Mountain Top Shop* showing shop building photo and item price table | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |
| 18 | `.playwright-cli/ref-sunflower-v2.png` | 608,974 | `0acbd0a00350` | Clean wiki article for *Sunflower Field* showing `20×33` flower distribution table and embedded infobox photo | Yes | Wiki article screenshot | No | No | **VALID DOCUMENTATION REFERENCE** |

### Existing Library Summary (`.playwright-cli/ref-*.png`)
- **VALID GAMEPLAY REFERENCE:** `0`
- **VALID DOCUMENTATION REFERENCE:** `10`
- **BROKEN / 404:** `8` *(5 exact 404 pages, 1 failed-shimmer Roblox storefront capture, 2 cookie-modal blocked captures)*
- **DUPLICATE:** `4` *(files #2–#5 are byte-for-byte identical copies of file #1, SHA-256 `d45f21cf3deb80eacf939931c27599e6cc27e25c1230fd662d1f76bc54de20e1`)*
- **UNCERTAIN:** `0`

---

## Part 2 — Repaired Local Visual Reference Library (`public/references/`)

To replace broken captures and separate documentation pages from genuine in-game visual assets, **41 direct in-game images and 3D renders** were verified on live HTTP 200 wiki pages and downloaded locally into `public/references/` (zero duplicates, zero 404s, all verified as valid WebP image files).

| Folder | Count | Classification | Contents |
| :--- | ---: | :--- | :--- |
| `public/references/world/` | 9 | **VALID GAMEPLAY REFERENCE** (8) + Official Promotional Thumbnail (1) | 5-Bee Basic Bee Gate, 10-Bee Brave Bee Gate, 15-Bee Honey Bee Gate, 25-Bee Lion Bee Gate, 30-Bee Bear Gate, Red Cannon, Black Bear NPC, Ticket Tent, official BSS game thumbnail with bees & bears |
| `public/references/fields/` | 10 | **VALID GAMEPLAY REFERENCE** | Sunflower Field (2 angles), Dandelion Field (front + above), Mushroom Field, Blue Flower Field (close + **full 1366×705 in-game screenshot with HUD**), Clover Field, Pine Tree Forest, Mountain Top Field |
| `public/references/bees/` | 11 | **VALID GAMEPLAY REFERENCE** | Basic Bee, Gifted Basic Bee, 46-Bee face icon roster grid, Bomber Bee, Brave Bee, Bumble Bee, Cool Bee, Hasty Bee, Looker Bee, Rad Bee, Honey Bee |
| `public/references/hive/` | 4 | **VALID GAMEPLAY REFERENCE** | Full 6-hive unclaimed row (with pads, arrows & Onett statue), single unclaimed 25-slot hive, modern filled claimed hive, Basic Bee hive hex slot close-up |
| `public/references/buildings/` | 5 | **VALID GAMEPLAY REFERENCE** | Noob Shop (with Honey Dispenser & Noob Bear), area behind Noob Shop, Star Hall entrance, Star Hall interior, Mountain Top Shop (with giant cube Basic Bee) |
| `public/references/hud/` | 2 | **VALID GAMEPLAY REFERENCE** | Modern in-game System Page panel (showing top menu bar icons & settings layout), in-game auto-jelly notification dialog *(note: full modern live gameplay HUD with top Honey/Pollen bars + bottom hotbar is still listed as missing below)* |

Full provenance (source page URL + asset URL + dimensions) for all 41 local images is recorded in `docs/REFERENCE_SOURCES.md`.

---

## Part 3 — Missing Important Visual References

Even after repairing the local library with 41 verified in-game assets, the following **3 high-priority visual references** were NOT found as standalone high-resolution screenshots on the verified wiki pages and should be provided or confirmed before visual rebuilding begins:

1. **Modern Full-Screen Live Gameplay HUD Screenshot** — We have a real classic-era full-screen gameplay screenshot (`public/references/fields/blue-flower-field-gameplay-wide.webp`) showing the top-left 6-icon menu bar, bottom-left buff icons, and bottom tool slot, plus the modern System Page (`public/references/hud/system-page-panel.webp`). However, we do **not** yet have a clean **modern live gameplay screenshot** showing the current **top-center Honey & Pollen capacity bars**, active **quest tracker**, and **1–7 consumable hotbar** together.
2. **Wide Establishing Shot of the Starting Area** — We have individual in-game shots of the 6-hive row, Noob Shop, Black Bear, Ticket Tent, Red Cannon, Sunflower Field, and Dandelion Field, but **not a single wide elevated screenshot** showing how the Hive Row, Starter Plaza, Noob Shop, Black Bear, and starter fields connect spatially in one frame.
3. **Wide Mountain Elevation & Gate Hierarchy Overview** — We have all 5 individual progression gates (5, 10, 15, 25, 30-Bee Gates) and Mountain Top Field/Shop, but **not a single wide exterior view of the full stepped mountain facade** showing how the lower, middle, and upper tiers stack visually from the Starter Zone.
