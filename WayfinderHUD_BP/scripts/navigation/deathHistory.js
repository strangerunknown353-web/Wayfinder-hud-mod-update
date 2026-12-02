// navigation/deathHistory.js
// ---------------------------------------------------------------------------
// Per-player death history, most recent first. 2.0 Step 2 (schema v3):
// up to TUNING.maxDeathHistory (10) entries, each with a stable id, cause,
// killer, in-game day and real time - the real time drives the item-despawn
// countdown on the HUD death line. See storage/migrations.js for how older
// entries are upgraded.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { KEYS, TUNING, DEATH_HISTORY_VERSION } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { migrateDeathHistory } from "../storage/migrations.js";
import { safeRun } from "../core/logger.js";

/** Returns the player's death history (v3 entries), most recent first. */
export function getDeathHistory(player) {
  const parsed = readJSON(player, KEYS.deathHistory, undefined);
  return migrateDeathHistory(parsed).entries;
}

function save(player, entries) {
  writeJSON(player, KEYS.deathHistory, { v: DEATH_HISTORY_VERSION, entries });
}

/**
 * @param {object} meta - optional { cause, killer }
 */
export function addDeathToHistory(player, location, dimensionId, meta = {}) {
  const history = getDeathHistory(player);
  const now = Date.now();
  const entry = { id: `d${now.toString(36)}`, x: location.x, y: location.y, z: location.z, dimension: dimensionId, time: now };
  const day = safeRun("deaths:day", () => (typeof world.getDay === "function" ? world.getDay() : undefined), undefined);
  if (Number.isFinite(day)) entry.day = day;
  if (typeof meta.cause === "string" && meta.cause.length > 0) entry.cause = meta.cause;
  if (typeof meta.killer === "string" && meta.killer.length > 0) entry.killer = meta.killer;
  history.unshift(entry);
  if (history.length > TUNING.maxDeathHistory) history.length = TUNING.maxDeathHistory;
  save(player, history);
  return entry;
}

export function findDeathById(player, id) {
  return getDeathHistory(player).find((d) => d.id === id);
}

export function removeDeath(player, id) {
  const history = getDeathHistory(player);
  const next = history.filter((d) => d.id !== id);
  if (next.length === history.length) return false;
  save(player, next);
  return true;
}

/**
 * Wipes the player's death history (/wayfinder:death clear). Safe even if the
 * active target is a death: targets resolve fresh each time, so it simply
 * becomes "no target".
 */
export function clearDeathHistory(player) {
  save(player, []);
}

/** Seconds until dropped items despawn, or null if the window has passed / time unknown. */
export function despawnSecondsLeft(entry) {
  if (!entry || !Number.isFinite(entry.time)) return null;
  const left = TUNING.itemDespawnSeconds - Math.floor((Date.now() - entry.time) / 1000);
  return left > 0 ? left : null;
}

const CAUSE_LABELS = {
  entityAttack: "Killed by a mob",
  projectile: "Shot",
  fall: "Fell",
  lava: "Lava",
  fire: "Burned",
  fireTick: "Burned",
  drowning: "Drowned",
  suffocation: "Suffocated",
  void: "Fell into the void",
  starve: "Starved",
  blockExplosion: "Explosion",
  entityExplosion: "Blown up",
  magic: "Magic",
  wither: "Withered",
  freezing: "Froze",
  lightning: "Struck by lightning",
  contact: "Pricked",
  flyIntoWall: "Hit a wall",
  sonicBoom: "Sonic boom",
  stalactite: "Skewered",
  fallingBlock: "Crushed",
  anvil: "Crushed by an anvil",
  campfire: "Burned",
  thorns: "Thorns",
  selfDestruct: "Self-destructed"
};

/** Human-readable death cause, e.g. "Killed by a mob (Zombie)". */
export function describeCause(entry) {
  if (!entry || !entry.cause) return "Unknown cause";
  const base = CAUSE_LABELS[entry.cause] ?? entry.cause.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
  if (!entry.killer) return base;
  const killer = entry.killer.replace(/^minecraft:/, "").split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return `${base} (${killer})`;
}
