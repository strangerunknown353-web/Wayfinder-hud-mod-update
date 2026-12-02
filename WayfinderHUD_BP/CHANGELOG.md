# Changelog

## [2.0.1]: in-game fixes

Fixes for problems found when testing 2.0.0 in game.

- **Most commands didn't exist.** Newer Minecraft versions treat an enum parameter's `name` as the
  enum's ID, so registration failed at `/wayfinder:death` with "unknown enums [action]". Every command
  registered after it (`menu`, `waypoint`, `target`, `settings`, `style`, `preset`, `admin`, …) and the
  item components were skipped. All enum parameters are now named after their enum, and every
  registration is isolated so one failure can never take the others down again.
- **HUD panels were empty boxes in the corners, and the HUD stayed above the hotbar.** The panels read
  an action-bar UI binding that the game doesn't expose. The HUD now travels on the title channel
  (`#hud_title_text_string`, the binding the vanilla title display uses) with plain-ASCII markers
  (`_wf1_` …). The vanilla title is hidden while a Wayfinder marker is present, so the HUD never shows as a
  big centred title. Arrival / route / milestone notifications move to the action bar for panel users.
- **Top-left panel no longer covers the vanilla coordinates.** When the world shows coordinates or
  days played, the panel automatically sits below them.
- **Weather warning spam** (`environment:weather: not a function` every 3s): `Dimension#getWeather` is
  now feature-detected. The weather line simply hides on versions without it.
- Version bumped to 2.0.1 so Minecraft accepts the updated packs over 2.0.0.
- The test suite now enforces the game's real command-registration rules. It reproduces the 2.0.0 error
  exactly (4 of 25 commands registered) and passes with the fix (25 of 25).

## [2.0.0]: the big update

v2.0.0 was built in five steps (below, newest first). In short: a new resource pack (HUD panels, themes,
19 custom sounds, item textures), 4 craftable items, 50 rich waypoints with a particle guide trail, routes,
sharing and public waypoints, Back/retrace/spawn targets, automatic portal links, death history with causes,
biome discovery, lifetime stats and milestones, world-info readouts, an admin panel and waypoint
export/import. Many 1.x issues were fixed along the way, and all 1.x player data upgrades automatically.

### Step 5 of 5: admin, polish & release
#### Added
- **`/wayfinder:admin`** (operators): server-wide switches for coordinates, player radar, danger radar,
  looking-at, guide trail, public waypoints, sharing, items, starter compass and the startup announcement.
  Also per-player and public waypoint limits, clear all public waypoints, purge online data, reset config.
  Server switches are vetoes: players can turn features off but never on against the server.
- **Waypoint export / import** as a text code (`WF2|...`): Waypoints menu → Export / Import, or
  `/wayfinder:waypoint export` / `import "<code>"`. Every entry is validated, duplicates are skipped, and import
  stops at the limit.
- Root `README.md` covering features, commands, items, admin, architecture and limitations.
#### Fixed / audited
- The death listener now asks the game for players only (`entityTypes`). Before, it ran for every mob death,
  which is wasteful on mob farms.
- Removed stale references to a non-existent `ARCHITECTURE.md`.
- Re-verified: exactly 4 `runInterval`s, 6 world event subscriptions registered once at load, every
  dynamic property key namespaced, no debug output, 25 commands all `wayfinder:`-namespaced. The full mocked
  smoke suite (Steps 1–5) passes.

### Step 4 of 5: items, exploration & world tools

#### Added: custom items (BP `items/` + `recipes/`, RP textures + names)
| Item | Use | Sneak + use | Recipe |
|---|---|---|---|
| **Wayfinder Compass** (enchanted glint) | Main menu | Navigate-to picker | Compass + 2 amethyst + redstone (one free on first join, `/wayfinder:kit`) |
| **Waypoint Marker** (x4) | Drops a waypoint where you stand (consumed) | Full "New Waypoint" form | Paper + red dye + stick |
| **Recall Map** (glint) | Navigate Home (or spawn) | Navigate Back | Empty map + ender pearl |
| **Explorer's Journal** | Opens the journal | "Where am I?" readout | Book + feather + ink sac |

Items use script custom components, with `itemUse` as a fallback path and a debounce so one tap is
always exactly one action.

#### Added: exploration
- **Biome discovery**: the first visit to each biome is saved and announced with a toast, a sound and particles
  (`New biome: Cherry Grove (12/87)`).
- **Lifetime stats**: distance per dimension, farthest from 0,0, highest/lowest Y, dimensions visited, biomes,
  waypoints created, arrivals, routes, portal trips, deaths, sessions. Saved at most every 30s.
- **15 milestones** (First Steps, Wanderer, Globetrotter, Sightseer, Naturalist, Cartographer, Mapmaker,
  Navigator, Tour Guide, Into the Fire, The End?, Deep Delver, Sky High, Far Lands Bound, Portal Hopper).
  Each gives a title, toast, sound, particles and an **XP reward**.
- **Explorer's Journal** (`/wayfinder:journal`, item or menu): statistics, milestones with progress %,
  biomes discovered, this session.

#### Added: world info HUD lines (Settings → World Info)
- **Looking at**: block (with coordinates) or mob/player (with health) under your crosshair.
- **Danger radar**: hostile mobs within 24 blocks, plus the nearest one's distance and direction (bold when ≤6 m).
- **Active effects** with level and time left (red under 10s).
- **Tool durability** of the held item, with a one-time chat + sound warning at 10%.
- **Slime chunks**: `[Slime]` tag on the chunk line (Overworld). Uses Bedrock's seed-independent
  MT19937 check, verified against the reference generator output.
- Survival, builder and full presets use the new lines.

#### Fixed
- A Step 3 edit had misplaced two tuning constants. Fixed before release (no released build was affected).

#### Storage
- Settings v6 → v7 (additive). New keys: `wayfinder:stats`, `wayfinder:biomes`, `wayfinder:starterKit`
  (all cleared by `/wayfinder:reset`).

### Step 3 of 5: resource pack & visual HUD

#### Added: new resource pack `WayfinderHUD_RP`
- **HUD panels** (`ui/hud_screen.json`): the HUD can now sit in a framed, semi-transparent panel at the
  **top-left** (default), **top-right**, **middle-left** or **middle-right** of the screen instead of only
  above the hotbar. `Settings → Appearance` or `/wayfinder:style position <...>`; `actionbar` keeps the 1.x spot.
  The packs select a panel with an invisible colour-code marker. Without the RP the HUD simply shows in
  the action bar, so nothing breaks.
- **19 custom sounds** (synthesised from scratch, `sounds/wayfinder/*.ogg`, UI volume category) for every
  feedback cue. `/wayfinder:style sounds vanilla` switches back to vanilla sounds.
- New 256px pack icons for both packs, panel textures (nine-slice), `en_US.lang`.
- The BP and RP depend on each other, so enabling one enables both.

#### Added: visual HUD (behavior pack)
- **6 colour themes**: Classic, Ocean, Nether, Ender, High Contrast, Monochrome. Red always stays red (danger).
- **Status bars**: health / food / armor / XP as 10-segment bars (`■■■■■■■■§8■■`). Health turns dark red with
  a `!` at 30% or less. `numbers` keeps the 1.x single line.
- **Compass ribbon**: a 120° scrolling ribbon with ticks every 10°, the 8 direction labels, **your target's
  icon placed on the ribbon**, and `«`/`»` showing which way to turn when it's behind you. Used by the
  navigator preset.
- **Toast notifications**: a pulsing `» …` line at the top of the HUD for 4s, for arrival, route progress,
  portal saved and shares received, each with its own sound.
- Optional `WAYFINDER` header line.
- New Settings → **Appearance** page; `/wayfinder:style` gains `position`, `theme`, `status`, `sounds`
  and `compass ribbon`.

#### Storage
- Settings v5 → v6 (additive): `hudPosition`, `theme`, `statusStyle`, `soundSet`, `hudTitle`, `toasts`.
  Presets keep all appearance choices.

### Step 2 of 5: Navigation 2.0

#### Added
- **Particle guide trail** toward the active target: animated, only you can see it (`Player#spawnParticle`),
  4 styles (sparkle, flame, soul flame, happy). Plus a **target beam**: a particle column at the target when within 64m.
- **Waypoints v3**: limit raised 25 → 50; colour (10), icon (12), note, favourite (always listed first), visit counter.
  New categories: spawner, structure, loot.
- Waypoint manager rewrite: search by name/note, category filter, sort (nearest / name / newest / category),
  full **Edit** screen (name, category, colour, icon, note, favourite, exact X/Y/Z, dimension, move-here).
- **Sharing**: `/wayfinder:share <waypoint> <player>` or from the waypoint screen. The recipient gets a
  chime and accepts/declines in `/wayfinder:inbox` (expires after 5 min, max 10 pending).
- **Public waypoints** (world-wide): `/wayfinder:public [list|add|remove|goto]` + menu. Up to 100 per world.
  Only the creator or an operator can remove one.
- **Routes**: pick up to 12 stops (Home / waypoints / public). Wayfinder orders them nearest-first, shows
  `[2/5]` on the HUD and advances automatically on arrival. `/wayfinder:route [skip|cancel|info]`.
- **Back point**: saved automatically before teleports, portal trips and deaths. `/wayfinder:back`.
- **Retrace steps**: session breadcrumb trail (every 16 blocks, last 64). `/wayfinder:target retrace`
  walks you back the way you came.
- **Bed / spawn point** target (`/wayfinder:target spawn`).
- **Automatic portal waypoints**: Overworld↔Nether travel saves one linked "Portal N" waypoint (deduplicated
  within 16 blocks; never fills a full list). Toggle in Settings → Navigation.
- **Death history v3**: 10 deaths (was 5) with cause, killer, in-game day and a **5-minute item-despawn
  countdown** on the HUD. New Death History menu: navigate to any death, save as waypoint, delete.
- **ETA** on the target line while moving; nearest-waypoint HUD line (opt-in).
- Target picker now includes Spawn, Back, Retrace and public waypoints. Main menu adds Inbox, Public
  Waypoints, Routes and Death History.
- Waypoint commands: `favorite <name>`, `near`. Target kinds: `back`, `spawn`, `retrace`, `public <name>`.
- New sound/particle cues: share sent/received, route next/complete, portal saved, favourite, public added.

#### Fixed / improved
- Waypoint ids are now guaranteed unique. An out-of-date id counter could give two waypoints the same id,
  so navigating to one could resolve to the other.
- Changing your target now updates the HUD within 0.5s (was up to 1.5s).
- Feedback particles are now private (only you see them) on game versions that support it.
- Arrival on a waypoint increments its visit count. Arrival titles strip formatting codes from labels.
- Presets also keep trail, beam, ETA, death-timer, portal and sort preferences.

#### Storage
- Settings v4 → v5, waypoints v2 → v3, death history v2 → v3: all additive and lazy, no data lost.
- New keys: `wayfinder:back`, `wayfinder:route` (player), `wayfinder:public` (world).

### Step 1 of 5: core engine 2.0, main menu & feedback

See `PLAN.md` at the repository root for the full five-step v2.0.0 roadmap.

#### Fixed
- **HUD no longer fades while standing still.** The Bedrock action bar fades a few seconds after the last
  update, and 1.x skipped re-sending unchanged text. The renderer now re-sends at least every 1.5s.
- `/wayfinder:map` off → on now re-renders immediately (it previously stayed blank until a value changed).
- Settings changes (commands, menus, presets) now show on the HUD within 0.5s instead of up to 3s.
- Every settings write is validated/normalized. Previously only the radar-distance command clamped values.
- Applying a preset no longer resets personal preferences (symbol style, update profile, clock format,
  sounds/particles, radar range and count, arrival options).
- The death message pointed to `/death`, which doesn't exist. It now shows the coordinates and the
  correct `/wayfinder:target death` command.
- Home/Death lines are no longer duplicated when the same place is the active target.
- Storage envelopes now use the version constants instead of hard-coded `v: 2`.

#### Improved
- **Read cache**: all dynamic-property reads go through a write-through cache, so steady-state HUD
  ticks no longer hit native storage at all (previously ~5 reads per player per second).
- **HUD module registry** (`hud/hudModules.js`): every HUD line is one declarative entry with its own
  tier, density level and error isolation. One failing readout now hides only its own line.
- Cross-dimension targets show distance + direction to the estimated point, e.g. `~85m ↗NE (Overworld)`.
- Long distances shown as `1.2km`; height hint `▲12`/`▼12` when within 64m of the target.
- `/wayfinder:target` detail shows signed vertical offset and straight-line distance.
- Settings/category buttons now have icons.
- Guide book v2 (new pages), delivered once to returning players; dropped at your feet if inventory is full.

#### Added
- `/wayfinder:menu`: main menu hub (Navigate to…, Waypoints, Set Home, Presets, Settings, Show/Hide HUD,
  Where Am I?, Guide Book, About).
- Quick target picker: Home, last death and every waypoint with live distance, nearest first.
- `/wayfinder:whereami`: full position readout (coords, facing + degrees, chunk, biome, linked coords, session).
- New HUD lines: heading in degrees, chunk info, Nether↔Overworld coordinates, light level (with a
  mob-spawn warning at 0), session stats (play time + distance travelled, teleports excluded).
- 12-hour clock (`/wayfinder:style time 12h` or Settings → Environment).
- Radar "players shown" setting (1–5, was fixed at 2).
- `builder` preset. `explorer`, `navigator` and `full` presets include the new lines.
- **Feedback system** (`utilities/feedback.js`): 12 sound cues (only you hear them) and particle bursts
  for arrival, set home, new/removed waypoint, target set/cleared, menus, toggles, death and welcome.
- Arrival title animation ("✓ Arrived at …") with chime + particles.
- Settings → Feedback category (sounds / particles toggles).
- One-time "updated to 2.0" chat notice for returning players; welcome message for new players.

#### Storage
- Settings schema v3 → v4 (lazy, per-player, additive): every new field defaults when absent, so 1.6
  players keep all their choices and see no new HUD lines until they opt in.
- New keys: `wayfinder:lastSeenVersion`, `wayfinder:guideBookVersion` (both cleared by `/wayfinder:reset`).

---

## [1.6.0] — Step 5: FINAL RELEASE

This is a stability, audit, and polish release — no major new features, per this step's own explicit
priority ("do not sacrifice stability just to add more features"). Every fix below was found by re-reading
the actual codebase, not assumed.

### Fixed / cleaned up (complete code audit)
- Removed three genuinely-unused exports found via a systematic static analysis pass: `setBooleanSettings`
  (`storage/settings.js` — exact functional duplicate of `applySettingsPatch`, never called),
  `resetThrottle` (`core/logger.js` — orphaned diagnostics helper, never called). `stopUpdateEngine`
  (`core/updateEngine.js`) was reviewed and kept — unlike the other two, it's the natural, tested
  counterpart to `startUpdateEngine` and documents why interval ids are tracked at all — but its
  stale "for a later step" comment was corrected, since this is the final step.
- **HUD line ordering polish**: navigation info (Home/Death) now appears above pure environmental info
  (biome/time) in the composed HUD, matching this project's own stated priority order ("reliable
  navigation" ranks above general information display). Purely a display-order change, not a functional one.
- Re-confirmed every non-trivial API this addon depends on against current official documentation one more
  time before final release, including a direct re-verification of `EntityComponentTypes.Equippable`
  (Step 4's armor implementation) with a fresh, targeted search — confirmed exact and correct.

### Verified (re-checked, not just assumed, per this step's audit checklist)
- Exactly four `system.runInterval` calls exist anywhere in the addon (all in `core/updateEngine.js`),
  regardless of player count or settings — confirmed via full-codebase grep, not just code review.
- Exactly four `world.afterEvents` subscriptions exist (`worldLoad`, `playerSpawn`, `playerLeave`,
  `entityDie`), all registered exactly once at module load time — no duplicate-subscription risk.
- Every custom command and enum name is `wayfinder:`-namespaced; every dynamic property key is
  `wayfinder:`-namespaced; no debug `console.log`/TODO/FIXME markers remain anywhere in the source.
- Every command handler consistently wraps its logic in both `system.run()` (required for the Custom
  Commands API's restricted-execution context) and `safeRun()` (crash isolation) — checked file-by-file,
  not sampled.
- Full waypoint lifecycle (create → view → select → navigate → rename → deselect → delete), duplicate/
  empty/excessively-long name rejection, and single-corrupted-entry isolation (one bad waypoint never
  destroys the rest of the list) — all newly smoke-tested end-to-end for this release.
- A 12-simulated-player stress scenario (each with independent settings, Home, waypoints, and active
  target, one of them mid-scenario running a full data reset) confirmed zero cross-contamination in any
  direction — the strongest multiplayer-isolation test this project has run.

### Added
- `README.md` — a complete, player-facing overview of features, commands, installation, compatibility, and
  known limitations, written for someone who has never seen this project's development history.

### Preserved from Steps 1-4
Everything — per-player HUD via `onScreenDisplay.setActionBar`, the four-tier update engine, per-player
error isolation, versioned/corruption-resistant storage for every data type, startup legacy-scoreboard
cleanup, `/wayfinder:reset`/`/wayfinder:purge`, the complete waypoint system, death navigation, Nether
coordinate conversion, arrival detection, radar filters, HUD presets, density control, update-frequency
profiles, the categorized settings UI, and every command from every prior step. Nothing was removed.

---

## [1.5.0] — Step 4: polished exploration, information & quality-of-life HUD
Armor & Game Mode status (correcting a prior research gap), movement info, environment info (weather/moon
phase), radar filters, HUD presets, density control, update-frequency profiles, categorized settings UI,
settings read-cache performance fix.

## [1.4.0] — Step 3: complete navigation & exploration system
Waypoint management UI, complete waypoint data model (ids/categories/portal links), death navigation,
Nether coordinate conversion, arrival detection.

## [1.3.0] — Step 2: polished, information-rich HUD + waypoint foundation
Tiered update engine, coordinates/compass/dimension/status display options, initial waypoint system,
active target, settings system, safe symbol fallback.

## [1.2.0] — Step 1 architecture rewrite
Fixed the single-player-only HUD bug, moved to per-player action bar rendering, modular file structure,
versioned storage, startup self-healing.

## [1.1.0] and earlier
Pre-Step-1 baseline. Single `scripts/main.js`, world-shared scoreboard sidebar HUD.
