# Changelog

## [2.0.0] (in progress), Step 1 of 5: core engine 2.0, main menu & feedback

See `PLAN.md` at the repository root for the full five-step v2.0.0 roadmap.

### Fixed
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

### Improved
- **Read cache**: all dynamic-property reads go through a write-through cache, so steady-state HUD
  ticks no longer hit native storage at all (previously ~5 reads per player per second).
- **HUD module registry** (`hud/hudModules.js`): every HUD line is one declarative entry with its own
  tier, density level and error isolation. One failing readout now hides only its own line.
- Cross-dimension targets show distance + direction to the estimated point, e.g. `~85m ↗NE (Overworld)`.
- Long distances shown as `1.2km`; height hint `▲12`/`▼12` when within 64m of the target.
- `/wayfinder:target` detail shows signed vertical offset and straight-line distance.
- Settings/category buttons now have icons.
- Guide book v2 (new pages), delivered once to returning players; dropped at your feet if inventory is full.

### Added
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

### Storage
- Settings schema v3 → v4 (lazy, per-player, additive): every new field defaults when absent, so 1.6
  players keep all their choices and see no new HUD lines until they opt in.
- New keys: `wayfinder:lastSeenVersion`, `wayfinder:guideBookVersion` (both cleared by `/wayfinder:reset`).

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
