// navigation/route.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: multi-stop routes.
//
// A route is an ordered list of target selections (see activeTarget.js)
// plus the index of the current stop. Starting a route sets the active
// target to stop 1; arriving at the current stop advances to the next
// (hud/hudModules.js calls advanceRoute on arrival); arriving at the last
// stop completes the route. Persisted per player.
//
// buildOptimizedOrder() orders the chosen stops with a greedy
// nearest-neighbour pass from the player's position - not a perfect
// travelling-salesman solution, but a sensible route for <= 12 stops at
// negligible cost.
// ---------------------------------------------------------------------------

import { KEYS, ROUTE_VERSION, MAX_ROUTE_STOPS } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { distance2D } from "../utilities/geometry.js";

function isSelection(s) {
  return s && typeof s === "object" && typeof s.kind === "string";
}

export function getRoute(player) {
  const parsed = readJSON(player, KEYS.route, undefined);
  if (!parsed || !Array.isArray(parsed.stops)) return null;
  const stops = parsed.stops.filter(isSelection).slice(0, MAX_ROUTE_STOPS);
  const index = Number.isFinite(parsed.index) ? Math.floor(parsed.index) : 0;
  if (stops.length === 0 || index < 0 || index >= stops.length) return null;
  return { stops, index, name: typeof parsed.name === "string" ? parsed.name : "Route" };
}

export function saveRoute(player, route) {
  writeJSON(player, KEYS.route, route ? { v: ROUTE_VERSION, ...route } : undefined);
}

export function clearRoute(player) {
  writeJSON(player, KEYS.route, undefined);
}

/**
 * @param {Array<{selection:object, point:{x,z,dimension}}>} stops
 * @returns {object[]} selections in visiting order
 */
export function buildOptimizedOrder(player, stops) {
  const remaining = [...stops];
  const ordered = [];
  let cursor = { x: player.location.x, z: player.location.z, dimension: player.dimension.id };
  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestScore = Infinity;
    remaining.forEach((stop, i) => {
      // Other-dimension stops go last (they need a portal trip anyway).
      const score = stop.point.dimension === cursor.dimension ? distance2D(cursor, stop.point) : 1e9 + i;
      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    });
    const [next] = remaining.splice(bestIndex, 1);
    ordered.push(next.selection);
    cursor = next.point;
  }
  return ordered;
}
