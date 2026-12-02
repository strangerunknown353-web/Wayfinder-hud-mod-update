// hud/hudBuilder.js
// ---------------------------------------------------------------------------
// Composes the final HUD text from cached module lines. Order comes from the
// HUD_MODULES array; which modules are shown at all depends on the player's
// density setting (compact = core only, normal = + secondary, detailed =
// everything). See hud/hudModules.js.
// ---------------------------------------------------------------------------

import { HUD_MODULES, DENSITY_INCLUDES } from "./hudModules.js";
import { currentToastLine } from "./toast.js";

export function composeHudLines(cache, settings) {
  const allowed = DENSITY_INCLUDES[settings?.density] ?? DENSITY_INCLUDES.normal;
  const lines = [];
  // 2.0 Step 3: optional header + toast line at the very top.
  if (settings?.hudTitle) lines.push("§b§lWAYFINDER");
  const toast = currentToastLine(cache);
  if (toast) lines.push(toast);
  for (const module of HUD_MODULES) {
    if (!allowed.has(module.density)) continue;
    const moduleLines = cache.lines[module.id];
    if (moduleLines) lines.push(...moduleLines);
  }
  return lines;
}
