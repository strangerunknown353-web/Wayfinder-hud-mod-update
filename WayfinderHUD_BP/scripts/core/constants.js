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
export const DEATH_HISTORY_VERSION = 3; // v3 (2.0 Step 2): id, cause, killer, day, real time
export const SETTINGS_VERSION = 7; // v7 (2.0 Step 4): looking-at, danger radar, effects, tool durability, slime chunks, discovery/milestone alerts
//   v6 (2.0 Step 3): HUD position, theme, status bars, ribbon compass, sound set, toasts
//   v5 (2.0 Step 2): trail, beam, ETA, portals, nearby, death timer, sort
//   v4 (2.0 Step 1): degrees, chunk, nether coords, light, session, time format, radar entries, arrival sound
export const WAYPOINTS_VERSION = 3; // v3 (2.0 Step 2): color, icon, favorite, note, visits
export const HOME_VERSION = 1; // v1 (Step 2): home became a JSON envelope with `dimension`
export const PUBLIC_WAYPOINTS_VERSION = 1; // world-level shared waypoints (2.0 Step 2)
export const ROUTE_VERSION = 1; // multi-stop routes (2.0 Step 2)

// Addon version - shown in the menu/About screen and used by the onboarding
// flow (player/onboarding.js) to send a one-time "updated" notice and a
// refreshed guide book to returning players.
export const ADDON_VERSION = "2.0.1";
export const ADDON_VERSION_CODE = 20001; // major*10000 + minor*100 + patch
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
  guideBookVersion: "wayfinder:guideBookVersion",
  // 2.0 Step 2
  backPoint: "wayfinder:back", // player: last position before a teleport / dimension change
  route: "wayfinder:route", // player: active multi-stop route
  publicWaypoints: "wayfinder:public", // WORLD dynamic property: shared waypoints
  // 2.0 Step 4
  stats: "wayfinder:stats", // lifetime stats + milestones
  biomes: "wayfinder:biomes", // discovered biome ids
  starterKit: "wayfinder:starterKit", // 1 once the free Wayfinder Compass was given
  // 2.0 Step 5
  worldConfig: "wayfinder:config" // WORLD dynamic property: server settings (/wayfinder:admin)
};

// 2.0 Step 4: custom items (behavior pack items/, resource pack textures).
export const ITEMS = {
  compass: "wayfinder:compass",
  marker: "wayfinder:waypoint_marker",
  recallMap: "wayfinder:recall_map",
  journal: "wayfinder:explorer_journal"
};
export const STATS_VERSION = 1;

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
export const MAX_WAYPOINTS = 50; // 2.0: was 25
export const MAX_WAYPOINT_NOTE_LENGTH = 60;
export const MAX_PUBLIC_WAYPOINTS = 100; // world-wide
export const MAX_ROUTE_STOPS = 12;
export const MAX_WAYPOINT_NAME_LENGTH = 24;

// Preset categories offered by the command/UI autocomplete. Storage itself
// does not enforce this list (see storage/migrations.js) - any string is
// preserved on load - so a future step can offer more without a migration.
export const WAYPOINT_CATEGORIES = ["home", "village", "mine", "stronghold", "portal", "base", "farm", "spawner", "structure", "loot", "other"];

// 2.0 Step 2: waypoint colours (Minecraft formatting codes) and icons.
// Icons are restricted to glyphs from Unicode blocks Wayfinder already used
// safely in 1.x (Geometric Shapes, Misc Symbols, Dingbats).
export const WAYPOINT_COLORS = {
  yellow: "§e",
  gold: "§6",
  red: "§c",
  pink: "§d",
  purple: "§5",
  blue: "§9",
  aqua: "§b",
  green: "§a",
  white: "§f",
  gray: "§7"
};
export const WAYPOINT_ICONS = {
  diamond: "◆",
  star: "★",
  circle: "●",
  square: "■",
  triangle: "▲",
  heart: "♥",
  spade: "♠",
  club: "♣",
  sun: "☀",
  house: "⌂",
  sparkle: "✦",
  cross: "✚"
};
// Default look per category, used for new waypoints and for v2 -> v3 migration.
export const CATEGORY_STYLE = {
  home: { color: "green", icon: "house" },
  village: { color: "gold", icon: "house" },
  mine: { color: "gray", icon: "triangle" },
  stronghold: { color: "purple", icon: "star" },
  portal: { color: "pink", icon: "sparkle" },
  base: { color: "aqua", icon: "square" },
  farm: { color: "green", icon: "club" },
  spawner: { color: "red", icon: "cross" },
  structure: { color: "blue", icon: "star" },
  loot: { color: "yellow", icon: "diamond" },
  other: { color: "yellow", icon: "diamond" }
};
export const WAYPOINT_SORTS = ["nearest", "name", "newest", "category"];

// Guide-trail particle styles (settings.trailStyle -> particle id).
export const TRAIL_STYLES = {
  sparkle: "minecraft:endrod",
  flame: "minecraft:basic_flame_particle",
  soul: "minecraft:blue_flame_particle",
  happy: "minecraft:villager_happy"
};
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
  maxDeathHistory: 10, // 2.0: was 5
  // 2.0 Step 2 navigation tuning
  itemDespawnSeconds: 300, // dropped items despawn after 5 minutes (loaded chunks)
  breadcrumbSpacing: 16, // blocks between breadcrumbs
  breadcrumbMax: 64,
  shareExpiryTicks: 20 * 60 * 5, // pending waypoint shares expire after 5 minutes
  trailLength: 6, // particles per trail pulse
  beamRange: 64, // horizontal blocks within which the target beam is drawn
  nearbyWaypointRange: 96,
  portalDedupeRadius: 16, // an existing portal waypoint this close is updated instead of duplicated
  toastTicks: 80, // HUD toast line lifetime (4s)
  lookRange: 12, // "looking at" ray length (blocks)
  dangerRange: 24, // hostile mob scan radius
  itemUseDebounceTicks: 8, // ignore a second use event for the same item within this window
  toolWarnPercent: 10, // warn once when the held tool drops to this durability %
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

// Where the HUD is drawn. "actionbar" is the vanilla spot above the hotbar.
// The panel positions are drawn by the Wayfinder resource pack
// (ui/hud_screen.json) from the TITLE text: the HUD is sent as a title that
// starts with a plain-ASCII marker naming the panel, the matching panel
// shows it, and the vanilla title is hidden while a marker is present.
// 2.0.1: 2.0.0 read the action-bar text instead, but the game exposes no UI
// binding for it, so the panels drew empty. #hud_title_text_string is the
// binding the vanilla title display itself uses.
export const HUD_POSITIONS = {
  actionbar: "",
  top_left: "_wf1_",
  top_right: "_wf2_",
  middle_left: "_wf3_",
  middle_right: "_wf4_"
};
// Used automatically instead of top_left when the world shows the vanilla
// coordinates / days-played readout, which occupies the top-left corner.
export const TOP_LEFT_LOW_MARKER = "_wf5_";
export const DEFAULT_HUD_POSITION = "top_left";

// 2.0 Step 3: colour themes - a remap of Minecraft colour codes applied to
// the finished HUD text (hud/themes.js). Red stays red in every theme so
// danger (low light, death, low health) always reads as danger.
export const THEMES = ["classic", "ocean", "nether", "ender", "contrast", "mono"];
export const STATUS_STYLES = ["numbers", "bars"];
export const SOUND_SETS = ["wayfinder", "vanilla"];
export const COMPASS_STYLES = ["arrow", "strip", "ribbon"];

export const TIME_FORMATS = ["24h", "12h"];
export const DEFAULT_TIME_FORMAT = "24h";

export const PREFIX = "§b[Wayfinder]§f ";
