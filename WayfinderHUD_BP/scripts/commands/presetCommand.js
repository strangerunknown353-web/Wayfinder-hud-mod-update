// commands/presetCommand.js
import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { applySettingsPatch, getSettings } from "../storage/settings.js";
import { buildPresetSettings, PRESET_DESCRIPTIONS } from "../storage/presets.js";
import { HUD_PRESETS, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";
import { cue } from "../utilities/feedback.js";

const ENUM_NAME = "wayfinder:presetName";

export function registerPresetEnum(customCommandRegistry) {
  customCommandRegistry.registerEnum(ENUM_NAME, HUD_PRESETS);
}

export function registerPresetCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:preset",
      description: "Apply a ready-made HUD layout: minimal, explorer, survival, navigator, builder, or full.",
      mandatoryParameters: [],
      optionalParameters: [{ name: ENUM_NAME, type: CustomCommandParamType.Enum, enumName: ENUM_NAME }]
    },
    (origin, name) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        safeRun(`command:preset:${player.id}`, () => {
          if (!name) {
            player.sendMessage(`${PREFIX}Available presets:`);
            for (const preset of HUD_PRESETS) {
              player.sendMessage(`§e${preset}§7 - ${PRESET_DESCRIPTIONS[preset]}`);
            }
            player.sendMessage(`§7Apply with: §e/wayfinder:preset <name>`);
            return;
          }

          const settings = buildPresetSettings(name, getSettings(player));
          if (!settings) {
            player.sendMessage(`${PREFIX}Unknown preset "${name}".`);
            return;
          }
          applySettingsPatch(player, settings);
          player.sendMessage(`${PREFIX}Applied the "${name}" preset.`);
          cue(player, "toggleOn");
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
