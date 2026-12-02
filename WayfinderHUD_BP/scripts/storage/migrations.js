// storage/migrations.js
// ---------------------------------------------------------------------------
// Explicit, versioned migration for every JSON-shaped piece of player data
// Wayfinder stores. Each feature has its own version number (see
// core/constants.js) and its own migrate function here, so a schema change
// in one feature never triggers a migration pass over unrelated data.
//
// Migration is always lazy and per-player, on read - there is no eager
// world-wide scan, because offline players can't be reached by any script
// anyway (see core/legacyCleanup.js for the full explanation).
// ---------------------------------------------------------------------------

import {
  DEATH_HISTORY_VERSION,
  SETTINGS_VERSION,
  WAYPOINTS_VERSION,
  DEFAULT_DIMENSION,
  MAX_WAYPOINT_NAME_LENGTH,
  DEFAULT_WAYPOINT_CATEGORY,
  TUNING,
  DENSITY_LEVELS,
  DEFAULT_DENSITY,
  DEFAULT_UPDATE_PROFILE,
  UPDATE_PROFILES,
  TIME_FORMATS,
  DEFAULT_TIME_FORMAT,
  MAX_WAYPOINT_NOTE_LENGTH,
  WAYPOINT_COLORS,
  WAYPOINT_ICONS,
  CATEGORY_STYLE,
  WAYPOINT_SORTS,
  TRAIL_STYLES,
  PUBLIC_WAYPOINTS_VERSION,
  MAX_PUBLIC_WAYPOINTS,
  HUD_POSITIONS,
  DEFAULT_HUD_POSITION,
  THEMES,
  STATUS_STYLES,
  SOUND_SETS,
  COMPASS_STYLES
} from "../core/constants.js";
import { isValidVector3 } from "./dynamicProperties.js";

function isValidDimensionId(value) {
  return typeof value === "string" && value.length > 0;
}

/**
 * Normalizes stored death history into the current versioned shape:
 *   { v: 2, entries: [{x,y,z,dimension}, ...] }
 *
 * Handles: missing data, the Step 1 bare-array format (v0), the Step 1
 * versioned-but-dimensionless format (v1), the current format (v2), and
 * malformed/corrupted data. Individual malformed entries are dropped rather
 * than discarding the whole history; entries missing a dimension (anything
 * saved before Step 2) default to the Overworld, since Step 1 had no
 * dimension awareness and could only have been recorded there in practice
 * for the vast majority of players - if that assumption is wrong for a
 * specific old entry, the distance line simply won't be able to tell, which
 * is a documented limitation, not a crash.
 */
export function migrateDeathHistory(parsed) {
  if (parsed === undefined || parsed === null) {
    return { v: DEATH_HISTORY_VERSION, entries: [] };
  }

  // v0 (Step 1): a bare array of points.
  // v1/v2 (Step 1.2.0 / Step 2): { v, entries }.
  const rawEntries = Array.isArray(parsed) ? parsed : Array.isArray(parsed.entries) ? parsed.entries : null;

  if (rawEntries === null) {
    return { v: DEATH_HISTORY_VERSION, entries: [] };
  }

  // v3 (2.0 Step 2) adds optional metadata. Older entries get a
  // deterministic id from their position and no cause/day/time, which the
  // UI shows as "unknown" rather than inventing values.
  const entries = rawEntries.filter(isValidVector3).map((p) => {
    const entry = {
      id: typeof p.id === "string" && p.id.length > 0 ? p.id : `d_${Math.floor(p.x)}_${Math.floor(p.y)}_${Math.floor(p.z)}`,
      x: p.x,
      y: p.y,
      z: p.z,
      dimension: isValidDimensionId(p.dimension) ? p.dimension : DEFAULT_DIMENSION
    };
    if (typeof p.cause === "string" && p.cause.length > 0) entry.cause = p.cause.slice(0, 40);
    if (typeof p.killer === "string" && p.killer.length > 0) entry.killer = p.killer.slice(0, 60);
    if (Number.isFinite(p.day)) entry.day = p.day;
    if (Number.isFinite(p.time)) entry.time = p.time;
    return entry;
  });

  return { v: DEATH_HISTORY_VERSION, entries };
}

const STATUS_KEYS = ["statusHealth", "statusHunger", "statusArmor", "statusXp", "statusGameMode"];

const DEFAULT_SETTINGS = {
  v: SETTINGS_VERSION,
  coordinates: true,
  coordinatesFormat: "compact", // "compact" | "full"
  compass: true,
  compassStyle: "arrow", // "arrow" | "strip"
  biome: true,
  time: true,
  weather: false, // Step 4, opt-in - see README.md (Architecture section) for the Dimension.getWeather() pre-release caveat
  moonPhase: false, // Step 4, opt-in
  statusHealth: false, // Step 4: replaces the single Step 2/3 `status` toggle - see migration below
  statusHunger: false,
  statusArmor: false,
  statusXp: false,
  statusGameMode: false,
  movement: false, // Step 4, opt-in
  // --- 2.0 Step 1 additions (all opt-in except arrivalSound) ---
  compassDegrees: false, // append exact heading in degrees to the compass line
  chunkInfo: false, // chunk coordinates + position inside the chunk
  netherCoords: false, // equivalent coordinates in the linked dimension (Overworld <-> Nether)
  lightLevel: false, // light level at the player's feet, with a mob-spawn warning at 0
  sessionStats: false, // session play time + distance travelled
  arrivalSound: true, // play a chime on arrival at the active target
  // --- 2.0 Step 2 additions ---
  guideTrail: true, // animated particle trail toward the active target (only you see it)
  trailStyle: "sparkle", // key of TRAIL_STYLES
  targetBeam: true, // particle beam at the target when within TUNING.beamRange
  showEta: true, // ETA on the target line while moving
  deathTimer: true, // item-despawn countdown on the death line
  autoPortals: true, // auto-save linked portal waypoints on Overworld <-> Nether travel
  nearbyWaypoint: false, // HUD line: your nearest waypoint (other than the target)
  waypointSort: "nearest", // waypoint menu order
  // --- 2.0 Step 3 additions ---
  hudPosition: DEFAULT_HUD_POSITION, // key of HUD_POSITIONS
  theme: "classic", // one of THEMES
  statusStyle: "bars", // "numbers" | "bars"
  soundSet: "wayfinder", // "wayfinder" (resource-pack sounds) | "vanilla"
  hudTitle: false, // "WAYFINDER" header line at the top of the panel
  // --- 2.0 Step 4 additions ---
  lookingAt: false, // block / mob under your crosshair
  dangerRadar: false, // hostile mobs nearby + nearest one
  effects: false, // active status effects with time left
  toolDurability: false, // held item durability (+ low-durability warning)
  slimeChunks: true, // mark slime chunks on the chunk line (Overworld)
  discoveryAlerts: true, // toast + sound when you find a new biome
  milestoneAlerts: true, // toast + title + reward when you reach a milestone
  toasts: true, // short highlighted notification line at the top of the HUD
  sounds: true, // feedback sounds for actions (utilities/feedback.js) - heard only by you
  particles: true, // short particle bursts for actions (arrival, set home, new waypoint)
  timeFormat: DEFAULT_TIME_FORMAT, // "24h" | "12h"
  radarMaxEntries: TUNING.radarMaxEntries, // 1..TUNING.radarMaxEntriesLimit
  home: true,
  death: true,
  waypoint: true,
  radar: true,
  radarShowNames: true,
  radarShowDistance: true,
  radarShowDirection: true,
  radarMaxDistance: TUNING.radarRadius,
  symbolStyle: "icons", // "icons" | "text"
  arrivalAutoDeactivate: false,
  density: DEFAULT_DENSITY, // "compact" | "normal" | "detailed"
  updateProfile: DEFAULT_UPDATE_PROFILE // "performance" | "balanced" | "responsive"
};

export const BOOLEAN_SETTING_KEYS = [
  "coordinates",
  "compass",
  "compassDegrees",
  "chunkInfo",
  "netherCoords",
  "biome",
  "time",
  "weather",
  "moonPhase",
  ...STATUS_KEYS,
  "movement",
  "lightLevel",
  "sessionStats",
  "home",
  "death",
  "waypoint",
  "arrivalSound",
  "guideTrail",
  "targetBeam",
  "showEta",
  "deathTimer",
  "autoPortals",
  "nearbyWaypoint",
  "hudTitle",
  "toasts",
  "lookingAt",
  "dangerRadar",
  "effects",
  "toolDurability",
  "slimeChunks",
  "discoveryAlerts",
  "milestoneAlerts",
  "sounds",
  "particles",
  "radar",
  "radarShowNames",
  "radarShowDistance",
  "radarShowDirection",
  "arrivalAutoDeactivate"
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Normalizes stored settings into the current versioned shape, individually
 * validating every field. Any missing or invalid field falls back to its
 * default rather than invalidating the whole settings object - a single
 * corrupted field (e.g. a hand-edited or partially-written value) can never
 * take down every other setting.
 *
 * Special one-time migration: Step 2/3 had a single `status` boolean
 * covering health+XP+hunger together. If this looks like pre-Step-4 data
 * (a boolean `status` field present, but none of the five new independent
 * statusX keys yet) that old value is propagated to all five new toggles.
 * Already-migrated Step 4 data always uses its own individual fields.
 *
 * v3 -> v4 (2.0 Step 1) needs no special handling: every new field simply
 * takes its default when absent, so a 1.6 player keeps every choice they
 * made and sees no new HUD lines until they opt in.
 */
export function migrateSettings(parsed) {
  const source = parsed && typeof parsed === "object" ? parsed : {};
  const result = { v: SETTINGS_VERSION };

  const isLegacyStatusData = typeof source.status === "boolean" && !STATUS_KEYS.some((k) => typeof source[k] === "boolean");

  for (const key of BOOLEAN_SETTING_KEYS) {
    if (isLegacyStatusData && STATUS_KEYS.includes(key)) {
      result[key] = source.status;
    } else {
      result[key] = typeof source[key] === "boolean" ? source[key] : DEFAULT_SETTINGS[key];
    }
  }

  result.coordinatesFormat = source.coordinatesFormat === "full" ? "full" : "compact";
  result.compassStyle = COMPASS_STYLES.includes(source.compassStyle) ? source.compassStyle : "arrow";
  result.hudPosition = source.hudPosition in HUD_POSITIONS ? source.hudPosition : DEFAULT_HUD_POSITION;
  result.theme = THEMES.includes(source.theme) ? source.theme : "classic";
  result.statusStyle = STATUS_STYLES.includes(source.statusStyle) ? source.statusStyle : DEFAULT_SETTINGS.statusStyle;
  result.soundSet = SOUND_SETS.includes(source.soundSet) ? source.soundSet : "wayfinder";
  result.symbolStyle = source.symbolStyle === "text" ? "text" : "icons";
  result.density = DENSITY_LEVELS.includes(source.density) ? source.density : DEFAULT_DENSITY;
  result.updateProfile = Object.keys(UPDATE_PROFILES).includes(source.updateProfile) ? source.updateProfile : DEFAULT_UPDATE_PROFILE;
  result.trailStyle = Object.keys(TRAIL_STYLES).includes(source.trailStyle) ? source.trailStyle : DEFAULT_SETTINGS.trailStyle;
  result.waypointSort = WAYPOINT_SORTS.includes(source.waypointSort) ? source.waypointSort : DEFAULT_SETTINGS.waypointSort;
  result.timeFormat = TIME_FORMATS.includes(source.timeFormat) ? source.timeFormat : DEFAULT_TIME_FORMAT;

  result.radarMaxEntries = Number.isFinite(source.radarMaxEntries)
    ? clamp(Math.round(source.radarMaxEntries), 1, TUNING.radarMaxEntriesLimit)
    : DEFAULT_SETTINGS.radarMaxEntries;

  result.radarMaxDistance = Number.isFinite(source.radarMaxDistance)
    ? clamp(Math.round(source.radarMaxDistance), TUNING.radarMinDistance, TUNING.radarMaxDistanceLimit)
    : DEFAULT_SETTINGS.radarMaxDistance;

  return result;
}

export function defaultSettings() {
  return { ...DEFAULT_SETTINGS };
}

/**
 * Deterministic fallback id for a waypoint that predates Step 3 (Step 2
 * waypoints had no `id` field at all). Derived from the name rather than
 * randomly generated so that repeated lazy reads of the same un-migrated
 * data produce the SAME id every time, without needing to write anything
 * back immediately - consistent with this addon's lazy, read-time migration
 * approach everywhere else. Once a player interacts with the waypoint
 * through any command that re-saves it, it gets a real sequence-based id
 * (see navigation/waypoints.js) and this fallback no longer applies to it.
 */
function legacyIdFor(name) {
  return `legacy_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
}

/**
 * Normalizes stored waypoints into the current versioned shape:
 *   { v: 2, entries: [{id, name, x, y, z, dimension, category, createdAtTick, link?}, ...] }
 *
 * Individually malformed entries are dropped rather than discarding the
 * whole list. Step 2 entries (no id/category/createdAtTick) are upgraded
 * in place with sane defaults.
 */
export function migrateWaypoints(parsed) {
  const rawEntries = parsed && Array.isArray(parsed.entries) ? parsed.entries : [];

  const entries = rawEntries
    .filter((entry) => entry && typeof entry.name === "string" && entry.name.length > 0 && isValidVector3(entry))
    .map((entry) => {
      const name = entry.name.slice(0, MAX_WAYPOINT_NAME_LENGTH);
      const waypoint = {
        id: typeof entry.id === "string" && entry.id.length > 0 ? entry.id : legacyIdFor(name),
        name,
        x: entry.x,
        y: entry.y,
        z: entry.z,
        dimension: isValidDimensionId(entry.dimension) ? entry.dimension : DEFAULT_DIMENSION,
        category: typeof entry.category === "string" && entry.category.length > 0 ? entry.category : DEFAULT_WAYPOINT_CATEGORY,
        createdAtTick: Number.isFinite(entry.createdAtTick) ? entry.createdAtTick : 0
      };
      // v3 (2.0 Step 2): look + organisation fields, defaulted per category.
      const style = CATEGORY_STYLE[waypoint.category] ?? CATEGORY_STYLE.other;
      waypoint.color = typeof entry.color === "string" && entry.color in WAYPOINT_COLORS ? entry.color : style.color;
      waypoint.icon = typeof entry.icon === "string" && entry.icon in WAYPOINT_ICONS ? entry.icon : style.icon;
      waypoint.favorite = entry.favorite === true;
      waypoint.note = typeof entry.note === "string" ? entry.note.slice(0, MAX_WAYPOINT_NOTE_LENGTH) : "";
      waypoint.visits = Number.isFinite(entry.visits) && entry.visits > 0 ? Math.floor(entry.visits) : 0;
      if (Number.isFinite(entry.createdAt)) waypoint.createdAt = entry.createdAt;
      // Optional portal link: {x, y, z, dimension} for the "other side."
      if (entry.link && isValidVector3(entry.link) && isValidDimensionId(entry.link.dimension)) {
        waypoint.link = { x: entry.link.x, y: entry.link.y, z: entry.link.z, dimension: entry.link.dimension };
      }
      return waypoint;
    });

  return { v: WAYPOINTS_VERSION, entries };
}

/**
 * 2.0 Step 2: world-level public waypoints.
 *   { v: 1, seq, entries: [{ id, name, x, y, z, dimension, category, color, icon, note, owner, ownerId, createdAt }] }
 * Reuses the waypoint migration for the shared fields, then validates the
 * owner fields individually.
 */
export function migratePublicWaypoints(parsed) {
  const source = parsed && typeof parsed === "object" ? parsed : {};
  const base = migrateWaypoints({ entries: Array.isArray(source.entries) ? source.entries : [] }).entries;
  const rawById = new Map((Array.isArray(source.entries) ? source.entries : []).filter((e) => e && typeof e.id === "string").map((e) => [e.id, e]));
  const entries = base.slice(0, MAX_PUBLIC_WAYPOINTS).map((wp) => {
    const raw = rawById.get(wp.id) ?? {};
    return {
      ...wp,
      owner: typeof raw.owner === "string" ? raw.owner.slice(0, 32) : "Unknown",
      ownerId: typeof raw.ownerId === "string" ? raw.ownerId : ""
    };
  });
  const seq = Number.isFinite(source.seq) ? Math.floor(source.seq) : entries.length;
  return { v: PUBLIC_WAYPOINTS_VERSION, seq, entries };
}
