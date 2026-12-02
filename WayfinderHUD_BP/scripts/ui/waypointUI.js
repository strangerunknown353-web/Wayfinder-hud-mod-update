// ui/waypointUI.js
// ---------------------------------------------------------------------------
// Waypoint manager. 2.0 Step 2 rewrite:
//   List   - favourites first, sortable (nearest/name/newest/category),
//            search by name/note, filter by category, colour + icon labels
//            with live distance.
//   Detail - Navigate, Edit (name, category, colour, icon, note, favourite,
//            exact coordinates), Favourite, Share with a player, Publish as
//            public waypoint, Link other side (portals), Delete.
//   Create - name, category, colour, icon, note, favourite.
// ---------------------------------------------------------------------------

import { ActionFormData, ModalFormData, MessageFormData } from "@minecraft/server-ui";
import { system, world } from "@minecraft/server";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import {
  getWaypoints,
  findWaypointById,
  addWaypoint,
  removeWaypointById,
  updateWaypoint,
  toggleFavorite,
  linkWaypoint,
  clearWaypoints,
  sortWaypoints
} from "../navigation/waypoints.js";
import { setActiveTargetWaypointById } from "../navigation/activeTarget.js";
import { addPublicWaypoint } from "../navigation/publicWaypoints.js";
import { sendShare, getInbox } from "../navigation/sharing.js";
import { getSettings, applySettingsPatch } from "../storage/settings.js";
import { markDirty } from "../player/playerCache.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { cue } from "../utilities/feedback.js";
import { getMaxWaypoints, getConfig } from "../storage/worldConfig.js";
import { exportWaypoints, importWaypoints, describeImport } from "../navigation/waypointTransfer.js";
import { showToast } from "../hud/toast.js";
import { waypointLabel, distanceText, coordsText, titleCase, COLOR_KEYS, ICON_KEYS, colorOptions, iconOptions } from "./uiFormat.js";
import { WAYPOINT_CATEGORIES, DEFAULT_WAYPOINT_CATEGORY, MAX_WAYPOINT_NAME_LENGTH, WAYPOINT_SORTS, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

const DIMENSIONS = ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"];

/**
 * @param {{search?:string, category?:string}} filter
 */
export async function openWaypointList(player, filter = {}) {
  const settings = getSettings(player);
  const all = getWaypoints(player);
  const search = (filter.search ?? "").trim().toLowerCase();
  const entries = sortWaypoints(
    all.filter(
      (wp) =>
        (!filter.category || wp.category === filter.category) &&
        (!search || wp.name.toLowerCase().includes(search) || (wp.note ?? "").toLowerCase().includes(search))
    ),
    settings.waypointSort,
    player
  );

  const filterText = [filter.category ? titleCase(filter.category) : null, search ? `"${filter.search}"` : null].filter(Boolean).join(", ");
  const form = new ActionFormData()
    .title("Wayfinder Waypoints")
    .body(
      `${all.length}/${getMaxWaypoints()} waypoints · sorted by §e${settings.waypointSort}§r` +
        (filterText ? `\nShowing ${entries.length} matching ${filterText}` : "") +
        (all.length === 0 ? "\n\nYou don't have any waypoints yet." : "")
    );

  const actions = [];
  const add = (label, icon, fn) => {
    form.button(label, icon);
    actions.push(fn);
  };
  add("§2+ New Waypoint Here", "textures/items/map_empty", () => openCreateWaypoint(player));
  if (all.length > 0) {
    add(`Search / Filter${filterText ? "\n§8active: " + filterText : ""}`, "textures/items/spyglass", () => openSearch(player, filter));
    add(`Sort: ${titleCase(settings.waypointSort)}\n§8tap to change`, "textures/items/hopper", () => {
      const next = WAYPOINT_SORTS[(WAYPOINT_SORTS.indexOf(settings.waypointSort) + 1) % WAYPOINT_SORTS.length];
      applySettingsPatch(player, { waypointSort: next });
      return openWaypointList(player, filter);
    });
  }
  for (const wp of entries) {
    add(`${waypointLabel(wp)}\n§8${titleCase(wp.category)} · ${distanceText(player, wp)}`, undefined, () => openWaypointDetail(player, wp.id));
  }
  if (filterText) add("§7Clear Filter", undefined, () => openWaypointList(player));
  add("Export / Import\n§8Back up or move waypoints", "textures/items/paper", () => openTransfer(player));
  if (all.length > 0) add("§cClear All", "textures/blocks/barrier", () => openConfirmClearAll(player));

  const response = await safeShowForm(`ui:waypointList:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const fn = actions[response.selection];
  if (fn) await fn();
}

async function openSearch(player, filter) {
  const categories = ["Any", ...WAYPOINT_CATEGORIES.map(titleCase)];
  const form = new ModalFormData()
    .title("Search Waypoints")
    .textField("Name or note contains", "e.g. village", { defaultValue: filter.search ?? "" })
    .dropdown("Category", categories, { defaultValueIndex: filter.category ? WAYPOINT_CATEGORIES.indexOf(filter.category) + 1 : 0 });
  const response = await safeShowForm(`ui:waypointSearch:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return openWaypointList(player, filter);
  const [search, categoryIndex] = response.formValues;
  await openWaypointList(player, { search: typeof search === "string" ? search : "", category: categoryIndex > 0 ? WAYPOINT_CATEGORIES[categoryIndex - 1] : undefined });
}

export async function openWaypointDetail(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) {
    player.sendMessage(`${PREFIX}That waypoint no longer exists.`);
    return;
  }

  const body = [
    `§7Position: §f${coordsText(wp)}`,
    `§7Distance: §f${distanceText(player, wp)}`,
    `§7Category: §f${titleCase(wp.category)}   §7Visits: §f${wp.visits ?? 0}`
  ];
  if (wp.note) body.push(`§7Note: §f${wp.note}`);
  if (wp.link) body.push(`§7Other side: §f${coordsText(wp.link)}`);

  const form = new ActionFormData().title(waypointLabel(wp)).body(body.join("\n"));
  const actions = [];
  const add = (label, icon, fn) => {
    form.button(label, icon);
    actions.push(fn);
  };
  add("§2Navigate Here", "textures/items/compass_item", () => {
    setActiveTargetWaypointById(player, wp.id);
    markDirty(player.id);
    player.sendMessage(`${PREFIX}Active target set to "${wp.name}".`);
    cue(player, "targetSet");
  });
  add("Edit", "textures/items/book_writable", () => openEditWaypoint(player, wp.id));
  add(wp.favorite ? "Unfavourite" : "§6★ Favourite", "textures/items/nether_star", () => {
    const r = toggleFavorite(player, wp.id);
    if (r.ok) cue(player, "favorite");
    return openWaypointDetail(player, wp.id);
  });
  if (getConfig().allowSharing) add("Share with a Player", "textures/items/paper", () => openShareWaypoint(player, wp.id));
  if (getConfig().allowPublic) add("Publish as Public Waypoint", "textures/items/map_filled", () => openPublishWaypoint(player, wp.id));
  if (wp.category === "portal" || wp.link) {
    add(wp.link ? "Re-link Other Side Here" : "Link Other Side Here", "textures/blocks/portal", () => {
      const result = linkWaypoint(player, wp.name, player.location, player.dimension.id);
      player.sendMessage(result.ok ? `${PREFIX}Linked "${wp.name}" to this location.` : `${PREFIX}${result.reason}`);
      cue(player, result.ok ? "portalSaved" : "error");
    });
  }
  add("§cDelete", "textures/blocks/barrier", () => openConfirmDelete(player, wp.id));
  add("« Back", undefined, () => openWaypointList(player));

  const response = await safeShowForm(`ui:waypointDetail:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const fn = actions[response.selection];
  if (fn) await fn();
}

export async function openCreateWaypoint(player) {
  if (getWaypoints(player).length >= getMaxWaypoints()) {
    player.sendMessage(`${PREFIX}You've reached the limit of ${getMaxWaypoints()} waypoints. Delete one first.`);
    cue(player, "error");
    return;
  }
  const loc = player.location;
  const form = new ModalFormData()
    .title("New Waypoint")
    .textField(`Name (max ${MAX_WAYPOINT_NAME_LENGTH})\n§7at ${Math.floor(loc.x)}, ${Math.floor(loc.y)}, ${Math.floor(loc.z)}`, "e.g. Village", { defaultValue: "" })
    .dropdown("Category", WAYPOINT_CATEGORIES.map(titleCase), { defaultValueIndex: WAYPOINT_CATEGORIES.indexOf(DEFAULT_WAYPOINT_CATEGORY) })
    .dropdown("Colour", ["Category default", ...colorOptions()], { defaultValueIndex: 0 })
    .dropdown("Icon", ["Category default", ...iconOptions()], { defaultValueIndex: 0 })
    .textField("Note (optional)", "e.g. has a blacksmith", { defaultValue: "" })
    .toggle("§6★ Favourite", { defaultValue: false })
    .toggle("Navigate here now", { defaultValue: false });

  const response = await safeShowForm(`ui:createWaypoint:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  const [name, categoryIndex, colorIndex, iconIndex, note, favorite, navigate] = response.formValues;
  const category = WAYPOINT_CATEGORIES[categoryIndex] ?? DEFAULT_WAYPOINT_CATEGORY;
  if (typeof name !== "string" || name.trim().length === 0) {
    player.sendMessage(`${PREFIX}Waypoint name can't be empty.`);
    cue(player, "error");
    return;
  }

  safeRun(`ui:createWaypoint:save:${player.id}`, () => {
    const result = addWaypoint(player, name, loc, player.dimension.id, category, system.currentTick, {
      color: colorIndex > 0 ? COLOR_KEYS[colorIndex - 1] : undefined,
      icon: iconIndex > 0 ? ICON_KEYS[iconIndex - 1] : undefined,
      note: typeof note === "string" ? note : "",
      favorite
    });
    player.sendMessage(result.ok ? `${PREFIX}Waypoint "${name.trim()}" created.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "waypointAdd" : "error");
    if (result.ok && navigate) {
      setActiveTargetWaypointById(player, result.waypoint.id);
      markDirty(player.id);
    }
  });
}

export async function openEditWaypoint(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) {
    player.sendMessage(`${PREFIX}That waypoint no longer exists.`);
    return;
  }
  const form = new ModalFormData()
    .title(`Edit "${wp.name}"`)
    .textField("Name", wp.name, { defaultValue: wp.name })
    .dropdown("Category", WAYPOINT_CATEGORIES.map(titleCase), { defaultValueIndex: Math.max(0, WAYPOINT_CATEGORIES.indexOf(wp.category)) })
    .dropdown("Colour", colorOptions(), { defaultValueIndex: Math.max(0, COLOR_KEYS.indexOf(wp.color)) })
    .dropdown("Icon", iconOptions(), { defaultValueIndex: Math.max(0, ICON_KEYS.indexOf(wp.icon)) })
    .textField("Note", "optional", { defaultValue: wp.note ?? "" })
    .toggle("§6★ Favourite", { defaultValue: !!wp.favorite })
    .textField("X", "number", { defaultValue: String(Math.floor(wp.x)) })
    .textField("Y", "number", { defaultValue: String(Math.floor(wp.y)) })
    .textField("Z", "number", { defaultValue: String(Math.floor(wp.z)) })
    .dropdown("Dimension", DIMENSIONS.map(getDimensionLabel), { defaultValueIndex: Math.max(0, DIMENSIONS.indexOf(wp.dimension)) })
    .toggle("Move to my current position instead", { defaultValue: false });

  const response = await safeShowForm(`ui:editWaypoint:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const [name, categoryIndex, colorIndex, iconIndex, note, favorite, xs, ys, zs, dimIndex, moveHere] = response.formValues;

  const patch = {
    name,
    category: WAYPOINT_CATEGORIES[categoryIndex],
    color: COLOR_KEYS[colorIndex],
    icon: ICON_KEYS[iconIndex],
    note: typeof note === "string" ? note : "",
    favorite
  };
  if (moveHere) {
    Object.assign(patch, { x: player.location.x, y: player.location.y, z: player.location.z, dimension: player.dimension.id });
  } else {
    // Only apply coordinates that actually changed, keeping the original
    // sub-block precision when the player didn't touch a field.
    const parsed = [xs, ys, zs].map((v) => Number.parseInt(String(v).trim(), 10));
    if (parsed.some((n) => !Number.isFinite(n) || Math.abs(n) > 30000000)) {
      player.sendMessage(`${PREFIX}Coordinates must be whole numbers - other changes were saved.`);
    } else {
      ["x", "y", "z"].forEach((axis, i) => {
        if (parsed[i] !== Math.floor(wp[axis])) patch[axis] = parsed[i] + 0.5;
      });
    }
    if (DIMENSIONS[dimIndex] && DIMENSIONS[dimIndex] !== wp.dimension) patch.dimension = DIMENSIONS[dimIndex];
  }

  safeRun(`ui:editWaypoint:save:${player.id}`, () => {
    const result = updateWaypoint(player, wp.id, patch);
    player.sendMessage(result.ok ? `${PREFIX}Waypoint "${result.waypoint.name}" updated.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "toggleOn" : "error");
    if (result.ok) markDirty(player.id);
  });
}

/** Kept for the 1.x rename paths. */
export async function openRenameWaypoint(player, waypointId) {
  return openEditWaypoint(player, waypointId);
}

async function openShareWaypoint(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) return;
  const others = world.getAllPlayers().filter((p) => p.id !== player.id);
  if (others.length === 0) {
    player.sendMessage(`${PREFIX}No other players are online to share with.`);
    cue(player, "error");
    return;
  }
  const form = new ActionFormData().title(`Share "${wp.name}"`).body("Send a copy of this waypoint. They can accept or decline it.");
  for (const p of others) form.button(p.name, "textures/ui/icon_steve");
  const response = await safeShowForm(`ui:shareWaypoint:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const recipient = others[response.selection];
  if (!recipient || !recipient.isValid) return;
  shareWaypointWith(player, recipient, wp);
}

/** Shared by the UI and /wayfinder:share. */
export function shareWaypointWith(player, recipient, wp) {
  safeRun(`share:${player.id}`, () => {
    if (!getConfig().allowSharing) {
      player.sendMessage(`${PREFIX}Waypoint sharing is disabled on this server.`);
      return;
    }
    const result = sendShare(player, recipient, wp);
    if (!result.ok) {
      player.sendMessage(`${PREFIX}${result.reason}`);
      cue(player, "error");
      return;
    }
    player.sendMessage(`${PREFIX}Sent "${wp.name}" to ${recipient.name}.`);
    cue(player, "shareSent");
    recipient.sendMessage(`${PREFIX}§b${player.name}§f shared a waypoint: §e${wp.name}§f. Open §e/wayfinder:inbox§f to accept (${getInbox(recipient).length} pending).`);
    cue(recipient, "shareReceived");
    showToast(recipient, `${player.name} shared "${wp.name}" - /wayfinder:inbox`);
  });
}

async function openPublishWaypoint(player, waypointId) {
  const wp = findWaypointById(player, waypointId);
  if (!wp) return;
  const form = new MessageFormData()
    .title("Publish Waypoint")
    .body(`Make a public copy of "${wp.name}" that EVERY player in this world can see and navigate to?\n\nYour own waypoint stays private. You can remove the public copy later.`)
    .button1("Cancel")
    .button2("Publish");
  const response = await safeShowForm(`ui:publish:${player.id}`, () => form.show(player));
  if (wasCancelled(response) || response.selection !== 1) return;
  safeRun(`ui:publish:save:${player.id}`, () => {
    const result = addPublicWaypoint(player, wp);
    player.sendMessage(result.ok ? `${PREFIX}"${wp.name}" is now a public waypoint.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "publicAdd" : "error");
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
    markDirty(player.id);
  });
}

export async function openConfirmClearAll(player) {
  const form = new MessageFormData().title("Clear All Waypoints").body("Remove ALL of your waypoints? This can't be undone.").button1("Cancel").button2("Clear All");
  const response = await safeShowForm(`ui:confirmClearAll:${player.id}`, () => form.show(player));
  if (wasCancelled(response) || response.selection !== 1) return;
  safeRun(`ui:confirmClearAll:save:${player.id}`, () => {
    clearWaypoints(player);
    player.sendMessage(`${PREFIX}All waypoints cleared.`);
    cue(player, "waypointRemove");
    markDirty(player.id);
  });
}


/** 2.0 Step 5: export (copyable code in a text field) / import (paste a code). */
async function openTransfer(player) {
  const code = getWaypoints(player).length > 0 ? exportWaypoints(player) : "";
  const form = new ModalFormData()
    .title("Export / Import")
    .textField("§lExport§r - select and copy this code to back up or share ALL your waypoints:", "you have no waypoints", { defaultValue: code })
    .textField("§lImport§r - paste a Wayfinder code (WF2|...) here and press Submit:", "WF2|...", { defaultValue: "" });
  const r = await safeShowForm(`ui:transfer:${player.id}`, () => form.show(player));
  if (wasCancelled(r)) return;
  const pasted = String(r.formValues[1] ?? "").trim();
  if (pasted.length === 0) return;
  safeRun(`ui:transfer:import:${player.id}`, () => {
    const result = importWaypoints(player, pasted);
    player.sendMessage(`${PREFIX}${describeImport(result)}`);
    cue(player, result.added > 0 ? "waypointAdd" : "error");
  });
}
