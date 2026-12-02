// commands/mapCommand.js
import { system, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { toggleHudVisible } from "../player/playerState.js";
import { HudRenderer } from "../hud/hudRenderer.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

export function registerMapCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:map", description: "Show or hide your own Wayfinder HUD." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        safeRun(`command:map:${player.id}`, () => {
          const visible = toggleHudVisible(player);
          if (!visible) HudRenderer.hide(player);
          player.sendMessage(visible ? `${PREFIX}HUD shown.` : `${PREFIX}HUD hidden.`);
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
