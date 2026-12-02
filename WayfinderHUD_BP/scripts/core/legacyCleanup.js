// core/legacyCleanup.js
// ---------------------------------------------------------------------------
// IMPORTANT LIMITATION (read this before changing anything in this file):
//
// Minecraft Bedrock does not give a behavior pack any way to run script code
// AFTER that pack has been physically removed or disabled by the player. Once
// the pack is gone, its scripts.main entry never runs again, so there is no
// "on-uninstall" hook this addon (or any addon) can use to reach back into a
// world and delete its own leftovers after the fact. That is a platform
// limitation, not something this file works around.
//
// What we CAN do, and do here, is make sure that every time Wayfinder DOES
// start up (fresh install, re-enable after being disabled, or a normal world
// load) it looks for state left behind by an older or interrupted install of
// itself and safely reconciles it. This keeps a "pack removed, then re-added
// later" or "pack updated mid-session" scenario from accumulating duplicate
// objectives, stale sidebar assignments, or orphaned state over time.
//
// Wayfinder HUD 1.2.0+ no longer uses a scoreboard sidebar at all (see
// hud/hudRenderer.js for why - a scoreboard sidebar is shared by every viewer
// and cannot show different content to different players, which made the
// pre-1.2.0 HUD leak Player A's data to Player B). So the only legacy world
// state we need to reconcile on startup is the old "wayfinder_hud" objective.
// ---------------------------------------------------------------------------

import { world, DisplaySlotId } from "@minecraft/server";
import { LEGACY_OBJECTIVE_ID } from "./constants.js";
import { safeRun } from "./logger.js";

export function cleanupLegacyState() {
  safeRun("legacyCleanup:objective", () => {
    const objective = world.scoreboard.getObjective(LEGACY_OBJECTIVE_ID);
    if (!objective) return;

    // If some other pack or the old Wayfinder happened to leave this
    // objective assigned to the sidebar, clear the slot first so removing
    // the objective doesn't leave a dangling display assignment.
    const sidebar = world.scoreboard.getObjectiveAtDisplaySlot(DisplaySlotId.Sidebar);
    if (sidebar && sidebar.objective && sidebar.objective.id === LEGACY_OBJECTIVE_ID) {
      world.scoreboard.clearObjectiveAtDisplaySlot(DisplaySlotId.Sidebar);
    }

    world.scoreboard.removeObjective(objective);
    console.warn("[Wayfinder] Removed legacy 'wayfinder_hud' scoreboard objective from a pre-1.2.0 install.");
  });
}

/**
 * Best-effort, in-session data purge for currently online players, plus any
 * remaining legacy world state. This is the closest thing Wayfinder can
 * offer to an "uninstall cleanly" button: run it WHILE the pack is still
 * active (e.g. right before you remove it) and it clears everything
 * Wayfinder has written for players who are currently online.
 *
 * It cannot reach players who are offline at the time it runs - their data
 * lives in the world save under their player id, and no script can act on it
 * until they rejoin. This is documented for the admin running the command;
 * see commands/adminCommands.js.
 */
export function purgeOnlinePlayers(players, clearAllPlayerData) {
  let cleared = 0;
  for (const player of players) {
    safeRun(`legacyCleanup:purge:${player.id}`, () => {
      clearAllPlayerData(player);
      cleared++;
    });
  }
  cleanupLegacyState();
  return cleared;
}
