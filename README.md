# Wayfinder HUD 2.0

A private, per-player HUD and navigation add-on for **Minecraft Bedrock Edition**. It runs on the official
Script API only; no experimental toggles are needed beyond what the manifest declares.

Every player gets their own HUD, settings, Home, deaths, waypoints and stats. Nothing one player does
changes anyone else's screen.

| | |
|---|---|
| Version | **2.0.1** |
| Packs | `WayfinderHUD_BP` (behavior) + `WayfinderHUD_RP` (resources). They depend on each other |
| Minimum game version | 1.26.30 (`@minecraft/server` 2.8.0, `@minecraft/server-ui` 2.1.0) |
| Upgrading from 1.x | Install over it. Same pack UUID, and all player data migrates automatically |

## Install
1. Open `Wayfinder_HUD_v2.mcaddon` (imports both packs). Alternatively, import the two `.mcpack` files.
2. Add the **behavior pack** to your world (the resource pack is added automatically).
3. Join. You get the guide book and a **Wayfinder Compass**; tap it or type `/wayfinder:menu`.

## Features
### HUD
- Position, facing (arrow / strip / **ribbon with your target on it**), heading in degrees, chunk +
  **slime chunks**, Nether↔Overworld coordinates, biome, time (12/24h), weather, moon, light level
- Health / food / armor / XP as **bars** or numbers, active effects, tool durability, movement, session stats
- **Looking at** (block or mob + health), **danger radar** (hostile mobs), player radar
- **HUD panel** in any corner (resource pack) or the classic action bar, **6 colour themes**,
  3 density levels, 6 presets (minimal, explorer, survival, navigator, builder, full)
- **Toast notifications**, **19 custom sounds**, particle effects. Each can be switched off.

### Navigation
- **Active target** with distance, direction, height hint and **ETA**, plus an animated **particle guide trail**
  and **beam** that only you can see
- Targets: Home, any waypoint, public waypoints, last death (or any of the last 10), **Back** (before your last
  teleport/portal/death), **bed/spawn**, **retrace** your breadcrumb trail
- **50 waypoints** with colours, icons, notes, favourites, categories, visit counts, search/sort/filter and a full editor
- **Routes**: pick up to 12 stops; they're ordered for the shortest trip and advance on arrival
- **Sharing** with other players (inbox) and **public** world-wide waypoints
- **Automatic linked portal waypoints** for Overworld↔Nether travel; cross-dimension targets point to the
  estimated portal spot
- **Death history** with cause, killer, day and a 5-minute item-despawn countdown
- **Export / import** waypoints as a text code

### Items (craftable)
| Item | Use | Sneak + use | Recipe |
|---|---|---|---|
| Wayfinder Compass | Main menu | Navigate-to picker | Compass + 2 amethyst shards + redstone |
| Waypoint Marker ×4 | Place a waypoint here | Full waypoint form | Paper + red dye + stick |
| Recall Map | Navigate Home / spawn | Navigate Back | Empty map + ender pearl |
| Explorer's Journal | Open the journal | Where am I? | Book + feather + ink sac |

### Exploration
- **Biome discovery** alerts, **lifetime stats**, **15 milestones** with XP rewards, **Explorer's Journal**

### Server / admin (`/wayfinder:admin`, operators only)
- Switch off coordinates, player radar, danger radar, looking-at, guide trail, public waypoints, sharing,
  items, starter compass, or the startup announcement
- Waypoint limit per player (5–50) and public waypoint limit (0–100)
- Clear all public waypoints, purge online players' data, reset config

## Commands
| Command | What it does |
|---|---|
| `/wayfinder:menu` | Main menu: everything below in one place |
| `/wayfinder:settings [key] [true/false]` | Settings menu, or set a toggle directly (`list` shows all) |
| `/wayfinder:style <setting> <value>` | `coordinates`, `compass`, `symbols`, `density`, `updateprofile`, `time`, `position`, `theme`, `status`, `sounds` |
| `/wayfinder:preset [name]` | Apply a HUD layout |
| `/wayfinder:map` | Show / hide your HUD |
| `/wayfinder:target [kind] [name]` | `home`, `waypoint <name>`, `public <name>`, `death`, `back`, `spawn`, `retrace`, `clear` |
| `/wayfinder:waypoint [action] [name] [category]` | `add`, `remove`, `list`, `clear`, `goto`, `info`, `link`, `favorite`, `near`, `export`, `import` (no args opens the manager) |
| `/wayfinder:waypointrename <old> <new>` | Rename a waypoint |
| `/wayfinder:sethome`, `/wayfinder:delhome`, `/wayfinder:home` | Home |
| `/wayfinder:back` | Navigate to your Back point |
| `/wayfinder:death [save/clear] [name]`, `/wayfinder:deaths` | Last death / death history |
| `/wayfinder:route [skip/cancel/info]` | Routes |
| `/wayfinder:public [list/add/remove/goto] [name]` | Public waypoints |
| `/wayfinder:share <waypoint> <player>`, `/wayfinder:inbox` | Sharing |
| `/wayfinder:journal`, `/wayfinder:whereami`, `/wayfinder:kit` | Journal, position readout, get a compass |
| `/wayfinder:radardistance [blocks]` | Radar range |
| `/wayfinder:reset` | Clear your own Wayfinder data |
| `/wayfinder:admin`, `/wayfinder:purge` | Operators |

## Architecture
- `scripts/main.js` wires startup (commands + item components), player lifecycle and world load.
- **Update engine** (`core/updateEngine.js`): exactly four `system.runInterval`s for the whole add-on: fast
  0.5s (position/compass/render/trail), medium 1s (navigation, radar, light, stats), slow 3s (biome, time,
  status, discovery), very slow 30s (stats flush, cache pruning). Per-player update profiles skip work
  without adding intervals.
- **HUD module registry** (`hud/hudModules.js`): every HUD line is one declarative entry (tier, density,
  enabled, compute) computed in its own error boundary. `hud/hudBuilder.js` composes them;
  `hud/hudRenderer.js` applies the theme and the panel marker, sends only when the text changed, and keeps the
  action bar alive.
- **Storage**: every key is `wayfinder:`-namespaced (`core/constants.js#KEYS`), every JSON value is versioned
  with a lazy per-player migration (`storage/migrations.js`), and every read goes through a write-through cache
  (`storage/dynamicProperties.js`). Corrupt fields fall back to defaults individually.
- **Resource pack HUD panels** (`WayfinderHUD_RP/ui/hud_screen.json`, generated by `tools/make_ui.py`): for panel
  positions the HUD is sent as a **title** starting with a plain-ASCII marker (`_wf1_`…`_wf5_`). Panels bound to
  `#hud_title_text_string` show when their marker is present, and the vanilla title is hidden while any marker
  is present. The top-left panel moves below the vanilla coordinates readout automatically. `actionbar`
  position uses the normal action bar instead.
- Sounds and art are generated by `tools/make_sounds.py` and `tools/make_art.py`; `tools/build.sh` packages;
  `tools/smoke/run.sh` runs the scripts against a mocked Script API.

## Known limitations
- Bedrock gives scripts no uninstall hook: remove data with `/wayfinder:reset` (yourself) or
  `/wayfinder:purge` (operators, online players) **before** removing the pack.
- Nether↔Overworld conversions are estimates (8:1), not guaranteed portal positions.
- Item-despawn countdown assumes the area stays loaded (items don't age in unloaded chunks).
- Light level shows total light; mobs spawn at block light 0, so the warning is only shown at total 0.
- Weather uses `Dimension#getWeather()`, which Mojang still marks as pre-release; if it changes, that line hides.
- Breadcrumbs are per session (not saved) so moving never causes constant storage writes.
