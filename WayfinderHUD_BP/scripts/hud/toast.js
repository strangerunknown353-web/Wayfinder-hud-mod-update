// hud/toast.js
// ---------------------------------------------------------------------------
// 2.0 Step 3: HUD toasts - a short notification line pinned to the top of
// the player's HUD for TUNING.toastTicks (4s). It "pulses" (alternates
// between two highlight colours every fast tick) for the first second, then
// settles, which reads as a small animation inside the text-only HUD.
// Runtime only; one toast at a time (a newer toast replaces an older one).
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { TUNING } from "../core/constants.js";
import { getSettings } from "../storage/settings.js";
import { getCache, markDirty } from "../player/playerCache.js";
import { safeRun } from "../core/logger.js";

export function showToast(player, text) {
  safeRun(`toast:${player.id}`, () => {
    if (!getSettings(player).toasts) return;
    const cache = getCache(player);
    cache.toast = { text, start: system.currentTick, until: system.currentTick + TUNING.toastTicks };
    markDirty(player.id);
  });
}

/** Returns the current toast line (or null), expiring it when its time is up. */
export function currentToastLine(cache) {
  const toast = cache.toast;
  if (!toast) return null;
  const now = system.currentTick;
  if (now >= toast.until) {
    cache.toast = null;
    return null;
  }
  const age = now - toast.start;
  const pulse = age < 20 ? (Math.floor(age / 10) % 2 === 0 ? "§e" : "§6") : "§e";
  return `${pulse}§l» §r${pulse}${toast.text}`;
}
