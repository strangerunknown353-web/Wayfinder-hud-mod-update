// navigation/portals.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: dimension-change handling (world.afterEvents.playerDimensionChange).
//
//   - Always: your pre-travel location becomes your Back point.
//   - Overworld <-> Nether with settings.autoPortals: both sides of the
//     portal are saved as ONE linked "portal" waypoint (entry side as the
//     waypoint, exit side as its link). If you already have a portal
//     waypoint within TUNING.portalDedupeRadius of either side, that one is
//     updated instead, so walking back and forth through the same portal
//     never creates duplicates.
//   - The End (or custom dimensions) only set the Back point - there's no
//     meaningful two-sided "portal" to link there.
// ---------------------------------------------------------------------------

import { DEFAULT_DIMENSION, NETHER_DIMENSION, TUNING, PREFIX } from "../core/constants.js";
import { getWaypoints, addWaypoint, updateWaypoint } from "./waypoints.js";
import { setBackPoint } from "./backPoint.js";
import { getSettings } from "../storage/settings.js";
import { distance2D } from "../utilities/geometry.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { cue } from "../utilities/feedback.js";
import { showToast } from "../hud/toast.js";
import { addStat } from "../player/lifetimeStats.js";
import { safeRun } from "../core/logger.js";
import { system } from "@minecraft/server";
import { getMaxWaypoints } from "../storage/worldConfig.js";

const LINKABLE = new Set([DEFAULT_DIMENSION, NETHER_DIMENSION]);

function near(a, b) {
  return a.dimension === b.dimension && distance2D(a, b) <= TUNING.portalDedupeRadius;
}

export function handleDimensionChange(player, fromDimensionId, fromLocation, toDimensionId, toLocation) {
  safeRun(`portals:${player.id}`, () => {
    setBackPoint(player, fromLocation, fromDimensionId, "portal");
    addStat(player, "portalTrips");

    const settings = getSettings(player);
    if (!settings.autoPortals || !LINKABLE.has(fromDimensionId) || !LINKABLE.has(toDimensionId) || fromDimensionId === toDimensionId) return;

    const entry = { x: fromLocation.x, y: fromLocation.y, z: fromLocation.z, dimension: fromDimensionId };
    const exit = { x: toLocation.x, y: toLocation.y, z: toLocation.z, dimension: toDimensionId };

    const existing = getWaypoints(player).find(
      (wp) => wp.category === "portal" && (near(wp, entry) || near(wp, exit) || (wp.link && (near(wp.link, entry) || near(wp.link, exit))))
    );
    if (existing) {
      // Keep the waypoint's own side, refresh the other side.
      const ownSide = near(existing, entry) ? entry : near(existing, exit) ? exit : null;
      const otherSide = ownSide === entry ? exit : entry;
      if (ownSide && (!existing.link || !near(existing.link, otherSide))) {
        updateWaypoint(player, existing.id, { link: otherSide });
        player.sendMessage(`${PREFIX}Portal "${existing.name}" link updated.`);
      }
      return;
    }

    const all = getWaypoints(player);
    if (all.length >= getMaxWaypoints()) return; // silently skip - never fill a full list with automatic entries
    let n = all.filter((wp) => wp.category === "portal").length + 1;
    while (all.some((wp) => wp.name.toLowerCase() === `portal ${n}`)) n++;
    const name = `Portal ${n}`;
    const result = addWaypoint(player, name, entry, entry.dimension, "portal", system.currentTick, {
      link: exit,
      note: `${getDimensionLabel(entry.dimension)} <-> ${getDimensionLabel(exit.dimension)} (auto)`
    });
    if (result.ok) {
      player.sendMessage(`${PREFIX}§dPortal saved as "${name}"§f, both sides linked. §7(Settings > Navigation to turn off)`);
      cue(player, "portalSaved");
      showToast(player, `Portal saved: ${name}`);
    }
  });
}
