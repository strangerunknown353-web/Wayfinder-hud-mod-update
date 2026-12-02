// commands/styleCommand.js
// ---------------------------------------------------------------------------
// A single command for the three small enum-valued display preferences.
// Both the "which setting" and "which value" arguments are registered
// against ONE shared value enum (so the command only needs two Enum
// parameters total instead of three separate commands); the handler
// validates that the chosen value actually belongs to the chosen setting
// and replies with a clear error rather than silently accepting a
// nonsensical combination like "compass full".
// ---------------------------------------------------------------------------

import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { setStyleSetting } from "../storage/settings.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

const SETTING_ENUM = "wayfinder:styleSetting";
const VALUE_ENUM = "wayfinder:styleValue";

const VALID_VALUES = {
  coordinates: ["compact", "full"],
  compass: ["arrow", "strip", "ribbon"],
  symbols: ["icons", "text"],
  density: ["compact", "normal", "detailed"],
  updateprofile: ["performance", "balanced", "responsive"],
  time: ["24h", "12h"],
  position: ["actionbar", "top_left", "top_right", "middle_left", "middle_right"],
  theme: ["classic", "ocean", "nether", "ender", "contrast", "mono"],
  status: ["numbers", "bars"],
  sounds: ["wayfinder", "vanilla"]
};

const SETTING_KEY_MAP = {
  coordinates: "coordinatesFormat",
  compass: "compassStyle",
  symbols: "symbolStyle",
  density: "density",
  updateprofile: "updateProfile",
  time: "timeFormat",
  position: "hudPosition",
  theme: "theme",
  status: "statusStyle",
  sounds: "soundSet"
};

export function registerStyleEnums(customCommandRegistry) {
  customCommandRegistry.registerEnum(SETTING_ENUM, Object.keys(VALID_VALUES));
  customCommandRegistry.registerEnum(VALUE_ENUM, [
    "compact",
    "full",
    "arrow",
    "strip",
    "icons",
    "text",
    "normal",
    "detailed",
    "performance",
    "balanced",
    "responsive",
    "24h",
    "12h",
    "ribbon",
    "actionbar",
    "top_left",
    "top_right",
    "middle_left",
    "middle_right",
    "classic",
    "ocean",
    "nether",
    "ender",
    "contrast",
    "mono",
    "numbers",
    "bars",
    "wayfinder",
    "vanilla"
  ]);
}

export function registerStyleCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:style",
      description: "Set a display style: coordinates, compass, symbols, density, updateprofile, time, position, theme, status, sounds.",
      mandatoryParameters: [
        { name: SETTING_ENUM, type: CustomCommandParamType.Enum, enumName: SETTING_ENUM },
        { name: VALUE_ENUM, type: CustomCommandParamType.Enum, enumName: VALUE_ENUM }
      ]
    },
    (origin, setting, value) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        safeRun(`command:style:${player.id}`, () => {
          const allowed = VALID_VALUES[setting];
          if (!allowed.includes(value)) {
            player.sendMessage(`${PREFIX}"${value}" isn't valid for ${setting}. Options: ${allowed.join(", ")}`);
            return;
          }
          setStyleSetting(player, SETTING_KEY_MAP[setting], value);
          player.sendMessage(`${PREFIX}${setting} style set to "${value}".`);
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
