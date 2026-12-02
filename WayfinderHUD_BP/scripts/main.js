// main.js
// ---------------------------------------------------------------------------
// Wayfinder HUD - entry point.
//
// This file intentionally contains almost no logic of its own. Its only job
// is to wire the addon's lifecycle together:
//   1. Register custom commands during system.beforeEvents.startup (must
//      happen synchronously in this specific event - see commands/registerCommands.js).
//   2. Register player-triggered event subscriptions (spawn/leave/death).
//   3. Kick off world-load startup work (legacy cleanup + HUD loop) once the
//      world has actually finished loading.
//
// See README.md (Architecture section) for the full module map and the reasoning behind it.
// ---------------------------------------------------------------------------

import { system, world } from "@minecraft/server";
import { registerAllCommands } from "./commands/registerCommands.js";
import { registerPlayerLifecycle } from "./player/playerLifecycle.js";
import { startWayfinder } from "./core/lifecycle.js";
import { registerItemComponents, registerItemUseFallback } from "./items/itemHandlers.js";

system.beforeEvents.startup.subscribe(({ customCommandRegistry, itemComponentRegistry }) => {
  // 2.0.1: each registration is isolated so a failure in one can't stop the other.
  try {
    registerAllCommands(customCommandRegistry);
  } catch (err) {
    console.warn(`[Wayfinder] Command registration failed: ${err}`);
  }
  try {
    registerItemComponents(itemComponentRegistry); // 2.0 Step 4: custom items
  } catch (err) {
    console.warn(`[Wayfinder] Item component registration failed: ${err}`);
  }
});

registerPlayerLifecycle();
registerItemUseFallback();

world.afterEvents.worldLoad.subscribe(() => {
  startWayfinder();
});
