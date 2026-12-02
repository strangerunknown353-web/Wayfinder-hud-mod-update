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
import { handleDimensionChange } from "../navigation/portals.js";
import { setBackPoint } from "../navigation/backPoint.js";
import { describeCause } from "../navigation/deathHistory.js";
import { clearBreadcrumbs } from "../navigation/breadcrumbs.js";
import { clearInbox } from "../navigation/sharing.js";
import { addStat, forgetStats } from "./lifetimeStats.js";
import { forgetToolWarning } from "../utilities/worldInfo.js";
import { forgetItemUse } from "../items/itemHandlers.js";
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
    clearBreadcrumbs(event.playerId);
    clearInbox(event.playerId);
    forgetStats(event.playerId);
    forgetToolWarning(event.playerId);
    forgetItemUse(event.playerId);
    forgetCachedReads(event.playerId);
  });

  // 2.0 Step 2: Back point + automatic linked portal waypoints.
  if (world.afterEvents.playerDimensionChange) {
    world.afterEvents.playerDimensionChange.subscribe((event) => {
      handleDimensionChange(event.player, event.fromDimension.id, event.fromLocation, event.toDimension.id, event.toLocation);
    });
  }

  world.afterEvents.entityDie.subscribe((event) => {
    const entity = event.deadEntity;
    if (!entity || entity.typeId !== "minecraft:player") return;

    safeRun(`lifecycle:death:${entity.id}`, () => {
      // 2.0 Step 2: record cause + killer with the death.
      const source = event.damageSource;
      const meta = {
        cause: source && typeof source.cause === "string" ? source.cause : undefined,
        killer: safeRun("death:killer", () => {
          const killer = source?.damagingEntity;
          if (!killer) return undefined;
          return killer.typeId === "minecraft:player" ? killer.name : killer.typeId;
        })
      };
      const entry = addDeathToHistory(entity, entity.location, entity.dimension.id, meta);
      setBackPoint(entity, entity.location, entity.dimension.id, "death");
      addStat(entity, "deaths");
      const d = entity.location;
      entity.sendMessage(
        `${PREFIX}§c${describeCause(entry)}§f at §f${Math.floor(d.x)}, ${Math.floor(d.y)}, ${Math.floor(d.z)}§f. Items despawn in ~5 min - §e/wayfinder:target death§f to go back.`
      );
      cue(entity, "death");
    });
  }, { entityTypes: ["minecraft:player"] }); // 2.0: the game filters to players - no callback for every mob death on farms
}
