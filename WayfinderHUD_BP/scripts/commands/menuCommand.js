// commands/menuCommand.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: /wayfinder:menu - opens the main menu (ui/mainMenu.js), plus
// /wayfinder:whereami for the full position readout without the menu.
// ---------------------------------------------------------------------------

import { system, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { openMainMenu, whereAmI } from "../ui/mainMenu.js";
import { warnThrottled } from "../core/logger.js";
import { openJournal } from "../ui/journalUI.js";
import { giveItem } from "../items/itemHandlers.js";
import { ITEMS, PREFIX } from "../core/constants.js";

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

  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:journal", description: "Open your Explorer's Journal: lifetime stats, milestones, biomes discovered." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => openJournal(player).catch((err) => warnThrottled(`ui:journal:${player.id}`, String(err))));
      return { status: CustomCommandStatus.Success };
    }
  );

  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:kit", description: "Get a Wayfinder Compass (opens the menu when used)." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        if (giveItem(player, ITEMS.compass)) player.sendMessage(`${PREFIX}A Wayfinder Compass is in your inventory. Craft Markers, Recall Maps and Journals at a crafting table.`);
      });
      return { status: CustomCommandStatus.Success };
    }
  );
}
