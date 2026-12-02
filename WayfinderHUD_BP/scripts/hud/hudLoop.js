// hud/hudLoop.js
// ---------------------------------------------------------------------------
// The four per-player tick functions the update engine schedules (see
// core/updateEngine.js for the actual cadences and interval management).
// Each is isolated per-player via safeRun so one player's bad state can
// never prevent any other player's HUD from updating that tick - same
// isolation pattern Step 1 used for its single tick loop.
//
// Players with their HUD toggled off are skipped entirely at every tier -
// no cache refresh, no compose, no render - rather than re-clearing their
// action bar repeatedly. Clearing happens once, at the moment they toggle
// off (see commands/mapCommand.js).
//
// Step 4 update profiles: each player's settings.updateProfile selects a
// per-tier skip divisor (core/constants.js#UPDATE_PROFILES), applied via
// player/playerCache.js#shouldRunTier. This changes HOW OFTEN a given
// player's data is recomputed WITHOUT changing how often the global
// intervals themselves fire - see core/updateEngine.js for why that
// distinction matters. The fast tier always composes and renders every
// cycle regardless of its own skip state, using whatever is currently in
// cache - "performance" mode means position updates less often, not that
// the HUD stops refreshing entirely.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { composeHudLines } from "./hudBuilder.js";
import { HudRenderer } from "./hudRenderer.js";
import { isHudVisible } from "../player/playerState.js";
import { getCache, shouldRunTier } from "../player/playerCache.js";
import { getSettings } from "../storage/settings.js";
import { refreshFast, refreshMedium, refreshSlow } from "./hudCache.js";
import { safeRun } from "../core/logger.js";
import { UPDATE_PROFILES, DEFAULT_UPDATE_PROFILE } from "../core/constants.js";

function forEachVisiblePlayer(fn) {
  const players = world.getAllPlayers();
  for (const player of players) {
    if (!isHudVisible(player)) continue;
    fn(player);
  }
}

function profileFor(settings) {
  return UPDATE_PROFILES[settings.updateProfile] ?? UPDATE_PROFILES[DEFAULT_UPDATE_PROFILE];
}

/** Fast tier: refresh position/facing (profile-gated), then always compose and render. */
export function fastTick() {
  forEachVisiblePlayer((player) => {
    safeRun(`hud:fastTick:${player.id}`, () => {
      const settings = getSettings(player);
      const cache = getCache(player);
      const profile = profileFor(settings);

      if (shouldRunTier(cache, "fast", profile.fast)) {
        refreshFast(player, cache, settings);
      }
      // "responsive" profile: also refresh medium-tier nav data every fast
      // tick, in addition to its own normal medium-tick cadence - an
      // opt-in cost paid only by players who chose faster navigation
      // updates, never imposed on anyone else.
      if (profile.mediumPiggybackOnFast) {
        refreshMedium(player, cache, settings);
      }

      const lines = composeHudLines(cache, settings);
      HudRenderer.show(player, lines, cache);
    });
  });
}

/** Medium tier: refresh navigation/distance math (home, death, target, radar, movement), profile-gated. */
export function mediumTick() {
  forEachVisiblePlayer((player) => {
    safeRun(`hud:mediumTick:${player.id}`, () => {
      const settings = getSettings(player);
      const cache = getCache(player);
      if (shouldRunTier(cache, "medium", profileFor(settings).medium)) {
        refreshMedium(player, cache, settings);
      }
    });
  });
}

/** Slow tier: refresh biome, time, status, weather, moon phase - the more expensive lookups, profile-gated. */
export function slowTick() {
  forEachVisiblePlayer((player) => {
    safeRun(`hud:slowTick:${player.id}`, () => {
      const settings = getSettings(player);
      const cache = getCache(player);
      if (shouldRunTier(cache, "slow", profileFor(settings).slow)) {
        refreshSlow(player, cache, settings);
      }
    });
  });
}
