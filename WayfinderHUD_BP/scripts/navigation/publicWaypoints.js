// navigation/publicWaypoints.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: public (world-wide) waypoints, stored as a WORLD dynamic
// property so every player can see and navigate to them. Anyone can add
// one (limit MAX_PUBLIC_WAYPOINTS world-wide); only the creator or an
// operator (GameDirectors permission or higher) can remove one. Step 5 adds
// admin options to restrict creation.
// ---------------------------------------------------------------------------

import { world, CommandPermissionLevel } from "@minecraft/server";
import { KEYS, MAX_WAYPOINT_NAME_LENGTH, PUBLIC_WAYPOINTS_VERSION, CATEGORY_STYLE } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { migratePublicWaypoints } from "../storage/migrations.js";
import { safeRun } from "../core/logger.js";
import { getConfig } from "../storage/worldConfig.js";

function load() {
  return migratePublicWaypoints(readJSON(world, KEYS.publicWaypoints, undefined));
}

function save(data) {
  writeJSON(world, KEYS.publicWaypoints, { v: PUBLIC_WAYPOINTS_VERSION, seq: data.seq, entries: data.entries });
}

export function getPublicWaypoints() {
  return load().entries;
}

export function findPublicById(id) {
  return getPublicWaypoints().find((wp) => wp.id === id);
}

export function findPublicByName(name) {
  const n = name.trim().toLowerCase();
  return getPublicWaypoints().find((wp) => wp.name.toLowerCase() === n);
}

/** @returns {{ok:true, waypoint}|{ok:false, reason}} */
export function addPublicWaypoint(player, source) {
  const cfg = getConfig();
  if (!cfg.allowPublic && !isOperator(player)) return { ok: false, reason: "Creating public waypoints is disabled on this server." };
  const name = (source.name ?? "").trim();
  if (name.length === 0) return { ok: false, reason: "Name can't be empty." };
  if (name.length > MAX_WAYPOINT_NAME_LENGTH) return { ok: false, reason: `Name must be ${MAX_WAYPOINT_NAME_LENGTH} characters or fewer.` };
  const data = load();
  if (data.entries.some((wp) => wp.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, reason: `A public waypoint named "${name}" already exists.` };
  }
  if (data.entries.length >= cfg.maxPublic) return { ok: false, reason: `This world already has the maximum of ${cfg.maxPublic} public waypoints.` };
  data.seq += 1;
  const category = source.category ?? "other";
  const style = CATEGORY_STYLE[category] ?? CATEGORY_STYLE.other;
  const waypoint = {
    id: `pub${data.seq}`,
    name,
    x: source.x,
    y: source.y,
    z: source.z,
    dimension: source.dimension,
    category,
    color: source.color ?? style.color,
    icon: source.icon ?? style.icon,
    note: source.note ?? "",
    favorite: false,
    visits: 0,
    createdAtTick: 0,
    createdAt: Date.now(),
    owner: player.name,
    ownerId: player.id
  };
  data.entries.push(waypoint);
  save(data);
  return { ok: true, waypoint };
}

export function isOperator(player) {
  return safeRun(`perm:${player.id}`, () => (player.commandPermissionLevel ?? 0) >= CommandPermissionLevel.GameDirectors, false);
}

export function canManagePublic(player, waypoint) {
  return waypoint.ownerId === player.id || isOperator(player);
}

export function removePublicWaypoint(player, id) {
  const data = load();
  const wp = data.entries.find((e) => e.id === id);
  if (!wp) return { ok: false, reason: "That public waypoint no longer exists." };
  if (!canManagePublic(player, wp)) return { ok: false, reason: `Only ${wp.owner} or an operator can remove "${wp.name}".` };
  data.entries = data.entries.filter((e) => e.id !== id);
  save(data);
  return { ok: true, waypoint: wp };
}

/** Operator tool: remove every public waypoint in the world. */
export function clearAllPublicWaypoints() {
  const count = getPublicWaypoints().length;
  writeJSON(world, KEYS.publicWaypoints, undefined);
  return count;
}
