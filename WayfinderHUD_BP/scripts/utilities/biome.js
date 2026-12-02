// utilities/biome.js
// ---------------------------------------------------------------------------
// Biome lookups can throw for players standing in unloaded chunks or right at
// the edge of the world border, so this is isolated behind safeRun and always
// degrades to "skip this line" rather than breaking the whole HUD tick.
// ---------------------------------------------------------------------------

import { safeRun } from "../core/logger.js";

// "minecraft:frozen_ocean" -> "Frozen Ocean"
export function formatBiomeName(biomeType) {
  if (!biomeType) return "Unknown";
  const id = biomeType.id.replace(/^minecraft:/, "");
  return id
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function getBiomeLine(player) {
  return safeRun(
    `hud:biome:${player.id}`,
    () => {
      const biome = player.dimension.getBiome(player.location);
      return `§dBiome: ${formatBiomeName(biome)}`;
    },
    null
  );
}
