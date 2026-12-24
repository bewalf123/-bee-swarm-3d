# Visual Design Guide (`docs/VISUAL_DESIGN_GUIDE.md`)

**Grounded Strictly In Inspected Local References (`public/references/`)**  
Every proportion, palette, and silhouette rule below was extracted directly from visually inspected in-game Bee Swarm Simulator images in `public/references/`.

---

## 1. Bees — Sharp Rectangular Cuboid Architecture
*Primary References:* `bees/basic-bee.webp`, `bees/bomber-bee.webp`, `bees/buoyant-bee.webp`, `bees/all-bees-grid.webp`
- **Core Body Silhouette:** Crisp sharp-edged **rectangular cuboid** (`width : height : length ≈ 1.0 : 1.0 : 1.35`) — **never** capsules, spheres, or organic insects.
- **Stripes:** Clean full-wrap vertical color bands around all 4 sides of the prism (e.g., Basic Bee: dark slate-navy front `#1b2631`, bright golden-yellow middle band `#e7c626`, dark slate-navy rear band, yellow rear cap).
- **Face:** Flat **2D crisp vector decal** (`CanvasTexture`) mapped onto the flat front square face—never protruding 3D eyeball spheres. Expressions drive 80% of bee personality (e.g., Basic Bee white pill eyes + `v` smile; Bomber Bee black round goggles; Buoyant Bee cyan winking clown face).
- **Wings:** Two **thin flat rectangular translucent plates** (`BoxGeometry`, pale ice-blue `#a8cde0`, `opacity: 0.65`) mounted flush near the upper left/right flanks, flapping crisply without curvature.
- **Modular Accessories:** Attached cleanly to the flat top/front/rear faces (e.g., Buoyant Bee's cyan party cone with yellow torus brim & yellow sphere pom-pom on `headTop`).

---

## 2. Six-Hive Row & Honeycomb Monoliths
*Primary References:* `hive/six-hive-row-unclaimed.webp`, `hive/hive-single-unclaimed.webp`, `hive/hive-filled-modern.webp`, `hive/hive-basic-bee-slot.webp`
- **Row Layout:** **6 tall rectangular golden-yellow vertical slabs** (`#d8b92c` top/sides, warm vertical wall lighting) standing flush in a straight line along the Starter Zone back wall, separated by narrow dark brown vertical pillars (`#5c4328`).
- **Ground Claim Pads:** Directly in front of each slab sits a **flat circular white disc surrounded by a thick bright-yellow ring** (`#f2cf2d`); unclaimed pads are guided by bright red indicator arrows.
- **Hex Grid:** Staggered **5-column × 5-row (25-slot)** recessed dark-olive/gold hex honeycomb centered in the lower half of each monolith, expanding upward toward 50 slots as unlocked.
- **Occupied Cells:** Flat rarity-colored hex fill (`Bronze` Common, `White` Rare, `Yellow` Epic, `Aqua` Legendary, `Purple` Mythic, `Green` Event) with the bee's 2D face centered inside and a thin **glowing yellow hex border** when Gifted.
- **Signature Detail:** Tiny blocky statue of the creator standing on top of Hive #6 (rightmost hive).

---

## 3. Flower Fields & Depletion Feedback
*Primary References:* `fields/sunflower-field.webp`, `fields/dandelion-field.webp`, `fields/blue-flower-field-gameplay-wide.webp`, `fields/mountain-top-field.webp`
- **Terrain Base:** Bright lime-green square-tiled ground (`#4cb838`) with clean right-angle field boundaries—no rolling alpine hills or dark plank retaining walls.
- **Tile Grid:** Rectangular grids of discrete square green patches (`Single` = 1 flat 4-petal flower, `Double` = 2 diagonal, `Triple` = 3 clustered; White `#ffffff`, Red `#e53935`, Blue `#2979ff` petals with bright yellow `#ffd600` centers).
- **Harvest Feedback (Observed Directly in `blue-flower-field-gameplay-wide.webp`):** Scooped tiles visibly **sink downward as crisp square green depressions** exposing darker green tile sides, while small colored floating numbers (`+20`) rise above the harvest spot.
- **Field Borders & Props:** Crisp **white picket fences** (`Sunflower`, `Dandelion`), oversized blocky themed props along edges (giant flat-faced sunflowers, giant white spherical dandelions on green stems, giant red-spotted mushrooms, giant blue daisies, wooden leaderboards).

---

## 4. Player Equipment — Collectors & 3D Backpack Fill Gauge
*Primary References:* `items/tool-scooper.webp`, `items/bag-pouch.webp`, `items/bag-port-o-hive.webp`
- **Signature 3D Backpack Gauge (Critical Visual Trait):** Every backpack (`Pouch`, `Jar`, `Backpack`, `Canister`, `Port-O-Hive`, `Porcelain Port-O-Hive`) mounts a **large horizontal rectangular green-to-red capacity meter bar directly across the back of the 3D bag model**, giving instant diegetic feedback as pollen fills up!
- **Collectors:** Chunky, crisp low-poly Roblox silhouettes held in the right hand (e.g., `Scooper`: dark grey trapezoidal D-handle + brown shaft + flat dark-grey spade; `Honey Dipper` / `Porcelain Dipper`: long ribbed honey-dipper wand).

---

## 5. Buildings, Shops, NPCs & Progression Gates
*Primary References:* `buildings/noob-shop.webp`, `buildings/star-hall-entrance.webp`, `buildings/mountain-top-shop.webp`, `shops/pro-shop.webp`, `shops/blue-hq.webp`, `shops/red-hq.webp`, `shops/badge-bearers-guild.webp`, `shops/dapper-bears-shop-interior.webp`, `shops/petal-shop.webp`, `shops/coconut-cave.webp`, `shops/gumdrop-shop.webp`, `world/basic-bee-gate-5bee.webp`
- **Noob Shop:** Boxy dark olive-green building (`#3f4f33`) with tinted semi-transparent glass facade, bold white **`Shop`** lettering centered across the front beam, red doormat, white picket fence on the left, yellow **Honey Dispenser** jar mounted on the right, and blocky **Noob Bear** inside.
- **Pro Shop:** Bright golden-yellow top/bottom awning bands framing a wide white fascia with bold royal-blue **`Shop`** text, blue arch doorway frame, tinted display window revealing yellow floor, blocky brown wooden tables holding 3D gear models, and a yellow/red shopkeeper bear behind the counter.
- **Blue HQ & Red HQ (Faction Halls):** Color-coded halls (`Blue HQ`: translucent royal-blue angled glass greenhouse prism; `Red HQ`: brick-red boxy hall with white trim & pitched upper roof). Both share a signature visual grammar: arched doorway with glowing **`HQ`** sign, circular numbered floor badge (`4`) + magnifying-glass sign outside, a **giant floating 3D cube faction bee** (Bucko / Riley) directly over the entrance, and an oversized signature weapon (`Bubble Wand` / `Scythe`) jutting from the roof.
- **Badge Bearer's Guild:** Bright golden-yellow blocky building with flat mint-green roof, large teal badge-ribbon emblem above the arched teal entrance (`15` circular pad), wide front glass showcasing the 5 Sprinklers & Blender, and a tall grey chimney stack.
- **Dapper Bear's Shop (Interior):** Deep navy-blue ceiling, trim, and stepped circular dais (`Dapper Bear` centered), warm peach-tan walls topped by a navy frieze displaying the **5 Nectar icons**, golden/teal treasure chest, glowing golden `P` trophy pedestal, and cylindrical blue/white pedestals displaying low-poly 3D planters.
- **Petal Shop & Coconut Cave (Endgame Spaces):** `Petal Shop` breaks the boxy building mold as an open **3-petal lavender lotus shrine** surrounding a central golden diamond crystal with each gear item (`Petal Wand`, `Petal Belt`, `Petal Planter`) resting directly on a petal. `Coconut Cave` uses bright green cave walls, rippled sandy floor, brown boardwalk, a giant bright-yellow gear pedestal, wooden `Fastest Crab Slayers` leaderboard, and a blue-ringed Coconut Dispenser pad.
- **Standalone Kiosks (`Gumdrop Shop`, `Treat Shop`):** Compact vertical grey/colored vending pillar mounted on a **circular white disc with a golden-yellow rim**, featuring a front product icon panel and an oversized tilted 3D item topper on a thin metal rod (e.g., giant tilted mint-teal gumdrop).
- **Star Hall & Mountain Top Shop:** `Star Hall` is a solid golden-ochre archway framing a giant recessed 5-pointed star; `Mountain Top Shop` is dark charcoal/black with a tall glass strip and giant protruding cube Basic Bee.
- **Progression Gates (`5`, `10`, `15`, `25`, `30` Bees):** Brightly colored blocky archway (e.g., 5-Bee Basic Bee Gate is bright blue with translucent green barrier displaying a giant white **`5`**) topped by a **giant 3D cube bee statue** representing that gate.

---

## 6. HUD & UI Visual Language (Verified Modern Full-Screen Layout)
*Primary References:* `shops/coconut-cave.webp` (**1920×974 modern live HUD**), `fields/blue-flower-field-gameplay-wide.webp` (classic live HUD), `hud/system-page-panel.webp`, `hud/auto-jelly-hud-popup.webp`
- **Top-Center Honey & Pollen Capacity Bars (Directly Verified in `coconut-cave.webp`):** Two side-by-side white-framed pill-bar headers anchored cleanly at top-center:
  - **Honey Bar (Left):** Crisp `Honey` label on white left tab + dark-grey inner field showing bright **golden-yellow tabular digits** (`462,201,833,241`).
  - **Pollen Bar (Right):** Crisp `Pollen` label on white left tab + dark-grey inner progress bar showing **white tabular fraction** (`current / capacity`).
- **Top-Left Passive/Buff Strip + 6-Icon Menu Bar:**
  - Directly below the system edge runs a compact horizontal strip of square buff icons with stack counters (`x1066`, `x1000`, `x31`) and circular Amulet/Gear badges.
  - Directly beneath that sit **6 crisp white vector menu buttons** in exact order: **Egg (Inventory), Map `?` (Quests), Bee Face (Bees), Ribbon (Badges), Gear (System/Settings), Bag `$` (Shop)**.
- **Top-Right Help Button:** Single red circular `?` icon.
- **Bottom-Center 7-Slot Item Hotbar:** 7 translucent white-bordered rounded-square slots (`[1]`–`[7]`) displaying consumable/tool icons and stack counts (`x672`, `x495`), with circular passive cooldown meters stacked cleanly above slots 1–3.
- **Panel Aesthetic:** Flat cool-blue/grey drawers (`#c6d8ea` / `#a9bfd6`), dark green (`#1c7c2c`) `ON` / `Redeem` buttons, crisp white outlined headers—compact so **>85% of the 3D world remains unobstructed**.

---

## 7. Bears & NPCs — Blocky Roblox Rig & Customization Rules
*Primary References:* `world/black-bear-npc.webp`, `npcs/panda-bear.webp`, `npcs/dapper-bear.webp`, `npcs/noob-bear.webp`, `npcs/top-bear.webp`
- **Shared Bear Chassis:** Sharp-edged blocky Roblox proportions—flat rectangular head (`width > height`), two flat thick **circular disc ears** mounted flush on the top corners, rectangular torso, and boxy jointed limbs.
- **Two Distinct Face Styles:**
  - **Quest Bears (`Black Bear`, `Panda Bear`, `Dapper Bear`):** Clean flat **2D painted snout & eye-patch decal** covering the front face (oval eyes with white highlight dot, centered muzzle band, dark rounded nose, distinct fur patches or forehead hair curl).
  - **Shopkeeper Bears (`Noob Bear`, `Top Bear`):** Bright golden-yellow fur with classic minimal Roblox `:)` two-dot-and-arc smile, solid shirt color (`blue` for Noob Bear, `white` + lime legs for Top Bear), standing behind a simple two-tone grey/black boxy cash register.
- **Low-Poly Accessories (`Dapper Bear`):** Chunky flat-shaded 3D clothing layered cleanly onto the blocky rig—hemisphere beanie with band, angled triangular white shirt collar/cuffs, open blazer panels, and flat circular colored buttons.

---

## 8. Mobs & Bosses — Distinct Silhouette & Contrast Language
*Primary References:* `mobs/ladybug.webp`, `mobs/king-beetle.webp`, `mobs/coconut-crab.webp`
- **Simple Beetle / Bug Archetype (`Ladybug`, `King Beetle`):** Smooth glossy **spherical dome body** paired with a flat contrasting front face circle, minimal dot eyes, and **6 thin segmented angular legs** splayed outward. Boss scale (`King Beetle`) exaggerates readability with high-saturation primary colors: bright orange-red shell, stark white face, huge flat **bright-yellow V-crown**, and **neon-green legs**.
- **Constructed Boss Archetype (`Coconut Crab`):** Combines one iconic textured primitive (**dark brown coconut sphere** with 3 recessed dimples) with sharp low-poly blocky Roblox parts (tan/grey prism thorax, tall rectangular blue-grey leg struts, curved pale-blue crescent claws) and **unlit neon-red oval eyestalks** for instant threat readability from across the field.
- **In-World Nameplate:** Simple crisp white sans-serif floating label directly over field mobs (`Ladybug`).

---

## 9. World Macro-Layout, Mountain Cliffs & Day/Night Atmosphere
*Primary References:* `mechanics/day-cycle-world.webp`, `mechanics/night-cycle-world.webp`
- **Vertical Stepped Mountain Silhouette:** The world rises behind the flat green Starter Zone in **crisp flat-shaded tan/grey-beige blocky cliff tiers** connected by bright solid-colored ramps (e.g., bright yellow ramp up to the 5-Bee Gate, blue ramp up to the 10-Bee Gate, stepped brown climbing blocks on the cliff face leading to the glowing Moon Amulet crescent).
- **Ground Pathing:** Flat dark-grey rectangular stepping stones laid across bright green meadow grass (`Starter Zone`), framing fenced rectangular fields (`Dandelion`, `Sunflower`) and wooden leaderboards (`Global Top Honeymakers`) anchored on white circular pads.
- **Daytime Atmosphere (`day-cycle-world.webp`):** Bright azure sky with soft white clouds, crisp clean directional daylight, saturated primary props (blue 5/10/25-Bee gates, bright yellow Bamboo terrace, translucent blue HQ emitting floating soap bubbles).
- **Nighttime Atmosphere (`night-cycle-world.webp`):** Sky flips cleanly to **pitch-black starfield**, ambient lighting drops on terrain/cliffs while **emissive landmarks pop dramatically**—the Moon Amulet crescent glows intense neon-yellow, Blue HQ bubbles glow cyan-blue, and glowing red/orange rooftop beacons stay readable from across the map.

---

## 10. Endgame Machines, Amulets, Badges, Beequips & Sticker UIs
*Primary References:* `beequips/beequip-storage-ui.webp`, `beequips/bear-bee-pinecone-beequip.webp`, `badges/badge-honey-grandmaster.webp`, `stickers/sticker-book-ui.webp`, `stickers/sticker-stack-active.webp`, `amulets/amulet-star-supreme.webp`, `amulets/amulet-comparison-ui.webp`, `amulets/amulet-moon-generator.webp`, `mechanics/sprinkler-supreme-saturator.webp`, `mechanics/blender-3d.webp`, `mechanics/wind-shrine.webp`
- **Universal Interactive Pad Grammar:** Nearly every interactive world machine (`Blender`, `Beequip Storage`, `Sticker Stack`, `Moon Amulet Generator`, `Gumdrop Shop`, `Hive Claim`) sits on a **flat circular or oval white floor pad bordered by a bright accent ring** (mint-teal, yellow, or blue) with bold high-contrast text or numbers (`Beequip Storage`, `100`).
- **Signature 3D Machines:**
  - **Blender:** Compact grey blocky appliance base with two red buttons & black LCD strip, clear pale-yellow tapered pitcher, red handle, internal grey whisk, charcoal lid.
  - **Wind Shrine:** Angled blue-grey blocky stone arch suspending **3 glowing pale ice-blue flat rectangular chime plates** on short brown cords.
  - **Supreme Saturator:** Glowing **neon-cyan blocky Bear head** pierced vertically by a golden crowned sprinkler cylinder with a glowing green radial core.
  - **Sticker Stack:** Yellow/blue boxy pedestal displaying a neon-green `MM:SS` digital countdown clock, topped by a tall blue pole with the peeling smiley disc & glowing magenta orb.
  - **Beequip Storage:** Golden-brown wooden treasure chest with arched mint-teal lid and dark grey latch.
- **Modal & Icon Language:**
  - **Amulet Comparison Modal:** Bright yellow dialog (`#f7e852`), green top reward strip, split coral-red `Old:` / lime-green `New:` stat columns, and unmistakable solid crimson **`Keep Old`** vs dark-green **`Replace`** buttons.
  - **Sticker Book Drawer:** Warm yellow header/body with chunky 3D-extruded pill action buttons (`Inbox` green, `Index` yellow, `Peel All`/`Sort` orange, red `X`).
  - **Badges & Amulets:** Crisp circular medallions with tier-colored metallic/gradient rings (`Bronze`, `Silver`, `Gold`, `Diamond`, radiant `Emerald/Teal` Grandmaster & Supreme Star).
  - **Equipped Beequips on Hive:** Small crisp item icon overlaid on the bottom-right corner of the bee's hex cell alongside the golden bee level number.


