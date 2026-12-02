// storage/settings.js
// ---------------------------------------------------------------------------
// Per-player settings, with a small in-memory read cache (Step 4 performance
// fix - see README.md (Architecture section)).
//
// Before Step 4, getSettings() was called by the fast, medium, AND slow HUD
// tiers separately, every single tick they each ran - meaning a full
// JSON.parse of the same unchanged data happened up to three times per
// player per second. Settings change rarely (only when a player actively
// runs a settings command or the UI), so they're an ideal candidate for
// caching: read once, reuse until something actually writes a change.
//
// The cache is intentionally as simple as possible: a Map from player id to
// the last-migrated settings object, invalidated (deleted) by every write.
// Nothing here is persisted - it's purely a runtime read optimization on top
// of the same dynamic-property storage as before.
// ---------------------------------------------------------------------------

import { KEYS } from "../core/constants.js";
import { readJSON, writeJSON } from "./dynamicProperties.js";
import { migrateSettings, defaultSettings } from "./migrations.js";

const settingsCache = new Map(); // playerId -> migrated settings object

/** Returns the player's full settings object, migrated/defaulted as needed. */
export function getSettings(player) {
  const cached = settingsCache.get(player.id);
  if (cached) return cached;

  const parsed = readJSON(player, KEYS.settings, undefined);
  const settings = migrateSettings(parsed);
  settingsCache.set(player.id, settings);
  return settings;
}

// 2.0: change listeners, so the HUD can refresh immediately after a
// settings change instead of waiting up to 3s for the slow tier to notice.
const changeListeners = [];

/** Registers fn(player, settings) to be called after every settings write. */
export function onSettingsChanged(fn) {
  changeListeners.push(fn);
}

/**
 * Every write is normalized through migrateSettings (2.0 fix). In 1.x only
 * setRadarMaxDistance normalized; applySettingsPatch/setStyleSetting saved
 * whatever they were given, so an out-of-range slider value or a bad enum
 * could be persisted and only corrected on the next read.
 */
function saveSettings(player, settings) {
  const normalized = migrateSettings(settings);
  writeJSON(player, KEYS.settings, normalized);
  settingsCache.set(player.id, normalized);
  for (const fn of changeListeners) {
    try {
      fn(player, normalized);
    } catch {
      // a listener must never be able to break a settings write
    }
  }
  return normalized;
}

/** Sets a single boolean toggle (see migrations.js#BOOLEAN_SETTING_KEYS for valid keys). */
export function setBooleanSetting(player, key, value) {
  return saveSettings(player, { ...getSettings(player), [key]: !!value });
}

/** Sets one of the small enum-valued style settings. Caller validates `value` is legal for `key`. */
export function setStyleSetting(player, key, value) {
  return saveSettings(player, { ...getSettings(player), [key]: value });
}

/** Sets radarMaxDistance, clamped to [TUNING.radarMinDistance, TUNING.radarMaxDistanceLimit]. */
export function setRadarMaxDistance(player, value) {
  // saveSettings normalizes through migrateSettings, so migrations.js stays
  // the single place responsible for the clamp bounds.
  return saveSettings(player, { ...getSettings(player), radarMaxDistance: value });
}

export function resetSettings(player) {
  saveSettings(player, defaultSettings());
}

/** Applies a batch of settings changes (used by HUD presets - see storage/presets.js). */
export function applySettingsPatch(player, patch) {
  return saveSettings(player, { ...getSettings(player), ...patch });
}

/** Called on player leave to avoid leaking memory over long sessions. */
export function clearSettingsCache(playerId) {
  settingsCache.delete(playerId);
}

/** Defense-in-depth sweep: drops any cache entries for ids not in `onlineIds`. */
export function pruneOrphanedSettingsCache(onlineIds) {
  for (const playerId of settingsCache.keys()) {
    if (!onlineIds.has(playerId)) settingsCache.delete(playerId);
  }
}
