// player/playerState.js
// ---------------------------------------------------------------------------
// HUD visibility is per-player, both in memory (fast path checked every HUD
// tick) and persisted as a dynamic property (so a player's /map preference
// survives them leaving and rejoining). This replaces the old single global
// `hudVisible` boolean, which meant one player toggling /map hid the HUD for
// everyone.
//
// The in-memory Map is intentionally cleaned up on player leave (see
// player/playerLifecycle.js) so it can't grow unbounded across a long-running
// server with many different players joining over time.
// ---------------------------------------------------------------------------

import { KEYS } from "../core/constants.js";
import { readRaw, writeRaw } from "../storage/dynamicProperties.js";

const runtimeVisibility = new Map(); // playerId -> boolean

export function isHudVisible(player) {
  if (runtimeVisibility.has(player.id)) return runtimeVisibility.get(player.id);

  const stored = readRaw(player, KEYS.hudVisible);
  const visible = typeof stored === "boolean" ? stored : true; // default: on
  runtimeVisibility.set(player.id, visible);
  return visible;
}

export function setHudVisible(player, visible) {
  runtimeVisibility.set(player.id, visible);
  writeRaw(player, KEYS.hudVisible, visible);
}

export function toggleHudVisible(player) {
  const next = !isHudVisible(player);
  setHudVisible(player, next);
  return next;
}

/** Called on player leave to avoid leaking memory over long sessions. */
export function clearRuntimeState(playerId) {
  runtimeVisibility.delete(playerId);
}

/** Defense-in-depth sweep: drops any visibility entries for ids not in `onlineIds`. */
export function pruneOrphanedVisibility(onlineIds) {
  for (const playerId of runtimeVisibility.keys()) {
    if (!onlineIds.has(playerId)) runtimeVisibility.delete(playerId);
  }
}
