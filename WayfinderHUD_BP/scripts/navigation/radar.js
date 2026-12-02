// navigation/radar.js
// ---------------------------------------------------------------------------
// Nearby-player radar. `player.dimension.getPlayers(...)` is scoped to a
// single Dimension object, so it is inherently dimension-safe by
// construction - it is not possible for this call to return a player who is
// currently in a different dimension. That guarantee (never reveal players
// across dimensions) comes from the API shape itself, not from extra
// filtering logic here.
//
// Step 4 adds per-player configurable filters (show names/distance/
// direction independently, configurable max distance) - see
// storage/settings.js#setRadarMaxDistance and commands/settingsCommand.js.
// ---------------------------------------------------------------------------

import { TUNING } from "../core/constants.js";
import { getBearing } from "../utilities/geometry.js";
import { safeRun } from "../core/logger.js";
import { formatMeters } from "../utilities/distance.js";

/** @param {object} settings - must have radarShowNames/radarShowDistance/radarShowDirection/radarMaxDistance */
export function getRadarLines(player, settings) {
  return safeRun(
    `hud:radar:${player.id}`,
    () => {
      const maxDistance = settings.radarMaxDistance ?? TUNING.radarRadius;
      const others = player.dimension.getPlayers({ location: player.location, maxDistance }).filter((p) => p.id !== player.id);

      if (others.length === 0) return [];

      const withDistance = others.map((p) => {
        const dx = p.location.x - player.location.x;
        const dz = p.location.z - player.location.z;
        return {
          name: p.name,
          distance: Math.sqrt(dx * dx + dz * dz),
          bearing: getBearing(player.location.x, player.location.z, p.location.x, p.location.z)
        };
      });

      withDistance.sort((a, b) => a.distance - b.distance);

      return withDistance.slice(0, settings.radarMaxEntries ?? TUNING.radarMaxEntries).map((entry) => {
        const segments = ["§d➤"];
        if (settings.radarShowNames) segments.push(entry.name);
        if (settings.radarShowDistance) segments.push(formatMeters(Math.round(entry.distance)));
        if (settings.radarShowDirection) segments.push(`${entry.bearing.arrow}${entry.bearing.label}`);
        return segments.join(" ");
      });
    },
    []
  );
}
