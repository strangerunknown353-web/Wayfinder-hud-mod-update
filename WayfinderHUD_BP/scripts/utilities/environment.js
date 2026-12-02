// utilities/environment.js
// ---------------------------------------------------------------------------
// Weather and moon phase. Biome lives in utilities/biome.js and time/day in
// utilities/time.js (unchanged from earlier steps) - this file only adds
// the two new Step 4 environmental readouts.
//
// IMPORTANT CAVEAT on weather: Dimension#getWeather() is a real, documented,
// callable method in the current stable API surface, but its own
// documentation explicitly flags it as "still in pre-release. Its signature
// may change or it may be removed in future releases" - unlike everything
// else this addon reads, which carries no such caveat. It's included here,
// wrapped in the same defensive safeRun as everything else, specifically
// BECAUSE a future signature change would degrade to "weather line
// disappears" rather than a crash - but this is flagged clearly in
// README.md (Architecture section) as the one environmental reading that might need
// revisiting if a future Minecraft update changes it.
//
// Moon phase (world.getMoonPhase()) carries no such caveat and is treated
// as fully stable.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { safeRun } from "../core/logger.js";

const WEATHER_LABELS = {
  Clear: "Clear",
  Rain: "Rain",
  Thunder: "Thunder"
};

const MOON_LABELS = {
  FullMoon: "Full Moon",
  WaningGibbous: "Waning Gibbous",
  ThirdQuarter: "Last Quarter",
  WaningCrescent: "Waning Crescent",
  NewMoon: "New Moon",
  WaxingCrescent: "Waxing Crescent",
  FirstQuarter: "First Quarter",
  WaxingGibbous: "Waxing Gibbous"
};

export function getWeatherLine(player) {
  return safeRun(
    `environment:weather:${player.id}`,
    () => {
      // 2.0.1: getWeather() is a pre-release API that some game versions don't
      // expose. Feature-detect instead of calling it (2.0.0 logged a warning
      // every 3s on those versions); the weather line simply hides.
      if (typeof player.dimension.getWeather !== "function") return null;
      const weather = player.dimension.getWeather();
      const label = WEATHER_LABELS[weather] ?? String(weather);
      const color = label === "Thunder" ? "§5" : label === "Rain" ? "§9" : "§f";
      return `${color}Weather: ${label}`;
    },
    null
  );
}

export function getMoonPhaseLine() {
  return safeRun(
    "environment:moonPhase",
    () => {
      const phase = world.getMoonPhase();
      const label = MOON_LABELS[phase] ?? String(phase);
      return `§9Moon: ${label}`;
    },
    null
  );
}
