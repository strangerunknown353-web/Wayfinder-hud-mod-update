// ui/waypointUI.js
// ---------------------------------------------------------------------------
// A full waypoint management menu built on @minecraft/server-ui
// (ActionFormData / ModalFormData / MessageFormData) - all three are stable,
// documented form types confirmed against current official documentation.
// This is a genuinely alternative, additional entry point alongside the
// text commands in commands/waypointCommand.js; every action available here
// calls the exact same navigation/waypoints.js functions the text commands
// use, so there is only ever one implementation of "add/rename/delete a
// waypoint" to keep correct.
//
// Every form.show() goes through ui/formHelpers.js#safeShowForm, which
// treats a player disconnecting mid-form, a thrown engine error, or a
// plain Cancel/Esc press all the same way: stop and return quietly, never
// crash. Screens link to each other by returning to openWaypointList/
// openWaypointDetail rather than duplicating layout code.
// ---------------------------------------------------------------------------

import { ActionFormData, ModalFormData, MessageFormData } from "@minecraft/server-ui";
import { system } from "@minecraft/server";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import {
  getWaypoints,
  findWaypointById,
  addWaypoint,
  removeWaypointById,
  renameWaypoint,
  linkWaypoint,
  clearWaypoints
} from "../navigation/waypoints.js";
import { setActiveTargetWaypointById } from "../navigation/activeTarget.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { WAYPOINT_CATEGORIES, DEFAULT_WAYPOINT_CATEGORY, MAX_WAYPOINTS, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";
import { cue } from "../utilities/feedback.js";

function categoryLabel(category) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

export async function openWaypointList(player) {
  const entries = getWaypoints(player);

  const form = new ActionFormData()
    .title("Wayfinder Waypoints")
    .body(entries.length > 0 ? `You have ${entries.length}/${MAX_WAYPOINTS} waypoints.` : "You don't have any waypoints yet.");

  for (const wp of entries) {
    form.button(`${wp.name}\n§7${categoryLabel(wp.category)} · ${getDimensionLabel(wp.dimension)}`);
  }
  const createIndex = entries.length;
  form.button("§a+ New Waypoint");
  const clearIndex = entries.length + 1;
  if (entries.length > 0) form.button("§cClear All");

  const response = await safeShowForm(`ui:waypointList:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  if (response.selection === createIndex) {
    await openCreateWaypoint(player);
    return;
  }
  if (entries.length > 0 && response.selection === clearIndex) {
    await openConfirmClearAll(player);
    return;
  }
  const selected = entries[response.selection];
  if (selected) await openWaypointDetail(player, selected.id);
}

export async function openWaypointDetail(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) {
    player.sendMessage(`${PREFIX}That waypoint no longer exists.`);
    return;
  }

  const bodyLines = [
    `§7X: §f${Math.floor(wp.x)}  §7Y: §f${Math.floor(wp.y)}  §7Z: §f${Math.floor(wp.z)}`,
    `§7Dimension: §f${getDimensionLabel(wp.dimension)}`,
    `§7Category: §f${categoryLabel(wp.category)}`
  ];
  if (wp.link) {
    bodyLines.push(`§7Linked: §fX: ${Math.floor(wp.link.x)}  Z: ${Math.floor(wp.link.z)}  (${getDimensionLabel(wp.link.dimension)})`);
  }

  const form = new ActionFormData().title(wp.name).body(bodyLines.join("\n"));
  form.button("§aNavigate Here");
  form.button("Rename");
  const showLink = wp.category === "portal" && !wp.link;
  if (showLink) form.button("Link Other Side Here");
  form.button("§cDelete");
  form.button("« Back");

  const response = await safeShowForm(`ui:waypointDetail:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  const buttons = ["navigate", "rename", ...(showLink ? ["link"] : []), "delete", "back"];
  const action = buttons[response.selection];

  if (action === "navigate") {
    setActiveTargetWaypointById(player, wp.id);
    player.sendMessage(`${PREFIX}Active target set to "${wp.name}".`);
    cue(player, "targetSet");
    return;
  }
  if (action === "rename") {
    await openRenameWaypoint(player, wp.id);
    return;
  }
  if (action === "link") {
    const result = linkWaypoint(player, wp.name, player.location, player.dimension.id);
    player.sendMessage(result.ok ? `${PREFIX}Linked "${wp.name}" to this location.` : `${PREFIX}${result.reason}`);
    return;
  }
  if (action === "delete") {
    await openConfirmDelete(player, wp.id);
    return;
  }
  await openWaypointList(player);
}

export async function openCreateWaypoint(player) {
  const form = new ModalFormData()
    .title("New Waypoint")
    .textField("Name", "e.g. Village", { defaultValue: "" })
    .dropdown("Category", WAYPOINT_CATEGORIES.map(categoryLabel), { defaultValueIndex: WAYPOINT_CATEGORIES.indexOf(DEFAULT_WAYPOINT_CATEGORY) });

  const response = await safeShowForm(`ui:createWaypoint:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  const [name, categoryIndex] = response.formValues;
  const category = WAYPOINT_CATEGORIES[categoryIndex] ?? DEFAULT_WAYPOINT_CATEGORY;

  if (typeof name !== "string" || name.trim().length === 0) {
    player.sendMessage(`${PREFIX}Waypoint name can't be empty.`);
    return;
  }

  safeRun(`ui:createWaypoint:save:${player.id}`, () => {
    const result = addWaypoint(player, name, player.location, player.dimension.id, category, system.currentTick);
    player.sendMessage(result.ok ? `${PREFIX}Waypoint "${name.trim()}" created.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "waypointAdd" : "error");
  });
}

export async function openRenameWaypoint(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) {
    player.sendMessage(`${PREFIX}That waypoint no longer exists.`);
    return;
  }

  const form = new ModalFormData().title(`Rename "${wp.name}"`).textField("New name", wp.name, { defaultValue: wp.name });
  const response = await safeShowForm(`ui:renameWaypoint:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  const [newName] = response.formValues;
  if (typeof newName !== "string" || newName.trim().length === 0) {
    player.sendMessage(`${PREFIX}Waypoint name can't be empty.`);
    return;
  }

  safeRun(`ui:renameWaypoint:save:${player.id}`, () => {
    const result = renameWaypoint(player, wp.name, newName);
    player.sendMessage(result.ok ? `${PREFIX}Waypoint renamed to "${newName.trim()}".` : `${PREFIX}${result.reason}`);
  });
}

export async function openConfirmDelete(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) {
    player.sendMessage(`${PREFIX}That waypoint no longer exists.`);
    return;
  }

  const form = new MessageFormData().title("Delete Waypoint").body(`Delete "${wp.name}"? This can't be undone.`).button1("Cancel").button2("Delete");
  const response = await safeShowForm(`ui:confirmDelete:${player.id}`, () => form.show(player));
  if (wasCancelled(response) || response.selection !== 1) return;

  safeRun(`ui:confirmDelete:save:${player.id}`, () => {
    const result = removeWaypointById(player, wp.id);
    player.sendMessage(result.ok ? `${PREFIX}Waypoint "${wp.name}" removed.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "waypointRemove" : "error");
  });
}

export async function openConfirmClearAll(player) {
  const form = new MessageFormData()
    .title("Clear All Waypoints")
    .body("Remove ALL of your waypoints? This can't be undone.")
    .button1("Cancel")
    .button2("Clear All");
  const response = await safeShowForm(`ui:confirmClearAll:${player.id}`, () => form.show(player));
  if (wasCancelled(response) || response.selection !== 1) return;

  safeRun(`ui:confirmClearAll:save:${player.id}`, () => {
    clearWaypoints(player);
    player.sendMessage(`${PREFIX}All waypoints cleared.`);
  });
}
