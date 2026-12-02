// commands/registerCommands.js
// ---------------------------------------------------------------------------
// Custom commands MUST be registered synchronously inside the
// system.beforeEvents.startup callback (Bedrock's Custom Commands API
// requirement) - they cannot be registered later, and that callback runs in
// early-execution mode where most world state is unavailable. This file is
// the single place that wires every command module (and every enum they
// depend on) into that event, so main.js doesn't need to know the
// individual command modules exist.
//
// Enums must be registered before any command that references them.
// ---------------------------------------------------------------------------

import { registerMapCommand } from "./mapCommand.js";
import { registerHomeCommands } from "./homeCommands.js";
import { registerDeathEnum, registerDeathCommands } from "./deathCommands.js";
import { registerResetCommand } from "./resetCommand.js";
import { registerAdminCommands } from "./adminCommands.js";
import { registerWaypointEnum, registerWaypointCommand } from "./waypointCommand.js";
import { registerWaypointRenameCommand } from "./waypointRenameCommand.js";
import { registerTargetEnum, registerTargetCommand } from "./targetCommand.js";
import { registerSettingsEnum, registerSettingsCommand } from "./settingsCommand.js";
import { registerStyleEnums, registerStyleCommand } from "./styleCommand.js";
import { registerPresetEnum, registerPresetCommand } from "./presetCommand.js";
import { registerRadarDistanceCommand } from "./radarDistanceCommand.js";
import { registerMenuCommands } from "./menuCommand.js";
import { registerNavigationEnums, registerNavigationCommands } from "./navigationCommands.js";

/**
 * 2.0.1: every enum/command registration is isolated. In 2.0.0 one
 * registration error (an enum parameter rejected by a newer game version)
 * threw out of this function and silently skipped every command registered
 * after it - and the item components registered after that.
 */
function safeRegister(label, fn) {
  try {
    fn();
  } catch (err) {
    console.warn(`[Wayfinder] Could not register ${label}: ${err && err.message ? err.message : err}`);
  }
}

export function registerAllCommands(customCommandRegistry) {
  safeRegister("registerWaypointEnum", () => registerWaypointEnum(customCommandRegistry));
  safeRegister("registerTargetEnum", () => registerTargetEnum(customCommandRegistry));
  safeRegister("registerSettingsEnum", () => registerSettingsEnum(customCommandRegistry));
  safeRegister("registerStyleEnums", () => registerStyleEnums(customCommandRegistry));
  safeRegister("registerDeathEnum", () => registerDeathEnum(customCommandRegistry));
  safeRegister("registerPresetEnum", () => registerPresetEnum(customCommandRegistry));
  safeRegister("registerNavigationEnums", () => registerNavigationEnums(customCommandRegistry));
  safeRegister("registerMapCommand", () => registerMapCommand(customCommandRegistry));
  safeRegister("registerHomeCommands", () => registerHomeCommands(customCommandRegistry));
  safeRegister("registerDeathCommands", () => registerDeathCommands(customCommandRegistry));
  safeRegister("registerResetCommand", () => registerResetCommand(customCommandRegistry));
  safeRegister("registerAdminCommands", () => registerAdminCommands(customCommandRegistry));
  safeRegister("registerWaypointCommand", () => registerWaypointCommand(customCommandRegistry));
  safeRegister("registerWaypointRenameCommand", () => registerWaypointRenameCommand(customCommandRegistry));
  safeRegister("registerTargetCommand", () => registerTargetCommand(customCommandRegistry));
  safeRegister("registerSettingsCommand", () => registerSettingsCommand(customCommandRegistry));
  safeRegister("registerStyleCommand", () => registerStyleCommand(customCommandRegistry));
  safeRegister("registerPresetCommand", () => registerPresetCommand(customCommandRegistry));
  safeRegister("registerRadarDistanceCommand", () => registerRadarDistanceCommand(customCommandRegistry));
  safeRegister("registerMenuCommands", () => registerMenuCommands(customCommandRegistry));
  safeRegister("registerNavigationCommands", () => registerNavigationCommands(customCommandRegistry));
}
