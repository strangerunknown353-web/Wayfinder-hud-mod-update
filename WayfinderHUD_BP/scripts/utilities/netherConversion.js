// utilities/netherConversion.js
// ---------------------------------------------------------------------------
// Overworld <-> Nether coordinate conversion. Minecraft's portal linking
// uses an approximately 8:1 horizontal scale between the two dimensions
// (Overworld X/Z divided by 8 gives the "same" Nether X/Z, and vice versa).
// Y is NOT scaled by this rule - it's passed through unchanged.
//
// IMPORTANT: this is an ESTIMATE, not a guarantee. It tells you roughly
// where the matching coordinates are; it does NOT mean a portal actually
// exists there, and the game's real portal-linking algorithm searches a
// area around the scaled coordinates rather than using the exact scaled
// point. Every caller of this utility must present the result as an
// estimate (see utilities/distance.js#describeDistance, which labels it as
// such) - never as a confirmed location. This also never moves or
// teleports the player; it only computes numbers for display.
// ---------------------------------------------------------------------------

import { DEFAULT_DIMENSION, NETHER_DIMENSION } from "../core/constants.js";

const SCALE = 8;

/**
 * Converts an Overworld-space {x,y,z} into estimated Nether coordinates.
 * Uses Math.floor (not truncation) so negative coordinates scale the same
 * direction as Minecraft's own block-grid flooring conventions used
 * elsewhere in this addon (e.g. the position HUD line).
 */
export function overworldToNether(location) {
  return {
    x: Math.floor(location.x / SCALE),
    y: location.y,
    z: Math.floor(location.z / SCALE)
  };
}

/** Converts a Nether-space {x,y,z} into estimated Overworld coordinates. */
export function netherToOverworld(location) {
  return {
    x: Math.floor(location.x * SCALE),
    y: location.y,
    z: Math.floor(location.z * SCALE)
  };
}

/**
 * Given a target point + its dimension and the player's current dimension,
 * returns estimated coordinates in the player's CURRENT dimension if (and
 * only if) the pair is Overworld<->Nether - the only pair this ~8:1 rule
 * applies to. Returns null for any other dimension pair (e.g. Overworld<->
 * The End, or anything involving a custom dimension), since there is no
 * general conversion rule Wayfinder can honestly apply there.
 */
export function estimateInCurrentDimension(target, currentDimensionId) {
  if (!target || target.dimension === currentDimensionId) return null;

  if (target.dimension === DEFAULT_DIMENSION && currentDimensionId === NETHER_DIMENSION) {
    return overworldToNether(target);
  }
  if (target.dimension === NETHER_DIMENSION && currentDimensionId === DEFAULT_DIMENSION) {
    return netherToOverworld(target);
  }
  return null;
}

/**
 * 2.0 Step 1: HUD line showing where the player's current position maps to
 * in the linked dimension. Overworld shows Nether coordinates and vice
 * versa; any other dimension returns null (no honest conversion exists).
 */
export function getLinkedCoordsLine(location, dimensionId) {
  if (dimensionId === DEFAULT_DIMENSION) {
    const n = overworldToNether(location);
    return `§cNether ≈ ${n.x}, ${n.z}`;
  }
  if (dimensionId === NETHER_DIMENSION) {
    const o = netherToOverworld(location);
    return `§aOverworld ≈ ${o.x}, ${o.z}`;
  }
  return null;
}
