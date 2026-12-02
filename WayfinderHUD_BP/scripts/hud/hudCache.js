// hud/hudCache.js
// ---------------------------------------------------------------------------
// Each refresh* function fills in one slice of a player's cache (see
// player/playerCache.js). Called by core/updateEngine.js at that tier's
// cadence. Every individual computation is wrapped in safeRun so one bad
// value (a biome lookup on an unloaded chunk, a missing component) degrades
// just that one cache field instead of the whole tier.
//
// Expensive-per-player work (biome lookup, dimension-wide player scan for
// radar, component lookups for status) only happens for settings the player
// actually has enabled - this is the "avoid unnecessary updates" and "avoid
// expensive operations for every player every tick" performance requirement
// in practice, not just in cadence.
//
// Arrival detection (Step 3) lives in the medium tier, reusing the exact
// same describeDistance() result already computed for the target HUD line -
// no separate pass or extra per-tick distance calculation is added for it.
// ---------------------------------------------------------------------------

import { getCompassDirection, getCompassStrip, getHeightColor } from "../utilities/geometry.js";
import { getBiomeLine } from "../utilities/biome.js";
import { getTimeLine } from "../utilities/time.js";
import { getStatusLines } from "../utilities/status.js";
import { getMovementLine } from "../utilities/movement.js";
import { getWeatherLine, getMoonPhaseLine } from "../utilities/environment.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { getHome } from "../navigation/homeWaypoint.js";
import { getDeathHistory } from "../navigation/deathHistory.js";
import { getRadarLines } from "../navigation/radar.js";
import { resolveActiveTarget, activeTargetKey, clearActiveTarget } from "../navigation/activeTarget.js";
import { describeDistance, formatDistanceLine } from "../utilities/distance.js";
import { getIcon } from "../utilities/symbols.js";
import { safeRun } from "../core/logger.js";
import { TUNING, PREFIX } from "../core/constants.js";

export function refreshFast(player, cache, settings) {
  safeRun(`hudCache:fast:${player.id}`, () => {
    const { x, y, z } = player.location;
    const heightColor = getHeightColor(y);

    if (settings.coordinatesFormat === "full") {
      cache.fast.posLine = `${heightColor}X: ${Math.floor(x)}  Y: ${Math.floor(y)}  Z: ${Math.floor(z)}`;
    } else {
      cache.fast.posLine = `${heightColor}Pos: ${Math.floor(x)}, ${Math.floor(y)}, ${Math.floor(z)}`;
    }

    // Overworld is the common case; only show a dimension tag on the
    // position line when it's NOT the obvious default, to save a line.
    if (player.dimension.id !== "minecraft:overworld") {
      cache.fast.posLine += ` §7(${getDimensionLabel(player.dimension.id)})`;
    }

    const yaw = player.getRotation().y;
    if (settings.compassStyle === "strip") {
      cache.fast.compassLine = `§b${getCompassStrip(yaw)}`;
    } else {
      const compass = getCompassDirection(yaw);
      cache.fast.compassLine = `§bFacing: ${compass.arrow} ${compass.label}`;
    }
  });
}

/**
 * Checks whether the player just entered (or is still outside) arrival
 * range of `target`, sending a one-time chat notification exactly on the
 * false -> true transition. Resets tracking whenever the target's identity
 * changes (new selection, or the "death" target advancing to a newer
 * death) so a stale transition from a PREVIOUS target can never fire a
 * notification for a new one. Cross-dimension targets are never "arrived
 * at" by walking, so they're explicitly excluded.
 */
function checkArrival(player, cache, target, description, settings) {
  const key = activeTargetKey(target);
  if (cache.arrival.key !== key) {
    cache.arrival.key = key;
    cache.arrival.inRadius = false;
  }

  if (!description || !description.sameDimension) {
    cache.arrival.inRadius = false;
    return;
  }

  const nowInRadius = description.distance3d <= TUNING.arrivalRadius;
  if (nowInRadius && !cache.arrival.inRadius) {
    safeRun(`hud:arrival:${player.id}`, () => {
      player.sendMessage(`${PREFIX}§a✓ Arrived at ${target.label}`);
      if (settings.arrivalAutoDeactivate) {
        clearActiveTarget(player);
        cache.medium.targetLine = null;
        cache.arrival.key = null;
        cache.arrival.inRadius = false;
      }
    });
  }
  cache.arrival.inRadius = nowInRadius;
}

export function refreshMedium(player, cache, settings) {
  safeRun(`hudCache:medium:${player.id}`, () => {
    cache.medium.homeLine = settings.home ? formatDistanceLine("Home", getIcon("home", settings.symbolStyle), "§a", describeDistance(player, getHome(player))) : null;

    if (settings.death) {
      const deaths = getDeathHistory(player);
      const mostRecent = deaths.length > 0 ? deaths[0] : null;
      cache.medium.deathLine = formatDistanceLine("Death", getIcon("death", settings.symbolStyle), "§c", describeDistance(player, mostRecent));
    } else {
      cache.medium.deathLine = null;
    }

    if (settings.waypoint) {
      const target = resolveActiveTarget(player);
      if (target) {
        const description = describeDistance(player, target);
        // Bold (§l) to make the active target visually distinct from the
        // (non-bold) Home/Death lines - it's the one thing on the HUD the
        // player is actively navigating toward right now.
        cache.medium.targetLine = formatDistanceLine(target.label, getIcon("target", settings.symbolStyle), "§e§l", description);
        checkArrival(player, cache, target, description, settings);
      } else {
        cache.medium.targetLine = null;
        cache.arrival.key = null;
        cache.arrival.inRadius = false;
      }
    } else {
      cache.medium.targetLine = null;
    }

    cache.medium.radarLines = settings.radar ? getRadarLines(player, settings) : [];
    cache.medium.movementLine = settings.movement ? getMovementLine(player) : null;
  });
}

export function refreshSlow(player, cache, settings) {
  safeRun(`hudCache:slow:${player.id}`, () => {
    cache.slow.biomeLine = settings.biome ? getBiomeLine(player) : null;
    cache.slow.timeLine = settings.time ? getTimeLine(settings.symbolStyle) : null;
    cache.slow.statusLines = getStatusLines(player, settings);
    cache.slow.weatherLine = settings.weather ? getWeatherLine(player) : null;
    cache.slow.moonPhaseLine = settings.moonPhase ? getMoonPhaseLine() : null;
  });
}
