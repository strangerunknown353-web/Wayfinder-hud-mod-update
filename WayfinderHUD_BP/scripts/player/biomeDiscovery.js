// player/biomeDiscovery.js
// ---------------------------------------------------------------------------
// 2.0 Step 4: biome discovery. Checked every slow tick (3s) for every
// online player. The first visit to a biome is saved (KEYS.biomes, a JSON
// list of ids), counted in lifetime stats, and announced with a toast, a
// sound and particles. Total biome count comes from BiomeTypes.getAll()
// when the game version exposes it.
// ---------------------------------------------------------------------------

import * as mc from "@minecraft/server";
import { KEYS } from "../core/constants.js";
import { readJSON, writeJSON } from "../storage/dynamicProperties.js";
import { getSettings } from "../storage/settings.js";
import { formatBiomeName } from "../utilities/biome.js";
import { addStat } from "./lifetimeStats.js";
import { showToast } from "../hud/toast.js";
import { cue } from "../utilities/feedback.js";
import { safeRun } from "../core/logger.js";

let totalBiomes = null;

export function getTotalBiomeCount() {
  if (totalBiomes !== null) return totalBiomes;
  totalBiomes = safeRun(
    "biomes:total",
    () => {
      const types = mc.BiomeTypes;
      if (!types || typeof types.getAll !== "function") return 0;
      return types.getAll().length;
    },
    0
  );
  return totalBiomes;
}

export function getDiscoveredBiomes(player) {
  const list = readJSON(player, KEYS.biomes, []);
  return Array.isArray(list) ? list.filter((b) => typeof b === "string") : [];
}

export function checkBiomeDiscovery(player) {
  safeRun(`biomes:${player.id}`, () => {
    const biome = player.dimension.getBiome(player.location);
    if (!biome || typeof biome.id !== "string") return;
    const found = getDiscoveredBiomes(player);
    if (found.includes(biome.id)) return;
    found.push(biome.id);
    writeJSON(player, KEYS.biomes, found);
    addStat(player, "biomesFound");
    if (!getSettings(player).discoveryAlerts) return;
    const total = getTotalBiomeCount();
    const count = total > 0 ? ` (${found.length}/${total})` : ` (#${found.length})`;
    showToast(player, `New biome: ${formatBiomeName(biome)}${count}`);
    cue(player, "discovery");
  });
}

export function resetBiomes(player) {
  writeJSON(player, KEYS.biomes, undefined);
}
