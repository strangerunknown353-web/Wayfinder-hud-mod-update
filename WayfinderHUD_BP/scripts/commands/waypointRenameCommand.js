// commands/waypointRenameCommand.js
// ---------------------------------------------------------------------------
// Separate command rather than folded into /wayfinder:waypoint's action
// enum: rename needs two distinct name-shaped arguments (old, new), which
// doesn't fit that command's single optional "name" parameter without
// overloading its meaning. A dedicated command with two mandatory String
// parameters is simpler and unambiguous.
// ---------------------------------------------------------------------------

import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { renameWaypoint } from "../navigation/waypoints.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

export function registerWaypointRenameCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:waypointrename",
      description: "Rename one of your waypoints.",
      mandatoryParameters: [
        { name: "oldName", type: CustomCommandParamType.String },
        { name: "newName", type: CustomCommandParamType.String }
      ]
    },
    (origin, oldName, newName) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        safeRun(`command:waypointrename:${player.id}`, () => {
          const result = renameWaypoint(player, oldName, newName);
          player.sendMessage(result.ok ? `${PREFIX}Waypoint "${oldName}" renamed to "${newName.trim()}".` : `${PREFIX}${result.reason}`);
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
