// hud/hudLoop.js
// ---------------------------------------------------------------------------
// The three HUD tier callbacks driven by core/updateEngine.js. Each runs for
// every online player whose HUD is visible, isolated per player so one bad
// player can't affect anyone else's HUD.
//
// 2.0 changes:
//   - tiers refresh registry modules (hud/hudModules.js) instead of fixed fields
//   - a settings change marks the player's cache dirty; the next fast tick
//     recomputes every module and re-renders (instant feedback)
//   - the medium tier samples session stats for every online player
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { composeHudLines } from "./hudBuilder.js";
import { HudRenderer } from "./hudRenderer.js";
import { isHudVisible } from "../player/playerState.js";
import { getCache, shouldRunTier, markDirty } from "../player/playerCache.js";
import { sampleSession } from "../player/sessionStats.js";
import { getSettings, onSettingsChanged } from "../storage/settings.js";
import { refreshTier, refreshAll } from "./hudCache.js";
import { safeRun } from "../core/logger.js";
import { drawGuidance } from "../navigation/guideTrail.js";
import { checkBiomeDiscovery } from "../player/biomeDiscovery.js";
import { UPDATE_PROFILES, DEFAULT_UPDATE_PROFILE } from "../core/constants.js";

onSettingsChanged((player) => markDirty(player.id));

function forEachVisiblePlayer(fn) {
  for (const player of world.getAllPlayers()) {
    if (!isHudVisible(player)) continue;
    fn(player);
  }
}

function profileFor(settings) {
  return UPDATE_PROFILES[settings.updateProfile] ?? UPDATE_PROFILES[DEFAULT_UPDATE_PROFILE];
}

/** Fast tier: refresh position/facing (profile-gated), then compose and render. */
export function fastTick() {
  forEachVisiblePlayer((player) => {
    safeRun(`hud:fastTick:${player.id}`, () => {
      const settings = getSettings(player);
      const cache = getCache(player);
      const profile = profileFor(settings);

      if (cache.dirty) {
        cache.dirty = false;
        refreshAll(player, cache, settings);
      } else {
        if (shouldRunTier(cache, "fast", profile.fast)) refreshTier(player, cache, settings, "fast");
        if (profile.mediumPiggybackOnFast) refreshTier(player, cache, settings, "medium");
      }

      HudRenderer.show(player, composeHudLines(cache, settings), cache, settings);
      // 2.0 Step 2: particle trail + beam toward the cached active target.
      if (settings.waypoint && cache.target) drawGuidance(player, cache.target, settings);
    });
  });
}

/** Medium tier: navigation/distance math, radar, light, movement, session - profile-gated. */
export function mediumTick() {
  for (const player of world.getAllPlayers()) {
    safeRun(`session:${player.id}`, () => sampleSession(player));
  }
  forEachVisiblePlayer((player) => {
    safeRun(`hud:mediumTick:${player.id}`, () => {
      const settings = getSettings(player);
      const cache = getCache(player);
      if (shouldRunTier(cache, "medium", profileFor(settings).medium)) refreshTier(player, cache, settings, "medium");
    });
  });
}

/** Slow tier: biome, time, status, weather, moon phase - profile-gated. */
export function slowTick() {
  // 2.0 Step 4: biome discovery runs for everyone, HUD visible or not.
  for (const player of world.getAllPlayers()) checkBiomeDiscovery(player);
  forEachVisiblePlayer((player) => {
    safeRun(`hud:slowTick:${player.id}`, () => {
      const settings = getSettings(player);
      const cache = getCache(player);
      if (shouldRunTier(cache, "slow", profileFor(settings).slow)) refreshTier(player, cache, settings, "slow");
    });
  });
}
