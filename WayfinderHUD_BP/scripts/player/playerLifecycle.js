// player/playerLifecycle.js
// ---------------------------------------------------------------------------
// All player-triggered event subscriptions live here so lifecycle concerns
// are easy to find in one place. Subscriptions are registered exactly once,
// at module load time (not inside worldLoad), which is how the Script API
// event system is designed to be used - so there is no risk of double
// subscription even if worldLoad were ever to fire more than once.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { runOnboarding } from "./onboarding.js";
import { clearSession } from "./sessionStats.js";
import { forgetCachedReads } from "../storage/dynamicProperties.js";
import { cue } from "../utilities/feedback.js";
import { addDeathToHistory } from "../navigation/deathHistory.js";
import { clearRuntimeState } from "./playerState.js";
import { clearCache } from "./playerCache.js";
import { clearSettingsCache } from "../storage/settings.js";
import { PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

export function registerPlayerLifecycle() {
  world.afterEvents.playerSpawn.subscribe((event) => {
    if (!event.initialSpawn) return;
    safeRun(`lifecycle:spawn:${event.player.id}`, () => runOnboarding(event.player));
  });

  // Frees the small in-memory HUD-visibility, update-engine, and settings
  // caches for a player once they leave, so a server with a rotating
  // population of players doesn't accumulate stale entries forever. Their
  // persisted data (home, waypoints, settings, etc.) is untouched - only
  // runtime caches are cleared here.
  world.afterEvents.playerLeave.subscribe((event) => {
    clearRuntimeState(event.playerId);
    clearCache(event.playerId);
    clearSettingsCache(event.playerId);
    clearSession(event.playerId);
    forgetCachedReads(event.playerId);
  });

  world.afterEvents.entityDie.subscribe((event) => {
    const entity = event.deadEntity;
    if (!entity || entity.typeId !== "minecraft:player") return;

    safeRun(`lifecycle:death:${entity.id}`, () => {
      addDeathToHistory(entity, entity.location, entity.dimension.id);
      const d = entity.location;
      entity.sendMessage(
        `${PREFIX}Death location saved: §f${Math.floor(d.x)}, ${Math.floor(d.y)}, ${Math.floor(d.z)}§f - type §e/wayfinder:target death§f to navigate back.`
      );
      cue(entity, "death");
    });
  });
}
