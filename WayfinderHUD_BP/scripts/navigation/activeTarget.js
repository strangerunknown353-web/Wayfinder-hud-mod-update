// navigation/activeTarget.js
// ---------------------------------------------------------------------------
// A player may select ONE active navigation target: their Home, a named
// waypoint, or their most recent death location. The HUD shows this as a
// dedicated "target" line alongside (not instead of) the always-present
// Home/Death lines. Purely per-player: stored under the player's own entity
// id, selecting a target never touches any other player's state.
//
// Waypoint selection is stored by ID, not name (see navigation/waypoints.js)
// - renaming a waypoint that's currently your active target keeps working
// correctly, since the id never changes even when the name does.
//
// If the thing a player selected is later deleted (Home cleared, waypoint
// removed) or - for "death" - no death has ever been recorded, resolution
// below safely falls back to "no active target" instead of showing stale or
// crashing on missing data. "death" is deliberately resolved fresh every
// time from the CURRENT death history rather than pinned to a specific
// death, so it always tracks the most recent one automatically.
// ---------------------------------------------------------------------------

import { KEYS } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { getHome } from "./homeWaypoint.js";
import { findWaypointById } from "./waypoints.js";
import { getDeathHistory } from "./deathHistory.js";

/** @returns {null | {kind:"home"} | {kind:"waypoint", id:string} | {kind:"death"}} */
function getRawSelection(player) {
  const parsed = readJSON(player, KEYS.activeTarget, undefined);
  if (!parsed || typeof parsed !== "object") return null;
  if (parsed.kind === "home") return { kind: "home" };
  if (parsed.kind === "death") return { kind: "death" };
  if (parsed.kind === "waypoint" && typeof parsed.id === "string" && parsed.id.length > 0) {
    return { kind: "waypoint", id: parsed.id };
  }
  return null;
}

export function setActiveTargetHome(player) {
  writeJSON(player, KEYS.activeTarget, { kind: "home" });
}

export function setActiveTargetWaypointById(player, id) {
  writeJSON(player, KEYS.activeTarget, { kind: "waypoint", id });
}

export function setActiveTargetDeath(player) {
  writeJSON(player, KEYS.activeTarget, { kind: "death" });
}

export function clearActiveTarget(player) {
  writeJSON(player, KEYS.activeTarget, undefined);
}

/**
 * Resolves the player's selection into a concrete point + label, or null if
 * nothing is selected OR the selected thing no longer exists.
 * @returns {null | {kind:string, label:string, icon:string, x:number, y:number, z:number, dimension:string}}
 */
export function resolveActiveTarget(player) {
  const selection = getRawSelection(player);
  if (!selection) return null;

  if (selection.kind === "home") {
    const home = getHome(player);
    if (!home) return null;
    return { kind: "home", label: "Home", icon: "home", x: home.x, y: home.y, z: home.z, dimension: home.dimension };
  }

  if (selection.kind === "death") {
    const deaths = getDeathHistory(player);
    if (deaths.length === 0) return null;
    const latest = deaths[0];
    return { kind: "death", label: "Last Death", icon: "death", x: latest.x, y: latest.y, z: latest.z, dimension: latest.dimension };
  }

  const waypoint = findWaypointById(player, selection.id);
  if (!waypoint) return null;
  return { kind: "waypoint", label: waypoint.name, icon: "waypoint", x: waypoint.x, y: waypoint.y, z: waypoint.z, dimension: waypoint.dimension };
}

/** A stable string identifying the CURRENT resolved target, for arrival-tracking. Null if none. */
export function activeTargetKey(resolved) {
  if (!resolved) return null;
  return `${resolved.kind}:${resolved.label}:${resolved.x},${resolved.y},${resolved.z},${resolved.dimension}`;
}
