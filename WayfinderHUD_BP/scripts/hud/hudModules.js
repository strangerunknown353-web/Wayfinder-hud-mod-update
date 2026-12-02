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

import { getCompassDirection, getCompassStrip, getHeightColor, yawToHeading } from "../utilities/geometry.js";
import { getBiomeLine } from "../utilities/biome.js";
import { getTimeLine } from "../utilities/time.js";
import { getStatusLines } from "../utilities/status.js";
import { getMovementLine } from "../utilities/movement.js";
import { getWeatherLine, getMoonPhaseLine } from "../utilities/environment.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { getChunkLine } from "../utilities/chunk.js";
import { getLightLine } from "../utilities/light.js";
import { getLinkedCoordsLine } from "../utilities/netherConversion.js";
import { getHome } from "../navigation/homeWaypoint.js";
import { getDeathHistory } from "../navigation/deathHistory.js";
import { getRadarLines } from "../navigation/radar.js";
import { resolveActiveTarget, activeTargetKey, clearActiveTarget } from "../navigation/activeTarget.js";
import { describeDistance, formatDistanceLine } from "../utilities/distance.js";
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

function compassLine(player, settings) {
  const yaw = player.getRotation().y;
  const degrees = settings.compassDegrees ? ` §7${yawToHeading(yaw)}°` : "";
  if (settings.compassStyle === "strip") return `§b${getCompassStrip(yaw)}${degrees}`;
  const compass = getCompassDirection(yaw);
  return `§bFacing: ${compass.arrow} ${compass.label}${degrees}`;
}

/**
 * Arrival detection - unchanged semantics from 1.x (one notification on the
 * outside -> inside transition, reset on target change, never for
 * cross-dimension targets), plus 2.0 sound/particle feedback.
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
      player.onScreenDisplay.setTitle("§a✓", { subtitle: `§fArrived at §e${target.label}`, fadeInDuration: 5, stayDuration: 30, fadeOutDuration: 10 });
      if (settings.arrivalSound) cue(player, "arrive");
      if (settings.arrivalAutoDeactivate) {
        clearActiveTarget(player);
        cache.lines.target = null;
        cache.arrival.key = null;
        cache.arrival.inRadius = false;
      }
    });
  }
  cache.arrival.inRadius = nowInRadius;
}

function targetLine(player, settings, cache) {
  const target = resolveActiveTarget(player);
  cache.targetKind = target ? target.kind : null;
  if (!target) {
    cache.arrival.key = null;
    cache.arrival.inRadius = false;
    return null;
  }
  const description = describeDistance(player, target);
  checkArrival(player, cache, target, description, settings);
  if (cache.arrival.key === null) return null; // auto-deactivated just now
  return formatDistanceLine(target.label, getIcon("target", settings.symbolStyle), "§e§l", description);
}

export const HUD_MODULES = [
  { id: "position", tier: "fast", density: "core", enabled: (s) => s.coordinates, compute: positionLine },
  { id: "netherCoords", tier: "fast", density: "secondary", enabled: (s) => s.netherCoords, compute: (p) => getLinkedCoordsLine(p.location, p.dimension.id) },
  { id: "chunk", tier: "fast", density: "secondary", enabled: (s) => s.chunkInfo, compute: (p) => getChunkLine(p.location) },
  { id: "compass", tier: "fast", density: "core", enabled: (s) => s.compass, compute: compassLine },
  {
    id: "target",
    tier: "medium",
    density: "core",
    enabled: (s) => s.waypoint,
    compute: targetLine,
    disable: (cache) => {
      cache.targetKind = null;
      cache.arrival.key = null;
      cache.arrival.inRadius = false;
    }
  },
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
      return formatDistanceLine("Death", getIcon("death", s.symbolStyle), "§c", describeDistance(p, deaths[0] ?? null));
    }
  },
  { id: "biome", tier: "slow", density: "secondary", enabled: (s) => s.biome, compute: (p) => getBiomeLine(p) },
  { id: "light", tier: "medium", density: "extra", enabled: (s) => s.lightLevel, compute: (p) => getLightLine(p) },
  { id: "time", tier: "slow", density: "secondary", enabled: (s) => s.time, compute: (_p, s) => getTimeLine(s.symbolStyle, s.timeFormat) },
  { id: "radar", tier: "medium", density: "secondary", enabled: (s) => s.radar, compute: (p, s) => getRadarLines(p, s) },
  {
    id: "status",
    tier: "slow",
    density: "extra",
    enabled: (s) => s.statusHealth || s.statusHunger || s.statusArmor || s.statusXp || s.statusGameMode,
    compute: (p, s) => getStatusLines(p, s)
  },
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
