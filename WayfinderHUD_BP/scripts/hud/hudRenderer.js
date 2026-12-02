// hud/hudRenderer.js
// ---------------------------------------------------------------------------
// WHY THIS FILE EXISTS (read this before "fixing" the HUD back to a sidebar):
//
// Wayfinder HUD 1.1.0 used a scoreboard sidebar (world.scoreboard, DisplaySlotId.Sidebar)
// as its HUD. A scoreboard display slot is WORLD state, not per-player: every
// player who can see the sidebar sees the exact same objective and the exact
// same set of scores. There is no vanilla-supported way to make a Bedrock
// scoreboard sidebar show different text to different players. That is why
// the old HUD silently became "whichever player happens to be first in
// world.getAllPlayers()" - it was never actually possible for it to be
// correct for more than one player at a time.
//
// Player#onScreenDisplay.setActionBar(text) IS per-player: it is a method on
// the Player object itself, and only that player ever sees it. That makes it
// the correct primitive for a genuinely multiplayer-safe personal HUD, and
// it's what this renderer uses.
//
// The action bar is also a single centered text region with no independent
// horizontal positioning - so a true 2D layout (icons in a grid, a compass
// rose with N above/S below/E-W to the sides) can't be laid out reliably.
// Multi-line content works via "\n" (stacked, each line still centered), and
// that's the layout tool available here. See utilities/geometry.js's
// getCompassStrip() for how the "advanced compass" requirement was adapted
// to this constraint instead of assuming a 2D rose would render correctly.
//
// This file is intentionally the ONLY place that knows how HUD content gets
// onto a player's screen. hud/hudBuilder.js only produces plain text lines
// and never touches onScreenDisplay directly. If a later step wants to move
// to something richer (for example the Locator Bar / Waypoint API introduced
// in Minecraft 1.26.30 for a real directional marker instead of a text
// bearing - see ROADMAP.md), only this file needs to change.
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { safeRun } from "../core/logger.js";
import { TUNING, HUD_POSITIONS } from "../core/constants.js";
import { applyTheme } from "./themes.js";

export const HudRenderer = {
  /**
   * Renders `lines` to `player`'s personal action bar - but only if the
   * composed text actually changed since the last render. A player standing
   * still with an unchanged HUD (or one who has slow/medium-tier fields that
   * haven't ticked yet) doesn't need a fresh native call every fast tick;
   * this is the "avoid unnecessary updates when the displayed value has not
   * changed" performance requirement applied directly to rendering.
   */
  show(player, lines, cache, settings) {
    safeRun(`hud:render:${player.id}`, () => {
      // 2.0 Step 3: theme remap + resource-pack panel marker. An empty HUD
      // never gets a marker, so the panel hides when there's nothing to show.
      const body = lines.join("\n");
      const text = body.length === 0 ? "" : (HUD_POSITIONS[settings?.hudPosition] ?? "") + applyTheme(body, settings?.theme);
      const now = system.currentTick;
      if (cache && cache.lastRendered === text) {
        // 2.0 fix: the action bar fades a few seconds after the last call,
        // so unchanged text is still re-sent every renderKeepAliveTicks. In
        // 1.x a player standing still watched their HUD fade out. An empty
        // HUD never needs a keep-alive.
        if (text.length === 0 || now - cache.lastRenderTick < TUNING.renderKeepAliveTicks) return;
      }
      player.onScreenDisplay.setActionBar(text);
      if (cache) {
        cache.lastRendered = text;
        cache.lastRenderTick = now;
      }
    });
  },

  /** Clears `player`'s HUD without affecting any other player. */
  hide(player) {
    safeRun(`hud:hide:${player.id}`, () => {
      player.onScreenDisplay.setActionBar("");
    });
  }
};
