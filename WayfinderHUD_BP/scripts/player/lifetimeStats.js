// player/lifetimeStats.js
// ---------------------------------------------------------------------------
// 2.0 Step 4: lifetime exploration stats + milestones.
//
// Stats are kept in a runtime cache and flushed to the player's dynamic
// property at most every 30s (very-slow tier) or immediately when a
// milestone unlocks - never every tick. A crash/leave loses at most 30s of
// distance counting, which is an acceptable trade for not writing storage
// constantly while players move.
//
// Milestones award a toast, a title, a sound + particles and a small XP
// reward (Player#addExperience, feature-detected).
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { KEYS, STATS_VERSION, PREFIX } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { getSettings } from "../storage/settings.js";
import { cue } from "../utilities/feedback.js";
import { showToast } from "../hud/toast.js";
import { safeRun } from "../core/logger.js";

const NUMERIC = [
  "distOverworld",
  "distNether",
  "distEnd",
  "deaths",
  "waypointsCreated",
  "arrivals",
  "portalTrips",
  "routesCompleted",
  "biomesFound",
  "maxY",
  "minY",
  "farthest",
  "sessions"
];

function blank() {
  const s = { v: STATS_VERSION, milestones: [], dimensions: [], firstSeen: Date.now() };
  for (const k of NUMERIC) s[k] = 0;
  s.maxY = -Infinity;
  s.minY = Infinity;
  return s;
}

function migrate(parsed) {
  const s = blank();
  if (!parsed || typeof parsed !== "object") return s;
  for (const k of NUMERIC) if (Number.isFinite(parsed[k])) s[k] = parsed[k];
  if (!Number.isFinite(parsed.maxY)) s.maxY = -Infinity;
  if (!Number.isFinite(parsed.minY)) s.minY = Infinity;
  if (Array.isArray(parsed.milestones)) s.milestones = parsed.milestones.filter((m) => typeof m === "string");
  if (Array.isArray(parsed.dimensions)) s.dimensions = parsed.dimensions.filter((d) => typeof d === "string");
  if (Number.isFinite(parsed.firstSeen)) s.firstSeen = parsed.firstSeen;
  return s;
}

const cache = new Map(); // playerId -> { stats, dirty }

export function getStats(player) {
  let entry = cache.get(player.id);
  if (!entry) {
    entry = { stats: migrate(readJSON(player, KEYS.stats, undefined)), dirty: false };
    cache.set(player.id, entry);
  }
  return entry.stats;
}

function touch(player) {
  const entry = cache.get(player.id);
  if (entry) entry.dirty = true;
}

export function flushStats(player) {
  const entry = cache.get(player.id);
  if (!entry || !entry.dirty) return;
  const s = entry.stats;
  writeJSON(player, KEYS.stats, { ...s, maxY: Number.isFinite(s.maxY) ? s.maxY : null, minY: Number.isFinite(s.minY) ? s.minY : null });
  entry.dirty = false;
}

export function flushAllStats() {
  for (const player of world.getAllPlayers()) safeRun(`stats:flush:${player.id}`, () => flushStats(player));
}

export function addStat(player, key, amount = 1) {
  const s = getStats(player);
  s[key] = (s[key] ?? 0) + amount;
  touch(player);
  checkMilestones(player);
}

/** Called once per medium tick from the session sampler. */
export function recordMovement(player, step, location, dimensionId) {
  const s = getStats(player);
  const key = dimensionId === "minecraft:nether" ? "distNether" : dimensionId === "minecraft:the_end" ? "distEnd" : "distOverworld";
  if (step > 0) s[key] += step;
  if (location.y > s.maxY) s.maxY = Math.floor(location.y);
  if (location.y < s.minY) s.minY = Math.floor(location.y);
  if (dimensionId === "minecraft:overworld") {
    const far = Math.round(Math.sqrt(location.x * location.x + location.z * location.z));
    if (far > s.farthest) s.farthest = far;
  }
  if (!s.dimensions.includes(dimensionId)) s.dimensions.push(dimensionId);
  touch(player);
  checkMilestones(player);
}

export function totalDistance(s) {
  return s.distOverworld + s.distNether + s.distEnd;
}

// id, title, description, progress(s) -> [current, goal], xp reward
export const MILESTONES = [
  { id: "walk1k", title: "First Steps", desc: "Travel 1 km", progress: (s) => [totalDistance(s), 1000], xp: 10 },
  { id: "walk10k", title: "Wanderer", desc: "Travel 10 km", progress: (s) => [totalDistance(s), 10000], xp: 30 },
  { id: "walk100k", title: "Globetrotter", desc: "Travel 100 km", progress: (s) => [totalDistance(s), 100000], xp: 100 },
  { id: "biomes10", title: "Sightseer", desc: "Discover 10 biomes", progress: (s) => [s.biomesFound, 10], xp: 20 },
  { id: "biomes25", title: "Naturalist", desc: "Discover 25 biomes", progress: (s) => [s.biomesFound, 25], xp: 50 },
  { id: "biomes50", title: "Cartographer", desc: "Discover 50 biomes", progress: (s) => [s.biomesFound, 50], xp: 120 },
  { id: "wp10", title: "Mapmaker", desc: "Create 10 waypoints", progress: (s) => [s.waypointsCreated, 10], xp: 15 },
  { id: "arrive25", title: "Navigator", desc: "Arrive at 25 targets", progress: (s) => [s.arrivals, 25], xp: 30 },
  { id: "route5", title: "Tour Guide", desc: "Complete 5 routes", progress: (s) => [s.routesCompleted, 5], xp: 40 },
  { id: "nether", title: "Into the Fire", desc: "Visit the Nether", progress: (s) => [s.dimensions.includes("minecraft:nether") ? 1 : 0, 1], xp: 15 },
  { id: "end", title: "The End?", desc: "Visit The End", progress: (s) => [s.dimensions.includes("minecraft:the_end") ? 1 : 0, 1], xp: 40 },
  { id: "deep", title: "Deep Delver", desc: "Reach Y -50", progress: (s) => [Number.isFinite(s.minY) && s.minY <= -50 ? 1 : 0, 1], xp: 15 },
  { id: "sky", title: "Sky High", desc: "Reach Y 300", progress: (s) => [Number.isFinite(s.maxY) && s.maxY >= 300 ? 1 : 0, 1], xp: 15 },
  { id: "far10k", title: "Far Lands Bound", desc: "Go 10,000 blocks from 0,0", progress: (s) => [s.farthest, 10000], xp: 60 },
  { id: "portal10", title: "Portal Hopper", desc: "Use portals 10 times", progress: (s) => [s.portalTrips, 10], xp: 20 }
];

function checkMilestones(player) {
  const s = getStats(player);
  for (const m of MILESTONES) {
    if (s.milestones.includes(m.id)) continue;
    const [current, goal] = m.progress(s);
    if (current < goal) continue;
    s.milestones.push(m.id);
    touch(player);
    flushStats(player);
    announceMilestone(player, m);
  }
}

function announceMilestone(player, m) {
  safeRun(`milestone:${player.id}`, () => {
    if (!getSettings(player).milestoneAlerts) return;
    player.onScreenDisplay.setTitle("§6★ Milestone ★", { subtitle: `§e${m.title} §7- ${m.desc}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 15 });
    player.sendMessage(`${PREFIX}§6★ Milestone: §e${m.title}§f - ${m.desc}. §a+${m.xp} XP`);
    showToast(player, `★ Milestone: ${m.title}`);
    cue(player, "discovery");
    if (typeof player.addExperience === "function") player.addExperience(m.xp);
  });
}

export function forgetStats(playerId) {
  cache.delete(playerId);
}

export function pruneOrphanedStats(onlineIds) {
  for (const id of cache.keys()) if (!onlineIds.has(id)) cache.delete(id);
}

export function resetStats(player) {
  cache.delete(player.id);
  writeJSON(player, KEYS.stats, undefined);
}
