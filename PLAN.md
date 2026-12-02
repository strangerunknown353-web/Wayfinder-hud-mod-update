# Wayfinder HUD v2.0.0: 5-step update plan

v1.6.0 shipped as a behavior pack only (51 script files, 13 commands, action-bar HUD).
v2.0.0 adds a **resource pack**, which unlocks custom items, textures, sounds, animations and a
repositionable HUD, and pushes the scripting side as far as the stable Bedrock Script API allows.

Final deliverables (after Step 5): `Wayfinder_HUD_v2.mcaddon`, `WayfinderHUD_BP.mcpack`,
`WayfinderHUD_RP.mcpack`, plus 3 promo images.

---

## Step 1: Core engine 2.0, main menu & feedback ✅ (this step)
**Make existing things better**
- Fixed: HUD faded away when standing still (action bar is now kept alive)
- Fixed: re-showing the HUD with `/wayfinder:map` stayed blank until something changed
- Fixed: settings changes took up to 3s to appear; now instant
- Fixed: settings writes weren't validated (only the radar command clamped values)
- Fixed: presets reset personal preferences (symbols, update profile, clock, sounds)
- Fixed: death message referenced a command that doesn't exist (`/death`)
- Fixed: Home/Death showed twice when also the active target
- Performance: write-through read cache. Repeat dynamic-property reads per second went from ~5 per player to 0
- Architecture: HUD module registry. Each HUD line is one entry, isolated, so a failing readout can no longer blank others
- Cross-dimension targets now give distance and direction to the estimated point (`~85m ↗NE (Overworld)`)
- Distances ≥1 km shown as `1.2km`; up/down height hint (`▲12`) when close to the target
- Guide book v2, auto-delivered once to returning players; dropped at your feet if inventory is full

**New**
- `/wayfinder:menu` main menu hub, quick **Navigate to…** picker (nearest first), preset picker, Set Home with confirmation, About
- `/wayfinder:whereami` full position readout
- HUD lines: heading in degrees, chunk info, Nether↔Overworld coordinates, light level with mob-spawn warning, session stats
- 12-hour clock option, radar "players shown" (1–5), new **builder** preset
- **Sound & particle feedback system** (12 cues, heard only by you), arrival title animation + chime
- New Settings category: Feedback (sounds / particles)
- One-time "updated to 2.0" notice for returning players

## Step 2: Navigation 2.0
- Waypoints: 50 per player, colours & icons, favourites, sort/search, notes, edit coordinates
- **Particle guide trail** toward the active target (animated beam/arrow particles)
- **Shared & public waypoints**: send a waypoint to a player (accept/decline), world-wide public waypoints
- Death history v3: 10 entries with cause, time and day; "Back" to last position
- Auto-waypoints: portal entry/exit auto-link, optional bed/spawn tracking
- ETA to target based on your speed; multi-stop routes
- Breadcrumb trail (last N positions) with "retrace steps"

## Step 3: Resource pack & visual HUD
- New **resource pack**: pack icon, `texts/en_US.lang`, custom HUD textures
- **JSON-UI HUD panel**: background, corner positioning (top-left / top-right / etc.), separate from the vanilla action bar
- Colour **themes** (Classic, Ocean, Nether, Ender, High-contrast) and HUD scale options
- Graphical bars for health / hunger / XP / armor, coloured compass ribbon
- Custom **sounds** (`sounds/sound_definitions.json`): arrival, waypoint, UI clicks (vanilla fallback stays)
- Animated title/toast notifications for arrival, death, discoveries

## Step 4: Items, exploration & world tools
- **Custom items** (BP + RP textures): Wayfinder Compass (opens menu, points to target), Waypoint Marker (place a waypoint), Recall Map, Explorer's Journal
- Crafting recipes for every item
- "Looking at" info (block/entity under crosshair)
- Slime-chunk indicator, biome discovery tracker with "new biome!" toast + effect
- Lifetime statistics (distance per dimension, deaths, biomes found, waypoints visited) and milestones with rewards and effects
- Mob danger radar (hostile count nearby), status-effect and tool-durability readouts

## Step 5: Admin, polish & release
- Server/admin config: feature lock-outs, waypoint limits, public-waypoint permissions
- Import/export waypoints as text, localisation-ready strings
- Full audit and stress test, README, final changelog
- Build `Wayfinder_HUD_v2.mcaddon` + BP/RP `.mcpack` + 3 promo images
