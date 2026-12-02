// storage/dynamicProperties.js
// ---------------------------------------------------------------------------
// Thin, defensive wrappers around Player#getDynamicProperty /
// Player#setDynamicProperty. Every read/write in the addon should go through
// here so that:
//   - a player who leaves/despawns mid-read can never crash the caller
//   - malformed JSON never propagates past this layer
//   - every key used anywhere in the addon is namespaced (see core/constants)
// ---------------------------------------------------------------------------

import { safeRun, warnThrottled } from "../core/logger.js";

// ---------------------------------------------------------------------------
// 2.0: write-through read cache.
//
// In 1.x every HUD tier re-read the same dynamic properties from native
// storage every time it ran (home, deaths, waypoints and the active target
// were each fetched every second, per player - the active target twice,
// because resolving a waypoint target re-read the waypoint list). Every
// Wayfinder write goes through writeRaw() below, so we can safely remember
// the last value read or written per (entity, key) and serve repeat reads
// from memory. The cache is invalidated on write, cleared when a player
// leaves (player/playerLifecycle.js) and pruned by the very-slow
// maintenance tier (core/updateEngine.js).
// ---------------------------------------------------------------------------
const readCache = new Map(); // entityId -> Map<key, value>

// The world object has no id; its properties are cached under this key and
// never pruned (2.0 Step 2: public waypoints live on the world).
const WORLD_CACHE_KEY = "__world__";

function entityCache(entity) {
  const id = entity.id ?? WORLD_CACHE_KEY;
  let map = readCache.get(id);
  if (!map) {
    map = new Map();
    readCache.set(id, map);
  }
  return map;
}

/** Reads a raw (string/number/boolean/Vector3) dynamic property safely. */
export function readRaw(entity, key) {
  const map = entityCache(entity);
  if (map.has(key)) return map.get(key);
  try {
    const value = entity.getDynamicProperty(key);
    map.set(key, value); // only successful reads are cached
    return value;
  } catch (err) {
    warnThrottled(`storage:read:${key}`, err && err.message ? err.message : String(err));
    return undefined;
  }
}

/** Writes a raw dynamic property safely. Pass `undefined` to clear it. */
export function writeRaw(entity, key, value) {
  const map = entityCache(entity);
  let ok = false;
  safeRun(`storage:write:${key}`, () => {
    entity.setDynamicProperty(key, value);
    ok = true;
  });
  if (ok) map.set(key, value);
  else map.delete(key); // unknown state - force the next read to hit storage
}

/** Forgets cached reads for one entity id (player leave / data purge). */
export function forgetCachedReads(entityId) {
  readCache.delete(entityId);
}

/** Defense-in-depth sweep: drops cached reads for ids not in `onlineIds`. */
export function pruneCachedReads(onlineIds) {
  for (const entityId of readCache.keys()) {
    if (entityId !== WORLD_CACHE_KEY && !onlineIds.has(entityId)) readCache.delete(entityId);
  }
}

/**
 * Reads a JSON-encoded dynamic property. Returns `fallback` if the property
 * is missing OR fails to parse - a single corrupted field is reset to a safe
 * default instead of throwing or taking down the rest of the HUD.
 */
export function readJSON(entity, key, fallback) {
  const raw = readRaw(entity, key);
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * Writes a value as JSON. Swallows/logs stringify failures defensively.
 *
 * `value === undefined` means "clear this property" and is written through
 * directly - it is NOT treated as an encode failure. This matters because
 * `JSON.stringify(undefined)` itself returns `undefined` (not a string), so
 * a naive "if the encoded result is undefined, bail out" check would make
 * every call site that clears a JSON-backed property (e.g.
 * clearActiveTarget) silently do nothing instead of clearing it.
 */
export function writeJSON(entity, key, value) {
  if (value === undefined) {
    writeRaw(entity, key, undefined);
    return;
  }
  const encoded = safeRun(`storage:encode:${key}`, () => JSON.stringify(value), undefined);
  if (encoded === undefined) return; // a genuine stringify failure - already logged by safeRun
  writeRaw(entity, key, encoded);
}

/** Validates a plain {x,y,z} location object with finite numeric fields. */
export function isValidVector3(value) {
  return (
    !!value &&
    typeof value === "object" &&
    Number.isFinite(value.x) &&
    Number.isFinite(value.y) &&
    Number.isFinite(value.z)
  );
}
