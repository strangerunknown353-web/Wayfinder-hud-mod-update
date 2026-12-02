// navigation/guideTrail.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: animated particle guidance toward the active target.
//
//   Trail - a short line of particles starting ~2 blocks in front of you,
//           pointing at the target. The start offset shifts every pulse, so
//           the dots appear to flow toward the target.
//   Beam  - when the target is within TUNING.beamRange blocks horizontally,
//           a vertical column of particles rises from it, so you can spot
//           the exact block from a distance.
//
// Both use Player#spawnParticle, which is visible ONLY to that player -
// consistent with Wayfinder's private-HUD rule. If that method isn't
// available nothing is drawn (we never fall back to the world-visible
// Dimension#spawnParticle here). Same-dimension targets only.
// Driven by the fast tier (every 0.5s) for visible-HUD players.
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { TUNING, TRAIL_STYLES } from "../core/constants.js";
import { safeRun } from "../core/logger.js";
import { getConfig } from "../storage/worldConfig.js";

const BEAM_PARTICLE = "minecraft:villager_happy";

export function drawGuidance(player, target, settings) {
  if (!target || target.dimension !== player.dimension.id) return;
  if (typeof player.spawnParticle !== "function") return;
  if (!settings.guideTrail && !settings.targetBeam) return;
  if (!getConfig().allowTrail) return;

  safeRun(`trail:${player.id}`, () => {
    const from = player.location;
    const dx = target.x - from.x;
    const dy = target.y - from.y;
    const dz = target.z - from.z;
    const horizontal = Math.sqrt(dx * dx + dz * dz);

    if (settings.guideTrail && horizontal > TUNING.arrivalRadius / 2) {
      const particle = TRAIL_STYLES[settings.trailStyle] ?? TRAIL_STYLES.sparkle;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const ux = dx / len;
      const uz = dz / len;
      // Gentle slope toward the target height, clamped so steep targets
      // don't send the trail into the floor or sky.
      const slope = Math.max(-0.5, Math.min(0.5, dy / Math.max(horizontal, 1)));
      const phase = ((system.currentTick / 10) % 3) * 0.5; // 0, 0.5, 1.0 - the "flow"
      const maxDist = Math.min(horizontal - 1, 2 + TUNING.trailLength * 1.5);
      for (let i = 0; i < TUNING.trailLength; i++) {
        const d = 2 + phase + i * 1.5;
        if (d > maxDist) break;
        player.spawnParticle(particle, { x: from.x + ux * d, y: from.y + 0.6 + slope * d, z: from.z + uz * d });
      }
    }

    if (settings.targetBeam && horizontal <= TUNING.beamRange) {
      const bx = Math.floor(target.x) + 0.5;
      const bz = Math.floor(target.z) + 0.5;
      const by = Math.floor(target.y);
      for (let h = 0; h < 8; h += 1.5) {
        player.spawnParticle(BEAM_PARTICLE, { x: bx, y: by + 0.5 + h, z: bz });
      }
    }
  });
}
