// core/constants.js
// ---------------------------------------------------------------------------
// Single source of truth for every namespaced identifier and tuning knob used
// across the addon. Keeping these in one place makes it easy to audit what
// Wayfinder creates in the world (important for the cleanup/removal story)
// and easy for Steps 4-5 to extend without hunting through every file.
// ---------------------------------------------------------------------------

// Versioned per-feature storage envelopes. Each feature that stores JSON
// tracks its own version independently (rather than one global "data
// version") so a schema change in one feature never forces an unrelated
// migration pass over another. storage/migrations.js reads these.
export const DEATH_HISTORY_VERSION = 2; // v2 (Step 2): added `dimension` per entry
export const SETTINGS_VERSION = 4; // v4 (2.0 Step 1): degrees, chunk, nether coords, light, session, time format, radar entries, arrival sound
export const WAYPOINTS_VERSION = 2; // v2 (Step 3): added id, category, createdAtTick, optional link
export const HOME_VERSION = 1; // v1 (Step 2): home became a JSON envelope with `dimension`

// Addon version - shown in the menu/About screen and used by the onboarding
// flow (player/onboarding.js) to send a one-time "updated" notice and a
// refreshed guide book to returning players.
export const ADDON_VERSION = "2.0.0";
export const ADDON_VERSION_CODE = 20000; // major*10000 + minor*100 + patch
export const GUIDE_BOOK_VERSION = 2; // bump whenever the guide book's pages change

// Legacy scoreboard objective id used by Wayfinder HUD v1.1.0 and earlier.
// v1.2.0+ no longer creates or uses this objective (see core/legacyCleanup.js),
// but we keep the id here, namespaced, so the cleanup code and this file agree
// on exactly what to look for and remove.
export const LEGACY_OBJECTIVE_ID = "wayfinder_hud";

// Dynamic property keys. Every key Wayfinder ever writes is listed here so
// there is one authoritative list of "everything this addon puts in the
// world/player save data" - useful for both cleanup and documentation.
export const KEYS = {
  home: "wayfinder:home",
  deathHistory: "wayfinder:deaths",
  hasBook: "wayfinder:hasBook",
  hudVisible: "wayfinder:hudVisible",
  settings: "wayfinder:settings",
  waypoints: "wayfinder:waypoints",
  waypointSeq: "wayfinder:waypointSeq",
  activeTarget: "wayfinder:activeTarget",
  // 2.0: per-player onboarding state (see player/onboarding.js)
  lastSeenVersion: "wayfinder:lastSeenVersion",
  guideBookVersion: "wayfinder:guideBookVersion"
};

// Overworld is used as the assumed dimension when migrating pre-Step-2 data
// that never recorded a dimension (Step 1 had no dimension awareness at all).
export const DEFAULT_DIMENSION = "minecraft:overworld";
export const NETHER_DIMENSION = "minecraft:nether";

// Increased from Step 2's 15. Each waypoint is a small JSON object
// (well under 100 bytes even with the Step 3 fields), so 25 per player stays
// comfortably within dynamic property size limits while giving explorers
// meaningfully more room. Centralized here so a future step (or a
// server-configurable setting, per the Step 3 request) can change it in one
// place - nothing else hardcodes this number.
export const MAX_WAYPOINTS = 25;
export const MAX_WAYPOINT_NAME_LENGTH = 24;

// Preset categories offered by the command/UI autocomplete. Storage itself
// does not enforce this list (see storage/migrations.js) - any string is
// preserved on load - so a future step can offer more without a migration.
export const WAYPOINT_CATEGORIES = ["home", "village", "mine", "stronghold", "portal", "base", "farm", "other"];
export const DEFAULT_WAYPOINT_CATEGORY = "other";

// Tiered update engine cadences (see core/updateEngine.js). Each tier only
// recomputes the slice of HUD data that actually needs that cadence - cheap,
// fast-changing values (position/facing) refresh often; expensive or
// slow-changing values (biome, time, status, navigation math) refresh less
// often but are cached so the fast tier can compose a full HUD every cycle
// without recomputing everything.
export const TUNING = {
  fastTicks: 10, // 0.5s - position/facing + compose & render
  mediumTicks: 20, // 1s - distance/direction to home/death/target, radar, arrival detection, movement
  slowTicks: 60, // 3s - biome, time, status (health/xp/hunger/armor/gamemode), weather, moon phase
  verySlowTicks: 20 * 30, // 30s - persistent-data maintenance sweep
  radarRadius: 64, // default; per-player configurable via settings.radarMaxDistance
  radarMinDistance: 8,
  radarMaxDistanceLimit: 128, // hard ceiling - see storage/migrations.js clamp
  radarMaxEntries: 2, // default; per-player configurable via settings.radarMaxEntries
  radarMaxEntriesLimit: 5,
  maxDeathHistory: 5,
  // Radius (blocks, horizontal+vertical combined via 3D distance) within
  // which a player is considered to have "arrived" at their active target.
  arrivalRadius: 10,
  // The Bedrock action bar fades out a few seconds after the last
  // setActionBar call. 1.x skipped re-sending unchanged text, which made the
  // HUD of a player standing still fade away. The renderer now re-sends the
  // same text at least this often (2.0 fix - see hud/hudRenderer.js).
  renderKeepAliveTicks: 30,
  // Session-stats movement sampling: a single medium-tier step longer than
  // this (blocks) is treated as a teleport/respawn, not travel.
  teleportThreshold: 60,
  // How many ticks must pass before we log the *same* recurring error again.
  // Prevents one broken player/entity from spamming the content log every tick.
  errorLogThrottleTicks: 20 * 30 // 30 seconds
};

// Per-player update-frequency profiles (Step 4). Each is a SKIP DIVISOR
// applied on top of the fixed, safe global tier cadences above - never a
// faster-than-baseline interval. A divisor of 1 means "every cycle" (the
// existing Step 1-3 baseline behavior); 2 means "every other cycle" (half
// the effective rate, for lower-end devices). This deliberately does NOT
// create additional system.runInterval calls - see core/updateEngine.js.
export const UPDATE_PROFILES = {
  performance: { fast: 2, medium: 2, slow: 2 },
  balanced: { fast: 1, medium: 1, slow: 1 }, // default - identical to pre-Step-4 behavior
  responsive: { fast: 1, medium: 1, slow: 1, mediumPiggybackOnFast: true } // medium-tier data also refreshes every fast tick
};
export const DEFAULT_UPDATE_PROFILE = "balanced";

export const DENSITY_LEVELS = ["compact", "normal", "detailed"];
export const DEFAULT_DENSITY = "normal";

export const HUD_PRESETS = ["minimal", "explorer", "survival", "navigator", "builder", "full"];

export const TIME_FORMATS = ["24h", "12h"];
export const DEFAULT_TIME_FORMAT = "24h";

export const PREFIX = "§b[Wayfinder]§f ";
