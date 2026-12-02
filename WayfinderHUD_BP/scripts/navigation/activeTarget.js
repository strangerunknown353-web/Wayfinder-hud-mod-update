// navigation/activeTarget.js
// ---------------------------------------------------------------------------
// The player's active navigation target: a small persisted SELECTION (what
// they chose) that is resolved fresh into a concrete point every time it's
// read, so deleted/renamed/updated things can never leave a stale target.
//
// Selection kinds (2.0 Step 2 adds everything after "waypoint"):
//   home                  your Home
//   death  [id]           a death; no id = always your MOST RECENT death
//   waypoint id           one of your waypoints
//   public id             a public (world-wide) waypoint
//   back                  where you were before your last teleport/portal/death
//   spawn                 your bed / respawn point
//   retrace               newest breadcrumb (walk back the way you came)
// ---------------------------------------------------------------------------

import { KEYS } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { getHome } from "./homeWaypoint.js";
import { findWaypointById } from "./waypoints.js";
import { getDeathHistory } from "./deathHistory.js";
import { findPublicById } from "./publicWaypoints.js";
import { getBackPoint } from "./backPoint.js";
import { getRetraceCrumb } from "./breadcrumbs.js";
import { safeRun } from "../core/logger.js";
import { markDirty } from "../player/playerCache.js";

const KINDS = new Set(["home", "death", "waypoint", "public", "back", "spawn", "retrace"]);
const NEEDS_ID = new Set(["waypoint", "public"]);

/** Validates and normalizes a raw selection object. */
export function normalizeSelection(parsed) {
  if (!parsed || typeof parsed !== "object" || !KINDS.has(parsed.kind)) return null;
  const hasId = typeof parsed.id === "string" && parsed.id.length > 0;
  if (NEEDS_ID.has(parsed.kind) && !hasId) return null;
  return hasId ? { kind: parsed.kind, id: parsed.id } : { kind: parsed.kind };
}

export function getRawSelection(player) {
  return normalizeSelection(readJSON(player, KEYS.activeTarget, undefined));
}

export function setActiveTarget(player, selection) {
  const normalized = normalizeSelection(selection);
  writeJSON(player, KEYS.activeTarget, normalized ?? undefined);
  markDirty(player.id); // show the new target on the next fast tick (<= 0.5s)
}

// 1.x-compatible helpers
export function setActiveTargetHome(player) {
  setActiveTarget(player, { kind: "home" });
}
export function setActiveTargetWaypointById(player, id) {
  setActiveTarget(player, { kind: "waypoint", id });
}
export function setActiveTargetDeath(player, id) {
  setActiveTarget(player, id ? { kind: "death", id } : { kind: "death" });
}
export function clearActiveTarget(player) {
  writeJSON(player, KEYS.activeTarget, undefined);
  markDirty(player.id);
}

/** Player#getSpawnPoint, feature-detected. */
export function getSpawnPoint(player) {
  return safeRun(
    `spawnPoint:${player.id}`,
    () => {
      if (typeof player.getSpawnPoint !== "function") return undefined;
      const sp = player.getSpawnPoint();
      if (!sp || !Number.isFinite(sp.x)) return undefined;
      return { x: sp.x, y: sp.y, z: sp.z, dimension: sp.dimension?.id ?? "minecraft:overworld" };
    },
    undefined
  );
}

/**
 * Resolves a selection into a concrete point + label, or null if it no
 * longer exists.
 * @returns {null | {kind, id?, label, icon, x, y, z, dimension, color?, waypointIcon?}}
 */
export function resolveSelection(player, selection) {
  if (!selection) return null;
  const point = (p, label, icon, extra = {}) => (p ? { kind: selection.kind, id: selection.id, label, icon, x: p.x, y: p.y, z: p.z, dimension: p.dimension, ...extra } : null);

  switch (selection.kind) {
    case "home":
      return point(getHome(player), "Home", "home");
    case "death": {
      const deaths = getDeathHistory(player);
      if (selection.id) {
        const entry = deaths.find((d) => d.id === selection.id);
        return point(entry, entry && entry === deaths[0] ? "Last Death" : "Death", "death", { deathEntry: entry });
      }
      return point(deaths[0], "Last Death", "death", { deathEntry: deaths[0] });
    }
    case "waypoint": {
      const wp = findWaypointById(player, selection.id);
      return point(wp, wp?.name, "waypoint", { color: wp?.color, waypointIcon: wp?.icon });
    }
    case "public": {
      const wp = findPublicById(selection.id);
      return point(wp, wp ? `${wp.name} §7(public)` : "", "waypoint", { color: wp?.color, waypointIcon: wp?.icon });
    }
    case "back":
      return point(getBackPoint(player), "Back", "target");
    case "spawn":
      return point(getSpawnPoint(player), "Spawn Point", "home");
    case "retrace":
      return point(getRetraceCrumb(player), "Retrace", "target");
    default:
      return null;
  }
}

export function resolveActiveTarget(player) {
  return resolveSelection(player, getRawSelection(player));
}

/** A stable string identifying the CURRENT resolved target, for arrival tracking. */
export function activeTargetKey(resolved) {
  if (!resolved) return null;
  return `${resolved.kind}:${resolved.id ?? ""}:${resolved.label}:${resolved.x},${resolved.y},${resolved.z},${resolved.dimension}`;
}

export function sameSelection(a, b) {
  return !!a && !!b && a.kind === b.kind && (a.id ?? null) === (b.id ?? null);
}
