// navigation/backPoint.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: the "Back" point - where you were right before your last
// teleport, dimension change or death. Persisted per player so it survives
// relogging. /wayfinder:back makes it your active target (navigation only -
// Wayfinder never teleports anyone).
// ---------------------------------------------------------------------------

import { KEYS } from "../core/constants.js";
import { readJSON, writeJSON, isValidVector3 } from "../storage/dynamicProperties.js";

export function getBackPoint(player) {
  const parsed = readJSON(player, KEYS.backPoint, undefined);
  if (!parsed || !isValidVector3(parsed) || typeof parsed.dimension !== "string") return undefined;
  return { x: parsed.x, y: parsed.y, z: parsed.z, dimension: parsed.dimension, reason: typeof parsed.reason === "string" ? parsed.reason : "" };
}

/** @param {string} reason - "teleport" | "portal" | "death" */
export function setBackPoint(player, location, dimensionId, reason) {
  writeJSON(player, KEYS.backPoint, { v: 1, x: location.x, y: location.y, z: location.z, dimension: dimensionId, reason });
}
