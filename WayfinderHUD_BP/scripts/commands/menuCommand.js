// commands/menuCommand.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: /wayfinder:menu - opens the main menu (ui/mainMenu.js), plus
// /wayfinder:whereami for the full position readout without the menu.
// ---------------------------------------------------------------------------

import { system, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { openMainMenu, whereAmI } from "../ui/mainMenu.js";
import { warnThrottled } from "../core/logger.js";

export function registerMenuCommands(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:menu", description: "Open the Wayfinder main menu - targets, waypoints, presets, settings and more." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        openMainMenu(player).catch((err) => warnThrottled(`ui:mainMenu:${player.id}`, String(err)));
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:whereami", description: "Full readout of your position: coordinates, facing, chunk, biome, linked-dimension coords." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => whereAmI(player));
      return { status: CustomCommandStatus.Success };
    }
  );
}
