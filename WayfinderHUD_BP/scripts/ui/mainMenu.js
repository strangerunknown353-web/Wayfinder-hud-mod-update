// ui/mainMenu.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: the Wayfinder main menu - one entry point to every feature,
// opened with /wayfinder:menu. In 1.x features were spread across 13
// separate commands with no hub; players had to remember command names.
//
//   Main Menu
//   ├─ Navigate to...   quick target picker (Home / Last death / waypoint / clear)
//   ├─ Waypoints        existing waypoint manager (ui/waypointUI.js)
//   ├─ Set Home Here
//   ├─ HUD Presets      one-tap preset picker with descriptions
//   ├─ Settings         existing categorized settings (ui/settingsUI.js)
//   ├─ Show/Hide HUD
//   ├─ Where Am I?      full position readout in chat
//   ├─ Guide Book       get a fresh copy
//   └─ About
// ---------------------------------------------------------------------------

import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import { openWaypointList } from "./waypointUI.js";
import { openSettingsMenu } from "./settingsUI.js";
import { getWaypoints } from "../navigation/waypoints.js";
import { getHome, setHome } from "../navigation/homeWaypoint.js";
import { getDeathHistory } from "../navigation/deathHistory.js";
import {
  resolveActiveTarget,
  setActiveTargetHome,
  setActiveTargetDeath,
  setActiveTargetWaypointById,
  clearActiveTarget
} from "../navigation/activeTarget.js";
import { describeDistance, formatDistanceLine } from "../utilities/distance.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { getChunkInfo } from "../utilities/chunk.js";
import { getLinkedCoordsLine } from "../utilities/netherConversion.js";
import { formatBiomeName } from "../utilities/biome.js";
import { yawToHeading, getCompassDirection } from "../utilities/geometry.js";
import { giveGuideBook } from "../utilities/guideBook.js";
import { getIcon } from "../utilities/symbols.js";
import { cue } from "../utilities/feedback.js";
import { isHudVisible, toggleHudVisible } from "../player/playerState.js";
import { markDirty } from "../player/playerCache.js";
import { getSessionSummary, formatDuration } from "../player/sessionStats.js";
import { HudRenderer } from "../hud/hudRenderer.js";
import { getSettings, applySettingsPatch } from "../storage/settings.js";
import { buildPresetSettings, PRESET_DESCRIPTIONS } from "../storage/presets.js";
import { HUD_PRESETS, PREFIX, ADDON_VERSION } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

function plainLine(line) {
  return line ? line.replace(/§./g, "") : "";
}

export async function openMainMenu(player) {
  const settings = getSettings(player);
  const target = resolveActiveTarget(player);
  const targetText = target
    ? plainLine(formatDistanceLine(target.label, getIcon("target", settings.symbolStyle), "", describeDistance(player, target)))
    : "None";

  const form = new ActionFormData()
    .title("§l§bWayfinder HUD")
    .body(`§7Active target: §f${targetText}\n§7Waypoints: §f${getWaypoints(player).length}  §7HUD: §f${isHudVisible(player) ? "shown" : "hidden"}`);

  const actions = [];
  const add = (label, icon, action) => {
    form.button(label, icon);
    actions.push(action);
  };
  add("§2Navigate to...\n§8Pick an active target", "textures/items/compass_item", () => openTargetPicker(player));
  add("Waypoints\n§8Create, edit, link", "textures/items/map_filled", () => openWaypointList(player));
  add("Set Home Here", "textures/items/bed_red", () => confirmSetHome(player));
  add("HUD Presets\n§8One-tap layouts", "textures/items/book_writable", () => openPresetPicker(player));
  add("Settings", "textures/items/redstone_dust", () => openSettingsMenu(player));
  add(isHudVisible(player) ? "Hide HUD" : "Show HUD", "textures/items/ender_eye", () => toggleHud(player));
  add("Where Am I?\n§8Full position readout", "textures/items/map_empty", () => whereAmI(player));
  add("Guide Book", "textures/items/book_enchanted", () => {
    safeRun(`ui:menu:book:${player.id}`, () => giveGuideBook(player));
    player.sendMessage(`${PREFIX}A fresh Wayfinder Guide is in your inventory.`);
  });
  add("About", "textures/items/nether_star", () => openAbout(player));

  cue(player, "menuOpen");
  const response = await safeShowForm(`ui:mainMenu:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const action = actions[response.selection];
  if (action) await action();
}

export async function openTargetPicker(player) {
  const home = getHome(player);
  const deaths = getDeathHistory(player);
  const waypoints = getWaypoints(player);

  const form = new ActionFormData().title("Navigate to...").body("Choose where your HUD should point.");
  const choices = [];
  const distanceText = (point) => plainLine(formatDistanceLine("", "", "", describeDistance(player, point))).replace(/^\s*:\s*/, "");

  if (home) {
    form.button(`§2Home\n§8${distanceText(home)}`, "textures/items/bed_red");
    choices.push(() => {
      setActiveTargetHome(player);
      return "Home";
    });
  }
  if (deaths.length > 0) {
    form.button(`§4Last Death\n§8${distanceText(deaths[0])}`, "textures/items/totem");
    choices.push(() => {
      setActiveTargetDeath(player);
      return "your last death";
    });
  }
  // Nearest waypoints first (same dimension), then the rest.
  const sorted = waypoints
    .map((wp) => ({ wp, d: describeDistance(player, wp) }))
    .sort((a, b) => (a.d?.sameDimension ? a.d.horizontal : 1e9) - (b.d?.sameDimension ? b.d.horizontal : 1e9));
  for (const { wp } of sorted) {
    form.button(`${wp.name}\n§8${distanceText(wp)}`, "textures/items/map_filled");
    choices.push(() => {
      setActiveTargetWaypointById(player, wp.id);
      return `"${wp.name}"`;
    });
  }
  if (resolveActiveTarget(player)) {
    form.button("§cClear Target", "textures/blocks/barrier");
    choices.push(() => {
      clearActiveTarget(player);
      return null;
    });
  }
  if (choices.length === 0) {
    player.sendMessage(`${PREFIX}Nothing to navigate to yet - set a Home or add a waypoint first.`);
    cue(player, "error");
    return;
  }

  const response = await safeShowForm(`ui:targetPicker:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const choice = choices[response.selection];
  if (!choice) return;
  safeRun(`ui:targetPicker:apply:${player.id}`, () => {
    const label = choice();
    markDirty(player.id);
    if (label) {
      player.sendMessage(`${PREFIX}Now navigating to ${label}.`);
      cue(player, "targetSet");
    } else {
      player.sendMessage(`${PREFIX}Active target cleared.`);
      cue(player, "targetClear");
    }
  });
}

async function confirmSetHome(player) {
  const existing = getHome(player);
  if (existing) {
    const form = new MessageFormData()
      .title("Set Home")
      .body(`Replace your current Home at §e${Math.floor(existing.x)}, ${Math.floor(existing.y)}, ${Math.floor(existing.z)}§r (${getDimensionLabel(existing.dimension)}) with this location?`)
      .button1("Cancel")
      .button2("Set Home Here");
    const response = await safeShowForm(`ui:setHome:${player.id}`, () => form.show(player));
    if (wasCancelled(response) || response.selection !== 1) return;
  }
  safeRun(`ui:setHome:save:${player.id}`, () => {
    setHome(player, player.location, player.dimension.id);
    const l = player.location;
    player.sendMessage(`${PREFIX}Home saved at §f${Math.floor(l.x)}, ${Math.floor(l.y)}, ${Math.floor(l.z)}§f.`);
    markDirty(player.id);
    cue(player, "setHome");
  });
}

export async function openPresetPicker(player) {
  const form = new ActionFormData().title("HUD Presets").body("Pick a layout. Your sound, clock and radar preferences are kept.");
  for (const preset of HUD_PRESETS) {
    form.button(`§l${preset.charAt(0).toUpperCase() + preset.slice(1)}§r\n§8${PRESET_DESCRIPTIONS[preset].slice(0, 40)}${PRESET_DESCRIPTIONS[preset].length > 40 ? "..." : ""}`);
  }
  const response = await safeShowForm(`ui:presetPicker:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const name = HUD_PRESETS[response.selection];
  if (!name) return;
  safeRun(`ui:presetPicker:apply:${player.id}`, () => {
    applySettingsPatch(player, buildPresetSettings(name, getSettings(player)));
    player.sendMessage(`${PREFIX}Applied the "${name}" preset.`);
    cue(player, "toggleOn");
  });
}

function toggleHud(player) {
  safeRun(`ui:toggleHud:${player.id}`, () => {
    const visible = toggleHudVisible(player);
    if (visible) markDirty(player.id);
    else HudRenderer.hide(player);
    player.sendMessage(visible ? `${PREFIX}HUD shown.` : `${PREFIX}HUD hidden.`);
    cue(player, visible ? "toggleOn" : "toggleOff");
  });
}

/** Full chat readout of everything about the player's current position. */
export function whereAmI(player) {
  safeRun(`ui:whereAmI:${player.id}`, () => {
    const l = player.location;
    const yaw = player.getRotation().y;
    const facing = getCompassDirection(yaw);
    const chunk = getChunkInfo(l);
    const biome = safeRun(`ui:whereAmI:biome:${player.id}`, () => formatBiomeName(player.dimension.getBiome(l)), "Unknown");
    const linked = getLinkedCoordsLine(l, player.dimension.id);
    const session = getSessionSummary(player);

    player.sendMessage(`${PREFIX}§lWhere am I?`);
    player.sendMessage(`§7Position: §fX ${Math.floor(l.x)}  Y ${Math.floor(l.y)}  Z ${Math.floor(l.z)}  §7(${getDimensionLabel(player.dimension.id)})`);
    player.sendMessage(`§7Facing: §f${facing.arrow} ${facing.label} (${yawToHeading(yaw)}°)`);
    player.sendMessage(`§7Chunk: §f${chunk.chunkX}, ${chunk.chunkZ} §7(in ${chunk.localX}, ${chunk.localZ})`);
    player.sendMessage(`§7Biome: §f${biome}`);
    if (linked) player.sendMessage(`§7Linked dimension: §f${plainLine(linked)}`);
    player.sendMessage(`§7Session: §f${formatDuration(session.seconds)}, ${session.distance}m travelled`);
  });
}

async function openAbout(player) {
  const form = new MessageFormData()
    .title("About Wayfinder HUD")
    .body(
      `§lWayfinder HUD v${ADDON_VERSION}§r\n\n` +
        "A private, per-player HUD and navigation system.\n\n" +
        "Every player has their own HUD, settings, Home, deaths and waypoints - nothing you do affects anyone else.\n\n" +
        "Commands: /wayfinder:menu, /wayfinder:settings, /wayfinder:waypoint, /wayfinder:target, /wayfinder:preset, /wayfinder:map"
    )
    .button1("Close")
    .button2("« Main Menu");
  const response = await safeShowForm(`ui:about:${player.id}`, () => form.show(player));
  if (!wasCancelled(response) && response.selection === 1) await openMainMenu(player);
}
