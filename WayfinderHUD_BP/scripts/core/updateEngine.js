// core/updateEngine.js
// ---------------------------------------------------------------------------
// The single owner of every HUD-related system.runInterval call. Step 1 had
// one interval doing everything every second; Step 2 splits that into four
// cadences so cheap, fast-changing values (position/facing) can refresh
// smoothly without paying the cost of expensive, slow-changing values
// (biome lookups, dimension-wide radar scans, component reads) at the same
// rate. See core/constants.js#TUNING for the actual tick counts and
// hud/hudCache.js for what each tier computes.
//
// No feature outside this file is allowed to create its own runInterval for
// HUD purposes - that constraint is what the "do not allow every feature to
// create its own uncontrolled interval" requirement means in practice here.
//
// Guarded by `started` exactly like Step 1's core/lifecycle.js guarded its
// single interval, for the same reason: even if startup were ever triggered
// more than once in a single script instance, this ensures we never end up
// with duplicate scheduled jobs silently doubling every tier's workload.
// ---------------------------------------------------------------------------

import { system, world } from "@minecraft/server";
import { fastTick, mediumTick, slowTick } from "../hud/hudLoop.js";
import { cleanupLegacyState } from "./legacyCleanup.js";
import { pruneOrphanedCaches } from "../player/playerCache.js";
import { pruneOrphanedVisibility } from "../player/playerState.js";
import { pruneOrphanedSettingsCache } from "../storage/settings.js";
import { pruneCachedReads } from "../storage/dynamicProperties.js";
import { pruneOrphanedSessions } from "../player/sessionStats.js";
import { pruneOrphanedBreadcrumbs } from "../navigation/breadcrumbs.js";
import { pruneOrphanedInboxes } from "../navigation/sharing.js";
import { flushAllStats, pruneOrphanedStats } from "../player/lifetimeStats.js";
import { TUNING } from "./constants.js";

let started = false;
const intervalIds = [];

function verySlowTick() {
  // Persistent-data maintenance: cheap, infrequent defensive sweeps rather
  // than per-tick or per-second work.
  //   1. Re-check for the legacy scoreboard objective. cleanupLegacyState()
  //      is a no-op if it's already gone, so this is just a safety net in
  //      case something else in the world recreated a conflicting objective
  //      with the same id after startup.
  //   2. Prune any runtime cache/visibility entries for player ids that are
  //      no longer online, as defense-in-depth beyond the playerLeave event
  //      (see player/playerLifecycle.js) - cheap Map bookkeeping only, no
  //      per-player world queries.
  cleanupLegacyState();
  flushAllStats(); // 2.0 Step 4: lifetime stats are written at most every 30s
  const onlineIds = new Set(world.getAllPlayers().map((p) => p.id));
  pruneOrphanedCaches(onlineIds);
  pruneOrphanedVisibility(onlineIds);
  pruneOrphanedSettingsCache(onlineIds);
  pruneCachedReads(onlineIds);
  pruneOrphanedSessions(onlineIds);
  pruneOrphanedBreadcrumbs(onlineIds);
  pruneOrphanedInboxes(onlineIds);
  pruneOrphanedStats(onlineIds);
}

export function startUpdateEngine() {
  if (started) return;
  started = true;

  intervalIds.push(system.runInterval(fastTick, TUNING.fastTicks));
  intervalIds.push(system.runInterval(mediumTick, TUNING.mediumTicks));
  intervalIds.push(system.runInterval(slowTick, TUNING.slowTicks));
  intervalIds.push(system.runInterval(verySlowTick, TUNING.verySlowTicks));
}

/**
 * Stops all four intervals and allows startUpdateEngine() to be called again
 * later. Not currently invoked anywhere in this release - the addon runs
 * continuously for as long as the pack is active, by design - but kept as
 * the natural, tested counterpart to startUpdateEngine() rather than a
 * write-only start with no corresponding stop. Having this available also
 * documents precisely why intervalIds is tracked at all.
 */
export function stopUpdateEngine() {
  for (const id of intervalIds.splice(0, intervalIds.length)) {
    system.clearRun(id);
  }
  started = false;
}
