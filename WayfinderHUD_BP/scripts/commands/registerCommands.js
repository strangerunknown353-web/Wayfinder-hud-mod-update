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

export function registerAllCommands(customCommandRegistry) {
  // Enums first - every command below that uses an Enum parameter depends on
  // its enum already existing in the registry.
  registerWaypointEnum(customCommandRegistry);
  registerTargetEnum(customCommandRegistry);
  registerSettingsEnum(customCommandRegistry);
  registerStyleEnums(customCommandRegistry);
  registerDeathEnum(customCommandRegistry);
  registerPresetEnum(customCommandRegistry);
  registerNavigationEnums(customCommandRegistry);

  registerMapCommand(customCommandRegistry);
  registerHomeCommands(customCommandRegistry);
  registerDeathCommands(customCommandRegistry);
  registerResetCommand(customCommandRegistry);
  registerAdminCommands(customCommandRegistry);
  registerWaypointCommand(customCommandRegistry);
  registerWaypointRenameCommand(customCommandRegistry);
  registerTargetCommand(customCommandRegistry);
  registerSettingsCommand(customCommandRegistry);
  registerStyleCommand(customCommandRegistry);
  registerPresetCommand(customCommandRegistry);
  registerRadarDistanceCommand(customCommandRegistry);
  registerMenuCommands(customCommandRegistry);
  registerNavigationCommands(customCommandRegistry);
}
