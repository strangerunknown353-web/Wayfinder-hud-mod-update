// utilities/distance.js
// ---------------------------------------------------------------------------
// One shared utility for "how far, and which way, is this point from the
// player" - used by Home, death history, waypoints, and the active
// navigation target alike so the dimension-safety logic only needs to be
// correct in one place.
//
// A raw Euclidean distance between a point in the Overworld and a point in
// the Nether is not a meaningful number (they are different coordinate
// spaces). So when the target is in a different dimension than the player,
// this deliberately returns a "different dimension" result instead of a
// number - and, where the ~8:1 Overworld/Nether rule actually applies,
// attaches an ESTIMATED converted location rather than pretending a real
// distance can be computed (see utilities/netherConversion.js).
// ---------------------------------------------------------------------------

import { distance2D, distance3D, getBearing } from "./geometry.js";
import { getDimensionLabel } from "./dimension.js";
import { estimateInCurrentDimension } from "./netherConversion.js";

/**
 * @param {{location: object, dimension: {id: string}}} player
 * @param {{x:number,y:number,z:number,dimension:string}} target
 * @returns {null
 *   | {sameDimension:false, dimensionLabel:string, estimate: {x:number,y:number,z:number}|null}
 *   | {sameDimension:true, horizontal:number, vertical:number, distance3d:number, bearing:object}}
 */
export function describeDistance(player, target) {
  if (!target) return null;

  const sameDimension = player.dimension.id === target.dimension;
  if (!sameDimension) {
    return {
      sameDimension: false,
      dimensionLabel: getDimensionLabel(target.dimension),
      estimate: estimateInCurrentDimension(target, player.dimension.id)
    };
  }

  const horizontal = Math.round(distance2D(player.location, target));
  const vertical = Math.round(Math.abs(player.location.y - target.y));
  const distance3d = Math.round(distance3D(player.location, target));
  const bearing = getBearing(player.location.x, player.location.z, target.x, target.z);
  return { sameDimension: true, horizontal, vertical, distance3d, bearing };
}

/** Builds a single compact HUD/chat line from a describeDistance() result. */
export function formatDistanceLine(label, icon, colorCode, description) {
  if (!description) return null;
  if (!description.sameDimension) {
    return `${colorCode}${icon} ${label}: ${description.dimensionLabel}`;
  }
  return `${colorCode}${icon} ${label}: ${description.horizontal}m ${description.bearing.arrow}${description.bearing.label}`;
}

/**
 * Builds the richer, multi-line chat readout used by /wayfinder:target and
 * /wayfinder:waypoint info - horizontal/vertical/3D breakdown for
 * same-dimension targets, or a clearly-labeled cross-dimension estimate.
 * Deliberately NOT used for the always-on action bar HUD line, which stays
 * compact (see hud/hudCache.js) - this level of detail belongs in a
 * on-demand chat readout, not a permanently-visible HUD block.
 */
export function formatDistanceDetail(label, icon, colorCode, description, target) {
  if (!description) return [`${colorCode}${icon} ${label}: not available`];

  if (!description.sameDimension) {
    const lines = [`${colorCode}${icon} ${label}`, `§7Dimension: §f${description.dimensionLabel}`, `§7Cross-dimensional target`];
    if (description.estimate) {
      lines.push(`§7Estimated coordinates here: §fX: ${description.estimate.x}  Z: ${description.estimate.z}`);
      lines.push(`§8(estimate only - not a guaranteed portal location)`);
    }
    return lines;
  }

  return [
    `${colorCode}${icon} ${label}`,
    `§7Distance: §f${description.horizontal}m ${description.bearing.arrow}${description.bearing.label}`,
    `§7Horizontal: §f${description.horizontal}m  §7Vertical: §f${description.vertical}m`,
    `§7X: §f${Math.floor(target.x)}  §7Y: §f${Math.floor(target.y)}  §7Z: §f${Math.floor(target.z)}`
  ];
}
