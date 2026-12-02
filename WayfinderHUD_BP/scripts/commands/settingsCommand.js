// commands/settingsCommand.js
// ---------------------------------------------------------------------------
// `/wayfinder:settings` with no arguments opens the categorized settings
// menu (ui/settingsUI.js) - consistent with `/wayfinder:waypoint`'s Step 3
// pattern of "no args = UI, explicit args = fast text path". `/wayfinder:
// settings list` keeps the plain-text summary for players who prefer
// commands or are on a client where forms behave unexpectedly.
// ---------------------------------------------------------------------------

import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { getSettings, setBooleanSetting } from "../storage/settings.js";
import { openSettingsMenu } from "../ui/settingsUI.js";
import { BOOLEAN_SETTING_KEYS } from "../storage/migrations.js";
import { cue } from "../utilities/feedback.js";
import { PREFIX } from "../core/constants.js";
import { safeRun, warnThrottled } from "../core/logger.js";

const ENUM_NAME = "wayfinder:settingKey";
const BOOLEAN_KEYS = BOOLEAN_SETTING_KEYS; // single source of truth (2.0: was a hand-copied duplicate)
// "list" is a pseudo-key handled specially below, not a real setting - kept
// in a separate enum value list from BOOLEAN_KEYS so it can't accidentally
// be treated as a boolean toggle.
const KEY_ENUM_VALUES = [...BOOLEAN_KEYS, "list"];

export function registerSettingsEnum(customCommandRegistry) {
  customCommandRegistry.registerEnum(ENUM_NAME, KEY_ENUM_VALUES);
}

function summarize(settings) {
  const lines = BOOLEAN_KEYS.map((key) => `§7${key}: ${settings[key] ? "§aON" : "§cOFF"}`);
  lines.push(`§7coordinatesFormat: §f${settings.coordinatesFormat}`);
  lines.push(`§7compassStyle: §f${settings.compassStyle}`);
  lines.push(`§7symbolStyle: §f${settings.symbolStyle}`);
  lines.push(`§7density: §f${settings.density}`);
  lines.push(`§7updateProfile: §f${settings.updateProfile}`);
  lines.push(`§7timeFormat: §f${settings.timeFormat}`);
  lines.push(`§7radarMaxDistance: §f${settings.radarMaxDistance}`);
  lines.push(`§7radarMaxEntries: §f${settings.radarMaxEntries}`);
  return lines;
}

export function registerSettingsCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:settings",
      description: "Open the settings menu. Or use 'list', or <key> <true|false> for the text path.",
      mandatoryParameters: [],
      optionalParameters: [
        { name: ENUM_NAME, type: CustomCommandParamType.Enum, enumName: ENUM_NAME },
        { name: "value", type: CustomCommandParamType.Boolean }
      ]
    },
    (origin, key, value) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        if (!key) {
          openSettingsMenu(player).catch((err) => warnThrottled(`ui:settings:${player.id}`, String(err)));
          return;
        }

        safeRun(`command:settings:${player.id}`, () => {
          if (key === "list") {
            player.sendMessage(`${PREFIX}Your Wayfinder settings:`);
            for (const line of summarize(getSettings(player))) player.sendMessage(line);
            player.sendMessage(`§7Change with: §e/wayfinder:settings <key> <true|false>§f, or just §e/wayfinder:settings§f for the menu.`);
            return;
          }

          if (value === undefined) {
            const settings = getSettings(player);
            player.sendMessage(`${PREFIX}${key}: ${settings[key] ? "§aON" : "§cOFF"}`);
            return;
          }

          setBooleanSetting(player, key, value);
          cue(player, value ? "toggleOn" : "toggleOff");
          player.sendMessage(`${PREFIX}${key} set to ${value ? "§aON" : "§cOFF"}.`);
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
