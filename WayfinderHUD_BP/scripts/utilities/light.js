// utilities/light.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: light level at the player's feet.
//
// Uses Dimension#getLightLevel / Dimension#getSkyLightLevel. Both are
// feature-detected at call time: if the running game version does not
// expose them, the line simply does not appear (same graceful-degradation
// rule every other Wayfinder readout follows) instead of throwing.
//
// Bedrock hostile mobs spawn on blocks with a light level of 0 (block light,
// since 1.18). The API reports TOTAL light, which can't be split into
// block-light vs sky-light at night, so the warning is only shown when the
// total is 0 - in that case the spot is definitely spawnable. Anything
// above 0 is shown as a plain number without making a claim either way.
// ---------------------------------------------------------------------------

import { safeRun } from "../core/logger.js";

export function getLightLine(player) {
  return safeRun(
    `light:${player.id}`,
    () => {
      const dimension = player.dimension;
      if (typeof dimension.getLightLevel !== "function") return null;
      const loc = player.location;
      const at = { x: Math.floor(loc.x), y: Math.floor(loc.y), z: Math.floor(loc.z) };
      const total = dimension.getLightLevel(at);
      if (!Number.isFinite(total)) return null;

      let sky = "";
      if (typeof dimension.getSkyLightLevel === "function") {
        const skyLevel = dimension.getSkyLightLevel(at);
        if (Number.isFinite(skyLevel)) sky = ` §8(sky ${skyLevel})`;
      }
      const color = total === 0 ? "§c" : total < 8 ? "§6" : "§e";
      const warning = total === 0 ? " §c⚠ mobs can spawn" : "";
      return `${color}Light: ${total}${sky}${warning}`;
    },
    null
  );
}
