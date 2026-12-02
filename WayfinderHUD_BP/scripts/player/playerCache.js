// player/playerCache.js
// ---------------------------------------------------------------------------
// Runtime (non-persisted) per-player cache backing the tiered HUD update
// engine (see core/updateEngine.js). Each tier writes its own slice; the
// fast tier reads all slices to compose the final HUD text. This is what
// lets expensive values (biome, time, status) be computed rarely while
// cheap values (position, facing) still update smoothly.
//
// Cleared on player leave (see player/playerLifecycle.js) so a server with a
// rotating population doesn't accumulate stale entries forever - same
// pattern as player/playerState.js's visibility cache.
// ---------------------------------------------------------------------------

const caches = new Map(); // playerId -> cache object

export function getCache(player) {
  let cache = caches.get(player.id);
  if (!cache) {
    cache = {
      // 2.0: one slot per HUD module id (see hud/hudModules.js) -> string[] | null
      lines: {},
      // Arrival-detection tracking (Step 3) - runtime only, never persisted.
      // `key` identifies WHICH target we're tracking so a target change (new
      // selection, or the death target advancing to a newer death) resets
      // arrival state instead of carrying it over to an unrelated target.
      arrival: { key: null, inRadius: false },
      // Update-profile skip counters (Step 4) - runtime only. Each tier
      // increments its own counter every time the GLOBAL interval fires and
      // only does real work when the counter reaches that player's profile
      // divisor, then resets to 0. See core/constants.js#UPDATE_PROFILES.
      skip: { fast: 0, medium: 0, slow: 0 },
      // 2.0: set by a settings change; the next fast tick recomputes every
      // module so the change is visible within 0.5s.
      dirty: true,
      lastRendered: null,
      lastRenderTick: -Infinity
    };
    caches.set(player.id, cache);
  }
  return cache;
}

export function clearCache(playerId) {
  caches.delete(playerId);
}

/** Defense-in-depth sweep: drops any cache entries for ids not in `onlineIds`. */
export function pruneOrphanedCaches(onlineIds) {
  for (const playerId of caches.keys()) {
    if (!onlineIds.has(playerId)) caches.delete(playerId);
  }
}

/**
 * Update-profile skip-counter check (Step 4). Increments the counter for
 * `tier` and returns true only once it has reached `divisor` (then resets
 * to 0) - i.e. "it's time to actually do this tier's work" at a rate of
 * 1-in-`divisor` calls of the underlying (fixed, safe) global interval. A
 * divisor of 1 always returns true - the pre-Step-4 baseline behavior,
 * unchanged for the default "balanced" profile. See
 * core/constants.js#UPDATE_PROFILES for where divisors come from.
 */
export function shouldRunTier(cache, tier, divisor) {
  if (divisor <= 1) return true;
  cache.skip[tier] += 1;
  if (cache.skip[tier] >= divisor) {
    cache.skip[tier] = 0;
    return true;
  }
  return false;
}

/** 2.0: request a full HUD recompute + forced re-render on the next fast tick. */
export function markDirty(playerId) {
  const cache = caches.get(playerId);
  if (cache) {
    cache.dirty = true;
    cache.lastRendered = null;
  }
}
