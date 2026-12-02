// commands/targetCommand.js
import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { setActiveTargetHome, setActiveTargetWaypointById, setActiveTargetDeath, clearActiveTarget, resolveActiveTarget } from "../navigation/activeTarget.js";
import { findWaypoint } from "../navigation/waypoints.js";
import { setActiveTarget, getSpawnPoint } from "../navigation/activeTarget.js";
import { getBackPoint } from "../navigation/backPoint.js";
import { breadcrumbCount } from "../navigation/breadcrumbs.js";
import { findPublicByName } from "../navigation/publicWaypoints.js";
import { markDirty } from "../player/playerCache.js";
import { getHome } from "../navigation/homeWaypoint.js";
import { getDeathHistory } from "../navigation/deathHistory.js";
import { describeDistance, formatDistanceDetail } from "../utilities/distance.js";
import { getIcon } from "../utilities/symbols.js";
import { getSettings } from "../storage/settings.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";
import { cue } from "../utilities/feedback.js";

const ENUM_NAME = "wayfinder:targetKind";

export function registerTargetEnum(customCommandRegistry) {
  customCommandRegistry.registerEnum(ENUM_NAME, ["home", "waypoint", "death", "clear", "back", "spawn", "retrace", "public"]);
}

export function registerTargetCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:target",
      description: "View or set your navigation target: home, waypoint <name>, death, back, spawn, retrace, public <name>, clear.",
      mandatoryParameters: [],
      optionalParameters: [
        { name: ENUM_NAME, type: CustomCommandParamType.Enum, enumName: ENUM_NAME },
        { name: "name", type: CustomCommandParamType.String }
      ]
    },
    (origin, kind, name) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        safeRun(`command:target:${kind ?? "info"}:${player.id}`, () => {
          if (!kind) {
            const target = resolveActiveTarget(player);
            if (!target) {
              player.sendMessage(`${PREFIX}No active target set. Try §e/wayfinder:target home§f or §e/wayfinder:target waypoint <name>`);
              return;
            }
            const settings = getSettings(player);
            const description = describeDistance(player, target);
            for (const line of formatDistanceDetail(target.label, getIcon("target", settings.symbolStyle), "§e", description, target)) {
              player.sendMessage(line);
            }
            return;
          }

          if (kind === "home") {
            if (!getHome(player)) {
              player.sendMessage(`${PREFIX}You don't have a Home set yet - use §e/wayfinder:sethome§f first.`);
              return;
            }
            setActiveTargetHome(player);
            player.sendMessage(`${PREFIX}Active target set to Home.`);
            cue(player, "targetSet");
            return;
          }

          if (kind === "death") {
            if (getDeathHistory(player).length === 0) {
              player.sendMessage(`${PREFIX}You have no recorded deaths.`);
              return;
            }
            setActiveTargetDeath(player);
            player.sendMessage(`${PREFIX}Active target set to your last death. This automatically tracks your MOST RECENT death if you die again.`);
            cue(player, "targetSet");
            return;
          }

          // 2.0 Step 2 kinds
          const simple = {
            back: [() => getBackPoint(player), "No Back point yet - it's saved when you teleport, use a portal or die.", "your Back point"],
            spawn: [() => getSpawnPoint(player), "No bed/spawn point found.", "your spawn point"],
            retrace: [() => breadcrumbCount(player.id) > 1, "No breadcrumb trail yet this session - walk around first.", "your breadcrumb trail"]
          };
          if (simple[kind]) {
            const [check, missing, label] = simple[kind];
            if (!check()) {
              player.sendMessage(`${PREFIX}${missing}`);
              return;
            }
            setActiveTarget(player, { kind });
            markDirty(player.id);
            player.sendMessage(`${PREFIX}Now navigating to ${label}.`);
            cue(player, "targetSet");
            return;
          }
          if (kind === "public") {
            const wp = name ? findPublicByName(name) : undefined;
            if (!wp) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:target public <name>§f - see §e/wayfinder:public list`);
              return;
            }
            setActiveTarget(player, { kind: "public", id: wp.id });
            markDirty(player.id);
            player.sendMessage(`${PREFIX}Now navigating to public waypoint "${wp.name}".`);
            cue(player, "targetSet");
            return;
          }

          if (kind === "waypoint") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:target waypoint <name>`);
              return;
            }
            const waypoint = findWaypoint(player, name);
            if (!waypoint) {
              player.sendMessage(`${PREFIX}No waypoint named "${name}" - check §e/wayfinder:waypoint list`);
              return;
            }
            setActiveTargetWaypointById(player, waypoint.id);
            player.sendMessage(`${PREFIX}Active target set to "${waypoint.name}".`);
            cue(player, "targetSet");
            return;
          }

          clearActiveTarget(player);
          player.sendMessage(`${PREFIX}Active target cleared.`);
          cue(player, "targetClear");
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
