// utilities/geometry.js
// ---------------------------------------------------------------------------
// Pure, side-effect-free math. Nothing here touches the world, so it is
// trivially safe to call every tick and easy to unit-test in isolation.
// ---------------------------------------------------------------------------

const COMPASS = [
  { label: "S", arrow: "↓" },
  { label: "SW", arrow: "↙" },
  { label: "W", arrow: "←" },
  { label: "NW", arrow: "↖" },
  { label: "N", arrow: "↑" },
  { label: "NE", arrow: "↗" },
  { label: "E", arrow: "→" },
  { label: "SE", arrow: "↘" }
];

export function getCompassDirection(yaw) {
  const normalized = ((yaw % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return COMPASS[index];
}

/**
 * Converts a Bedrock yaw (0 = south, 90 = west, +/-180 = north, -90 = east)
 * into a conventional compass heading in whole degrees (0 = north,
 * 90 = east, 180 = south, 270 = west). 2.0 Step 1.
 */
export function yawToHeading(yaw) {
  return Math.round((((yaw + 180) % 360) + 360) % 360) % 360;
}

export function getBearing(originX, originZ, targetX, targetZ) {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const yaw = Math.atan2(-dx, dz) * (180 / Math.PI);
  return getCompassDirection(yaw);
}

export function distance2D(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

export function distance3D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function getHeightColor(y) {
  if (y < 0) return "§c";
  if (y < 63) return "§e";
  return "§a";
}

// Ring order used by the compass strip below. MUST use the same index
// convention as COMPASS above (index = round(yaw/45) % 8, where yaw=0 is
// South per Bedrock's rotation convention - see getCompassDirection) - only
// the labels are pulled out here, without the arrow glyphs.
const RING = COMPASS.map((entry) => entry.label);

/**
 * Builds a single-line "compass strip" - the current facing direction
 * flanked by its two neighbors on each side, e.g. "NW · W · [SW] · S · SE".
 *
 * This is a deliberate adaptation to what Bedrock's action bar can actually
 * render: it is one line of centered text with no independent horizontal
 * positioning, so a true 2D compass rose (N above, S below, E/W to the
 * sides) cannot be laid out reliably. A horizontal strip showing nearby
 * directions with the current one bracketed conveys the same "which way am
 * I facing, and what's either side of that" information within that
 * constraint. See hud/hudRenderer.js for the equivalent constraint on the
 * HUD's overall layout.
 */
export function getCompassStrip(yaw) {
  const normalized = ((yaw % 360) + 360) % 360;
  const centerIndex = Math.round(normalized / 45) % 8;

  const window = [];
  for (let offset = -2; offset <= 2; offset++) {
    const index = (((centerIndex + offset) % 8) + 8) % 8;
    const label = RING[index];
    window.push(offset === 0 ? `[${label}]` : label);
  }
  return window.join(" · ");
}
