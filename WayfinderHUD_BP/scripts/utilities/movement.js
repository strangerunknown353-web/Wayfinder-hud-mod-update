// utilities/movement.js
// ---------------------------------------------------------------------------
// Movement information, using only APIs confirmed against current official
// documentation:
//   - State flags: Entity#isSneaking/isSprinting/isSwimming/isOnGround
//     (inherited by Player) and Player#isGliding/isFlying - all released,
//     documented, stable boolean properties. No fake/derived values.
//   - Speed: Entity#getVelocity() returns a real Vector3 (confirmed,
//     documented, used in official examples). Velocity is in blocks/tick;
//     multiplying by 20 (the fixed server tick rate) gives blocks/second,
//     a unit players actually recognize.
//
// Deliberately not implemented: a numeric "isClimbing" ladder-speed
// distinction, or anything derived from position deltas across ticks
// (getVelocity() is the direct, correct source - computing speed by hand
// from position history would just be a worse version of the same number
// with extra state to manage).
// ---------------------------------------------------------------------------

import { safeRun } from "../core/logger.js";

function primaryState(player) {
  // Priority order for the single-word state label: most specific/notable
  // state wins when more than one is simultaneously true (e.g. sprinting
  // while swimming - swimming is the more useful thing to display).
  if (player.isGliding) return "Gliding";
  if (player.isFlying) return "Flying";
  if (player.isSwimming) return "Swimming";
  if (player.isSneaking) return "Sneaking";
  if (player.isSprinting) return "Sprinting";
  if (!player.isOnGround) return "Airborne";
  return null; // walking/standing normally - not worth a label
}

export function getMovementLine(player) {
  return safeRun(
    `movement:${player.id}`,
    () => {
      const state = primaryState(player);
      const velocity = player.getVelocity();
      const horizontalSpeed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z) * 20;

      const parts = [];
      if (state) parts.push(state);
      // Only show a speed number when it's actually meaningful (moving
      // noticeably) - a stationary "0.0 blocks/s" every tick is just noise.
      if (horizontalSpeed >= 0.5) parts.push(`${horizontalSpeed.toFixed(1)} blocks/s`);

      if (parts.length === 0) return null;
      return `§7${parts.join(" · ")}`;
    },
    null
  );
}
