// ui/navigationUI.js
// ---------------------------------------------------------------------------
// 2.0 Step 2 menus:
//   openPublicWaypoints  - world-wide waypoints: navigate, copy to mine, add, remove
//   openRouteMenu        - plan a multi-stop route (auto-ordered), skip, cancel
//   openDeathHistory     - last 10 deaths with cause/day: navigate, save, delete
//   openInbox            - accept / decline shared waypoints
// ---------------------------------------------------------------------------

import { ActionFormData, ModalFormData, MessageFormData } from "@minecraft/server-ui";
import { system } from "@minecraft/server";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import { waypointLabel, distanceText, coordsText, titleCase } from "./uiFormat.js";
import { getPublicWaypoints, findPublicById, addPublicWaypoint, removePublicWaypoint, canManagePublic } from "../navigation/publicWaypoints.js";
import { getWaypoints, addWaypoint } from "../navigation/waypoints.js";
import { getHome } from "../navigation/homeWaypoint.js";
import { getDeathHistory, removeDeath, describeCause, despawnSecondsLeft } from "../navigation/deathHistory.js";
import { getRoute, saveRoute, clearRoute, buildOptimizedOrder } from "../navigation/route.js";
import { getInbox, takeShare } from "../navigation/sharing.js";
import { setActiveTarget, clearActiveTarget, resolveSelection } from "../navigation/activeTarget.js";
import { markDirty } from "../player/playerCache.js";
import { formatDuration } from "../player/sessionStats.js";
import { cue } from "../utilities/feedback.js";
import { MAX_ROUTE_STOPS, WAYPOINT_CATEGORIES, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

function navigateTo(player, selection, label) {
  setActiveTarget(player, selection);
  markDirty(player.id);
  player.sendMessage(`${PREFIX}Now navigating to ${label}.`);
  cue(player, "targetSet");
}

// --------------------------------------------------------------------------- public

export async function openPublicWaypoints(player) {
  const entries = getPublicWaypoints()
    .map((wp) => ({ wp, text: distanceText(player, wp) }))
    .sort((a, b) => (a.wp.dimension === player.dimension.id ? 0 : 1) - (b.wp.dimension === player.dimension.id ? 0 : 1) || a.wp.name.localeCompare(b.wp.name));
  const form = new ActionFormData().title("Public Waypoints").body(entries.length > 0 ? `${entries.length} shared waypoint(s) in this world.` : "No public waypoints yet. Be the first!");
  const actions = [];
  form.button("§2+ Add Public Waypoint Here", "textures/items/map_empty");
  actions.push(() => openAddPublic(player));
  for (const { wp, text } of entries) {
    form.button(`${waypointLabel(wp)}\n§8${text} · by ${wp.owner}`);
    actions.push(() => openPublicDetail(player, wp.id));
  }
  const response = await safeShowForm(`ui:public:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const fn = actions[response.selection];
  if (fn) await fn();
}

async function openAddPublic(player) {
  const form = new ModalFormData()
    .title("New Public Waypoint")
    .textField("Name", "e.g. Spawn Village", { defaultValue: "" })
    .dropdown("Category", WAYPOINT_CATEGORIES.map(titleCase), { defaultValueIndex: WAYPOINT_CATEGORIES.indexOf("other") })
    .textField("Note (optional)", "", { defaultValue: "" });
  const response = await safeShowForm(`ui:public:add:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const [name, categoryIndex, note] = response.formValues;
  safeRun(`ui:public:add:save:${player.id}`, () => {
    const l = player.location;
    const result = addPublicWaypoint(player, { name: String(name ?? ""), x: l.x, y: l.y, z: l.z, dimension: player.dimension.id, category: WAYPOINT_CATEGORIES[categoryIndex], note: String(note ?? "").slice(0, 60) });
    player.sendMessage(result.ok ? `${PREFIX}Public waypoint "${result.waypoint.name}" created - everyone can see it now.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "publicAdd" : "error");
  });
}

async function openPublicDetail(player, id) {
  const wp = findPublicById(id);
  if (!wp) return;
  const body = [`§7Position: §f${coordsText(wp)}`, `§7Distance: §f${distanceText(player, wp)}`, `§7Added by: §f${wp.owner}`];
  if (wp.note) body.push(`§7Note: §f${wp.note}`);
  const form = new ActionFormData().title(waypointLabel(wp)).body(body.join("\n"));
  const actions = [];
  form.button("§2Navigate Here", "textures/items/compass_item");
  actions.push(() => navigateTo(player, { kind: "public", id: wp.id }, `"${wp.name}"`));
  form.button("Copy to My Waypoints", "textures/items/map_filled");
  actions.push(() => {
    const r = addWaypoint(player, wp.name, wp, wp.dimension, wp.category, system.currentTick, { color: wp.color, icon: wp.icon, note: wp.note });
    player.sendMessage(r.ok ? `${PREFIX}Copied "${wp.name}" to your waypoints.` : `${PREFIX}${r.reason}`);
    cue(player, r.ok ? "waypointAdd" : "error");
  });
  if (canManagePublic(player, wp)) {
    form.button("§cRemove Public Waypoint", "textures/blocks/barrier");
    actions.push(async () => {
      const confirm = new MessageFormData().title("Remove").body(`Remove the public waypoint "${wp.name}" for everyone?`).button1("Cancel").button2("Remove");
      const r = await safeShowForm(`ui:public:remove:${player.id}`, () => confirm.show(player));
      if (wasCancelled(r) || r.selection !== 1) return;
      const result = removePublicWaypoint(player, wp.id);
      player.sendMessage(result.ok ? `${PREFIX}Removed public waypoint "${wp.name}".` : `${PREFIX}${result.reason}`);
      cue(player, result.ok ? "waypointRemove" : "error");
    });
  }
  form.button("« Back");
  actions.push(() => openPublicWaypoints(player));
  const response = await safeShowForm(`ui:public:detail:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const fn = actions[response.selection];
  if (fn) await fn();
}

// --------------------------------------------------------------------------- routes

export async function openRouteMenu(player) {
  const route = getRoute(player);
  if (!route) return openPlanRoute(player);

  const lines = route.stops.map((sel, i) => {
    const r = resolveSelection(player, sel);
    const mark = i < route.index ? "§8✓" : i === route.index ? "§e➤" : "§7·";
    return `${mark} ${i + 1}. ${r ? r.label : "§8(missing)"}`;
  });
  const form = new ActionFormData().title(route.name).body(`Stop ${route.index + 1} of ${route.stops.length}\n\n${lines.join("\n")}`);
  form.button("Skip This Stop", "textures/ui/arrow_right");
  form.button("§cCancel Route", "textures/blocks/barrier");
  form.button("Plan a New Route", "textures/items/map_empty");
  const response = await safeShowForm(`ui:route:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  if (response.selection === 0) skipRouteStop(player);
  else if (response.selection === 1) cancelRoute(player);
  else await openPlanRoute(player);
}

export function skipRouteStop(player) {
  const route = getRoute(player);
  if (!route) {
    player.sendMessage(`${PREFIX}No route is active.`);
    return;
  }
  const next = route.index + 1;
  if (next >= route.stops.length) return cancelRoute(player, "Last stop skipped - route ended.");
  saveRoute(player, { ...route, index: next });
  setActiveTarget(player, route.stops[next]);
  markDirty(player.id);
  const r = resolveSelection(player, route.stops[next]);
  player.sendMessage(`${PREFIX}Skipped. Stop ${next + 1}/${route.stops.length}: §e${r ? r.label : "?"}`);
  cue(player, "routeNext");
}

export function cancelRoute(player, message = "Route cancelled.") {
  clearRoute(player);
  clearActiveTarget(player);
  markDirty(player.id);
  player.sendMessage(`${PREFIX}${message}`);
  cue(player, "targetClear");
}

async function openPlanRoute(player) {
  const candidates = [];
  const home = getHome(player);
  if (home) candidates.push({ label: "§aHome", selection: { kind: "home" }, point: home });
  for (const wp of getWaypoints(player)) candidates.push({ label: waypointLabel(wp), selection: { kind: "waypoint", id: wp.id }, point: wp });
  for (const wp of getPublicWaypoints()) candidates.push({ label: `${waypointLabel(wp)} §7(public)`, selection: { kind: "public", id: wp.id }, point: wp });
  if (candidates.length < 2) {
    player.sendMessage(`${PREFIX}You need at least 2 places (Home or waypoints) to plan a route.`);
    cue(player, "error");
    return;
  }

  const form = new ModalFormData().title("Plan a Route").textField(`Route name\n§7Pick up to ${MAX_ROUTE_STOPS} stops - Wayfinder orders them for the shortest trip.`, "Route", { defaultValue: "Route" });
  for (const c of candidates) form.toggle(`${c.label} §8${distanceText(player, c.point)}`, { defaultValue: false });
  const response = await safeShowForm(`ui:route:plan:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  const [name, ...flags] = response.formValues;
  const chosen = candidates.filter((_, i) => flags[i]);
  if (chosen.length < 1) {
    player.sendMessage(`${PREFIX}Pick at least one stop.`);
    return;
  }
  if (chosen.length > MAX_ROUTE_STOPS) {
    player.sendMessage(`${PREFIX}A route can have at most ${MAX_ROUTE_STOPS} stops - you picked ${chosen.length}.`);
    cue(player, "error");
    return;
  }
  safeRun(`ui:route:start:${player.id}`, () => {
    const stops = buildOptimizedOrder(player, chosen);
    const routeName = String(name ?? "").trim().slice(0, 24) || "Route";
    saveRoute(player, { name: routeName, stops, index: 0 });
    setActiveTarget(player, stops[0]);
    markDirty(player.id);
    const first = resolveSelection(player, stops[0]);
    player.sendMessage(`${PREFIX}§6${routeName}§f started: ${stops.length} stop(s). First: §e${first ? first.label : "?"}`);
    cue(player, "routeNext");
  });
}

// --------------------------------------------------------------------------- deaths

export async function openDeathHistory(player) {
  const deaths = getDeathHistory(player);
  if (deaths.length === 0) {
    player.sendMessage(`${PREFIX}No deaths recorded. Nice.`);
    return;
  }
  const form = new ActionFormData().title("Death History").body(`Your last ${deaths.length} death(s), newest first.`);
  deaths.forEach((d, i) => {
    const left = despawnSecondsLeft(d);
    const timer = left !== null ? ` · §c⌛${formatDuration(left)}§8` : "";
    form.button(`§c${i + 1}. ${describeCause(d)}\n§8${d.day !== undefined ? `Day ${d.day} · ` : ""}${distanceText(player, d)}${timer}`, "textures/items/totem");
  });
  const response = await safeShowForm(`ui:deaths:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const entry = deaths[response.selection];
  if (entry) await openDeathDetail(player, entry.id);
}

async function openDeathDetail(player, id) {
  const deaths = getDeathHistory(player);
  const d = deaths.find((e) => e.id === id);
  if (!d) return;
  const body = [`§7Cause: §f${describeCause(d)}`, `§7Position: §f${coordsText(d)}`, `§7Distance: §f${distanceText(player, d)}`];
  if (d.day !== undefined) body.push(`§7Day: §f${d.day}`);
  const left = despawnSecondsLeft(d);
  if (left !== null) body.push(`§cItems despawn in about ${formatDuration(left)} (if the area stays loaded)`);
  const form = new ActionFormData().title("Death").body(body.join("\n"));
  form.button("§2Navigate Here", "textures/items/compass_item");
  form.button("Save as Waypoint", "textures/items/map_filled");
  form.button("§cDelete Entry", "textures/blocks/barrier");
  form.button("« Back");
  const response = await safeShowForm(`ui:death:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  if (response.selection === 0) {
    // The newest death uses the "latest" selection so it keeps tracking new deaths.
    navigateTo(player, d === deaths[0] ? { kind: "death" } : { kind: "death", id: d.id }, "that death");
  } else if (response.selection === 1) {
    const r = addWaypoint(player, `Death ${d.day !== undefined ? "Day " + d.day : Math.floor(d.x) + "," + Math.floor(d.z)}`.slice(0, 24), d, d.dimension, "other", system.currentTick, { color: "red", icon: "cross", note: describeCause(d) });
    player.sendMessage(r.ok ? `${PREFIX}Saved as waypoint "${r.waypoint.name}".` : `${PREFIX}${r.reason}`);
    cue(player, r.ok ? "waypointAdd" : "error");
  } else if (response.selection === 2) {
    removeDeath(player, d.id);
    markDirty(player.id);
    player.sendMessage(`${PREFIX}Death entry deleted.`);
  } else {
    await openDeathHistory(player);
  }
}

// --------------------------------------------------------------------------- inbox

export async function openInbox(player) {
  const inbox = getInbox(player);
  if (inbox.length === 0) {
    player.sendMessage(`${PREFIX}Your waypoint inbox is empty.`);
    return;
  }
  const form = new ActionFormData().title("Waypoint Inbox").body("Waypoints other players sent you. Shares expire after 5 minutes.");
  for (const share of inbox) form.button(`${waypointLabel(share.waypoint)}\n§8from ${share.from} · ${distanceText(player, share.waypoint)}`);
  const response = await safeShowForm(`ui:inbox:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const share = inbox[response.selection];
  if (!share) return;

  const wp = share.waypoint;
  const confirm = new MessageFormData()
    .title(`From ${share.from}`)
    .body(`${waypointLabel(wp)}\n§7${coordsText(wp)}\n${wp.note ? `§7Note: §f${wp.note}\n` : ""}\nSave it to your waypoints?`)
    .button1("Decline")
    .button2("Accept");
  const r = await safeShowForm(`ui:inbox:confirm:${player.id}`, () => confirm.show(player));
  if (wasCancelled(r)) return;
  const taken = takeShare(player, share.id);
  if (!taken) {
    player.sendMessage(`${PREFIX}That share has expired.`);
    return;
  }
  if (r.selection !== 1) {
    player.sendMessage(`${PREFIX}Declined "${wp.name}".`);
    return;
  }
  safeRun(`ui:inbox:accept:${player.id}`, () => {
    let name = wp.name;
    const mine = getWaypoints(player);
    if (mine.some((m) => m.name.toLowerCase() === name.toLowerCase())) name = `${wp.name.slice(0, 20)} (${share.from.slice(0, 1)})`;
    const result = addWaypoint(player, name, wp, wp.dimension, wp.category, system.currentTick, { color: wp.color, icon: wp.icon, note: wp.note, link: wp.link });
    player.sendMessage(result.ok ? `${PREFIX}Saved "${name}" from ${share.from}.` : `${PREFIX}${result.reason}`);
    cue(player, result.ok ? "waypointAdd" : "error");
  });
}
