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

/** Compass heading in degrees (0 = north, 90 = east) from origin to target. */
export function headingTo(originX, originZ, targetX, targetZ) {
  const deg = Math.atan2(targetX - originX, -(targetZ - originZ)) * (180 / Math.PI);
  return ((deg % 360) + 360) % 360;
}

const RIBBON_LABELS = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };

/**
 * 2.0 Step 3: compass ribbon - a 120-degree window centred on where you
 * face, with a tick every 10 degrees and labels on the 8 directions. If a
 * target heading is given it's drawn ON the ribbon as targetIcon when inside
 * the window, or as an edge arrow (« / ») telling you which way to turn.
 *
 *   «  · NW ·  ·  · §f[N]§7 ·  ·  ◆ NE ·
 */
export function getCompassRibbon(yaw, targetHeading = null, targetIcon = "◆") {
  const facing = yawToHeading(yaw);
  const cells = [];
  let targetPlaced = false;
  const usedLabels = new Set();
  const rel = targetHeading === null ? null : ((targetHeading - facing + 540) % 360) - 180;
  for (let offset = -60; offset <= 60; offset += 10) {
    // Label a cell when one of the 8 directions falls within +/-5 degrees of
    // it (45-degree labels don't line up with a 10-degree tick grid).
    const exact = (((facing + offset) % 360) + 360) % 360;
    const nearest45 = (Math.round(exact / 45) * 45) % 360;
    const delta = Math.abs(((exact - nearest45 + 540) % 360) - 180);
    // A direction exactly between two ticks would match both - label it once.
    const label = delta <= 5 && !usedLabels.has(nearest45) ? RIBBON_LABELS[nearest45] : null;
    if (label) usedLabels.add(nearest45);
    let cell = label ?? "·";
    if (rel !== null && !targetPlaced && Math.abs(rel - offset) <= 5) {
      cell = `§e${targetIcon}§7`;
      targetPlaced = true;
    } else if (offset === 0) {
      cell = `§f[${label ?? "|"}]§7`;
    }
    cells.push(cell);
  }
  const left = rel !== null && !targetPlaced && rel < -60 ? "§e« §7" : "   ";
  const right = rel !== null && !targetPlaced && rel > 60 ? " §e»" : "   ";
  return `§7${left}${cells.join(" ")}${right}`;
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
