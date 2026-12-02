// commands/shared.js
import { Player, CommandPermissionLevel } from "@minecraft/server";

/** Custom command handlers run in a restricted context; resolve the invoking player safely. */
export function getCommandPlayer(origin) {
  const source = origin.initiator ?? origin.sourceEntity;
  return source instanceof Player ? source : undefined;
}

export const PLAYER_COMMAND_BASE = {
  permissionLevel: CommandPermissionLevel.Any,
  cheatsRequired: false
};
