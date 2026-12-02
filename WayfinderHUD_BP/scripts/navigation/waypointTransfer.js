// navigation/waypointTransfer.js
// ---------------------------------------------------------------------------
// 2.0 Step 5: export / import waypoints as a plain-text code, so players can
// back up their waypoints, move them to another world, or post them for
// friends.
//
//   WF2|<entry>|<entry>|...
//   entry = name,x,y,z,dim,category,color,icon,favourite,note
//
// name/note are URI-encoded (so commas and pipes are safe); coordinates
// are whole numbers; dim is o/n/e for the vanilla dimensions or the encoded
// full id otherwise. Import validates every entry independently, skips
// duplicates by name, and stops at the waypoint limit.
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { getWaypoints, addWaypoint } from "./waypoints.js";
import { getMaxWaypoints } from "../storage/worldConfig.js";
import { WAYPOINT_CATEGORIES, WAYPOINT_COLORS, WAYPOINT_ICONS } from "../core/constants.js";

const DIM_CODES = { "minecraft:overworld": "o", "minecraft:nether": "n", "minecraft:the_end": "e" };
const DIM_FROM_CODE = { o: "minecraft:overworld", n: "minecraft:nether", e: "minecraft:the_end" };

export function exportWaypoints(player, ids) {
  const list = getWaypoints(player).filter((wp) => !ids || ids.includes(wp.id));
  const entries = list.map((wp) =>
    [
      encodeURIComponent(wp.name),
      Math.floor(wp.x),
      Math.floor(wp.y),
      Math.floor(wp.z),
      DIM_CODES[wp.dimension] ?? encodeURIComponent(wp.dimension),
      wp.category,
      wp.color,
      wp.icon,
      wp.favorite ? 1 : 0,
      encodeURIComponent(wp.note ?? "")
    ].join(",")
  );
  return ["WF2", ...entries].join("|");
}

/** @returns {{added:number, skipped:number, invalid:number, full:boolean}} */
export function importWaypoints(player, code) {
  const result = { added: 0, skipped: 0, invalid: 0, full: false };
  const text = String(code ?? "").trim();
  if (!text.startsWith("WF2|")) {
    result.invalid = 1;
    return result;
  }
  for (const raw of text.slice(4).split("|")) {
    if (raw.length === 0) continue;
    const f = raw.split(",");
    let name;
    let note = "";
    try {
      name = decodeURIComponent(f[0] ?? "").trim();
      note = decodeURIComponent(f[9] ?? "");
    } catch {
      result.invalid++;
      continue;
    }
    const [x, y, z] = [f[1], f[2], f[3]].map((v) => Number.parseInt(v, 10));
    let dimension = DIM_FROM_CODE[f[4]];
    if (!dimension) {
      try {
        dimension = decodeURIComponent(f[4] ?? "");
      } catch {
        dimension = "";
      }
    }
    if (!name || ![x, y, z].every(Number.isFinite) || !dimension.includes(":")) {
      result.invalid++;
      continue;
    }
    if (getWaypoints(player).some((wp) => wp.name.toLowerCase() === name.toLowerCase())) {
      result.skipped++;
      continue;
    }
    if (getWaypoints(player).length >= getMaxWaypoints()) {
      result.full = true;
      break;
    }
    const category = WAYPOINT_CATEGORIES.includes(f[5]) ? f[5] : "other";
    const r = addWaypoint(player, name, { x: x + 0.5, y, z: z + 0.5 }, dimension, category, system.currentTick, {
      color: f[6] in WAYPOINT_COLORS ? f[6] : undefined,
      icon: f[7] in WAYPOINT_ICONS ? f[7] : undefined,
      favorite: f[8] === "1",
      note
    });
    if (r.ok) result.added++;
    else result.invalid++;
  }
  return result;
}

export function describeImport(r) {
  if (r.invalid === 1 && r.added === 0 && r.skipped === 0) return "That doesn't look like a Wayfinder code (it should start with WF2|).";
  const parts = [`Imported ${r.added} waypoint(s)`];
  if (r.skipped) parts.push(`${r.skipped} skipped (name already used)`);
  if (r.invalid) parts.push(`${r.invalid} invalid`);
  if (r.full) parts.push("stopped at your waypoint limit");
  return parts.join(", ") + ".";
}
