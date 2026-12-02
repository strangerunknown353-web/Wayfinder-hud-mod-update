// ui/adminUI.js
// ---------------------------------------------------------------------------
// 2.0 Step 5: operator panel (/wayfinder:admin, GameDirectors permission or
// higher). Server-wide feature switches and limits (storage/worldConfig.js),
// plus maintenance tools.
// ---------------------------------------------------------------------------

import { world } from "@minecraft/server";
import { ActionFormData, ModalFormData, MessageFormData } from "@minecraft/server-ui";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import { getConfig, setConfig, resetConfig, CONFIG_TOGGLES } from "../storage/worldConfig.js";
import { getPublicWaypoints, clearAllPublicWaypoints, isOperator } from "../navigation/publicWaypoints.js";
import { purgeOnlinePlayers } from "../core/legacyCleanup.js";
import { clearAllPlayerData } from "../commands/resetCommand.js";
import { markDirty } from "../player/playerCache.js";
import { cue } from "../utilities/feedback.js";
import { MAX_WAYPOINTS, MAX_PUBLIC_WAYPOINTS, PREFIX, ADDON_VERSION } from "../core/constants.js";
import { safeRun } from "../core/logger.js";

function refreshEveryone() {
  for (const p of world.getAllPlayers()) markDirty(p.id);
}

export async function openAdminPanel(player) {
  if (!isOperator(player)) {
    player.sendMessage(`${PREFIX}Only operators can open the Wayfinder admin panel.`);
    return;
  }
  const cfg = getConfig();
  const form = new ActionFormData()
    .title("§l§cWayfinder Admin")
    .body(
      `§7Version §f${ADDON_VERSION}§7 · Players online §f${world.getAllPlayers().length}\n` +
        `§7Public waypoints §f${getPublicWaypoints().length}/${cfg.maxPublic}§7 · Waypoint limit §f${cfg.maxWaypoints}/player`
    );
  form.button("Features & Limits", "textures/items/redstone_dust");
  form.button("§cClear All Public Waypoints", "textures/items/map_locked");
  form.button("§cPurge Online Players' Data", "textures/blocks/barrier");
  form.button("Reset Server Config", "textures/ui/refresh_light");
  const r = await safeShowForm(`ui:admin:${player.id}`, () => form.show(player));
  if (wasCancelled(r)) return;
  if (r.selection === 0) return openFeatures(player);
  if (r.selection === 1) return confirm(player, "Clear all public waypoints for everyone?", () => `Removed ${clearAllPublicWaypoints()} public waypoint(s).`);
  if (r.selection === 2)
    return confirm(player, "Clear ALL Wayfinder data (settings, waypoints, Home, deaths, stats) for every ONLINE player? Offline players are not affected.", () => {
      const n = purgeOnlinePlayers(world.getAllPlayers(), clearAllPlayerData);
      return `Cleared Wayfinder data for ${n} online player(s).`;
    });
  return confirm(player, "Reset all server settings to defaults (everything allowed)?", () => {
    resetConfig();
    refreshEveryone();
    return "Server config reset to defaults.";
  });
}

async function openFeatures(player) {
  const cfg = getConfig();
  const keys = Object.keys(CONFIG_TOGGLES);
  const form = new ModalFormData().title("Features & Limits");
  for (const key of keys) form.toggle(CONFIG_TOGGLES[key], { defaultValue: cfg[key] });
  form.slider("Max waypoints per player", 5, MAX_WAYPOINTS, { defaultValue: cfg.maxWaypoints, valueStep: 5 });
  form.slider("Max public waypoints (world)", 0, MAX_PUBLIC_WAYPOINTS, { defaultValue: cfg.maxPublic, valueStep: 10 });
  const r = await safeShowForm(`ui:admin:features:${player.id}`, () => form.show(player));
  if (wasCancelled(r)) return;
  const values = r.formValues;
  const patch = {};
  keys.forEach((key, i) => (patch[key] = !!values[i]));
  patch.maxWaypoints = values[keys.length];
  patch.maxPublic = values[keys.length + 1];
  safeRun(`ui:admin:save:${player.id}`, () => {
    setConfig(patch);
    refreshEveryone();
    player.sendMessage(`${PREFIX}Server settings saved.`);
    cue(player, "toggleOn");
  });
}

async function confirm(player, body, action) {
  const form = new MessageFormData().title("Are you sure?").body(body).button1("Cancel").button2("§cConfirm");
  const r = await safeShowForm(`ui:admin:confirm:${player.id}`, () => form.show(player));
  if (wasCancelled(r) || r.selection !== 1) return;
  safeRun(`ui:admin:action:${player.id}`, () => {
    player.sendMessage(`${PREFIX}${action()}`);
    cue(player, "toggleOff");
  });
}
