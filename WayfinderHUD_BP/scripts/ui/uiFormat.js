// ui/uiFormat.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: small shared formatting helpers for menus.
// ---------------------------------------------------------------------------

import { WAYPOINT_COLORS, WAYPOINT_ICONS } from "../core/constants.js";
import { describeDistance, formatMeters } from "../utilities/distance.js";
import { getDimensionLabel } from "../utilities/dimension.js";

export function titleCase(text) {
  return String(text)
    .split(/[_\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** "§e◆ Village" (with ★ when favourite). */
export function waypointLabel(wp) {
  const color = WAYPOINT_COLORS[wp.color] ?? "§e";
  const icon = WAYPOINT_ICONS[wp.icon] ?? "◆";
  return `${wp.favorite ? "§6★ " : ""}${color}${icon} §r${wp.name}`;
}

/** "120m ↗NE" / "~85m ↗NE (Nether)" / "In The End" for menus. */
export function distanceText(player, point) {
  const d = describeDistance(player, point);
  if (!d) return "";
  if (d.sameDimension) return `${formatMeters(d.horizontal)} ${d.bearing.arrow}${d.bearing.label}`;
  if (d.estimateBearing) return `~${formatMeters(d.estimateDistance)} ${d.estimateBearing.arrow}${d.estimateBearing.label} (${d.dimensionLabel})`;
  return `In ${d.dimensionLabel}`;
}

export function coordsText(p) {
  return `${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)} §7(${getDimensionLabel(p.dimension)})`;
}

export const COLOR_KEYS = Object.keys(WAYPOINT_COLORS);
export const ICON_KEYS = Object.keys(WAYPOINT_ICONS);
export const colorOptions = () => COLOR_KEYS.map((k) => `${WAYPOINT_COLORS[k]}${titleCase(k)}`);
export const iconOptions = () => ICON_KEYS.map((k) => `${WAYPOINT_ICONS[k]} ${titleCase(k)}`);
