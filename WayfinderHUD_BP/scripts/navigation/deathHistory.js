// navigation/deathHistory.js
// ---------------------------------------------------------------------------
// Death history is stored as JSON on the PLAYER entity (per-player, same
// multiplayer-safety reasoning as home and waypoints). Reads go through the
// migration layer so old data from any previous version upgrades safely.
// Step 2 adds a `dimension` field per entry (see storage/migrations.js).
// ---------------------------------------------------------------------------

import { KEYS, TUNING, DEATH_HISTORY_VERSION } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { migrateDeathHistory } from "../storage/migrations.js";

/** Returns the player's death history as [{x,y,z,dimension}, ...], most recent first. */
export function getDeathHistory(player) {
  const parsed = readJSON(player, KEYS.deathHistory, undefined);
  return migrateDeathHistory(parsed).entries;
}

export function addDeathToHistory(player, location, dimensionId) {
  const history = getDeathHistory(player);
  history.unshift({ x: location.x, y: location.y, z: location.z, dimension: dimensionId });
  if (history.length > TUNING.maxDeathHistory) history.length = TUNING.maxDeathHistory;
  writeJSON(player, KEYS.deathHistory, { v: DEATH_HISTORY_VERSION, entries: history });
}

/**
 * Wipes the player's death history (Step 3: /wayfinder:death clear).
 * Safe to call even if an active target is currently "death" - that kind
 * resolves fresh from the current history every time (see
 * navigation/activeTarget.js), so it naturally becomes "no target" on the
 * next read rather than pointing at stale/deleted data.
 */
export function clearDeathHistory(player) {
  writeJSON(player, KEYS.deathHistory, { v: DEATH_HISTORY_VERSION, entries: [] });
}
