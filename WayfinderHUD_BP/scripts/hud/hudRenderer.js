// hud/hudRenderer.js
// ---------------------------------------------------------------------------
// Sends a player's composed HUD to their screen.
//
//   hudPosition "actionbar"  -> onScreenDisplay.setActionBar(text)
//   any panel position       -> onScreenDisplay.setTitle(marker + text), which the
//                               resource pack's panel draws in a screen corner
//                               (see core/constants.js#HUD_POSITIONS)
//
// Text is themed (hud/themes.js), sent only when it changed or when the
// keep-alive interval has passed (the game fades titles/action bars a few
// seconds after the last update), and the channel not in use is cleared
// when a player switches between action bar and panel.
// ---------------------------------------------------------------------------

import { system, world } from "@minecraft/server";
import { safeRun } from "../core/logger.js";
import { TUNING, HUD_POSITIONS, TOP_LEFT_LOW_MARKER } from "../core/constants.js";
import { applyTheme } from "./themes.js";

// A title that carries no panel marker and renders as nothing: used to
// "clear" the panel without the vanilla title showing anything.
const BLANK_TITLE = " ";
const TITLE_OPTIONS = { fadeInDuration: 0, stayDuration: 100, fadeOutDuration: 0 };

// The vanilla "show coordinates" / "show days played" readout sits in the
// top-left corner; when either is on, the top-left panel moves below it.
let vanillaCornerCache = { tick: -Infinity, busy: false };
function vanillaTopLeftBusy() {
  const now = system.currentTick;
  if (now - vanillaCornerCache.tick < 100) return vanillaCornerCache.busy;
  const busy = safeRun(
    "hud:gamerules",
    () => {
      const rules = world.gameRules;
      return !!rules && (rules.showCoordinates === true || rules.showDaysPlayed === true);
    },
    false
  );
  vanillaCornerCache = { tick: now, busy };
  return busy;
}

export function markerFor(settings) {
  const position = settings?.hudPosition ?? "actionbar";
  if (position === "top_left" && vanillaTopLeftBusy()) return TOP_LEFT_LOW_MARKER;
  return HUD_POSITIONS[position] ?? "";
}

/** True when the player's HUD uses a resource-pack panel (title channel). */
export function usesPanel(settings) {
  return (settings?.hudPosition ?? "actionbar") !== "actionbar";
}

export const HudRenderer = {
  show(player, lines, cache, settings) {
    safeRun(`hud:render:${player.id}`, () => {
      const body = lines.length > 0 ? applyTheme(lines.join("\n"), settings?.theme) : "";
      const panel = usesPanel(settings);
      const channel = panel ? "title" : "actionbar";
      const text = panel && body.length > 0 ? markerFor(settings) + body : body;
      const now = system.currentTick;

      // Switching channel: clear whatever the old one is still showing.
      if (cache && cache.lastChannel && cache.lastChannel !== channel) {
        if (cache.lastChannel === "title") player.onScreenDisplay.setTitle(BLANK_TITLE, { fadeInDuration: 0, stayDuration: 1, fadeOutDuration: 0 });
        else player.onScreenDisplay.setActionBar("");
        cache.lastRendered = null;
      }

      if (cache && cache.lastRendered === text && cache.lastChannel === channel) {
        if (text.length === 0 || now - cache.lastRenderTick < TUNING.renderKeepAliveTicks) return;
      }

      if (panel) {
        if (text.length === 0) player.onScreenDisplay.setTitle(BLANK_TITLE, { fadeInDuration: 0, stayDuration: 1, fadeOutDuration: 0 });
        else player.onScreenDisplay.setTitle(text, TITLE_OPTIONS);
      } else {
        player.onScreenDisplay.setActionBar(text);
      }
      if (cache) {
        cache.lastRendered = text;
        cache.lastRenderTick = now;
        cache.lastChannel = channel;
      }
    });
  },

  /** Clears `player`'s HUD on both channels without affecting anyone else. */
  hide(player) {
    safeRun(`hud:hide:${player.id}`, () => {
      player.onScreenDisplay.setActionBar("");
      player.onScreenDisplay.setTitle(BLANK_TITLE, { fadeInDuration: 0, stayDuration: 1, fadeOutDuration: 0 });
    });
  }
};
