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
import { PREFIX } from "./constants.js";

let started = false;

export function startWayfinder() {
  if (started) return;
  started = true;

  cleanupLegacyState();
  startUpdateEngine();

  world.sendMessage(
    `${PREFIX}HUD active - each player has their own private HUD. §e/wayfinder:preset §ffor quick setup · §e/wayfinder:settings §ffor the menu · §e/wayfinder:map §ftoggle.`
  );
}
