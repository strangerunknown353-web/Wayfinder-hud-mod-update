// items/itemHandlers.js
// ---------------------------------------------------------------------------
// 2.0 Step 4: behaviour of the four Wayfinder items.
//
//   Wayfinder Compass    use: main menu          sneak+use: Navigate to... picker
//   Waypoint Marker      use: drop a waypoint here (consumes one)
//                        sneak+use: open the full "New Waypoint" form
//   Recall Map           use: navigate Home (or spawn)   sneak+use: navigate Back
//   Explorer's Journal   use: open the journal   sneak+use: Where Am I? readout
//
// Wiring: each item declares a custom component (e.g. "wayfinder:compass")
// registered here during startup (onUse). As a safety net for game
// versions/platforms where the custom-component path doesn't fire,
// world.afterEvents.itemUse is also handled. A per-player debounce
// (TUNING.itemUseDebounceTicks) guarantees one action per tap even if both fire.
// ---------------------------------------------------------------------------

import { system, world, ItemStack, GameMode, EntityComponentTypes, EquipmentSlot } from "@minecraft/server";
import { ITEMS, KEYS, PREFIX, TUNING } from "../core/constants.js";
import { readRaw, writeRaw } from "../storage/dynamicProperties.js";
import { getWaypoints, addWaypoint } from "../navigation/waypoints.js";
import { getHome } from "../navigation/homeWaypoint.js";
import { getBackPoint } from "../navigation/backPoint.js";
import { setActiveTarget, getSpawnPoint } from "../navigation/activeTarget.js";
import { openMainMenu, openTargetPicker, whereAmI } from "../ui/mainMenu.js";
import { openCreateWaypoint } from "../ui/waypointUI.js";
import { openJournal } from "../ui/journalUI.js";
import { showToast } from "../hud/toast.js";
import { cue } from "../utilities/feedback.js";
import { safeRun, warnThrottled } from "../core/logger.js";
import { getConfig } from "../storage/worldConfig.js";

const lastUse = new Map(); // playerId -> tick

function debounced(player) {
  const now = system.currentTick;
  const last = lastUse.get(player.id);
  if (last !== undefined && now - last < TUNING.itemUseDebounceTicks) return true;
  lastUse.set(player.id, now);
  return false;
}

function ui(player, key, fn) {
  // Forms can't open during the item-use event itself; defer one tick.
  system.run(() => fn().catch((err) => warnThrottled(`${key}:${player.id}`, String(err))));
}

function consumeOne(player) {
  safeRun(`item:consume:${player.id}`, () => {
    if (player.getGameMode() === GameMode.Creative || player.getGameMode() === "creative") return;
    const eq = player.getComponent(EntityComponentTypes.Equippable);
    const item = eq?.getEquipment(EquipmentSlot.Mainhand);
    if (!item) return;
    if (item.amount <= 1) eq.setEquipment(EquipmentSlot.Mainhand, undefined);
    else {
      item.amount -= 1;
      eq.setEquipment(EquipmentSlot.Mainhand, item);
    }
  });
}

function navigate(player, selection, label) {
  setActiveTarget(player, selection);
  player.sendMessage(`${PREFIX}Now navigating to ${label}.`);
  showToast(player, `Navigating to ${label}`);
  cue(player, "targetSet");
}

const HANDLERS = {
  [ITEMS.compass]: (player) => (player.isSneaking ? ui(player, "item:picker", () => openTargetPicker(player)) : ui(player, "item:menu", () => openMainMenu(player))),

  [ITEMS.marker]: (player) => {
    if (player.isSneaking) return ui(player, "item:markerForm", () => openCreateWaypoint(player));
    system.run(() =>
      safeRun(`item:marker:${player.id}`, () => {
        const existing = getWaypoints(player);
        let n = existing.length + 1;
        while (existing.some((wp) => wp.name.toLowerCase() === `marker ${n}`)) n++;
        const result = addWaypoint(player, `Marker ${n}`, player.location, player.dimension.id, "other", system.currentTick, { color: "red", icon: "triangle" });
        if (!result.ok) {
          player.sendMessage(`${PREFIX}${result.reason}`);
          cue(player, "error");
          return;
        }
        consumeOne(player);
        player.sendMessage(`${PREFIX}Waypoint "§eMarker ${n}§f" placed. Rename it in §e/wayfinder:waypoint§f.`);
        showToast(player, `Marker ${n} placed`);
        cue(player, "waypointAdd");
      })
    );
  },

  [ITEMS.recallMap]: (player) =>
    system.run(() =>
      safeRun(`item:recall:${player.id}`, () => {
        if (player.isSneaking) {
          if (!getBackPoint(player)) return player.sendMessage(`${PREFIX}No Back point yet.`);
          return navigate(player, { kind: "back" }, "your Back point");
        }
        if (getHome(player)) return navigate(player, { kind: "home" }, "Home");
        if (getSpawnPoint(player)) return navigate(player, { kind: "spawn" }, "your spawn point");
        player.sendMessage(`${PREFIX}No Home set - use §e/wayfinder:sethome§f.`);
        cue(player, "error");
      })
    ),

  [ITEMS.journal]: (player) => (player.isSneaking ? system.run(() => whereAmI(player)) : ui(player, "item:journal", () => openJournal(player)))
};

function handleUse(player, itemStack) {
  if (!player || !itemStack) return;
  const handler = HANDLERS[itemStack.typeId];
  if (!handler || debounced(player)) return;
  if (!getConfig().allowItems) {
    player.sendMessage(`${PREFIX}Wayfinder items are disabled on this server.`);
    return;
  }
  safeRun(`item:${itemStack.typeId}:${player.id}`, () => handler(player));
}

/** Call from system.beforeEvents.startup. */
export function registerItemComponents(itemComponentRegistry) {
  if (!itemComponentRegistry || typeof itemComponentRegistry.registerCustomComponent !== "function") return;
  for (const id of Object.values(ITEMS)) {
    safeRun(`item:register:${id}`, () =>
      itemComponentRegistry.registerCustomComponent(id, {
        onUse: (event) => handleUse(event.source, event.itemStack)
      })
    );
  }
}

/** Fallback path - see file header. */
export function registerItemUseFallback() {
  if (!world.afterEvents.itemUse) return;
  world.afterEvents.itemUse.subscribe((event) => handleUse(event.source, event.itemStack));
}

/** Gives the free Wayfinder Compass once per player (onboarding). */
export function giveStarterCompass(player) {
  safeRun(`item:starter:${player.id}`, () => {
    if (readRaw(player, KEYS.starterKit) === 1 || !getConfig().starterCompass) return;
    if (giveItem(player, ITEMS.compass)) {
      writeRaw(player, KEYS.starterKit, 1);
      player.sendMessage(`${PREFIX}You received a §bWayfinder Compass§f - use it to open the menu (sneak + use: quick navigation).`);
    }
  });
}

export function giveItem(player, typeId, amount = 1) {
  return safeRun(
    `item:give:${player.id}`,
    () => {
      const inv = player.getComponent(EntityComponentTypes.Inventory);
      if (!inv || !inv.container) return false;
      const leftover = inv.container.addItem(new ItemStack(typeId, amount));
      if (leftover) player.dimension.spawnItem(leftover, player.location);
      return true;
    },
    false
  );
}

export function forgetItemUse(playerId) {
  lastUse.delete(playerId);
}
