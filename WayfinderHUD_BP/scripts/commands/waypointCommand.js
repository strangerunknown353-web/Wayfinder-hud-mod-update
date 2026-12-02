// commands/waypointCommand.js
// ---------------------------------------------------------------------------
// `/wayfinder:waypoint` with no arguments opens the management UI
// (ui/waypointUI.js). With an action argument, it's the fast text-command
// path for the same underlying operations - both call the exact same
// navigation/waypoints.js functions, so there's only one implementation of
// each operation to keep correct.
// ---------------------------------------------------------------------------

import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { addWaypoint, removeWaypoint, clearWaypoints, getWaypoints, linkWaypoint, toggleFavorite, sortWaypoints, findWaypoint } from "../navigation/waypoints.js";
import { markDirty } from "../player/playerCache.js";
import { setActiveTargetWaypointById } from "../navigation/activeTarget.js";
import { describeDistance, formatDistanceLine, formatDistanceDetail } from "../utilities/distance.js";
import { getIcon } from "../utilities/symbols.js";
import { getSettings } from "../storage/settings.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { WAYPOINT_CATEGORIES, PREFIX } from "../core/constants.js";
import { safeRun, warnThrottled } from "../core/logger.js";
import { openWaypointList } from "../ui/waypointUI.js";
import { cue } from "../utilities/feedback.js";
import { exportWaypoints, importWaypoints, describeImport } from "../navigation/waypointTransfer.js";

const ACTION_ENUM = "wayfinder:waypointAction";
const CATEGORY_ENUM = "wayfinder:waypointCategory";

export function registerWaypointEnum(customCommandRegistry) {
  customCommandRegistry.registerEnum(ACTION_ENUM, ["add", "remove", "list", "clear", "goto", "info", "link", "favorite", "near", "export", "import"]);
  customCommandRegistry.registerEnum(CATEGORY_ENUM, WAYPOINT_CATEGORIES);
}

export function registerWaypointCommand(customCommandRegistry) {
  customCommandRegistry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:waypoint",
      description: "Manage your waypoints. No arguments opens the waypoint menu.",
      mandatoryParameters: [],
      optionalParameters: [
        { name: ACTION_ENUM, type: CustomCommandParamType.Enum, enumName: ACTION_ENUM },
        { name: "name", type: CustomCommandParamType.String },
        { name: CATEGORY_ENUM, type: CustomCommandParamType.Enum, enumName: CATEGORY_ENUM }
      ]
    },
    (origin, action, name, category) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };

      system.run(() => {
        if (!action) {
          openWaypointList(player).catch((err) => warnThrottled(`ui:waypoint:${player.id}`, String(err)));
          return;
        }

        safeRun(`command:waypoint:${action}:${player.id}`, () => {
          if (action === "add") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint add <name> [category]`);
              return;
            }
            const result = addWaypoint(player, name, player.location, player.dimension.id, category, system.currentTick);
            player.sendMessage(result.ok ? `${PREFIX}Waypoint "${name.trim()}" created.` : `${PREFIX}${result.reason}`);
            cue(player, result.ok ? "waypointAdd" : "error");
            return;
          }

          if (action === "remove") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint remove <name>`);
              return;
            }
            const result = removeWaypoint(player, name);
            player.sendMessage(result.ok ? `${PREFIX}Waypoint "${name.trim()}" removed.` : `${PREFIX}${result.reason}`);
            cue(player, result.ok ? "waypointRemove" : "error");
            return;
          }

          if (action === "list") {
            const entries = getWaypoints(player);
            if (entries.length === 0) {
              player.sendMessage(`${PREFIX}You have no waypoints - add one with §e/wayfinder:waypoint add <name>`);
              return;
            }
            const settings = getSettings(player);
            player.sendMessage(`${PREFIX}Your waypoints (${entries.length}):`);
            for (const wp of sortWaypoints(entries, settings.waypointSort, player)) {
              const line = formatDistanceLine(`${wp.favorite ? "★ " : ""}${wp.name} §7[${wp.category}]`, getIcon("waypoint", settings.symbolStyle), "§e", describeDistance(player, wp));
              player.sendMessage(line ?? `§e${wp.name}`);
            }
            return;
          }

          if (action === "clear") {
            clearWaypoints(player);
            player.sendMessage(`${PREFIX}All waypoints cleared.`);
            return;
          }

          if (action === "goto") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint goto <name>`);
              return;
            }
            const waypoint = getWaypoints(player).find((wp) => wp.name.toLowerCase() === name.trim().toLowerCase());
            if (!waypoint) {
              player.sendMessage(`${PREFIX}No waypoint named "${name}" - check §e/wayfinder:waypoint list`);
              return;
            }
            setActiveTargetWaypointById(player, waypoint.id);
            markDirty(player.id);
            player.sendMessage(`${PREFIX}"${waypoint.name}" is now your active waypoint.`);
            cue(player, "targetSet");
            return;
          }

          if (action === "info") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint info <name>`);
              return;
            }
            const waypoint = getWaypoints(player).find((wp) => wp.name.toLowerCase() === name.trim().toLowerCase());
            if (!waypoint) {
              player.sendMessage(`${PREFIX}No waypoint named "${name}" - check §e/wayfinder:waypoint list`);
              return;
            }
            const settings = getSettings(player);
            const description = describeDistance(player, waypoint);
            for (const line of formatDistanceDetail(waypoint.name, getIcon("waypoint", settings.symbolStyle), "§e", description, waypoint)) {
              player.sendMessage(line);
            }
            player.sendMessage(`§7Category: §f${waypoint.category}`);
            if (waypoint.link) {
              player.sendMessage(`§7Linked: §fX: ${Math.floor(waypoint.link.x)}  Z: ${Math.floor(waypoint.link.z)}  (${getDimensionLabel(waypoint.link.dimension)})`);
            }
            return;
          }

          // 2.0 Step 5: text backup / transfer
          if (action === "export") {
            if (getWaypoints(player).length === 0) {
              player.sendMessage(`${PREFIX}You have no waypoints to export.`);
              return;
            }
            player.sendMessage(`${PREFIX}Your waypoint code (copy it; import with §e/wayfinder:waypoint import "<code>"§f):`);
            player.sendMessage(exportWaypoints(player));
            return;
          }
          if (action === "import") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint import "<code>"§f - or use Export / Import in the waypoint menu.`);
              return;
            }
            const r = importWaypoints(player, name);
            player.sendMessage(`${PREFIX}${describeImport(r)}`);
            cue(player, r.added > 0 ? "waypointAdd" : "error");
            return;
          }

          if (action === "favorite") {
            const wp = name ? findWaypoint(player, name) : undefined;
            if (!wp) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint favorite <name>`);
              return;
            }
            const r = toggleFavorite(player, wp.id);
            if (r.ok) {
              player.sendMessage(`${PREFIX}"${wp.name}" ${r.waypoint.favorite ? "§6★ added to" : "removed from"}§f favourites.`);
              cue(player, "favorite");
            }
            return;
          }

          if (action === "near") {
            const sorted = sortWaypoints(getWaypoints(player), "nearest", player).filter((wp) => wp.dimension === player.dimension.id).slice(0, 5);
            if (sorted.length === 0) {
              player.sendMessage(`${PREFIX}No waypoints in this dimension.`);
              return;
            }
            const settings = getSettings(player);
            player.sendMessage(`${PREFIX}Nearest waypoints:`);
            for (const wp of sorted) player.sendMessage(formatDistanceLine(wp.name, getIcon("waypoint", settings.symbolStyle), "§e", describeDistance(player, wp)));
            return;
          }

          if (action === "link") {
            if (!name) {
              player.sendMessage(`${PREFIX}Usage: §e/wayfinder:waypoint link <name>§f - stand on the OTHER side (e.g. in the Nether for an Overworld portal) and run this.`);
              return;
            }
            const result = linkWaypoint(player, name, player.location, player.dimension.id);
            player.sendMessage(result.ok ? `${PREFIX}Linked "${name.trim()}" to this location.` : `${PREFIX}${result.reason}`);
          }
        });
      });

      return { status: CustomCommandStatus.Success };
    }
  );
}
