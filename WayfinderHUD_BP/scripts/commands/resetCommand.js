// commands/resetCommand.js
// ---------------------------------------------------------------------------
// See core/legacyCleanup.js for the full explanation of why this exists:
// Bedrock gives no way to run cleanup code after a pack is physically
// removed, so this command is the honest, working alternative - run it
// WHILE Wayfinder is still active (e.g. right before you plan to remove the
// pack) to wipe everything Wayfinder has stored for you.
// ---------------------------------------------------------------------------

import { system, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { KEYS, PREFIX } from "../core/constants.js";
import { writeRaw } from "../storage/dynamicProperties.js";
import { markDirty } from "../player/playerCache.js";
import { clearSession } from "../player/sessionStats.js";
import { clearBreadcrumbs } from "../navigation/breadcrumbs.js";
import { clearInbox } from "../navigation/sharing.js";
import { resetStats } from "../player/lifetimeStats.js";
import { resetBiomes } from "../player/biomeDiscovery.js";
import { setHudVisible } from "../player/playerState.js";
import { resetSettings } from "../storage/settings.js";
import { HudRenderer } from "../hud/hudRenderer.js";
import { safeRun } from "../core/logger.js";

/** Clears every dynamic property Wayfinder has ever written for this player. */
export function clearAllPlayerData(player) {
  writeRaw(player, KEYS.home, undefined);
  writeRaw(player, KEYS.deathHistory, undefined);
  writeRaw(player, KEYS.hasBook, undefined);
  writeRaw(player, KEYS.hudVisible, undefined);
  writeRaw(player, KEYS.waypoints, undefined);
  writeRaw(player, KEYS.waypointSeq, undefined);
  writeRaw(player, KEYS.activeTarget, undefined);
  writeRaw(player, KEYS.lastSeenVersion, undefined);
  writeRaw(player, KEYS.guideBookVersion, undefined);
  writeRaw(player, KEYS.backPoint, undefined);
  writeRaw(player, KEYS.route, undefined);
  writeRaw(player, KEYS.starterKit, undefined);
  resetStats(player);
  resetBiomes(player);
  resetSettings(player);
  clearSession(player.id);
  clearBreadcrumbs(player.id);
  clearInbox(player.id);
  markDirty(player.id);
  setHudVisible(player, true);
  HudRenderer.hide(player);
}

export function registerResetCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:reset",
      description: "Clear your own Wayfinder data (Home, deaths, waypoints, settings)."
    },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        safeRun(`command:reset:${player.id}`, () => {
          clearAllPlayerData(player);
          player.sendMessage(`${PREFIX}Your Wayfinder data has been cleared.`);
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );
}
