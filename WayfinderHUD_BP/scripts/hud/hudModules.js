// hud/hudModules.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: the HUD module registry.
//
// In 1.x the HUD was three hard-coded refresh functions (fast/medium/slow)
// writing into fixed cache fields, plus a composer that listed every field
// by hand. Adding a HUD line meant editing four places, and one throwing
// readout blanked every other line refreshed in the same tier.
//
// Now every HUD line is one entry in HUD_MODULES:
//   id       - stable identifier (also the key in the per-player line cache)
//   tier     - "fast" (0.5s) | "medium" (1s) | "slow" (3s): how often it's recomputed
//   density  - "core" | "secondary" | "extra": lowest density that shows it
//   enabled  - (settings) => boolean
//   compute  - (player, settings, cache) => string | string[] | null
//   disable  - optional (cache) => void, called when the module is off
//
// The ARRAY ORDER is the on-screen order. Each module is computed in its
// own safeRun (see hud/hudCache.js), so a failing readout now only removes
// its own line.
// ---------------------------------------------------------------------------

import { getCompassDirection, getCompassStrip, getCompassRibbon, getHeightColor, yawToHeading, headingTo } from "../utilities/geometry.js";
import { showToast } from "./toast.js";
import { addStat } from "../player/lifetimeStats.js";
import { getBiomeLine } from "../utilities/biome.js";
import { getTimeLine } from "../utilities/time.js";
import { getStatusLines } from "../utilities/status.js";
import { getMovementLine } from "../utilities/movement.js";
import { getWeatherLine, getMoonPhaseLine } from "../utilities/environment.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { getChunkLine } from "../utilities/chunk.js";
import { getLookingAtLine, getDangerLine, getEffectsLine, getToolLine } from "../utilities/worldInfo.js";
import { getLightLine } from "../utilities/light.js";
import { getLinkedCoordsLine } from "../utilities/netherConversion.js";
import { getHome } from "../navigation/homeWaypoint.js";
import { getDeathHistory, despawnSecondsLeft } from "../navigation/deathHistory.js";
import { getRadarLines } from "../navigation/radar.js";
import { getRawSelection, resolveSelection, activeTargetKey, clearActiveTarget, setActiveTarget, sameSelection } from "../navigation/activeTarget.js";
import { getRoute, saveRoute, clearRoute } from "../navigation/route.js";
import { recordVisit, findNearestWaypoint } from "../navigation/waypoints.js";
import { getCurrentSpeed, formatDuration } from "../player/sessionStats.js";
import { WAYPOINT_COLORS, WAYPOINT_ICONS } from "../core/constants.js";
import { getConfig } from "../storage/worldConfig.js";
import { describeDistance, formatDistanceLine, formatMeters } from "../utilities/distance.js";
import { getIcon } from "../utilities/symbols.js";
import { getSessionLine } from "../player/sessionStats.js";
import { cue } from "../utilities/feedback.js";
import { safeRun } from "../core/logger.js";
import { TUNING, PREFIX } from "../core/constants.js";

function positionLine(player, settings) {
  const { x, y, z } = player.location;
  const heightColor = getHeightColor(y);
  let line =
    settings.coordinatesFormat === "full"
      ? `${heightColor}X: ${Math.floor(x)}  Y: ${Math.floor(y)}  Z: ${Math.floor(z)}`
      : `${heightColor}Pos: ${Math.floor(x)}, ${Math.floor(y)}, ${Math.floor(z)}`;
  if (player.dimension.id !== "minecraft:overworld") {
    line += ` §7(${getDimensionLabel(player.dimension.id)})`;
  }
  return line;
}

function compassLine(player, settings, cache) {
  const yaw = player.getRotation().y;
  const degrees = settings.compassDegrees ? ` §7${yawToHeading(yaw)}°` : "";
  if (settings.compassStyle === "ribbon") {
    const t = cache.target && cache.target.dimension === player.dimension.id ? cache.target : null;
    const heading = t ? headingTo(player.location.x, player.location.z, t.x, t.z) : null;
    const icon = t && t.waypointIcon && settings.symbolStyle !== "text" ? WAYPOINT_ICONS[t.waypointIcon] ?? "◆" : "◆";
    return getCompassRibbon(yaw, heading, icon) + degrees;
  }
  if (settings.compassStyle === "strip") return `§b${getCompassStrip(yaw)}${degrees}`;
  const compass = getCompassDirection(yaw);
  return `§bFacing: ${compass.arrow} ${compass.label}${degrees}`;
}

/**
 * 2.0 Step 2: what happens on arrival.
 *   - waypoint targets: visit counter +1
 *   - route active and this is the current stop: advance to the next stop
 *     (or complete the route)
 *   - otherwise: optional auto-clear (settings.arrivalAutoDeactivate)
 * Returns true if the active target changed.
 */
function onArrive(player, cache, target, settings) {
  const selection = getRawSelection(player);
  if (target.kind === "waypoint" && target.id) recordVisit(player, target.id);
  addStat(player, "arrivals");

  const route = getRoute(player);
  if (route && sameSelection(route.stops[route.index], selection)) {
    const nextIndex = route.index + 1;
    if (nextIndex >= route.stops.length) {
      clearRoute(player);
      clearActiveTarget(player);
      addStat(player, "routesCompleted");
      player.onScreenDisplay.setTitle("§6★", { subtitle: `§f${route.name} complete!`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
      player.sendMessage(`${PREFIX}§6★ Route complete!§f All ${route.stops.length} stops visited.`);
      showToast(player, `★ ${route.name} complete!`);
      cue(player, "routeDone");
    } else {
      saveRoute(player, { ...route, index: nextIndex });
      setActiveTarget(player, route.stops[nextIndex]);
      const next = resolveSelection(player, route.stops[nextIndex]);
      player.sendMessage(`${PREFIX}Stop ${nextIndex}/${route.stops.length} reached. Next: §e${next ? next.label : "?"}`);
      showToast(player, `Next stop ${nextIndex + 1}/${route.stops.length}: ${next ? next.label.replace(/§./g, "") : "?"}`);
      cue(player, "routeNext");
    }
    return true;
  }

  if (settings.arrivalAutoDeactivate) {
    clearActiveTarget(player);
    return true;
  }
  return false;
}

/**
 * Arrival detection - one notification on the outside -> inside transition,
 * reset on target change, never for cross-dimension targets. Retrace
 * targets are excluded (each breadcrumb is consumed silently instead).
 */
function checkArrival(player, cache, target, description, settings) {
  const key = activeTargetKey(target);
  if (cache.arrival.key !== key) {
    cache.arrival.key = key;
    cache.arrival.inRadius = false;
  }
  if (!description || !description.sameDimension || target.kind === "retrace") {
    cache.arrival.inRadius = false;
    return false;
  }
  const nowInRadius = description.distance3d <= TUNING.arrivalRadius;
  let changed = false;
  if (nowInRadius && !cache.arrival.inRadius) {
    safeRun(`hud:arrival:${player.id}`, () => {
      const plainLabel = target.label.replace(/§./g, "");
      player.sendMessage(`${PREFIX}§a✓ Arrived at ${plainLabel}`);
      player.onScreenDisplay.setTitle("§a✓", { subtitle: `§fArrived at §e${plainLabel}`, fadeInDuration: 5, stayDuration: 30, fadeOutDuration: 10 });
      if (settings.arrivalSound) cue(player, "arrive");
      showToast(player, `Arrived at ${plainLabel}`);
      changed = onArrive(player, cache, target, settings);
    });
  }
  cache.arrival.inRadius = nowInRadius;
  if (changed) {
    cache.arrival.key = null;
    cache.arrival.inRadius = false;
  }
  return changed;
}

function etaText(player, description, settings) {
  if (!settings.showEta || !description || !description.sameDimension) return "";
  const speed = getCurrentSpeed(player.id);
  if (speed < 1.5 || description.horizontal < 20) return "";
  return ` §8· §7${formatDuration(Math.round(description.horizontal / speed))}`;
}

function targetLine(player, settings, cache) {
  const selection = getRawSelection(player);
  let target = resolveSelection(player, selection);
  if (!target && selection && selection.kind === "retrace") {
    // Ran out of breadcrumbs: you're back where the trail starts.
    clearActiveTarget(player);
    player.sendMessage(`${PREFIX}You're back at the start of your trail.`);
    cue(player, "arrive");
  }
  if (target) {
    const description = describeDistance(player, target);
    if (checkArrival(player, cache, target, description, settings)) {
      target = resolveSelection(player, getRawSelection(player)); // route advanced or target cleared
    }
  } else {
    cache.arrival.key = null;
    cache.arrival.inRadius = false;
  }
  cache.target = target;
  cache.targetKind = target ? target.kind : null;
  if (!target) return null;

  const description = describeDistance(player, target);
  const route = getRoute(player);
  const routePrefix = route && sameSelection(route.stops[route.index], getRawSelection(player)) ? `§6[${route.index + 1}/${route.stops.length}] ` : "";
  const color = target.color ? WAYPOINT_COLORS[target.color] ?? "§e" : "§e";
  const icon = target.waypointIcon && settings.symbolStyle !== "text" ? WAYPOINT_ICONS[target.waypointIcon] : getIcon("target", settings.symbolStyle);
  let line = formatDistanceLine(target.label, icon, `${color}§l`, description);
  if (!line) return null;
  line = routePrefix + line + etaText(player, description, settings);
  if (target.kind === "death" && settings.deathTimer) {
    const left = despawnSecondsLeft(target.deathEntry);
    if (left !== null) line += ` §c⌛${formatDuration(left)}`;
  }
  return line;
}

function nearbyLine(player, settings, cache) {
  const exclude = cache.target && cache.target.kind === "waypoint" ? cache.target.id : null;
  const wp = findNearestWaypoint(player, TUNING.nearbyWaypointRange, exclude);
  if (!wp) return null;
  const d = describeDistance(player, wp);
  const icon = settings.symbolStyle === "text" ? "[WP]" : WAYPOINT_ICONS[wp.icon] ?? "◆";
  return `§7Near: ${WAYPOINT_COLORS[wp.color] ?? "§e"}${icon} ${wp.name} §7${formatMeters(d.horizontal)} ${d.bearing.arrow}${d.bearing.label}`;
}

export const HUD_MODULES = [
  { id: "position", tier: "fast", density: "core", enabled: (s) => s.coordinates && getConfig().allowCoordinates, compute: positionLine },
  { id: "netherCoords", tier: "fast", density: "secondary", enabled: (s) => s.netherCoords && getConfig().allowCoordinates, compute: (p) => getLinkedCoordsLine(p.location, p.dimension.id) },
  { id: "chunk", tier: "fast", density: "secondary", enabled: (s) => s.chunkInfo && getConfig().allowCoordinates, compute: (p, s) => getChunkLine(p.location, p.dimension.id, s.slimeChunks) },
  { id: "compass", tier: "fast", density: "core", enabled: (s) => s.compass, compute: compassLine },
  {
    id: "target",
    tier: "medium",
    density: "core",
    enabled: (s) => s.waypoint,
    compute: targetLine,
    disable: (cache) => {
      cache.target = null;
      cache.targetKind = null;
      cache.arrival.key = null;
      cache.arrival.inRadius = false;
    }
  },
  { id: "danger", tier: "medium", density: "core", enabled: (s) => s.dangerRadar && getConfig().allowDangerRadar, compute: (p) => getDangerLine(p) },
  { id: "looking", tier: "fast", density: "secondary", enabled: (s) => s.lookingAt && getConfig().allowLookingAt, compute: (p) => getLookingAtLine(p) },
  {
    id: "home",
    tier: "medium",
    density: "secondary",
    enabled: (s) => s.home,
    // 2.0: no duplicate line when Home is already the active target.
    compute: (p, s, cache) => (cache.targetKind === "home" ? null : formatDistanceLine("Home", getIcon("home", s.symbolStyle), "§a", describeDistance(p, getHome(p))))
  },
  {
    id: "death",
    tier: "medium",
    density: "secondary",
    enabled: (s) => s.death,
    compute: (p, s, cache) => {
      if (cache.targetKind === "death") return null; // already shown as the active target
      const deaths = getDeathHistory(p);
      const line = formatDistanceLine("Death", getIcon("death", s.symbolStyle), "§c", describeDistance(p, deaths[0] ?? null));
      const left = s.deathTimer ? despawnSecondsLeft(deaths[0]) : null;
      return line && left !== null ? `${line} §c⌛${formatDuration(left)}` : line;
    }
  },
  { id: "nearby", tier: "medium", density: "secondary", enabled: (s) => s.nearbyWaypoint, compute: nearbyLine },
  { id: "biome", tier: "slow", density: "secondary", enabled: (s) => s.biome, compute: (p) => getBiomeLine(p) },
  { id: "light", tier: "medium", density: "extra", enabled: (s) => s.lightLevel, compute: (p) => getLightLine(p) },
  { id: "time", tier: "slow", density: "secondary", enabled: (s) => s.time, compute: (_p, s) => getTimeLine(s.symbolStyle, s.timeFormat) },
  { id: "radar", tier: "medium", density: "secondary", enabled: (s) => s.radar && getConfig().allowRadar, compute: (p, s) => getRadarLines(p, s) },
  {
    id: "status",
    tier: "slow",
    density: "extra",
    enabled: (s) => s.statusHealth || s.statusHunger || s.statusArmor || s.statusXp || s.statusGameMode,
    compute: (p, s) => getStatusLines(p, s)
  },
  { id: "effects", tier: "medium", density: "extra", enabled: (s) => s.effects, compute: (p) => getEffectsLine(p) },
  { id: "tool", tier: "medium", density: "extra", enabled: (s) => s.toolDurability, compute: (p) => getToolLine(p) },
  { id: "movement", tier: "medium", density: "extra", enabled: (s) => s.movement, compute: (p) => getMovementLine(p) },
  { id: "session", tier: "medium", density: "extra", enabled: (s) => s.sessionStats, compute: (p) => getSessionLine(p) },
  { id: "weather", tier: "slow", density: "extra", enabled: (s) => s.weather, compute: (p) => getWeatherLine(p) },
  { id: "moon", tier: "slow", density: "extra", enabled: (s) => s.moonPhase, compute: () => getMoonPhaseLine() }
];

export const MODULES_BY_TIER = {
  fast: HUD_MODULES.filter((m) => m.tier === "fast"),
  medium: HUD_MODULES.filter((m) => m.tier === "medium"),
  slow: HUD_MODULES.filter((m) => m.tier === "slow")
};

/** Which module densities each HUD density level shows. */
export const DENSITY_INCLUDES = {
  compact: new Set(["core"]),
  normal: new Set(["core", "secondary"]),
  detailed: new Set(["core", "secondary", "extra"])
};
