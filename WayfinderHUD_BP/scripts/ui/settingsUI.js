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
import { TUNING, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

const CATEGORIES = ["HUD", "Navigation", "Player", "Environment", "Radar", "Waypoints", "Performance", "Advanced"];

export async function openSettingsMenu(player) {
  const form = new ActionFormData().title("Wayfinder Settings").body("Choose a category.");
  for (const category of CATEGORIES) form.button(category);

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
      .dropdown("Compass Style", ["Arrow", "Strip"], { defaultValueIndex: settings.compassStyle === "strip" ? 1 : 0 })
      .dropdown("HUD Density", ["Compact", "Normal", "Detailed"], { defaultValueIndex: ["compact", "normal", "detailed"].indexOf(settings.density) })
      .dropdown("Symbols", ["Icons", "Text"], { defaultValueIndex: settings.symbolStyle === "text" ? 1 : 0 });

    const response = await safeShowForm(`ui:settings:hud:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [coordinates, coordinatesFormatIndex, compass, compassStyleIndex, densityIndex, symbolStyleIndex] = response.formValues;
    applySettingsPatch(player, {
      coordinates,
      coordinatesFormat: coordinatesFormatIndex === 1 ? "full" : "compact",
      compass,
      compassStyle: compassStyleIndex === 1 ? "strip" : "arrow",
      density: ["compact", "normal", "detailed"][densityIndex] ?? "normal",
      symbolStyle: symbolStyleIndex === 1 ? "text" : "icons"
    });
  } else if (category === "Navigation") {
    form
      .toggle("Home", { defaultValue: settings.home })
      .toggle("Death Location", { defaultValue: settings.death })
      .toggle("Active Target", { defaultValue: settings.waypoint })
      .toggle("Auto-clear Target on Arrival", { defaultValue: settings.arrivalAutoDeactivate });

    const response = await safeShowForm(`ui:settings:navigation:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [home, death, waypoint, arrivalAutoDeactivate] = response.formValues;
    applySettingsPatch(player, { home, death, waypoint, arrivalAutoDeactivate });
  } else if (category === "Player") {
    form
      .toggle("Health", { defaultValue: settings.statusHealth })
      .toggle("Hunger", { defaultValue: settings.statusHunger })
      .toggle("Armor", { defaultValue: settings.statusArmor })
      .toggle("Experience Level", { defaultValue: settings.statusXp })
      .toggle("Game Mode", { defaultValue: settings.statusGameMode })
      .toggle("Movement Info", { defaultValue: settings.movement });

    const response = await safeShowForm(`ui:settings:player:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [statusHealth, statusHunger, statusArmor, statusXp, statusGameMode, movement] = response.formValues;
    applySettingsPatch(player, { statusHealth, statusHunger, statusArmor, statusXp, statusGameMode, movement });
  } else if (category === "Environment") {
    form
      .toggle("Biome", { defaultValue: settings.biome })
      .toggle("Time", { defaultValue: settings.time })
      .toggle("Weather", { defaultValue: settings.weather })
      .toggle("Moon Phase", { defaultValue: settings.moonPhase });

    const response = await safeShowForm(`ui:settings:environment:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [biome, time, weather, moonPhase] = response.formValues;
    applySettingsPatch(player, { biome, time, weather, moonPhase });
  } else if (category === "Radar") {
    form
      .toggle("Radar", { defaultValue: settings.radar })
      .toggle("Show Names", { defaultValue: settings.radarShowNames })
      .toggle("Show Distance", { defaultValue: settings.radarShowDistance })
      .toggle("Show Direction", { defaultValue: settings.radarShowDirection })
      .slider("Max Distance", TUNING.radarMinDistance, TUNING.radarMaxDistanceLimit, { defaultValue: settings.radarMaxDistance, valueStep: 8 });

    const response = await safeShowForm(`ui:settings:radar:${player.id}`, () => form.show(player));
    if (wasCancelled(response)) return;
    const [radar, radarShowNames, radarShowDistance, radarShowDirection, radarMaxDistance] = response.formValues;
    applySettingsPatch(player, { radar, radarShowNames, radarShowDistance, radarShowDirection, radarMaxDistance });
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
