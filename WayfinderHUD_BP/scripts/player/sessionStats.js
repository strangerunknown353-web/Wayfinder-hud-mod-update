// player/sessionStats.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: per-session stats (runtime only, never persisted).
//
// Sampled once per medium tier (1s) for every online player, whether or not
// the stats line is enabled, so turning the line on mid-session shows the
// real totals rather than starting from zero. Horizontal travel only; a
// single step longer than TUNING.teleportThreshold, or a dimension change,
// counts as a teleport/respawn and is not added to distance travelled.
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { TUNING } from "../core/constants.js";
import { formatMeters } from "../utilities/distance.js";

const sessions = new Map(); // playerId -> { startTick, last, dimension, distance, topSpeed }

function getSession(player) {
  let s = sessions.get(player.id);
  if (!s) {
    s = { startTick: system.currentTick, last: null, dimension: null, distance: 0, topSpeed: 0 };
    sessions.set(player.id, s);
  }
  return s;
}

/** Called once per medium tick (every TUNING.mediumTicks) for each online player. */
export function sampleSession(player) {
  const s = getSession(player);
  const loc = player.location;
  const dim = player.dimension.id;
  if (s.last && s.dimension === dim) {
    const dx = loc.x - s.last.x;
    const dz = loc.z - s.last.z;
    const step = Math.sqrt(dx * dx + dz * dz);
    if (step <= TUNING.teleportThreshold) {
      s.distance += step;
      const speed = step / (TUNING.mediumTicks / 20); // blocks/second
      if (speed > s.topSpeed) s.topSpeed = speed;
    }
  }
  s.last = { x: loc.x, z: loc.z };
  s.dimension = dim;
}

export function getSessionSummary(player) {
  const s = getSession(player);
  const seconds = Math.floor((system.currentTick - s.startTick) / 20);
  return { seconds, distance: Math.round(s.distance), topSpeed: s.topSpeed };
}

export function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export function getSessionLine(player) {
  const sum = getSessionSummary(player);
  return `§7Session: §f${formatDuration(sum.seconds)} §8· §f${formatMeters(sum.distance)} §7travelled`;
}

export function clearSession(playerId) {
  sessions.delete(playerId);
}

export function pruneOrphanedSessions(onlineIds) {
  for (const id of sessions.keys()) {
    if (!onlineIds.has(id)) sessions.delete(id);
  }
}
