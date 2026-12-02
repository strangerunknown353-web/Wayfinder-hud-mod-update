// commands/radarDistanceCommand.js
import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { setRadarMaxDistance, getSettings } from "../storage/settings.js";
import { TUNING, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

export function registerRadarDistanceCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:radardistance",
      description: `Set your radar's maximum range in blocks (${TUNING.radarMinDistance}-${TUNING.radarMaxDistanceLimit}).`,
      mandatoryParameters: [],
      optionalParameters: [{ name: "blocks", type: CustomCommandParamType.Integer }]
    },
    (origin, blocks) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        safeRun(`command:radardistance:${player.id}`, () => {
          if (blocks === undefined) {
            player.sendMessage(`${PREFIX}Radar range: ${getSettings(player).radarMaxDistance}m`);
            return;
          }
          const updated = setRadarMaxDistance(player, blocks);
          player.sendMessage(`${PREFIX}Radar range set to ${updated.radarMaxDistance}m.`);
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
