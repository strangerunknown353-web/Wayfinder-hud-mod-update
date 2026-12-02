// navigation/breadcrumbs.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: breadcrumb trail for "Retrace steps".
//
// A crumb is dropped every TUNING.breadcrumbSpacing blocks of travel (max
// TUNING.breadcrumbMax, oldest dropped first). Session-only on purpose:
// persisting would mean a storage write every few seconds while moving.
// Teleports and dimension changes start a fresh segment (no crumb bridges
// them). The "retrace" target always points at the newest crumb in your
// current dimension; arriving at it removes it, so following the target
// walks you back the way you came.
// ---------------------------------------------------------------------------

import { TUNING } from "../core/constants.js";
import { distance2D } from "../utilities/geometry.js";

const trails = new Map(); // playerId -> [{x,y,z,dimension}]

function trailFor(playerId) {
  let t = trails.get(playerId);
  if (!t) {
    t = [];
    trails.set(playerId, t);
  }
  return t;
}

/** Called from the session sampler with the player's current position. */
export function recordBreadcrumb(player) {
  const trail = trailFor(player.id);
  const loc = player.location;
  const dim = player.dimension.id;
  const last = trail[trail.length - 1];
  if (last && last.dimension === dim && distance2D(last, loc) < TUNING.breadcrumbSpacing) return;
  trail.push({ x: loc.x, y: loc.y, z: loc.z, dimension: dim });
  if (trail.length > TUNING.breadcrumbMax) trail.shift();
}

/** Newest crumb in the player's dimension that is more than ~arrival distance away. */
export function getRetraceCrumb(player) {
  const trail = trailFor(player.id);
  const dim = player.dimension.id;
  for (let i = trail.length - 1; i >= 0; i--) {
    const crumb = trail[i];
    if (crumb.dimension !== dim) continue;
    if (distance2D(crumb, player.location) <= TUNING.arrivalRadius) {
      trail.splice(i, 1); // reached - consume it and keep looking further back
      continue;
    }
    return crumb;
  }
  return null;
}

export function breadcrumbCount(playerId) {
  return trailFor(playerId).length;
}

export function clearBreadcrumbs(playerId) {
  trails.delete(playerId);
}

export function pruneOrphanedBreadcrumbs(onlineIds) {
  for (const id of trails.keys()) if (!onlineIds.has(id)) trails.delete(id);
}
