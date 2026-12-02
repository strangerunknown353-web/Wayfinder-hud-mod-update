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
    netherCoords: true,
    nearbyWaypoint: true,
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
    dangerRadar: true,
    toolDurability: true,
    effects: true,
    home: true,
    death: true,
    waypoint: true,
    radar: false,
    density: "detailed"
  },
  // Compass, active waypoint, distance/direction, coordinates, dimension - built for pure navigation.
  navigator: {
    coordinates: true,
    compassStyle: "ribbon",
    compass: true,
    compassDegrees: true,
    netherCoords: true,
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
  // 2.0: for building and technical play - exact position, chunk borders,
  // light level (mob-proofing), heading in degrees.
  builder: {
    coordinates: true,
    coordinatesFormat: "full",
    compass: true,
    compassDegrees: true,
    chunkInfo: true,
    lightLevel: true,
    lookingAt: true,
    biome: true,
    time: true,
    weather: false,
    moonPhase: false,
    ...ALL_OFF_STATUS,
    movement: false,
    home: true,
    death: false,
    waypoint: true,
    radar: false,
    density: "detailed"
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
    compassDegrees: true,
    chunkInfo: true,
    netherCoords: true,
    lightLevel: true,
    sessionStats: true,
    nearbyWaypoint: true,
    lookingAt: true,
    dangerRadar: true,
    effects: true,
    toolDurability: true,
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
  explorer: "Coordinates, Nether coords, direction, biome, time, weather, and waypoint - built for exploring.",
  survival: "Health/food/armor/XP bars, danger radar, effects, tool durability - built for survival play.",
  navigator: "Compass ribbon with target marker, degrees, active waypoint, coordinates and Nether coords - built for pure navigation.",
  builder: "Exact coordinates, chunk + slime chunks, light level, looking-at and degrees - built for building.",
  full: "Everything Wayfinder supports, all turned on."
};

// 2.0: personal preferences that are NOT about HUD layout. In 1.x applying
// a preset silently reset these to defaults too (e.g. switching preset
// turned your symbol style or update profile back). They are now carried
// over from the player's current settings.
const PRESERVED_PREFERENCES = [
  "symbolStyle",
  "updateProfile",
  "timeFormat",
  "sounds",
  "particles",
  "arrivalSound",
  "arrivalAutoDeactivate",
  "radarMaxDistance",
  "radarMaxEntries",
  "guideTrail",
  "trailStyle",
  "targetBeam",
  "showEta",
  "deathTimer",
  "autoPortals",
  "waypointSort",
  "hudPosition",
  "theme",
  "statusStyle",
  "soundSet",
  "hudTitle",
  "toasts"
];

/**
 * Returns a complete settings object: defaults, then the named preset's patch,
 * with the player's personal preferences (above) carried over from `current`.
 */
export function buildPresetSettings(presetName, current) {
  const patch = PRESET_PATCHES[presetName];
  if (!patch) return null;
  const preserved = {};
  if (current) for (const key of PRESERVED_PREFERENCES) if (key in current) preserved[key] = current[key];
  return { ...defaultSettings(), ...preserved, ...patch };
}
