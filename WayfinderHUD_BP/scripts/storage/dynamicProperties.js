// storage/dynamicProperties.js
// ---------------------------------------------------------------------------
// Thin, defensive wrappers around Player#getDynamicProperty /
// Player#setDynamicProperty. Every read/write in the addon should go through
// here so that:
//   - a player who leaves/despawns mid-read can never crash the caller
//   - malformed JSON never propagates past this layer
//   - every key used anywhere in the addon is namespaced (see core/constants)
// ---------------------------------------------------------------------------

import { safeRun } from "../core/logger.js";

/** Reads a raw (string/number/boolean/Vector3) dynamic property safely. */
export function readRaw(entity, key) {
  return safeRun(`storage:read:${key}`, () => entity.getDynamicProperty(key), undefined);
}

/** Writes a raw dynamic property safely. Pass `undefined` to clear it. */
export function writeRaw(entity, key, value) {
  safeRun(`storage:write:${key}`, () => entity.setDynamicProperty(key, value));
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
