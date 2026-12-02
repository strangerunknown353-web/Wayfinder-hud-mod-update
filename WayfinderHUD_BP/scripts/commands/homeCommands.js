// commands/homeCommands.js
import { system, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { getHome, setHome, clearHome } from "../navigation/homeWaypoint.js";
import { describeDistance, formatDistanceLine } from "../utilities/distance.js";
import { getIcon } from "../utilities/symbols.js";
import { getSettings } from "../storage/settings.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";
import { cue } from "../utilities/feedback.js";

export function registerHomeCommands(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:sethome", description: "Save your current location (and dimension) as Home." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        safeRun(`command:sethome:${player.id}`, () => {
          setHome(player, player.location, player.dimension.id);
          const l = player.location;
          player.sendMessage(`${PREFIX}Home saved at §f${Math.floor(l.x)}, ${Math.floor(l.y)}, ${Math.floor(l.z)}§f.`);
          cue(player, "setHome");
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:delhome", description: "Clear your Home waypoint." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        safeRun(`command:delhome:${player.id}`, () => {
          clearHome(player);
          player.sendMessage(`${PREFIX}Home waypoint cleared.`);
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:home", description: "Chat readout of distance/direction to Home." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        safeRun(`command:home:${player.id}`, () => {
          const home = getHome(player);
          if (!home) {
            player.sendMessage(`${PREFIX}No home set - use §e/wayfinder:sethome§f.`);
            return;
          }
          const settings = getSettings(player);
          const line = formatDistanceLine("Home", getIcon("home", settings.symbolStyle), "§a", describeDistance(player, home));
          player.sendMessage(`${PREFIX}${line}`);
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );
}
