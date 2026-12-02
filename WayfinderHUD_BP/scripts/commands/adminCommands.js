// commands/adminCommands.js
// ---------------------------------------------------------------------------
// Operator-only bulk cleanup. Intended use: an operator runs this shortly
// before removing/disabling the Wayfinder HUD pack from a world, to clear
// Wayfinder's stored data for everyone who is currently online plus any
// leftover legacy scoreboard state.
//
// It CANNOT reach players who are offline when it runs - dynamic properties
// live in the world save under each player's own id, and no script can
// touch them until that player is next online. This is a hard platform
// limitation (see core/legacyCleanup.js), not something this command works
// around, and the command's response message says so explicitly rather than
// implying a full-world purge happened.
// ---------------------------------------------------------------------------

import { world, system, CommandPermissionLevel, CustomCommandStatus } from "@minecraft/server";
import { purgeOnlinePlayers } from "../core/legacyCleanup.js";
import { clearAllPlayerData } from "./resetCommand.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

export function registerAdminCommands(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      name: "wayfinder:purge",
      description: "Operator: clear Wayfinder data for all ONLINE players and remove legacy world state.",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: false
    },
    (origin) => {
      const requester = origin.initiator ?? origin.sourceEntity;
      system.run(() => {
        safeRun("command:purge", () => {
          const cleared = purgeOnlinePlayers(world.getAllPlayers(), clearAllPlayerData);
          const message = `${PREFIX}Cleared Wayfinder data for ${cleared} online player(s) and removed legacy world state. Offline players' data will remain until they rejoin - Bedrock does not allow scripts to reach players who are not connected.`;
          if (requester && typeof requester.sendMessage === "function") {
            requester.sendMessage(message);
          } else {
            world.sendMessage(message);
          }
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );
}
