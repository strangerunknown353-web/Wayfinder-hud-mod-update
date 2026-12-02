// ui/formHelpers.js
// ---------------------------------------------------------------------------
// Every form.show(player) call is async and can fail in ways synchronous
// safeRun (core/logger.js) doesn't cover: the returned Promise can reject
// (e.g. the player disconnects while the form is open - documented as
// PlayerLeftError), and show() itself can throw synchronously for other
// reasons (documented: EngineError, InvalidEntityError, RawMessageError).
// This wrapper covers both paths and always resolves to either the real
// response or `null` - callers just check for `null`/`.canceled` and never
// need their own try/catch around a .show() call.
// ---------------------------------------------------------------------------

import { warnThrottled } from "../core/logger.js";

/**
 * @param {string} key - throttle key for diagnostics, e.g. "ui:waypointList:<playerId>"
 * @param {() => Promise<any>} showFn - a closure that calls and returns some `form.show(player)`
 * @returns {Promise<any|null>} the form's response, or null if it failed/the player left
 */
export async function safeShowForm(key, showFn) {
  try {
    return await showFn();
  } catch (err) {
    warnThrottled(key, err && err.message ? err.message : String(err));
    return null;
  }
}

/** True if the response is unusable (player left, error, or they hit Cancel/Esc). */
export function wasCancelled(response) {
  return !response || response.canceled;
}
