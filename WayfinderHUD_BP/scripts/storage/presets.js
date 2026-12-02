// storage/presets.js
// ---------------------------------------------------------------------------
// Each preset is a PARTIAL settings patch applied on top of a fresh default
// settings object (not on top of whatever the player currently has) - so
// choosing a preset always gives a predictable, repeatable result rather
// than one that depends on what was previously configured. Any field not
// mentioned by a preset falls back to the normal default from
// storage/migrations.js#defaultSettings.
//
// These are deliberately just data, not behavior - applying one is nothing
// more than storage/settings.js#applySettingsPatch with a starting point of
// defaultSettings() instead of the current settings. See
// commands/presetCommand.js for how they're applied.
// ---------------------------------------------------------------------------

import { defaultSettings } from "./migrations.js";

const ALL_OFF_STATUS = { statusHealth: false, statusHunger: false, statusArmor: false, statusXp: false, statusGameMode: false };

export const PRESET_PATCHES = {
  // Coordinates, direction, active waypoint - nothing else. Smallest possible HUD.
  minimal: {
    coordinates: true,
    compass: true,
    biome: false,
    time: false,
    weather: false,
    moonPhase: false,
    ...ALL_OFF_STATUS,
    movement: false,
    home: false,
    death: false,
    waypoint: true,
    radar: false,
    density: "compact"
  },
  // Coordinates, direction, biome, dimension (shown automatically outside
  // Overworld), time, weather, waypoint - built for exploring.
  explorer: {
    coordinates: true,
    compass: true,
    biome: true,
    time: true,
    weather: true,
    moonPhase: false,
    ...ALL_OFF_STATUS,
    movement: false,
    home: false,
    death: true,
    waypoint: true,
    radar: false,
    density: "normal"
  },
  // Coordinates, health/food/armor/XP, time, waypoint - built for survival play.
  survival: {
    coordinates: true,
    compass: true,
    biome: false,
    time: true,
    weather: false,
    moonPhase: false,
    statusHealth: true,
    statusHunger: true,
    statusArmor: true,
    statusXp: true,
    statusGameMode: false,
    movement: false,
    home: true,
    death: true,
    waypoint: true,
    radar: false,
    density: "normal"
  },
  // Compass, active waypoint, distance/direction, coordinates, dimension - built for pure navigation.
  navigator: {
    coordinates: true,
    compassStyle: "strip",
    compass: true,
    biome: false,
    time: false,
    weather: false,
    moonPhase: false,
    ...ALL_OFF_STATUS,
    movement: false,
    home: true,
    death: true,
    waypoint: true,
    radar: false,
    density: "normal"
  },
  // Everything Wayfinder supports, toggled on.
  full: {
    coordinates: true,
    compass: true,
    biome: true,
    time: true,
    weather: true,
    moonPhase: true,
    statusHealth: true,
    statusHunger: true,
    statusArmor: true,
    statusXp: true,
    statusGameMode: true,
    movement: true,
    home: true,
    death: true,
    waypoint: true,
    radar: true,
    radarShowNames: true,
    radarShowDistance: true,
    radarShowDirection: true,
    density: "detailed"
  }
};

export const PRESET_DESCRIPTIONS = {
  minimal: "Coordinates, direction, and active waypoint only - the smallest HUD.",
  explorer: "Coordinates, direction, biome, time, weather, and waypoint - built for exploring.",
  survival: "Coordinates, health/food/armor/XP, time, and waypoint - built for survival play.",
  navigator: "Compass strip, active waypoint, and coordinates - built for pure navigation.",
  full: "Everything Wayfinder supports, all turned on."
};

/** Returns a complete settings object: defaults with the named preset's patch applied on top. */
export function buildPresetSettings(presetName) {
  const patch = PRESET_PATCHES[presetName];
  if (!patch) return null;
  return { ...defaultSettings(), ...patch };
}
