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

import {
  KEYS,
  WAYPOINTS_VERSION,
  MAX_WAYPOINT_NAME_LENGTH,
  MAX_WAYPOINT_NOTE_LENGTH,
  DEFAULT_WAYPOINT_CATEGORY,
  CATEGORY_STYLE,
  WAYPOINT_COLORS,
  WAYPOINT_ICONS
} from "../core/constants.js";
import { distance2D } from "../utilities/geometry.js";
import { addStat } from "../player/lifetimeStats.js";
import { getMaxWaypoints } from "../storage/worldConfig.js";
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
function nextWaypointId(player, existing = getWaypoints(player)) {
  return safeRun(
    `waypoints:nextId:${player.id}`,
    () => {
      // 2.0 fix: skip ids already in use. The counter could fall behind the
      // stored list (e.g. data restored from an older backup), which in 1.x
      // produced two waypoints sharing one id - so targeting one could
      // silently resolve to the other.
      const used = new Set(existing.map((wp) => wp.id));
      const current = readRaw(player, KEYS.waypointSeq);
      let next = Number.isFinite(current) ? current + 1 : 1;
      while (used.has(`wp${next}`)) next++;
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
export function addWaypoint(player, rawName, location, dimensionId, category, createdAtTick, extra = {}) {
  const name = rawName.trim();
  if (name.length === 0) return { ok: false, reason: "Waypoint name can't be empty." };
  if (name.length > MAX_WAYPOINT_NAME_LENGTH) {
    return { ok: false, reason: `Waypoint name must be ${MAX_WAYPOINT_NAME_LENGTH} characters or fewer.` };
  }

  const entries = getWaypoints(player);
  if (entries.some((wp) => wp.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, reason: `You already have a waypoint named "${name}". Remove it first or pick a different name.` };
  }
  const limit = getMaxWaypoints(); // 2.0 Step 5: server-configurable (<= MAX_WAYPOINTS)
  if (entries.length >= limit) {
    return { ok: false, reason: `You've reached the limit of ${limit} waypoints. Remove one first with /wayfinder:waypoint remove <name>.` };
  }

  const waypoint = {
    id: nextWaypointId(player, entries),
    name,
    x: location.x,
    y: location.y,
    z: location.z,
    dimension: dimensionId,
    category: typeof category === "string" && category.length > 0 ? category : DEFAULT_WAYPOINT_CATEGORY,
    createdAtTick: Number.isFinite(createdAtTick) ? createdAtTick : 0
  };
  const style = CATEGORY_STYLE[waypoint.category] ?? CATEGORY_STYLE.other;
  waypoint.color = extra.color in WAYPOINT_COLORS ? extra.color : style.color;
  waypoint.icon = extra.icon in WAYPOINT_ICONS ? extra.icon : style.icon;
  waypoint.favorite = extra.favorite === true;
  waypoint.note = typeof extra.note === "string" ? extra.note.trim().slice(0, MAX_WAYPOINT_NOTE_LENGTH) : "";
  waypoint.visits = 0;
  waypoint.createdAt = Date.now();
  if (extra.link) waypoint.link = extra.link;

  entries.push(waypoint);
  saveWaypoints(player, entries);
  safeRun(`stats:wp:${player.id}`, () => addStat(player, "waypointsCreated"));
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

// ---------------------------------------------------------------------------
// 2.0 Step 2 additions
// ---------------------------------------------------------------------------

/**
 * Applies an edit to one waypoint by id. Validates every field; unknown
 * fields are ignored. Name changes go through the same rules as add/rename.
 * @returns {{ok:true, waypoint:object}|{ok:false, reason:string}}
 */
export function updateWaypoint(player, id, patch) {
  const entries = getWaypoints(player);
  const target = entries.find((wp) => wp.id === id);
  if (!target) return { ok: false, reason: "Waypoint no longer exists." };

  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name.length === 0) return { ok: false, reason: "Waypoint name can't be empty." };
    if (name.length > MAX_WAYPOINT_NAME_LENGTH) return { ok: false, reason: `Waypoint name must be ${MAX_WAYPOINT_NAME_LENGTH} characters or fewer.` };
    if (entries.some((wp) => wp.id !== id && wp.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, reason: `You already have a waypoint named "${name}".` };
    }
    target.name = name;
  }
  if (typeof patch.category === "string" && patch.category.length > 0) target.category = patch.category;
  if (patch.color in WAYPOINT_COLORS) target.color = patch.color;
  if (patch.icon in WAYPOINT_ICONS) target.icon = patch.icon;
  if (typeof patch.favorite === "boolean") target.favorite = patch.favorite;
  if (typeof patch.note === "string") target.note = patch.note.trim().slice(0, MAX_WAYPOINT_NOTE_LENGTH);
  for (const axis of ["x", "y", "z"]) {
    if (Number.isFinite(patch[axis])) target[axis] = patch[axis];
  }
  if (typeof patch.dimension === "string" && patch.dimension.length > 0) target.dimension = patch.dimension;
  if (patch.link === null) delete target.link;
  else if (patch.link && Number.isFinite(patch.link.x)) target.link = patch.link;

  saveWaypoints(player, entries);
  return { ok: true, waypoint: target };
}

export function toggleFavorite(player, id) {
  const wp = findWaypointById(player, id);
  if (!wp) return { ok: false, reason: "Waypoint no longer exists." };
  return updateWaypoint(player, id, { favorite: !wp.favorite });
}

/** Increments a waypoint's visit counter (called on arrival). */
export function recordVisit(player, id) {
  const entries = getWaypoints(player);
  const target = entries.find((wp) => wp.id === id);
  if (!target) return;
  target.visits = (target.visits ?? 0) + 1;
  saveWaypoints(player, entries);
}

/**
 * Returns waypoints sorted for display: favourites always first, then by
 * `mode` ("nearest" | "name" | "newest" | "category"). Waypoints in another
 * dimension sort after same-dimension ones in "nearest" mode.
 */
export function sortWaypoints(entries, mode, player) {
  const here = player?.location;
  const dim = player?.dimension?.id;
  const dist = (wp) => (here && wp.dimension === dim ? distance2D(here, wp) : Number.MAX_SAFE_INTEGER);
  const byMode = {
    nearest: (a, b) => dist(a) - dist(b),
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => (b.createdAt ?? b.createdAtTick ?? 0) - (a.createdAt ?? a.createdAtTick ?? 0),
    category: (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
  };
  const compare = byMode[mode] ?? byMode.nearest;
  return [...entries].sort((a, b) => (b.favorite === true) - (a.favorite === true) || compare(a, b));
}

/** Nearest same-dimension waypoint within `range`, optionally excluding one id. */
export function findNearestWaypoint(player, range, excludeId) {
  let best = null;
  let bestDist = range;
  for (const wp of getWaypoints(player)) {
    if (wp.id === excludeId || wp.dimension !== player.dimension.id) continue;
    const d = distance2D(player.location, wp);
    if (d <= bestDist) {
      best = wp;
      bestDist = d;
    }
  }
  return best;
}
