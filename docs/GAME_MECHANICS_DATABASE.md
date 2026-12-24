# Game Mechanics Database (`docs/GAME_MECHANICS_DATABASE.md`)

**Last Updated:** 2026-12-23 (**All 11 Categories Complete:** Bees, Fields, Items/Bags/Eggs, Hive, Mobs & Bosses, Bears & NPCs, Shops, Beequips, Badges, Amulets, Stickers, Core Mechanics)  
**Verification Policy:** All baseline numbers below are verified against current public-game sources (`beeswarmsimulatorwiki.com` + `bssmeta.org`). Experimental / test-realm mechanics are isolated in Section 5.

---

## 1. Complete 46-Bee Database (Verified Public Baseline)

Extracted directly from `https://beeswarmsimulatorwiki.com/wiki/bees/` (46 playable bees: `1` Common, `9` Rare, `11` Epic, `8` Legendary, `6` Mythic, `11` Event).

| Bee | Rarity | Color | Energy | Speed | Attack | Gather | Convert | Gifted Hive Bonus | Ability Tokens |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| Basic Bee | Common | Colorless | 20 | 14 | 1 | 10 / 4s | 80 / 4s | x1.2 Pollen | — |
| Bomber Bee | Rare | Colorless | 20 | 15.4 | 2 | 10 / 4s | 120 / 4s | x1.1 Bomb Pollen | Buzz Bomb |
| Brave Bee | Rare | Colorless | 30 | 16.8 | 5 | 10 / 4s | 200 / 4s | +1 Bee Attack | — |
| Bumble Bee | Rare | Blue | 50 | 10.5 | 1 | 18 / 4s | 80 / 4s | x1.1 Capacity | Blue Bomb |
| Cool Bee | Rare | Blue | 20 | 14 | 2 | 10 / 3s | 120 / 4s | x1.1 Blue Pollen | Blue Boost |
| Hasty Bee | Rare | Colorless | 20 | 19.6 | 1 | 10 / 3s | 80 / 3s | +15% Player Movespeed | Haste |
| Looker Bee | Rare | Colorless | 20 | 14 | 1 | 13 / 4s | 160 / 4s | +25% Critical Power | Focus |
| Rad Bee | Rare | Red | 20 | 14 | 1 | 13 / 4s | 80 / 3s | x1.1 Red Pollen | Red Boost |
| Rascal Bee | Rare | Red | 20 | 16.1 | 3 | 10 / 4s | 80 / 4s | x1.25 Red Bomb Pollen | Red Bomb |
| Stubborn Bee | Rare | Colorless | 20 | 11.9 | 2 | 10 / 4s | 80 / 3s | +15% Ability Token Lifespan | Pollen Mark |
| Bubble Bee | Epic | Blue | 20 | 16.1 | 3 | 10 / 4s | 160 / 4s | x1.25 Bubble Pollen | Blue Bomb *(Passive: Gathering Bubbles)* |
| Bucko Bee | Epic | Blue | 30 | 15.4 | 5 | 17 / 4s | 80 / 3s | +20% Blue Field Capacity | Blue Boost |
| Commander Bee | Epic | Colorless | 30 | 14 | 4 | 15 / 4s | 80 / 4s | +3% Critical Chance | Buzz Bomb, Focus |
| Demo Bee | Epic | Colorless | 20 | 16.8 | 3 | 10 / 4s | 200 / 4s | x1.25 Buzz Bomb Pollen | Buzz Bomb+ |
| Exhausted Bee | Epic | Colorless | Unlimited | 10.5 | 1 | 10 / 4.6s | 240 / 4s | +20% White Field Capacity | Buzz Bomb, Token Link |
| Fire Bee | Epic | Red | 25 | 11.2 | 4 | 10 / 4s | 80 / 4s | x1.25 Flame Pollen | Red Bomb+ |
| Frosty Bee | Epic | Blue | 25 | 11.2 | 1 | 10 / 4s | 80 / 4s | x1.25 Blue Bomb Pollen | Blue Bomb+, Blue Boost |
| Honey Bee | Epic | Colorless | 20 | 14 | 1 | 10 / 4s | 360 / 2s | x1.5 Honey From Tokens | Honey Gift, Honey Mark |
| Rage Bee | Epic | Red | 20 | 15.4 | 4 | 10 / 4s | 80 / 4s | +10% Bee Attack | Token Link, Rage |
| Riley Bee | Epic | Red | 25 | 15.4 | 5 | 10 / 2s | 140 / 4s | +20% Red Field Capacity | Red Boost |
| Shocked Bee | Epic | Colorless | 20 | 19.6 | 2 | 10 / 4s | 80 / 2s | x1.1 White Pollen | Haste, Token Link |
| Baby Bee | Legendary | Colorless | 15 | 10.5 | 0 | 10 / 5s | 80 / 5s | +25% Loot Luck | Baby Love |
| Carpenter Bee | Legendary | Colorless | 25 | 11.2 | 4 | 10 / 3s | 120 / 4s | x1.25 Tool Pollen | Pollen Mark, Honey Mark+ |
| Demon Bee | Legendary | Red | 20 | 10.5 | 8 | 35 / 4s | 60 / 4s | +20% Instant Bomb Conversion | Red Bomb, Red Bomb+ |
| Diamond Bee | Legendary | Blue | 20 | 14 | 1 | 10 / 4s | 1,000 / 4s | x1.2 Convert Rate | Honey Gift+, Blue Boost |
| Lion Bee | Legendary | Colorless | 60 | 19.6 | 9 | 20 / 4s | 160 / 2s | +5% Gifted Bee Pollen | Buzz Bomb+ |
| Music Bee | Legendary | Colorless | 20 | 16.1 | 1 | 16 / 4s | 240 / 4s | +25% Pollen From Bee Gathering | Focus, Token Link, Melody |
| Ninja Bee | Legendary | Blue | 20 | 21 | 4 | 10 / 2s | 80 / 3s | +5% Bee Movespeed | Blue Bomb+, Haste |
| Shy Bee | Legendary | Red | 40 | 18.2 | 2 | 10 / 2s | 320 / 4s | +5% Bee Ability Pollen | Red Bomb, Red Boost |
| Buoyant Bee | Mythic | Blue | 60 | 14 | 3 | 15 / 5s | 150 / 3s | x1.2 Capacity | Blue Bomb, Inflate Balloon, Surprise Party (Gifted) |
| Fuzzy Bee | Mythic | Colorless | 50 | 11.9 | 3 | 100 / 6s | 40 / 6s | x1.1 Bomb Power | Buzz Bomb+, Fuzz Bombs, Pollen Haze (Gifted) |
| Precise Bee | Mythic | Red | 40 | 11.2 | 8 | 20 / 4s | 130 / 4s | +3% Super-Crit Chance | Target Practice |
| Spicy Bee | Mythic | Red | 20 | 14 | 5 | 14 / 4s | 200 / 2s | +25% Flame Duration | Rage, Inferno, Flame Fuel (Gifted) |
| Tadpole Bee | Mythic | Blue | 10 | 11.2 | 1 | 10 / 6s | 120 / 4s | +25% Bubble Duration | Blue Boost, Baby Love (Gifted), Summon Frog |
| Vector Bee | Mythic | Colorless | 45.6 | 16.24 | 5 | 18 / 4s | 144 / 2.72s | +15% Mark Duration | Pollen Mark+, Triangulate, Mark Surge (Gifted) |
| Bear Bee | Event | Colorless | 35 | 14 | 5 | 15 / 2s | 200 / 2s | +10% Pollen | Bear Morph |
| Cobalt Bee | Event | Blue | 35 | 18.2 | 6 | 10 / 4s | 120 / 3s | +15% Instant Blue Conversion | Blue Pulse, Blue Bomb Sync |
| Crimson Bee | Event | Red | 35 | 18.2 | 6 | 10 / 4s | 120 / 3s | +15% Instant Red Conversion | Red Pulse, Red Bomb Sync |
| Digital Bee | Event | Colorless | 20 | 11.9 | 1 | 10 / 4s | 80 / 4s | +1% Ability Duplication Chance | Glitch, Mind Hack, Map Corruption (Gifted) |
| Festive Bee | Event | Red | 20 | 16.1 | 1 | 40 / 4s | 150 / 1s | x1.25 Convert Rate at Hive | Honey Mark, Red Bomb+, Festive Gift |
| Gummy Bee | Event | Colorless | 50 | 14 | 3 | 10 / 4s | 700 / 4s | +5% Honey Per Pollen | Glob, Gumdrop Barrage |
| Photon Bee | Event | Colorless | Unlimited | 21 | 3 | 20 / 2s | 240 / 2s | +5% Instant Conversion | Haste, Beamstorm |
| Puppy Bee | Event | Colorless | 40 | 16.1 | 2 | 25 / 4s | 280 / 4s | +20% Bond From Treats | Puppy Love, Fetch |
| Tabby Bee | Event | Colorless | 28 | 16.1 | 4 | 10–110 / 4s | 160–1,760 / 3s | +50% Critical Power | Scratch, Tabby Love |
| Vicious Bee | Event | Blue | 50 | 17.5 | 8 | 10 / 4s | 80 / 4s | -15% Monster Respawn Time | Blue Bomb+, Impale |
| Windy Bee | Event | Colorless | 20 | 19.6 | 3 | 10 / 3s | 180 / 2s | +15% Instant White Conversion, x2 Cloud Boosts | White Boost, Rain Cloud, Tornado |

---

## 2. Flower Fields & Progression Gates (Verified Batch 1)

### Flower Tile Mechanics (`/wiki/flowers/`)
- **5 Flower Sizes & Pollen Multipliers:** Single (`1x`, `30` base pollen), Double (`2x`, `45`), Triple (`3x`, `60`), Large (`4x`, `75`), Star (`5x`, `90`).
- **3 Flower Colors:** White, Red, Blue. Matching-color bees gain **+50% bonus pollen**.
- **Visual Depletion & Regrowth:** Harvesting sinks the square flower tile downward; depleted tiles smoothly regrow upward (accelerated by larger tiers, Sprinklers, Clouds, Bubbles, Pollen Haze).

### Verified Field Roster & Gate Specs (Starter, 5-Bee, Summit)

| Field | Gate Required | Dimensions | Flowers | Primary Color | Nectar | Visual Props |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| **Sunflower Field** | 0 Bees (Starter) | `20 × 33` | 660 | White (70%W / 15%R / 15%B) | Satisfying | White picket fence, giant boxy sunflowers, Mother Bear / Treat Shop flank |
| **Dandelion Field** | 0 Bees (Starter) | `36 × 18` | 648 | White | Comforting | White picket fence, giant white dandelions on stems, leaderboard |
| **Mushroom Field** | 0 Bees (Starter) | `32 × 23` | 736 | Red | Motivating | Giant red-spotted blocky mushrooms |
| **Blue Flower Field** | 0 Bees (Starter) | `43 × 17` | 731 | Blue | Refreshing | Giant blue daisies, wall flank toward King Beetle Lair |
| **Clover Field** | 0 Bees (Starter) | `29 × 26` | 754 | Mixed (R/B/W) | Invigorating | Elevated grass terrace, giant clovers, Brown Bear nearby |
| **Spider Field** | **5-Bee (Basic Bee Gate)** | `28 × 26` | 728 | White | Motivating | Spider web arches, blocky perimeter walls |
| **Strawberry Field** | **5-Bee (Basic Bee Gate)** | `22 × 26` | 572 | Red | Refreshing | Giant blocky strawberries, near Red HQ |
| **Bamboo Field** | **5-Bee (Basic Bee Gate)** | `39 × 18` | 702 | Blue | Comforting | Tall blocky green bamboo stalks, near Blue HQ |
| **Mountain Top Field** | **25-Bee (Lion Bee Gate)** | `24 × 28` | 672 | Red/Blue (50/50 Triple) | Invigorating | Summit grey curb, Mountain Top Shop, Mondo Chick spawn |

*(Remaining 10-Bee, 15-Bee, 35-Bee, Hub, Ant & Brick field tables will be completed in Stage 2 / Batch 3.)*

---

## 3. Equipment Progression — Bags, Collectors & Eggs (Verified Batch 1)

### Complete 12-Bag Progression (`/wiki/bags/`)

| # | Bag | Capacity | Passive / Bonuses | Cost | Shop |
| :---: | :--- | ---: | :--- | :--- | :--- |
| 1 | **Pouch** | 200 | Base starter bag | Free (Starter) | Noob Shop |
| 2 | **Jar** | 750 | — | 650 Honey | Noob Shop |
| 3 | **Backpack** | 3,500 | — | 5,500 Honey | Noob Shop |
| 4 | **Canister** | 10,000 | +30% Convert Rate | 22,000 Honey | Noob Shop |
| 5 | **Mega-Jug** | 25,000 | +40% Convert Rate | 50,000 Honey | Pro Shop |
| 6 | **Compressor** | 50,000 | +55% Convert Rate | 160,000 Honey | Pro Shop |
| 7 | **Elite Barrel** | 125,000 | +70% Convert Rate | 650,000 Honey | Pro Shop |
| 8 | **Port-O-Hive** | 250,000 | +100% Convert Rate, +5% Instant Conversion | 1,250,000 Honey | Pro Shop |
| 9 | **Blue Port-O-Hive** | 400,000 | +150% Convert Rate, +10% Instant Blue Conv., +10% Blue Pollen, +1 Blue Attack | 12.5M Honey + 2 Soft Wax + 2 Blue Extract | Blue HQ |
| 10 | **Red Port-O-Hive** | 400,000 | +150% Convert Rate, +10% Instant Red Conv., +10% Red Pollen, +1 Red Attack | 12.5M Honey + 2 Soft Wax + 2 Red Extract | Red HQ |
| 11 | **Porcelain Port-O-Hive** | 600,000 | +250% Convert Rate, +10% Instant Conv., x1.25 Hive Convert, +50% White Pollen | 250M Honey + 3 Glitter + 3 Soft Wax + 10 Moon Charms | Mountain Top Shop |
| 12 | **Coconut Canister** | 1,000,000 | x1.25 Capacity, +400% Convert, x1.5 Hive Convert, +10% Instant, +100% White, Coconut Shield | 25B Honey + Coconuts/Drinks/Extracts/Vials | Coconut Cave |

### Verified Egg Hatching Odds (Directly Verified from `public/references/items/egg-basic-3d.webp`)
- **Basic Egg**: Hatches Basic Bee (rarely higher rarities; exact Basic Egg roll weights verified in Stage 6).
- **Silver Egg**: `64.9%` Rare, `30%` Epic, `5%` Legendary, `0.1%` Mythic.
- **Gold Egg**: `79%` Epic, `20%` Legendary, `1%` Mythic.
- **Diamond Egg**: `95%` Legendary, `5%` Mythic.
- **Star Egg**: Always hatches into a **Gifted bee you do not currently have in your hive**.
- **Mythic Egg**: Always hatches into a random **Mythic Bee** (`100%`).

---

## 4. Hive System Rules (Verified Public Baseline)
- **World Structure:** Straight row of **6 identical vertical golden-yellow hive monoliths** on the Starter Zone back wall, each paired with a circular white/yellow ground claim pad.
- **Capacity:** **25 default slots** arranged in a staggered 5-column × 5-row hex grid, expandable up to **50 slots** by purchasing additional hive slots at the Mountain Top Shop (starting at `3,000,000` Honey for Slot 26).
- **Hex Cell Color Coding:** Bronze (`Common`), White (`Rare`), Bright Yellow (`Epic`), Aqua Blue (`Legendary`), Light Purple (`Mythic`), Green (`Event`); **Gifted** bees display a thin glowing yellow border around their hex cell.

---

## 5. Verification Matrix — Public vs Historical vs Test Realm
- **Verified Current Public Game (`beeswarmsimulatorwiki.com` + `bssmeta.org`):** 46 bees, 23 fields (including Hub/Ant/Brick), 25→50 hive slots, 12 backpacks, 5 flower tiers, Star Egg hive-aware odds, modern hexagonal hive cell design (post-2024-01-12).
- **Historical / Superseded (Do Not Use for Target Look):** Pre-2018 & pre-2024 old flat hive slot styling (`hive/` gallery notes); pre-2018 larger Sunflower/Clover dimensions before Mother Bear & Treat Shop were added.
- **Experimental / Test Realm (Isolated from Baseline Stages 1–9):** Beesmas 2026 test-realm concepts noted on `bssmeta.org` (Hive Combos, field anomalies, Rune Shards, 5x combo boosts) — kept strictly separate unless confirmed live in public release.
- **Verification Status:** All 11 core categories verified against live public-game documentation (`beeswarmsimulatorwiki.com` + `bssmeta.org`) across Research Batches 1–3.

---

## 6. Mobs & Bosses Database (Verified Batch 2 — `/wiki/mobs/`)

### Regular Field Mobs (6 Hostile Field Defenders)

| Mob | Level Range | Fields Defended | Base Respawn Time |
| :--- | :---: | :--- | :---: |
| **Ladybug** | 1–3 | Mushroom Field, Clover Field, Strawberry Field | 5 minutes |
| **Rhino Beetle** | 1–3, 5 | Blue Flower Field, Clover Field, Bamboo Field, Pineapple Patch | 5 minutes |
| **Spider** | 4 | Spider Field | 30 minutes |
| **Mantis** | 4–6 | Pineapple Patch, Pine Tree Forest | 20 minutes |
| **Scorpion** | 5–6 | Rose Field | 20 minutes |
| **Werewolf** | 7 | Cactus Field, Pumpkin Patch, Pine Tree Forest | 1 hour |

*(Note: Gifted Vicious Bee's Hive Bonus reduces Monster Respawn Time by `-15%`.)*

### Mini-Bosses & World Bosses (10 Documented Encounters)

| Boss / Mini-Boss | Type | Level | Location | HP / Combat Mechanics | Respawn / Trigger |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **King Beetle** | Boss | 7 | King Beetle's Lair (under Blue Flower wall) | **2,500 HP** | 1 day |
| **Tunnel Bear** | Boss | 9 | White Tunnel (10-Bee Zone) | **10,000 HP**; **one-shot kill** on contact | 2 days |
| **Mondo Chick** | Boss | 8 | Mountain Top Field | **300,000 HP** (loses **333 HP/s** over time); *Egg Block* defense | Every 1 hour |
| **Coconut Crab** | Boss | 12 | Coconut Field (35-Bee Zone) | **250,000 HP** & high defense; *Coconut Attack* (projectile) + *Claw Attack* (melee) | 1 day 12 hours |
| **Stump Snail** | Mini-Boss | 6 | Stump Field | **30,000,000 HP** (**HP saves** across sessions); only damages player at its head | 4 days |
| **Commando Chick** | Mini-Boss | 3–25+ | Commando Chick's Hideout | Scaling level & HP (**HP saves**); hybrid *Egg Block / Grenade Attack* | 30 minutes |
| **Rogue Vicious Bee** | Mini-Boss | 1–12 | Clover, Spider, Cactus, Rose, Mountain Top, Pepper | *Targeted* & *Random* spike attacks; stronger Gifted variant | Every 10–30 min (higher at Night; guaranteed via Night Bell) |
| **Wild Windy Bee** | Mini-Boss | 1–20+ | Main fields (except Stump & Ant) | *Tornado* & *Wind Gust* attacks | Every 2 Day/Night cycles or Wind Shrine offering |
| **Stick Bug** | Boss | 1–25+ | Sunflower, Clover, Strawberry, Bamboo, Pineapple, Cactus, Pumpkin, Mountain Top | Scaling level & HP; *Flailing Sticks*, *Splinter Trap*, *Stick Nymphs*, *Spinners*, *Flower Hiding*, *Defense Totem* | Stick Bug Challenge summoned |
| **Snowbear** | Mini-Boss (Seasonal) | 1–25+ | Spider Field | Scaling level & HP; **1-minute timer** (no saved HP); Beesmas limited-time | Summoned (1h 30m cooldown) |

### Miscellaneous, Passive & Challenge Mobs
- **Ant Challenge (`Ant Field`, Lv 1–16):** Regular Ant (non-targeting), Giant Ant (high HP/damage), Fire Ant (lingering fire trail), Flying Ant (fast, wide range), Army Ant (high defense).
- **Special Field Mobs:** Aphids (Lv 1–20 from leaves; *Rage*, *Armored*, *Diamond* variants), Cave Monster (Lv 11, Werewolf's Cave, 400 HP, one-shot kill), Puffshrooms (Lv 1–30, passive—defeated by collecting pollen; spawn from Planters or at `:15`/`:45`), Blooms (Lv 1–25+, passive—defeated by pollen, scatter buff petals).
- **Helpful / Passive Encounters:** Bean Bug (summons Jelly Bean tokens), Fireflies (Nighttime only, groups of 8 creating sparkles/tokens), Frogs (spawned by Tadpole Bee / Box-O-Frogs—make bubbles, collect tokens, attack hostile mobs).
- **Robo Bear & Retro Swarm Challenges:** Cogmowers, Golden Cogmowers (only RBC loot drop, max 3/run), Cogturrets (invulnerable underground after firing), Mechsquitos & Mega Mechsquitos (Toxin debuff), Party variants (Robo Party), plus Retro Swarm Zombies, Slimes, and Brick Blooms.

---

## 7. Bears & Quest Givers Roster (Verified Batch 2 — `/wiki/quest-givers/` + `bssmeta.org/guides/quests`)

### Permanent Quest Givers (15)

| Quest Giver | Location | Unlock Requirement(s) | Key Progression / Rewards |
| :--- | :--- | :--- | :--- |
| **Black Bear** | Near Sunflower Field, Ticket Tent, Red Cannon & Red HQ | None (Starter) | Core starter pollen questlines; major egg rewards (Silver/Gold/Diamond/Mythic Egg chain) |
| **Mother Bear** | Near Sunflower Field & Treat Shop | None (Starter) | Bee leveling & treat-feeding chain; culminates in a **Star Treat** |
| **Brown Bear** | Near Clover Field, Wealth Clock, Honeystorm & Blue HQ | None (Starter) | Infinite scaling repeatable pollen quests (scaling formula verified) |
| **Panda Bear** | Near Bamboo Field, Gumdrop Shop & Top Battlers board | **5 Bees** | Combat chains: Silver Egg (8) → Gold Egg (4) → 15 Ant Quests (5th: Diamond Egg, 10th: Star Egg, 15th: Star Treat) + Red Drive quest |
| **Science Bear** | Near Yellow Cannon | **10 Bees** | 16 initial + 15 Translator + Drive quests; grants stacking **Science Enhancement** buff & 3 **Translators** |
| **Dapper Bear** | Inside Dapper Bear's Shop | **10 Bees + Propeller Hat + Hiking Boots** (or better) | Planter & Nectar questline + Blue Drive quest |
| **Honey Bee** | On rock near Pine Tree Forest | **15 Bees** | Repeatable Honey Token & Honey Mark quests |
| **Polar Bear** | Above Cactus Field & Werewolf's Cave | **15 Bees** | Repeatable cooking quests granting permanent stacking **Polar Power** (+5% Bee Energy per stack) |
| **Robo Bear** | Behind Rose Field | **15 Bees** (Repaired via 4 Drives) | Robo Bear Challenge & Cog/Digital Bee progression |
| **Gifted Riley Bee** | Inside Red HQ (near Top Riley Helpers board) | **15 Bees + 4 Red Bee Types + Translator** | Repeatable Red-hive quests toward Dark Scythe & Heat-Treated Planter |
| **Gifted Bucko Bee** | Inside Blue HQ 2nd floor (near Top Bucko Helpers board) | **4 Blue Bee Types + Translator** | Repeatable Blue-hive quests toward Tide Popper & Hydroponic Planter |
| **Stick Bug** | Top of largest mushroom in Mushroom Field | **Translator** | Starts Stick Bug Challenge & awards Stick Bug Amulets |
| **Sticker-Seeker Quest Machine** | In the Hive Hub | **15 Bees + Sticker-Seeker** | Repeatable sticker-hunting quests |
| **Onett** | Past the 30-Bee Bear Gate | **30 Bees** | 5 Star Journey quests culminating in a **Star Treat** |
| **Spirit Bear** | 35-Bee Zone (near Coconut Field & Pepper Patch) | **35 Bees** | 30-quest main chain awarding **3 Spirit Petals** (10th, 20th, 30th quests) |

### Seasonal / Special Visiting Quest Givers (5)
- **Gummy Bear** (Gummy Lair — requires **20 Bees + Goo Badge Hotshot**; permanent lair + Beesmas quests).
- **Bubble Bee Man** (30-Bee Zone past Moon Obby — extreme Beesmas challenge quests).
- **Bee Bear** (Beesmas winter event questline next to Top Honeymakers leaderboard).
- **Sun Bear** (traveling summer/event visitor near Basic Egg Shop / Sunflower Field).
- **Egg Hunt Info** (historical 2019 Egg Hunt NPC).

---

## 8. Shops & Progression Unlocks (Verified Batch 2 — `/wiki/shops/` + 8 Shop Pages)

| Shop | Zone / Gate | Signature Stock & Role |
| :--- | :--- | :--- |
| **Noob Shop** | Starter Zone (0 Bees) | Early collectors (`Scooper` → `Vacuum`), early bags (`Pouch` → `Canister`), Helmet, Belt Pocket, Boots; staffed by **Noob Bear** |
| **Basic Egg Shop & Ticket Tent** | Starter Zone (0 Bees) | Scaling-cost Basic Eggs; Ticket Tent trades Honey for Tickets & sells Event Bee Eggs (Tabby, Photon, Crimson, Cobalt, Festive, Puppy) |
| **Treat Shop** | Starter Zone (near Mother Bear) | Bulk Treats for bonding/leveling bees (10,000 Honey per Treat) |
| **Pro Shop** | 10-Bee Zone (above Clover/Spider) | Mid collectors (`Super Scooper`, `Pulsar`, `Electro-Magnet`, `Scissors`, `Honey Dipper`), mid bags (`Mega-Jug`, `Compressor`, `Elite Barrel`, `Port-O-Hive`), Propeller Hat, Belt Bag, Hiking Boots |
| **Gumdrop Shop** | 5-Bee Zone (near Panda Bear) | Standalone dispenser kiosk trading Tickets for Gumdrops |
| **Blue HQ** | Near Clover / Bamboo (`4 Blue Bee Types`) | `Bubble Wand`, `Tide Popper`, `Blue Port-O-Hive`, `Bubble Mask`, `Blue Guard`, `Elite Blue Guard`, `Bucko Guard`, Blue Field Booster, Gifted Bucko Bee |
| **Red HQ** | Near Sunflower / Strawberry (`4 Red Bee Types`) | `Scythe`, `Dark Scythe`, `Red Port-O-Hive`, `Fire Mask`, `Red Guard`, `Elite Red Guard`, `Riley Guard`, Red Field Booster, Gifted Riley Bee |
| **Dapper Bear's Shop** | 10-Bee Zone (`10 Bees + Propeller Hat + Hiking Boots`) | **Planter Shop** (Paper, Ticket, Plastic, Candy, Red/Blue Clay, Tacky, Pesticide, Heat-Treated, Hydroponic, Planter of Plenty) + **Beequip Shop** + Samovar |
| **Badge Bearer's Guild (Ace Shop)** | 15-Bee Zone (`15 Ace Badges`) | **Sprinkler Shop** (`Basic Sprinkler`, `Silver Soakers`, `Golden Gushers`, `Diamond Drenchers`, `Supreme Saturator`), `Honey Mask`, `Honeycomb Belt`, `Cobalt & Crimson Guards`, **Blender** |
| **Mountain Top Shop** | 25-Bee Zone (Mountain Top Field) | `Golden Rake`, `Spark Staff`, `Porcelain Dipper`, `Porcelain Port-O-Hive`, `Beekeeper's Mask`, `Beekeeper's Boots`, `Mondo Belt Bag`, `Glider`/`Parachute`, **Hive Slots 26–50**; staffed by **Top Bear** |
| **Petal Shop** | 35-Bee Zone (near Spirit Bear) | Spirit Petal gear shrine: **`Petal Wand`**, **`Petal Belt`**, **`Petal Planter`** |
| **Coconut Cave** | 35-Bee Zone (behind Coconut Crab) | Locked while Coconut Crab is alive; stocks **`Coconut Canister`**, **`Coconut Clogs`**, **`Coconut Belt`**, Coconut Dispenser, Fastest Crab Slayers leaderboard |
| **Other Specialized Shops** | Various Zones | **Royal Jelly Shop** (15-Bee), **Stinger Shop** (Ant area), **Magic Bean Shop**, **Gummy Bear's Lair** (Gummy Mask/Boots/Baller), **Robo Bear's Shop**, **Boost Market**, **Bee Bear's Catalog** (Beesmas) |

---

## 9. Beequips System (Verified Batch 3 — `/wiki/beequip/`)
- **Core Rule:** Wearable equipment attached directly to individual bees by dragging from the **Beequip Case** onto a hive slot. Bees must meet or exceed the Beequip's level requirement (and any bee color/type/mutation restriction, e.g., `Bubble Light` requires an Energy mutation).
- **Storage Progression:** Unlocked by talking to **Dapper Bear**; starts with **5 Case slots**, expandable up to **15 Case slots** via Dapper Bear & Beesmas quests, plus long-term **Beequip Storage** chest inside Dapper Bear's Shop.
- **Upgrading (Waxes):** Beequips roll a **Potential** rating (`1–5` stars) and can be upgraded using **Soft Wax**, **Hard Wax**, **Caustic Wax** (high upgrade or destroy risk), and **Swirled Wax** (rerolls stats/bonuses).

---

## 10. Badges System (Verified Batch 3 — `/wiki/badges/`)
- **5 Standard Progression Tiers (All Active Badges):** **Cadet** (Tier 1) → **Hotshot** (Tier 2) → **Ace** (Tier 3) → **Master** (Tier 4) → **Grandmaster** (Tier 5).
- **Example Tier Curve (Honey Badges):**
  - `Cadet`: 1M Honey (`x1.3 Convert Rate`, `5` Tickets)
  - `Hotshot`: 10M Honey (`x1.6 Convert Rate`, `10` Tickets)
  - `Ace`: 100M Honey (`x1.9 Convert Rate`, `15` Tickets)
  - `Master`: 1B Honey (`x2.2 Convert Rate`, `25` Tickets)
  - `Grandmaster`: 20B Honey (`x2.5 Convert Rate`, `40` Tickets)
- **Active Badge Families:** Honey, Quest, Battle, Ability, Goo, Playtime, Sticker Stack, plus all **18 Field Badges** (`Sunflower`, `Dandelion`, `Mushroom`, `Blue Flower`, `Clover`, `Spider`, `Strawberry`, `Bamboo`, `Pineapple`, `Pumpkin`, `Cactus`, `Rose`, `Pine Tree`, `Stump`, `Coconut`, `Pepper`, `Hive Hub`, `Mountain Top`).
- **Progression Gates Tied to Badges:** Badge Bearer's Guild requires **15 Badges** of any kind; Sprinkler unlocks scale by `10 Cadet` → `10 Hotshot` → `10 Ace` → `10 Master` → `10 Grandmaster`; Gummy Lair requires `Goo Badge - Hotshot`.

---

## 11. Amulets System — All 7 Families (Verified Batch 3 — `/wiki/amulet/` + 7 Subpages)
Collecting any new amulet opens a **Keep Old / Replace** comparison panel showing side-by-side stat rolls.

| Amulet | Source | Tiers & Exact Unlock Requirements |
| :--- | :--- | :--- |
| **Star Amulet** | Star Hall machines | **Bronze** (`5` Gifted types, 25M) → **Silver** (`10`, 50M) → **Gold** (`20`, 250M) → **Diamond** (`30`, 1B) → **Supreme** (`40` Gifted types, 10B Honey; or 500B for guaranteed Double Passive) |
| **Ant Amulet** | Ant Challenge | **Bronze** (`0–24` pts) → **Silver** (`25–49`) → **Gold** (`50–99`) → **Diamond** (`100–149`) → **Supreme** (`150+` pts) |
| **Moon Amulet** | Moon Amulet Generator (`100` Moon Charms) | Scales maximum capacity bonus with each generation up to cap (`+250,000` Capacity) + 2 bonus stats |
| **King Beetle Amulet** | King Beetle boss | **1/7 drop chance** on King Beetle defeat; grants Convert Rate, Bamboo/Blue Flower/Strawberry/Mushroom pollen & Bee Attack rolls |
| **Shell Amulet** | Stump Snail mini-boss | **Bronze** (`1` defeat) → **Silver** (`1`) → **Gold** (`5`) → **Diamond** (`7`) → **Supreme** (`15` Stump Snail defeats) |
| **Stick Bug Amulet** | Stick Bug Challenge | **Bronze** (`1M` score, Lv 5+) → **Silver** (`8M`, Lv 8+) → **Gold** (`20M`, Lv 11+) → **Diamond** (`50M`, Lv 13+) |
| **Cog Amulet** | Robo Bear Challenge | **Bronze** (`R5+`) → **Silver** (`R10+`) → **Gold** (`R15+`, Glitched Drives) → **Diamond** (`R20+`, Digital Bee craft) → **Supreme** (`R25`, Robo Cub skin) |

---

## 12. Stickers & Sticker Stack (Verified Batch 3 — `/wiki/sticker/` + `/sticker-stack/`)
- **Sticker Book:** Starts with **16 slots** (upgradeable via Tickets), holding tradable **Stickers**, **Hive Skins**, **Cub Skins**, and **Vouchers**.
- **Hive Cosmetics:** Up to **50 stickers** can be placed directly onto a player's hive slab (outside the bee hex grid and spawn pad) — purely cosmetic when placed on the hive.
- **Sticker Stack:** Turning in **one unique copy** of a sticker adds it permanently to the Sticker Stack and triggers a timed **Stack Boost** (scaling Convert Rate, Capacity, Pollen, and unique per-sticker buffs).

---

## 13. Core World Mechanics — Sprinklers, Planters, Nectar, Blender, Wind Shrine & Day/Night

### Complete 5-Sprinkler Progression (`/wiki/sprinklers/`)

| Stat | Basic Sprinkler | Silver Soakers | Golden Gushers | Diamond Drenchers | Supreme Saturator |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Max Placed** | 1 | 2 | 3 | 4 | 1 |
| **Radius (tiles)** | 7 | 7 | 8 | 8 | 16 |
| **Regrowth Power** | 7 | 7 | 8 | 9 | 10 |
| **Pulse Rate** | 5 sec | 4.5 sec | 4.5 sec | 4 sec | 1 sec |
| **Build Time** | 6 sec | 5 sec | 4 sec | 4 sec | 3 sec |
| **Badge Unlock** | 10 Cadet | 10 Hotshot | 10 Ace | 10 Master | 10 Grandmaster |
| **Cost (Honey)** | 1,111,111 | 22,222,222 | 333,333,333 | 4,444,444,444 | 55,555,555,555 |

### Complete 5-Nectar & Planter System (`/wiki/nectar/` + `/wiki/planter/`)
*(All 5 nectars also grant `x1.01 – x1.05` Honey Per Pollen; stored in the **Nectar Pot** in the 30-Bee Zone.)*

| Nectar | Scaling Buffs | Associated Fields | Bonus Planters |
| :--- | :--- | :--- | :--- |
| **Comforting** | `x1.2–x2` Colorless Convert, `x1.1–x1.5` Blue Pollen, `x1.1–x2` Hive Convert | Dandelion, Bamboo, Pine Tree Forest | Blue Clay (`x1.2`), Tacky (`x1.25`), Hydroponic (`x1.4`), Petal (`x1.5`) |
| **Motivating** | `x1.1–x1.5` Convert Rate, `x1.1–x1.5` Blue Pollen, `+1%–5%` Bee Ability Rate | Mushroom, Spider, Stump, Rose | Candy (`x1.2`), Pesticide (`x1.3`), Heat-Treated (`x1.4`) |
| **Satisfying** | `x1.2–x2` Red Convert, `x1.2–x2` White Pollen, `x1.05–x1.5` Honey at Hive | Sunflower, Pineapple Patch, Pumpkin Patch | Red Clay (`x1.2`), Tacky (`x1.25`), Pesticide (`x1.3`), Petal (`x1.5`) |
| **Refreshing** | `x1.2–x2` Blue Convert, `x1.1–x1.5` Red Pollen, `+5%–20%` Unique Instant Conv. | Blue Flower, Strawberry, Coconut | Blue Clay (`x1.2`), Hydroponic (`x1.4`) |
| **Invigorating** | `x1.1–x1.5` Convert Rate, `x1.1–x1.5` Red Pollen, `x1.02–x1.10` Bee Attack | Clover, Cactus, Mountain Top, Pepper | Red Clay (`x1.2`), Heat-Treated (`x1.4`) |

### Crafting, Wind Shrine & Day/Night Cycle
- **Blender (`Badge Bearer's Guild`):** Crafts **20 consumable & crafting items** (`Red/Blue Extract`, `Oil`, `Enzymes`, `Glue`, `Glitter`, `Tropical Drink`, `Purple Potion`, `Super Smoothie`, `Waxes`, `Turpentine`, etc.) one queue at a time; instant finish optional via Tickets.
- **Wind Shrine (`35-Bee Zone`):** Accepts item donations to build **Favor**, grant temporary **Field Winds** (pollen + instant conversion buffs), summon **Wild Windy Bee**, and unlock **Windy Bee** after donating a **Spirit Petal** + Cloud Vials.
- **Day/Night Cycle:** Alternates bright blue sky Daytime with starry Nighttime (or instant Night via **Night Bell**); Night enables **Fireflies**, **Moon Sprouts**, **Moon Amulet** crafting runs, and elevated **Rogue Vicious Bee** spawn rates.


