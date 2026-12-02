// commands/mapCommand.js
import { system, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { toggleHudVisible } from "../player/playerState.js";
import { HudRenderer } from "../hud/hudRenderer.js";
import { markDirty } from "../player/playerCache.js";
import { cue } from "../utilities/feedback.js";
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
          // 2.0 fix: 1.x kept the last rendered text cached while hidden, so
          // re-showing the HUD while standing still showed nothing until
          // something changed. markDirty forces an immediate re-render.
          if (visible) markDirty(player.id);
          else HudRenderer.hide(player);
          cue(player, visible ? "toggleOn" : "toggleOff");
          player.sendMessage(visible ? `${PREFIX}HUD shown.` : `${PREFIX}HUD hidden.`);
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
