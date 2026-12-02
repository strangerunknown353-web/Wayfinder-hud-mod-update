// commands/navigationCommands.js
// ---------------------------------------------------------------------------
// 2.0 Step 2 commands:
//   /wayfinder:back                           navigate to your Back point
//   /wayfinder:route [skip|cancel|info]       route menu / controls
//   /wayfinder:public [list|add|remove|goto] [name]
//   /wayfinder:share <waypoint> <player>      send one of your waypoints
//   /wayfinder:inbox                          accept / decline shared waypoints
// ---------------------------------------------------------------------------

import { system, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { getCommandPlayer, PLAYER_COMMAND_BASE } from "./shared.js";
import { getBackPoint } from "../navigation/backPoint.js";
import { setActiveTarget, resolveSelection } from "../navigation/activeTarget.js";
import { getRoute } from "../navigation/route.js";
import { getPublicWaypoints, findPublicByName, addPublicWaypoint, removePublicWaypoint } from "../navigation/publicWaypoints.js";
import { findWaypoint } from "../navigation/waypoints.js";
import { markDirty } from "../player/playerCache.js";
import { openRouteMenu, skipRouteStop, cancelRoute, openPublicWaypoints, openInbox } from "../ui/navigationUI.js";
import { shareWaypointWith } from "../ui/waypointUI.js";
import { distanceText, coordsText } from "../ui/uiFormat.js";
import { cue } from "../utilities/feedback.js";
import { PREFIX } from "../core/constants.js";
import { safeRun, warnThrottled } from "../core/logger.js";

const ROUTE_ENUM = "wayfinder:routeAction";
const PUBLIC_ENUM = "wayfinder:publicAction";

export function registerNavigationEnums(registry) {
  registry.registerEnum(ROUTE_ENUM, ["skip", "cancel", "info"]);
  registry.registerEnum(PUBLIC_ENUM, ["list", "add", "remove", "goto"]);
}

function ui(player, key, promiseFn) {
  promiseFn().catch((err) => warnThrottled(`${key}:${player.id}`, String(err)));
}

export function registerNavigationCommands(registry) {
  registry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:back", description: "Navigate back to where you were before your last teleport, portal trip or death." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() =>
        safeRun(`command:back:${player.id}`, () => {
          const back = getBackPoint(player);
          if (!back) {
            player.sendMessage(`${PREFIX}No Back point yet - it's saved automatically when you teleport, use a portal or die.`);
            return;
          }
          setActiveTarget(player, { kind: "back" });
          markDirty(player.id);
          player.sendMessage(`${PREFIX}Navigating Back (before your last ${back.reason || "move"}): §f${coordsText(back)}`);
          cue(player, "targetSet");
        })
      );
      return { status: CustomCommandStatus.Success };
    }
  );

  registry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:route",
      description: "Plan or control a multi-stop route: skip, cancel, info. No arguments opens the route menu.",
      optionalParameters: [{ name: ROUTE_ENUM, type: CustomCommandParamType.Enum, enumName: ROUTE_ENUM }]
    },
    (origin, action) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        if (!action) return ui(player, "ui:route", () => openRouteMenu(player));
        safeRun(`command:route:${player.id}`, () => {
          if (action === "skip") return skipRouteStop(player);
          if (action === "cancel") return getRoute(player) ? cancelRoute(player) : player.sendMessage(`${PREFIX}No route is active.`);
          const route = getRoute(player);
          if (!route) return player.sendMessage(`${PREFIX}No route is active - plan one with §e/wayfinder:route`);
          player.sendMessage(`${PREFIX}§6${route.name}§f - stop ${route.index + 1}/${route.stops.length}`);
          route.stops.forEach((sel, i) => {
            const r = resolveSelection(player, sel);
            player.sendMessage(`${i === route.index ? "§e➤" : i < route.index ? "§8✓" : "§7·"} ${i + 1}. ${r ? `${r.label} §7${distanceText(player, r)}` : "§8(missing)"}`);
          });
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  registry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:public",
      description: "World-wide public waypoints: list, add <name>, remove <name>, goto <name>. No arguments opens the menu.",
      optionalParameters: [
        { name: PUBLIC_ENUM, type: CustomCommandParamType.Enum, enumName: PUBLIC_ENUM },
        { name: "name", type: CustomCommandParamType.String }
      ]
    },
    (origin, action, name) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        if (!action) return ui(player, "ui:public", () => openPublicWaypoints(player));
        safeRun(`command:public:${player.id}`, () => {
          if (action === "list") {
            const all = getPublicWaypoints();
            if (all.length === 0) return player.sendMessage(`${PREFIX}No public waypoints yet.`);
            player.sendMessage(`${PREFIX}Public waypoints (${all.length}):`);
            for (const wp of all) player.sendMessage(`§e${wp.name} §7${distanceText(player, wp)} · by ${wp.owner}`);
            return;
          }
          if (!name || name.trim().length === 0) return player.sendMessage(`${PREFIX}Usage: §e/wayfinder:public ${action} <name>`);
          if (action === "add") {
            const l = player.location;
            const r = addPublicWaypoint(player, { name, x: l.x, y: l.y, z: l.z, dimension: player.dimension.id });
            player.sendMessage(r.ok ? `${PREFIX}Public waypoint "${r.waypoint.name}" created.` : `${PREFIX}${r.reason}`);
            return cue(player, r.ok ? "publicAdd" : "error");
          }
          const wp = findPublicByName(name);
          if (!wp) return player.sendMessage(`${PREFIX}No public waypoint named "${name}" - see §e/wayfinder:public list`);
          if (action === "remove") {
            const r = removePublicWaypoint(player, wp.id);
            player.sendMessage(r.ok ? `${PREFIX}Removed public waypoint "${wp.name}".` : `${PREFIX}${r.reason}`);
            return cue(player, r.ok ? "waypointRemove" : "error");
          }
          setActiveTarget(player, { kind: "public", id: wp.id });
          markDirty(player.id);
          player.sendMessage(`${PREFIX}Now navigating to public waypoint "${wp.name}".`);
          cue(player, "targetSet");
        });
      });
      return { status: CustomCommandStatus.Success };
    }
  );

  registry.registerCommand(
    {
      ...PLAYER_COMMAND_BASE,
      name: "wayfinder:share",
      description: "Send one of your waypoints to another player.",
      mandatoryParameters: [
        { name: "waypoint", type: CustomCommandParamType.String },
        { name: "player", type: CustomCommandParamType.PlayerSelector }
      ]
    },
    (origin, waypointName, targets) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() =>
        safeRun(`command:share:${player.id}`, () => {
          const wp = findWaypoint(player, waypointName);
          if (!wp) return player.sendMessage(`${PREFIX}No waypoint named "${waypointName}" - check §e/wayfinder:waypoint list`);
          const recipients = (Array.isArray(targets) ? targets : [targets]).filter((p) => p && p.id !== player.id).slice(0, 10);
          if (recipients.length === 0) return player.sendMessage(`${PREFIX}No other matching players online.`);
          for (const recipient of recipients) shareWaypointWith(player, recipient, wp);
        })
      );
      return { status: CustomCommandStatus.Success };
    }
  );

  registry.registerCommand(
    { ...PLAYER_COMMAND_BASE, name: "wayfinder:inbox", description: "Accept or decline waypoints other players shared with you." },
    (origin) => {
      const player = getCommandPlayer(origin);
      if (!player) return { status: CustomCommandStatus.Failure };
      system.run(() => ui(player, "ui:inbox", () => openInbox(player)));
      return { status: CustomCommandStatus.Success };
    }
  );
}
