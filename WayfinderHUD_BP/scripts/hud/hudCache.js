// hud/hudCache.js
// ---------------------------------------------------------------------------
// Recomputes HUD module lines for one update tier (see hud/hudModules.js for
// the registry and core/updateEngine.js for the tier cadences). 2.0: each
// module is isolated in its own safeRun, and a disabled module's line is
// cleared immediately, so toggling a setting off never leaves a stale line.
// ---------------------------------------------------------------------------

import { MODULES_BY_TIER, HUD_MODULES } from "./hudModules.js";
import { safeRun } from "../core/logger.js";

function normalize(result) {
  if (result === null || result === undefined || result === "") return null;
  if (Array.isArray(result)) {
    const lines = result.filter((l) => typeof l === "string" && l.length > 0);
    return lines.length > 0 ? lines : null;
  }
  return [String(result)];
}

function refreshModules(player, cache, settings, modules) {
  for (const module of modules) {
    if (!module.enabled(settings)) {
      if (cache.lines[module.id] !== null && module.disable) module.disable(cache);
      cache.lines[module.id] = null;
      continue;
    }
    cache.lines[module.id] = normalize(safeRun(`hud:${module.id}:${player.id}`, () => module.compute(player, settings, cache), null));
  }
}

export function refreshTier(player, cache, settings, tier) {
  refreshModules(player, cache, settings, MODULES_BY_TIER[tier] ?? []);
}

/** Recomputes every module (used right after a settings change). */
export function refreshAll(player, cache, settings) {
  refreshModules(player, cache, settings, HUD_MODULES);
}
