// core/logger.js
// ---------------------------------------------------------------------------
// Lightweight, throttled diagnostics. We never want a single bad piece of
// data (an unloaded chunk, a malformed dynamic property, an entity that
// vanished mid-tick) to spam the content log every tick forever - that both
// hides real problems and wastes performance. Each distinct error site gets
// its own throttle key and is only logged once per throttle window.
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { TUNING } from "./constants.js";

const lastLoggedTick = new Map();

/**
 * Logs a warning at most once per `TUNING.errorLogThrottleTicks` for a given key.
 * @param {string} key - stable identifier for the error site, e.g. "hud:biome".
 * @param {string} message
 */
export function warnThrottled(key, message) {
  const now = system.currentTick;
  const last = lastLoggedTick.get(key);
  if (last !== undefined && now - last < TUNING.errorLogThrottleTicks) return;
  lastLoggedTick.set(key, now);
  console.warn(`[Wayfinder] ${key}: ${message}`);
}

/**
 * Runs fn() and swallows/logs any thrown error under `key`, returning
 * `fallback` on failure. Use this to isolate one risky operation instead of
 * wrapping large blocks of unrelated logic in one blanket try/catch.
 */
export function safeRun(key, fn, fallback = undefined) {
  try {
    return fn();
  } catch (err) {
    warnThrottled(key, err && err.message ? err.message : String(err));
    return fallback;
  }
}
