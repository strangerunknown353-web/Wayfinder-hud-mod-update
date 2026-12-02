// navigation/waypoints.js
// ---------------------------------------------------------------------------
// Waypoints are stored as JSON on the PLAYER entity - same per-player
// storage pattern as Home and death history, so the same multiplayer-safety
// guarantee applies: Player A's waypoints live under Player A's own entity
// id and no code path here ever takes a "which player" parameter separate
// from the player whose data is being read/written.
//
// Each waypoint has a stable `id`, independent of its (renameable) `name`.
// This matters for Step 3's active-target system: selecting a waypoint as
// your navigation target stores its id, so renaming that waypoint later
// doesn't silently break or orphan your active target (see
// navigation/activeTarget.js).
// ---------------------------------------------------------------------------

import { KEYS, WAYPOINTS_VERSION, MAX_WAYPOINTS, MAX_WAYPOINT_NAME_LENGTH, DEFAULT_WAYPOINT_CATEGORY } from "../core/constants.js";
import { readRaw, writeRaw, readJSON, writeJSON, isValidVector3 } from "../storage/dynamicProperties.js";
import { migrateWaypoints } from "../storage/migrations.js";
import { safeRun } from "../core/logger.js";
import { system } from "@minecraft/server";

export function getWaypoints(player) {
  const parsed = readJSON(player, KEYS.waypoints, undefined);
  return migrateWaypoints(parsed).entries;
}

function saveWaypoints(player, entries) {
  writeJSON(player, KEYS.waypoints, { v: WAYPOINTS_VERSION, entries });
}

/**
 * Per-player monotonically-increasing counter used to mint waypoint ids
 * ("wp1", "wp2", ...). Stored as a single small integer dynamic property -
 * cheap to read/write and never needs JSON parsing.
 */
function nextWaypointId(player) {
  return safeRun(
    `waypoints:nextId:${player.id}`,
    () => {
      const current = readRaw(player, KEYS.waypointSeq);
      const next = Number.isFinite(current) ? current + 1 : 1;
      writeRaw(player, KEYS.waypointSeq, next);
      return `wp${next}`;
    },
    `wp${system.currentTick}_${Math.floor(Math.random() * 1000)}` // extremely unlikely fallback path
  );
}

export function findWaypoint(player, name) {
  const normalized = name.trim().toLowerCase();
  return getWaypoints(player).find((wp) => wp.name.toLowerCase() === normalized);
}

export function findWaypointById(player, id) {
  return getWaypoints(player).find((wp) => wp.id === id);
}

/** @returns {{ok:true, waypoint:object}|{ok:false, reason:string}} */
export function addWaypoint(player, rawName, location, dimensionId, category, createdAtTick) {
  const name = rawName.trim();
  if (name.length === 0) return { ok: false, reason: "Waypoint name can't be empty." };
  if (name.length > MAX_WAYPOINT_NAME_LENGTH) {
    return { ok: false, reason: `Waypoint name must be ${MAX_WAYPOINT_NAME_LENGTH} characters or fewer.` };
  }

  const entries = getWaypoints(player);
  if (entries.some((wp) => wp.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, reason: `You already have a waypoint named "${name}". Remove it first or pick a different name.` };
  }
  if (entries.length >= MAX_WAYPOINTS) {
    return { ok: false, reason: `You've reached the limit of ${MAX_WAYPOINTS} waypoints. Remove one first with /wayfinder:waypoint remove <name>.` };
  }

  const waypoint = {
    id: nextWaypointId(player),
    name,
    x: location.x,
    y: location.y,
    z: location.z,
    dimension: dimensionId,
    category: typeof category === "string" && category.length > 0 ? category : DEFAULT_WAYPOINT_CATEGORY,
    createdAtTick: Number.isFinite(createdAtTick) ? createdAtTick : 0
  };

  entries.push(waypoint);
  saveWaypoints(player, entries);
  return { ok: true, waypoint };
}

/** @returns {{ok:true}|{ok:false, reason:string}} */
export function removeWaypoint(player, rawName) {
  const name = rawName.trim().toLowerCase();
  const entries = getWaypoints(player);
  const next = entries.filter((wp) => wp.name.toLowerCase() !== name);
  if (next.length === entries.length) {
    return { ok: false, reason: `No waypoint named "${rawName}" found.` };
  }
  saveWaypoints(player, next);
  return { ok: true };
}

export function removeWaypointById(player, id) {
  const entries = getWaypoints(player);
  const next = entries.filter((wp) => wp.id !== id);
  if (next.length === entries.length) return { ok: false, reason: "Waypoint no longer exists." };
  saveWaypoints(player, next);
  return { ok: true };
}

/** @returns {{ok:true}|{ok:false, reason:string}} */
export function renameWaypoint(player, oldRawName, newRawName) {
  const oldName = oldRawName.trim().toLowerCase();
  const newName = newRawName.trim();
  if (newName.length === 0) return { ok: false, reason: "New name can't be empty." };
  if (newName.length > MAX_WAYPOINT_NAME_LENGTH) {
    return { ok: false, reason: `Waypoint name must be ${MAX_WAYPOINT_NAME_LENGTH} characters or fewer.` };
  }

  const entries = getWaypoints(player);
  const target = entries.find((wp) => wp.name.toLowerCase() === oldName);
  if (!target) return { ok: false, reason: `No waypoint named "${oldRawName}" found.` };

  if (entries.some((wp) => wp.id !== target.id && wp.name.toLowerCase() === newName.toLowerCase())) {
    return { ok: false, reason: `You already have a waypoint named "${newName}".` };
  }

  target.name = newName;
  saveWaypoints(player, entries);
  return { ok: true };
}

/**
 * Records the player's current location as the "other side" of a portal
 * waypoint - manual linking only (see utilities/netherConversion.js header
 * for why automatic portal detection isn't attempted). Works for any
 * waypoint regardless of category; the UI/commands nudge players toward
 * using it on "portal"-category waypoints but nothing enforces that.
 */
export function linkWaypoint(player, rawName, location, dimensionId) {
  const name = rawName.trim().toLowerCase();
  const entries = getWaypoints(player);
  const target = entries.find((wp) => wp.name.toLowerCase() === name);
  if (!target) return { ok: false, reason: `No waypoint named "${rawName}" found.` };
  if (dimensionId === target.dimension) {
    return { ok: false, reason: `You need to be in a different dimension than "${target.name}" to link its other side.` };
  }

  target.link = { x: location.x, y: location.y, z: location.z, dimension: dimensionId };
  saveWaypoints(player, entries);
  return { ok: true };
}

export function clearWaypoints(player) {
  saveWaypoints(player, []);
}
