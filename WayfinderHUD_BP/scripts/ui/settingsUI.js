// ui/settingsUI.js
// ---------------------------------------------------------------------------
// A categorized settings menu, organized exactly per the Step 4 request:
// HUD, Navigation, Player, Environment, Radar, Waypoints, Performance,
// Advanced. Each category (except Waypoints/Advanced, which are shortcuts
// to other flows) opens a single ModalFormData with that category's
// settings pre-filled from the player's CURRENT values, and submits every
// change in that category as one batched write
// (storage/settings.js#applySettingsPatch) rather than one write per field.
//
// Every form.show() goes through ui/formHelpers.js#safeShowForm, exactly
// like ui/waypointUI.js - a disconnect or engine error mid-form degrades to
// "nothing happens," never a crash.
// ---------------------------------------------------------------------------

import { ActionFormData, ModalFormData, MessageFormData } from "@minecraft/server-ui";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import { getSettings, applySettingsPatch } from "../storage/settings.js";
import { openWaypointList } from "./waypointUI.js";
import { clearAllPlayerData } from "../commands/resetCommand.js";
import { TUNING, PREFIX, TRAIL_STYLES, HUD_POSITIONS, THEMES, COMPASS_STYLES } from "../core/constants.js";
import { THEME_LABELS } from "../hud/themes.js";
import { safeRun } from "../core/logger.js";
import { cue } from "../utilities/feedback.js";

const CATEGORIES = ["HUD", "Appearance", "Navigation", "World Info", "Player", "Environment", "Radar", "Feedback", "Waypoints", "Performance", "Advanced"];
const CATEGORY_ICONS = {
  HUD: "textures/items/compass_item",
  Appearance: "textures/items/dye_powder_purple_new",
  Navigation: "textures/items/map_filled",
  "World Info": "textures/items/spyglass",
  Player: "textures/items/apple_golden",
  Environment: "textures/items/clock_item",
  Radar: "textures/items/ender_eye",
  Feedback: "textures/items/record_cat",
  Waypoints: "textures/items/map_empty",
  Performance: "textures/items/redstone_dust",
  Advanced: "textures/blocks/barrier"
};

export async function openSettingsMenu(player) {
  const form = new ActionFormData().title("Wayfinder Settings").body("Choose a category.");
  for (const category of CATEGORIES) form.button(category, CATEGORY_ICONS[category]);

  cue(player, "menuOpen");
  const response = await safeShowForm(`ui:settingsMenu:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;

  const category = CATEGORIES[response.selection];
  if (category === "Waypoints") {
    await openWaypointList(player);
    return;
  }
  if (category === "Advanced") {
    await openAdvancedCategory(player);
    return;
  }
  await openCategoryForm(player, category);
}

async function openCategoryForm(player, category) {
  const settings = getSettings(player);
  const form = new ModalFormData().title(category);

  if (category === "HUD") {
    form
      .toggle("Coordinates", { defaultValue: settings.coordinates })
      .dropdown("Coordinates Format", ["Compact", "Full"], { defaultValueIndex: settings.coordinatesFormat === "full" ? 1 : 0 })
      .toggle("Compass", { defaultValue: settings.compass })
      .dropdown("Compass Style", ["Arrow", "Strip", "Ribbon (shows target)"], { defaultValueIndex: Math.max(0, COMPASS_STYLES.indexOf(settings.compassStyle)) })
      .toggle("Heading in Degrees", { defaultValue: settings.compassDegrees })
      .toggle("Chunk Info", { defaultValue: settings.chunkInfo })
      .toggle("Nether / Overworld Coordinates", { defaultValue: settings.netherCoords })
      .dropdown("HUD Density", ["Compact", "Normal", "Detailed"], { defaultValueIndex: ["compact", "normal", "detailed"].indexOf(settings.density) })
      .dropdown("Symbols", ["Icons", "Text"], { defaultValueIndex: settings.symbolStyle === "text" ? 1 : 0 });

    const response = await safeShowForm(`ui:settings:hud:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [coordinates, coordinatesFormatIndex, compass, compassStyleIndex, compassDegrees, chunkInfo, netherCoords, densityIndex, symbolStyleIndex] = response.formValues;
    applySettingsPatch(player, {
      coordinates,
      coordinatesFormat: coordinatesFormatIndex === 1 ? "full" : "compact",
      compass,
      compassStyle: COMPASS_STYLES[compassStyleIndex] ?? "arrow",
      compassDegrees,
      chunkInfo,
      netherCoords,
      density: ["compact", "normal", "detailed"][densityIndex] ?? "normal",
      symbolStyle: symbolStyleIndex === 1 ? "text" : "icons"
    });
  } else if (category === "Appearance") {
    const positions = Object.keys(HUD_POSITIONS);
    form
      .dropdown("HUD Position\n§7Panels need the Wayfinder resource pack", ["Action bar (vanilla)", "Top left panel", "Top right panel", "Middle left panel", "Middle right panel"], {
        defaultValueIndex: Math.max(0, positions.indexOf(settings.hudPosition))
      })
      .dropdown("Colour Theme", THEMES.map((t) => THEME_LABELS[t]), { defaultValueIndex: Math.max(0, THEMES.indexOf(settings.theme)) })
      .dropdown("Health / Food / Armor / XP", ["Numbers", "Bars"], { defaultValueIndex: settings.statusStyle === "bars" ? 1 : 0 })
      .toggle("Header Line (WAYFINDER)", { defaultValue: settings.hudTitle })
      .toggle("Toast Notifications", { defaultValue: settings.toasts })
      .dropdown("Sound Set", ["Wayfinder (custom)", "Vanilla"], { defaultValueIndex: settings.soundSet === "vanilla" ? 1 : 0 });

    const response = await safeShowForm(`ui:settings:appearance:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [positionIndex, themeIndex, statusIndex, hudTitle, toasts, soundIndex] = response.formValues;
    applySettingsPatch(player, {
      hudPosition: positions[positionIndex] ?? "top_left",
      theme: THEMES[themeIndex] ?? "classic",
      statusStyle: statusIndex === 1 ? "bars" : "numbers",
      hudTitle,
      toasts,
      soundSet: soundIndex === 1 ? "vanilla" : "wayfinder"
    });
  } else if (category === "World Info") {
    form
      .toggle("Looking At (block / mob under crosshair)", { defaultValue: settings.lookingAt })
      .toggle("Danger Radar (hostile mobs nearby)", { defaultValue: settings.dangerRadar })
      .toggle("Active Effects", { defaultValue: settings.effects })
      .toggle("Tool Durability + low warning", { defaultValue: settings.toolDurability })
      .toggle("Slime Chunks (on the chunk line)", { defaultValue: settings.slimeChunks })
      .toggle("New Biome Alerts", { defaultValue: settings.discoveryAlerts })
      .toggle("Milestone Alerts", { defaultValue: settings.milestoneAlerts });
    const response = await safeShowForm(`ui:settings:world:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [lookingAt, dangerRadar, effects, toolDurability, slimeChunks, discoveryAlerts, milestoneAlerts] = response.formValues;
    applySettingsPatch(player, { lookingAt, dangerRadar, effects, toolDurability, slimeChunks, discoveryAlerts, milestoneAlerts });
  } else if (category === "Navigation") {
    form
      .toggle("Home", { defaultValue: settings.home })
      .toggle("Death Location", { defaultValue: settings.death })
      .toggle("Active Target", { defaultValue: settings.waypoint })
      .toggle("Auto-clear Target on Arrival", { defaultValue: settings.arrivalAutoDeactivate })
      .toggle("Arrival Chime & Effect", { defaultValue: settings.arrivalSound })
      .toggle("Particle Guide Trail (only you see it)", { defaultValue: settings.guideTrail })
      .dropdown("Trail Style", ["Sparkle", "Flame", "Soul Flame", "Happy"], { defaultValueIndex: Math.max(0, Object.keys(TRAIL_STYLES).indexOf(settings.trailStyle)) })
      .toggle("Target Beam (within 64m)", { defaultValue: settings.targetBeam })
      .toggle("Show ETA While Moving", { defaultValue: settings.showEta })
      .toggle("Death Item-Despawn Timer", { defaultValue: settings.deathTimer })
      .toggle("Nearest Waypoint Line", { defaultValue: settings.nearbyWaypoint })
      .toggle("Auto-save Nether Portals", { defaultValue: settings.autoPortals });

    const response = await safeShowForm(`ui:settings:navigation:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [home, death, waypoint, arrivalAutoDeactivate, arrivalSound, guideTrail, trailIndex, targetBeam, showEta, deathTimer, nearbyWaypoint, autoPortals] = response.formValues;
    applySettingsPatch(player, {
      home,
      death,
      waypoint,
      arrivalAutoDeactivate,
      arrivalSound,
      guideTrail,
      trailStyle: Object.keys(TRAIL_STYLES)[trailIndex] ?? "sparkle",
      targetBeam,
      showEta,
      deathTimer,
      nearbyWaypoint,
      autoPortals
    });
  } else if (category === "Player") {
    form
      .toggle("Health", { defaultValue: settings.statusHealth })
      .toggle("Hunger", { defaultValue: settings.statusHunger })
      .toggle("Armor", { defaultValue: settings.statusArmor })
      .toggle("Experience Level", { defaultValue: settings.statusXp })
      .toggle("Game Mode", { defaultValue: settings.statusGameMode })
      .toggle("Movement Info", { defaultValue: settings.movement })
      .toggle("Session Stats", { defaultValue: settings.sessionStats });

    const response = await safeShowForm(`ui:settings:player:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [statusHealth, statusHunger, statusArmor, statusXp, statusGameMode, movement, sessionStats] = response.formValues;
    applySettingsPatch(player, { statusHealth, statusHunger, statusArmor, statusXp, statusGameMode, movement, sessionStats });
  } else if (category === "Environment") {
    form
      .toggle("Biome", { defaultValue: settings.biome })
      .toggle("Time", { defaultValue: settings.time })
      .dropdown("Clock Format", ["24-hour", "12-hour"], { defaultValueIndex: settings.timeFormat === "12h" ? 1 : 0 })
      .toggle("Weather", { defaultValue: settings.weather })
      .toggle("Moon Phase", { defaultValue: settings.moonPhase })
      .toggle("Light Level", { defaultValue: settings.lightLevel });

    const response = await safeShowForm(`ui:settings:environment:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [biome, time, timeFormatIndex, weather, moonPhase, lightLevel] = response.formValues;
    applySettingsPatch(player, { biome, time, timeFormat: timeFormatIndex === 1 ? "12h" : "24h", weather, moonPhase, lightLevel });
  } else if (category === "Radar") {
    form
      .toggle("Radar", { defaultValue: settings.radar })
      .toggle("Show Names", { defaultValue: settings.radarShowNames })
      .toggle("Show Distance", { defaultValue: settings.radarShowDistance })
      .toggle("Show Direction", { defaultValue: settings.radarShowDirection })
      .slider("Max Distance", TUNING.radarMinDistance, TUNING.radarMaxDistanceLimit, { defaultValue: settings.radarMaxDistance, valueStep: 8 })
      .slider("Players Shown", 1, TUNING.radarMaxEntriesLimit, { defaultValue: settings.radarMaxEntries, valueStep: 1 });

    const response = await safeShowForm(`ui:settings:radar:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [radar, radarShowNames, radarShowDistance, radarShowDirection, radarMaxDistance, radarMaxEntries] = response.formValues;
    applySettingsPatch(player, { radar, radarShowNames, radarShowDistance, radarShowDirection, radarMaxDistance, radarMaxEntries });
  } else if (category === "Feedback") {
    form
      .toggle("Sounds (only you hear them)", { defaultValue: settings.sounds })
      .toggle("Particle Effects", { defaultValue: settings.particles });

    const response = await safeShowForm(`ui:settings:feedback:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [sounds, particles] = response.formValues;
    applySettingsPatch(player, { sounds, particles });
  } else if (category === "Performance") {
    form.dropdown("Update Profile", ["Performance", "Balanced", "Responsive"], {
      defaultValueIndex: ["performance", "balanced", "responsive"].indexOf(settings.updateProfile)
    });

    const response = await safeShowForm(`ui:settings:performance:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [profileIndex] = response.formValues;
    applySettingsPatch(player, { updateProfile: ["performance", "balanced", "responsive"][profileIndex] ?? "balanced" });
  }

  player.sendMessage(`${PREFIX}${category} settings updated.`);
  cue(player, "toggleOn");
}

async function openAdvancedCategory(player) {
  const form = new MessageFormData()
    .title("Advanced")
    .body("Reset ALL of your Wayfinder data (Home, deaths, waypoints, and settings)? This can't be undone.")
    .button1("Cancel")
    .button2("Reset Everything");

  const response = await safeShowForm(`ui:settings:advanced:${player.id}`, () => form.show(player));
  if (wasCancelled(response) || response.selection !== 1) return;

  safeRun(`ui:settings:advanced:reset:${player.id}`, () => {
    clearAllPlayerData(player);
    player.sendMessage(`${PREFIX}Your Wayfinder data has been reset.`);
  });
}
