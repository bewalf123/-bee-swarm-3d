# Reference Sources & Verification Log (`docs/REFERENCE_SOURCES.md`)

**Last Updated:** 2026-12-23 (Research Mission — **All 3 Batches / 11 of 11 Categories Complete**)  
All URLs below were directly tested via HTTP fetch and headless Chromium (`playwright-cli`). Every inaccessible or blocked URL is logged honestly alongside its verified legitimate alternative source.

---

## 1. Status of All 11 Supplied Fandom Wiki URLs & 11 Supplied Image URLs

Every supplied `bee-swarm-simulator.fandom.com` article URL and `static.wikia.nocookie.net` image URL returned **HTTP 403 Forbidden (Cloudflare Turnstile bot protection: `"Just a moment..."`)** to both direct fetch and headless Chromium from this container environment. Per mission guidelines, **no invented or broken images were saved**; instead, every single one of the 11 categories was mapped to its exact verified **CC BY-SA 4.0** mirror article on `beeswarmsimulatorwiki.com` (which archives the Bee Swarm Simulator Fandom Wiki content and original images via `wikiassets.net`) and cross-checked with `bssmeta.org`.

### Supplied Fandom Articles (11/11 Blocked by HTTP 403 Cloudflare Turnstile -> 11/11 Mapped to Verified HTTP 200 Mirror & Researched)

| # | Category | Supplied Fandom URL | Direct / Browser Result | Verified Legitimate Alternative Source (HTTP 200) | Research Batch Status |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | **Bees** | `https://bee-swarm-simulator.fandom.com/wiki/Bees` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/bees/` | **Batch 1 Complete** (46-bee table + 18 models/icons) |
| 2 | **Items** | `https://bee-swarm-simulator.fandom.com/wiki/Items` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/items/` (+ `/tools/`, `/bags/`, `/egg/`, `/treat/`, `/royal-jelly/`) | **Batch 1 Complete** (12 bags, 8+ tools, eggs, jellies, treats) |
| 3 | **Bears & NPCs** | `https://bee-swarm-simulator.fandom.com/wiki/Category:Bears` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/quest-givers/` (+ 8 individual Bear/NPC pages) | **Batch 2 Complete** (15 permanent + 5 seasonal quest givers + 11 NPC assets) |
| 4 | **Shops** | `https://bee-swarm-simulator.fandom.com/wiki/Shops` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/shops/` (+ 11 individual shop pages) | **Batch 2 Complete** (Full 22-shop index + 16 shop/building assets) |
| 5 | **Beequips** | `https://bee-swarm-simulator.fandom.com/wiki/Beequip` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/beequip/` | **Batch 3 Complete** (Case, Storage, Wax rules + 7 assets) |
| 6 | **Badges** | `https://bee-swarm-simulator.fandom.com/wiki/Badges` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/badges/` | **Batch 3 Complete** (5 tiers Cadet–Grandmaster, all badge groups + 6 assets) |
| 7 | **Fields** | `https://bee-swarm-simulator.fandom.com/wiki/Fields` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/fields/` | **Batch 1 Complete** (All 5 starter + 5-bee + Mountain Top + Flowers) |
| 8 | **Mobs & Enemies** | `https://bee-swarm-simulator.fandom.com/wiki/Mobs` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/mobs/` | **Batch 2 Complete** (All 6 regular mobs, 10 bosses/mini-bosses, 26 special mobs + 15 assets) |
| 9 | **Mechanics** | `https://bee-swarm-simulator.fandom.com/wiki/Mechanics` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/mechanics/` (+ `/sprinklers/`, `/planter/`, `/blender/`, `/wind-shrine/`, `/nectar/`, `/day/night-cycle/`) | **Batch 3 Complete** (Tokens, Sprinklers, Planters, Nectar, Blender, Wind Shrine, Day/Night + 18 assets) |
| 10 | **Stickers** | `https://bee-swarm-simulator.fandom.com/wiki/Sticker` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/sticker/` (+ `/sticker-stack/`) | **Batch 3 Complete** (Sticker Book, 50-hive limit, Sticker Stack + 5 assets) |
| 11 | **Amulets** | `https://bee-swarm-simulator.fandom.com/wiki/Amulet` | **HTTP 403** (Cloudflare Turnstile) | `https://beeswarmsimulatorwiki.com/wiki/amulet/` (+ all 7 amulet pages) | **Batch 3 Complete** (All 7 Amulet families & tier thresholds + 10 assets) |

### Supplied Wikia Category Image URLs (All 11 Returned HTTP 403 Cloudflare Turnstile)
All 11 supplied `static.wikia.nocookie.net/bee-swarm-simulator/images/...` category icon URLs (`Bees-hive.png`, `Tools-hive.png`, `Bears-hive.png`, `Shops-hive.png`, `Beequip_Case.png`, `HoneyGrandmaster2.png`, `Pollens-hive.png`, `Mobs-hive.png`, `SystemPageIcon.png`, `Smile_sticker_icon.png`, `Amulets-hive.png`) returned **HTTP 403 (`text/html`, Cloudflare Turnstile)** and were **NOT** saved. Superior higher-resolution individual 3D renders and in-game screenshots were downloaded from `wikiassets.net` via the verified HTTP 200 mirror pages (see `docs/REFERENCE_ASSET_INDEX.md`).

---

## 2. Batch 1 Verified Individual & Cross-Check Articles

| Topic | Verified URL | HTTP Status | Images Loaded | Verification Role |
| :--- | :--- | :---: | :---: | :--- |
| Bees Master Page | `https://beeswarmsimulatorwiki.com/wiki/bees/` | 200 | 219 / 219 | Full 46-bee stats table, rarities, colors, gifted bonuses, 3D bee renders |
| Basic Bee | `https://beeswarmsimulatorwiki.com/wiki/basic-bee/index.html` | 200 | 66 / 66 | Basic & Gifted Basic 3D models, hive cell design, official game thumbnail |
| Fields Master Page | `https://beeswarmsimulatorwiki.com/wiki/fields/` | 200 | 13 / 13 | Complete 23-field index, Pine Tree Forest & Ant Challenge screenshots |
| Flowers Mechanics | `https://beeswarmsimulatorwiki.com/wiki/flowers/` | 200 | All loaded | 5 flower sizes (Single–Star), 3 colors (White/Red/Blue), regeneration rules |
| Sunflower Field | `https://beeswarmsimulatorwiki.com/wiki/sunflower-field/index.html` | 200 | 23 / 23 | `20×33` (660 flowers), Satisfying Nectar, white fence & sunflower props |
| Dandelion Field | `https://beeswarmsimulatorwiki.com/wiki/dandelion-field/index.html` | 200 | 32 / 32 | `36×18` (648 flowers), Comforting Nectar, giant dandelions & picket fence |
| Mushroom Field | `https://beeswarmsimulatorwiki.com/wiki/mushroom-field/` | 200 | All loaded | `32×23` (736 flowers), Motivating Nectar, giant red-spotted mushrooms |
| Blue Flower Field | `https://beeswarmsimulatorwiki.com/wiki/blue-flower-field/` | 200 | All loaded | `43×17` (731 flowers), Refreshing Nectar + **1366×705 full gameplay screenshot** |
| Clover Field | `https://beeswarmsimulatorwiki.com/wiki/clover-field/` | 200 | All loaded | `29×26` (754 flowers), Invigorating Nectar, elevated terrace layout |
| Spider / Strawberry / Bamboo Fields | `https://beeswarmsimulatorwiki.com/wiki/spider-field/`, `/strawberry-field/`, `/bamboo-field/` | 200 | All loaded | 5-Bee zone field dimensions (`28×26`, `22×26`, `39×18`) & nectars |
| Mountain Top Field | `https://beeswarmsimulatorwiki.com/wiki/mountain-top-field/` | 200 | 23 / 23 | `24×28` (672 triple Red/Blue flowers), 25-Bee gate requirement |
| Hive | `https://beeswarmsimulatorwiki.com/wiki/hive/` | 200 | 20 / 20 | 6-hive row, 25 default -> 50 max slots, rarity hex fills, Gifted yellow borders |
| Items Master Page | `https://beeswarmsimulatorwiki.com/wiki/items/` | 200 | 145 / 145 | Complete tool, material, and item reference renders |
| Tools & Bags | `https://beeswarmsimulatorwiki.com/wiki/tools/`, `/bags/` | 200 | 22 / 22 | Complete 12-bag capacity/cost table & collector progression |
| Egg, Royal Jelly & Treat | `https://beeswarmsimulatorwiki.com/wiki/egg/`, `/royal-jelly/`, `/treat/` | 200 | 321 / 321 | Egg rarity odds, Royal Jelly & Star Jelly rules, Treat & Dispenser visuals |
| Ability Tokens | `https://beeswarmsimulatorwiki.com/wiki/ability-tokens/` | 200 | 87 / 87 | Token icons and buff/ability token mechanics |
| Progression Gates | `/wiki/basic-bee-gate/`, `/brave-bee-gate/`, `/honey-bee-gate/`, `/lion-bee-gate/` | 200 | All loaded | Verified 5-, 10-, 15-, 25-, and 30-Bee Gate designs & placement |
| Starter Landmarks & Shops | `/wiki/starter-zone/`, `/noob-shop/`, `/star-hall/`, `/mountain-top-shop/`, `/red-cannon/`, `/system-page/` | 200 | All loaded | Noob Shop, Star Hall, Mountain Top Shop, Red Cannon, Black Bear, Ticket Tent, System Page UI |
| Current Public Cross-Check | `https://bssmeta.org/` & `https://bssmeta.org/guides/progression` | 200 | 58 / 58 | Current progression roadmap & separation of public vs Beesmas 2026 test-realm features |
| Official Roblox Listing | `https://www.roblox.com/games/1537690962/Bee-Swarm-Simulator` | 200 (text only) | Media shimmer failed | Official description & metadata verified; media carousel blocked/unloaded in headless Chromium |

---

## 3. Batch 2 Verified Hub, Bear/NPC & Shop Articles

| Topic | Verified URL | HTTP Status | Images Loaded | Verification Role |
| :--- | :--- | :---: | :---: | :--- |
| Mobs Master Page | `https://beeswarmsimulatorwiki.com/wiki/mobs/` | 200 | 44 / 44 | All 4 complete tables: Regular Mobs (6), Mini-Bosses (5), Bosses (5), Misc/Challenge Mobs (26) + 15 downloaded renders |
| Quest Givers Master Page | `https://beeswarmsimulatorwiki.com/wiki/quest-givers/` | 200 | All loaded | Complete 15 permanent + 5 seasonal/visiting Quest Givers with exact world locations & unlock requirements |
| Shops Master Page | `https://beeswarmsimulatorwiki.com/wiki/shops/` | 200 | All loaded | Master index of all 22 permanent & seasonal shops (Noob Shop through Coconut Cave, Dapper Bear's Shop, Robo Bear's Shop) |
| BSSMeta Quests Cross-Check | `https://bssmeta.org/guides/quests` | 200 | All loaded | Cross-checked questline milestones (Mother Bear Star Treat, Panda Bear 15 Ant quests, Science Bear Science Enhancement) |
| Individual Bears & NPCs (8 pages) | `/wiki/mother-bear/`, `/brown-bear/`, `/panda-bear/`, `/science-bear/`, `/polar-bear/`, `/spirit-bear/`, `/dapper-bear/`, `/onett/` | 200 | All loaded | Verified character 3D renders, quest series breakdowns, scaling formulas, and NPC zone context |
| Individual Shops (8 pages) | `/wiki/pro-shop/`, `/treat-shop/`, `/blue-hq/`, `/red-hq/`, `/badge-bearers-guild/`, `/petal-shop/`, `/dapper-bears-shop/`, `/coconut-cave/` | 200 | All loaded | Exterior/interior architecture, equipment displays, Planter displays, Petal shrine, and **1920×974 modern full-screen HUD** (`coconut-cave.webp`) |

---

## 4. Batch 3 Verified Hub & Subpage Articles (Final Batch)

| Topic | Verified URL | HTTP Status | Images Loaded | Verification Role |
| :--- | :--- | :---: | :---: | :--- |
| Beequips Master Page | `https://beeswarmsimulatorwiki.com/wiki/beequip/` | 200 | 27 / 27 | Beequip Case (5→15 slots), Storage chest, level/mutation rules, Soft/Hard/Caustic/Swirled Wax |
| Badges Master Page | `https://beeswarmsimulatorwiki.com/wiki/badges/` | 200 | 40+ loaded | Complete badge categories (Honey, Quest, Battle, Ability, Goo, Playtime, Sticker Stack, 18 Field Badges, Event, Obtainable/Inactive) & 5 tiers |
| Mechanics Master Page | `https://beeswarmsimulatorwiki.com/wiki/mechanics/` | 200 | All loaded | Master index of Bee, Player, Stat, and Environment mechanics |
| Stickers & Sticker Stack | `/wiki/sticker/`, `/wiki/sticker-stack/` | 200 | All loaded | Sticker Book (16 base slots), 50-sticker hive cap, Sticker Stack boost console & hidden sticker rules |
| Amulets Master + All 7 Families | `/wiki/amulet/`, `/star-amulet/`, `/ant-amulet/`, `/moon-amulet/`, `/king-beetle-amulet/`, `/shell-amulet/`, `/stick-bug-amulet/`, `/cog-amulet/` | 200 | All loaded | Complete Keep/Replace comparison mechanics, tier thresholds, passive rules & icons |
| Core Machines & Environment (6 pages) | `/wiki/planter/`, `/wiki/sprinklers/`, `/wiki/blender/`, `/wiki/wind-shrine/`, `/wiki/nectar/`, `/wiki/day/night-cycle/` | 200 | All loaded | All 5 Sprinklers table, 5 Nectar buffs & field/planter mappings, 20 Blender recipes, Wind Shrine, Day/Night world panoramas |

### Additional Broken / Failed Asset URLs Recorded Honestly
- `https://wikiassets.net/roblox-bss-b41783/images/da716e8b51ab478b84a1287af571d7979.webp` (`rascal-bee.webp` attempt in Batch 1) — **HTTP 404** (skipped cleanly).
- `https://beeswarmsimulatorwiki.com/wiki/planters/` (plural slug tested in Batch 3) — **HTTP 404** (resolved immediately to verified singular URL `https://beeswarmsimulatorwiki.com/wiki/planter/` HTTP 200).
- Legacy guessed wiki slugs (`/wiki/map/`, `/wiki/sunflower_field/`, `/wiki/dandelion_field/`, `/wiki/basic_bee/`, `/wiki/noob_shop/`) — **HTTP 404** (retired; see `docs/REFERENCE_ASSET_AUDIT.md`).
- **Batch 2 Downloads:** `36 / 36` succeeded (`0` failed). **Batch 3 Downloads:** `40 / 40` succeeded (`0` failed).


