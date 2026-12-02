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
    const estimate = estimateInCurrentDimension(target, player.dimension.id);
    const result = {
      sameDimension: false,
      dimensionLabel: getDimensionLabel(target.dimension),
      estimate
    };
    // 2.0: when an Overworld<->Nether estimate exists, also give distance and
    // bearing to that estimated point, so the HUD can still point the way
    // (e.g. toward where you'd need to build a portal) instead of only
    // naming the dimension.
    if (estimate) {
      result.estimateDistance = Math.round(distance2D(player.location, estimate));
      result.estimateBearing = getBearing(player.location.x, player.location.z, estimate.x, estimate.z);
    }
    return result;
  }

  const horizontal = Math.round(distance2D(player.location, target));
  const dy = target.y - player.location.y;
  const vertical = Math.round(Math.abs(dy));
  const distance3d = Math.round(distance3D(player.location, target));
  const bearing = getBearing(player.location.x, player.location.z, target.x, target.z);
  return { sameDimension: true, horizontal, vertical, dy, distance3d, bearing };
}

/** Builds a single compact HUD/chat line from a describeDistance() result. */
/** 2.0: distances of 1000m+ are shown in km ("1.2km") to keep HUD lines short. */
export function formatMeters(meters) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)}km`;
  return `${meters}m`;
}

/**
 * 2.0: a small up/down hint when the target is more than a few blocks above
 * or below you (e.g. "▲12" for a target 12 blocks up). Only shown once the
 * horizontal distance is small enough that height actually matters for
 * finding it (within 64m), so long-range lines stay compact.
 */
function formatVertical(description) {
  if (description.horizontal > 64 || description.vertical < 4) return "";
  return description.dy > 0 ? ` §7▲${description.vertical}` : ` §7▼${description.vertical}`;
}

export function formatDistanceLine(label, icon, colorCode, description) {
  if (!description) return null;
  if (!description.sameDimension) {
    if (description.estimateBearing) {
      const b = description.estimateBearing;
      return `${colorCode}${icon} ${label}: ~${description.estimateDistance}m ${b.arrow}${b.label} §7(${description.dimensionLabel})`;
    }
    return `${colorCode}${icon} ${label}: ${description.dimensionLabel}`;
  }
  return `${colorCode}${icon} ${label}: ${formatMeters(description.horizontal)} ${description.bearing.arrow}${description.bearing.label}${formatVertical(description)}`;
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
      if (description.estimateBearing) {
        lines.push(`§7Estimated point: §f${formatMeters(description.estimateDistance)} ${description.estimateBearing.arrow}${description.estimateBearing.label}`);
      }
      lines.push(`§8(estimate only - not a guaranteed portal location)`);
    }
    return lines;
  }

  return [
    `${colorCode}${icon} ${label}`,
    `§7Distance: §f${formatMeters(description.horizontal)} ${description.bearing.arrow}${description.bearing.label}`,
    `§7Horizontal: §f${description.horizontal}m  §7Vertical: §f${description.dy >= 0 ? "+" : "-"}${description.vertical}m  §7Straight-line: §f${description.distance3d}m`,
    `§7X: §f${Math.floor(target.x)}  §7Y: §f${Math.floor(target.y)}  §7Z: §f${Math.floor(target.z)}`
  ];
}
