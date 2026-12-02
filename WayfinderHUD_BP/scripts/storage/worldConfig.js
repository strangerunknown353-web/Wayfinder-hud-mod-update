// storage/worldConfig.js
// ---------------------------------------------------------------------------
// 2.0 Step 5: server / world configuration, set by operators with
// /wayfinder:admin. Stored as one WORLD dynamic property so it applies to
// every player and survives restarts. Every field is validated
// individually; a missing or corrupt field falls back to its default
// (everything allowed, 1.x-compatible limits raised to 2.0 defaults).
//
// Feature switches here are SERVER-level vetoes: a player's own setting can
// turn a feature off, but can never turn on something the server disabled.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { MAX_WAYPOINTS, MAX_PUBLIC_WAYPOINTS, KEYS } from "../core/constants.js";
import { readJSON, writeJSON } from "./dynamicProperties.js";

const CONFIG_KEY = KEYS.worldConfig;

export const CONFIG_TOGGLES = {
  allowCoordinates: "Coordinates on the HUD (incl. Nether/chunk coords, Where Am I?)",
  allowRadar: "Player radar (shows other players)",
  allowDangerRadar: "Danger radar (hostile mobs)",
  allowLookingAt: "Looking-at readout",
  allowTrail: "Particle guide trail & beam",
  allowPublic: "Players can create public waypoints",
  allowSharing: "Players can share waypoints",
  allowItems: "Wayfinder items work",
  starterCompass: "Give new players a free Wayfinder Compass",
  announce: "World chat announcement on startup"
};

function defaults() {
  const cfg = { v: 1, maxWaypoints: MAX_WAYPOINTS, maxPublic: MAX_PUBLIC_WAYPOINTS };
  for (const key of Object.keys(CONFIG_TOGGLES)) cfg[key] = true;
  return cfg;
}

function clampInt(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

export function migrateConfig(parsed) {
  const cfg = defaults();
  const src = parsed && typeof parsed === "object" ? parsed : {};
  for (const key of Object.keys(CONFIG_TOGGLES)) if (typeof src[key] === "boolean") cfg[key] = src[key];
  cfg.maxWaypoints = clampInt(src.maxWaypoints, 1, MAX_WAYPOINTS, MAX_WAYPOINTS);
  cfg.maxPublic = clampInt(src.maxPublic, 0, MAX_PUBLIC_WAYPOINTS, MAX_PUBLIC_WAYPOINTS);
  return cfg;
}

let cached = null;

export function getConfig() {
  if (!cached) cached = migrateConfig(readJSON(world, CONFIG_KEY, undefined));
  return cached;
}

export function setConfig(patch) {
  cached = migrateConfig({ ...getConfig(), ...patch });
  writeJSON(world, CONFIG_KEY, cached);
  return cached;
}

export function resetConfig() {
  cached = defaults();
  writeJSON(world, CONFIG_KEY, undefined);
  return cached;
}

/** Convenience used by the waypoint code. */
export function getMaxWaypoints() {
  return getConfig().maxWaypoints;
}
