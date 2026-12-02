// navigation/homeWaypoint.js
// ---------------------------------------------------------------------------
// Home is stored on the PLAYER entity - per-player, multiplayer-safe by
// construction (Player A has no code path that can read/write Player B's
// Home).
//
// Storage format changed in Step 2: Step 1 stored Home as a native Vector3
// dynamic property (no JSON). Step 2 needs to also record which dimension
// Home was set in (see utilities/distance.js for why), and a native Vector3
// dynamic property can't carry a 4th field - so Home is now stored as a JSON
// envelope, same pattern as death history and waypoints. getHome() below
// transparently reads BOTH the legacy raw-Vector3 format and the new JSON
// format, so nobody's Step 1 Home is lost on update.
// ---------------------------------------------------------------------------

import { KEYS, DEFAULT_DIMENSION, HOME_VERSION } from "../core/constants.js";
import { readRaw, writeRaw, isValidVector3 } from "../storage/dynamicProperties.js";
import { safeRun } from "../core/logger.js";

/**
 * Returns the player's Home as {x,y,z,dimension}, or undefined if unset or
 * corrupted. Handles both the Step 1 legacy format (raw Vector3, no
 * dimension) and the current JSON envelope format.
 */
export function getHome(player) {
  const raw = readRaw(player, KEYS.home);
  if (raw === undefined) return undefined;

  // Current format (Step 2+): JSON string envelope.
  if (typeof raw === "string") {
    return safeRun(
      "home:parse",
      () => {
        const parsed = JSON.parse(raw);
        if (parsed && isValidVector3(parsed) && typeof parsed.dimension === "string" && parsed.dimension.length > 0) {
          return { x: parsed.x, y: parsed.y, z: parsed.z, dimension: parsed.dimension };
        }
        return undefined;
      },
      undefined
    );
  }

  // Legacy format (Step 1 / v1.1.0-1.2.0): raw Vector3, no dimension info was
  // ever recorded. Step 1 had no dimension awareness, so Overworld is the
  // safest assumption; re-running /sethome (now dimension-aware) corrects it.
  if (isValidVector3(raw)) {
    return { x: raw.x, y: raw.y, z: raw.z, dimension: DEFAULT_DIMENSION };
  }

  return undefined;
}

export function setHome(player, location, dimensionId) {
  writeRaw(
    player,
    KEYS.home,
    JSON.stringify({ v: HOME_VERSION, x: location.x, y: location.y, z: location.z, dimension: dimensionId })
  );
}

export function clearHome(player) {
  writeRaw(player, KEYS.home, undefined);
}
