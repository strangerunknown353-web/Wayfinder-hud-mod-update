// commands/deathCommands.js
import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { getDeathHistory, clearDeathHistory } from "../navigation/deathHistory.js";
import { addWaypoint } from "../navigation/waypoints.js";
import { describeDistance, formatDistanceLine } from "../utilities/distance.js";
import { getIcon } from "../utilities/symbols.js";
import { getSettings } from "../storage/settings.js";
import { KEYS, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

const ACTION_ENUM = "wayfinder:deathAction";

export function registerDeathEnum(customCommandRegistry) {
  customCommandRegistry.registerEnum(ACTION_ENUM, ["save", "clear"]);
}

export function registerDeathCommands(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:death",
      description: "Chat readout of your most recent death - or 'save' it as a waypoint, or 'clear' your death history.",
      mandatoryParameters: [],
      optionalParameters: [
        { name: "action", type: CustomCommandParamType.Enum, enumName: ACTION_ENUM },
        { name: "name", type: CustomCommandParamType.String }
      ]
    },
    (origin, action, name) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        safeRun(`command:death:${action ?? "info"}:${player.id}`, () => {
          const deaths = getDeathHistory(player);

          if (action === "clear") {
            clearDeathHistory(player);
            player.sendMessage(`${PREFIX}Death history cleared.`);
            return;
          }

          if (deaths.length === 0) {
            player.sendMessage(`${PREFIX}No deaths recorded. Nice.`);
            return;
          }

          if (action === "save") {
            const finalName = name && name.trim().length > 0 ? name.trim() : "Death Site";
            const result = addWaypoint(player, finalName, deaths[0], deaths[0].dimension, "other", system.currentTick);
            player.sendMessage(result.ok ? `${PREFIX}Saved your last death as waypoint "${finalName}".` : `${PREFIX}${result.reason}`);
            return;
          }

          const settings = getSettings(player);
          const line = formatDistanceLine("Death", getIcon("death", settings.symbolStyle), "§c", describeDistance(player, deaths[0]));
          player.sendMessage(`${PREFIX}${line}`);
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:deaths", description: "Chat readout of your last 5 death locations." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        safeRun(`command:deaths:${player.id}`, () => {
          const deaths = getDeathHistory(player);
          if (deaths.length === 0) {
            player.sendMessage(`${PREFIX}No deaths recorded. Nice.`);
            return;
          }
          player.sendMessage(`${PREFIX}Last ${deaths.length} death location(s):`);
          deaths.forEach((point, i) => {
            const description = describeDistance(player, point);
            if (!description) {
              player.sendMessage(`§c${i + 1}. §7unknown`);
            } else if (!description.sameDimension) {
              player.sendMessage(`§c${i + 1}. §f${description.dimensionLabel}`);
            } else {
              player.sendMessage(`§c${i + 1}. §f${description.horizontal}m ${description.bearing.arrow}${description.bearing.label}`);
            }
          });
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );
}
