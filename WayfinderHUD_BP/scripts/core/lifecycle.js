// core/lifecycle.js
// ---------------------------------------------------------------------------
// Everything that needs to happen once, when the world finishes loading:
// reconcile any legacy state, start the tiered HUD update engine, announce
// we're active. Guarded by `started` so that even if
// world.afterEvents.worldLoad were ever to fire more than once in a single
// script instance, we would not double up on scheduled jobs or the world
// announcement.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { cleanupLegacyState } from "./legacyCleanup.js";
import { startUpdateEngine } from "./updateEngine.js";
import { PREFIX, ADDON_VERSION } from "./constants.js";
import { getConfig } from "../storage/worldConfig.js";

let started = false;

export function startWayfinder() {
  if (started) return;
  started = true;

  cleanupLegacyState();
  startUpdateEngine();

  if (getConfig().announce) world.sendMessage(
    `${PREFIX}v${ADDON_VERSION} active - every player has their own private HUD. Open everything with §e/wayfinder:menu§f.`
  );
}
