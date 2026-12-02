// player/onboarding.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: first-join / post-update onboarding, run on a player's initial
// spawn.
//   - New player: guide book + short welcome.
//   - Returning 1.x player: one-time "updated to 2.0" notice with the
//     headline features, plus the refreshed guide book.
//   - Same-version player: nothing.
// Tracked per player with KEYS.lastSeenVersion (an integer version code).
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { KEYS, PREFIX, ADDON_VERSION, ADDON_VERSION_CODE } from "../core/constants.js";
import { readRaw, writeRaw } from "../storage/dynamicProperties.js";
import { giveGuideBookIfNeeded } from "../utilities/guideBook.js";
import { cue } from "../utilities/feedback.js";
import { giveStarterCompass } from "../items/itemHandlers.js";
import { addStat } from "./lifetimeStats.js";
import { safeRun } from "../core/logger.js";

export function runOnboarding(player) {
  const lastSeen = readRaw(player, KEYS.lastSeenVersion);
  const hadAnyData = readRaw(player, KEYS.hasBook) !== undefined || readRaw(player, KEYS.settings) !== undefined;

  giveGuideBookIfNeeded(player);
  giveStarterCompass(player); // 2.0 Step 4
  addStat(player, "sessions");
  if (Number.isFinite(lastSeen) && lastSeen >= ADDON_VERSION_CODE) return;
  writeRaw(player, KEYS.lastSeenVersion, ADDON_VERSION_CODE);

  // Delay slightly so the messages aren't buried under join spam.
  system.runTimeout(() => {
    safeRun(`onboarding:${player.id}`, () => {
      if (!player.isValid) return;
      if (hadAnyData) {
        player.sendMessage(`${PREFIX}§aUpdated to v${ADDON_VERSION}!§f New: HUD panel, themes, guide trail, routes, sharing, 50 waypoints, death history and more - see /wayfinder:menu.`);
      } else {
        player.sendMessage(`${PREFIX}§aWelcome!§f Your private HUD is on. Open everything with §e/wayfinder:menu§f.`);
      }
      player.sendMessage(`§7Open the menu: §e/wayfinder:menu §7· quick setup: §e/wayfinder:preset`);
      cue(player, "welcome");
    });
  }, 60);
}
