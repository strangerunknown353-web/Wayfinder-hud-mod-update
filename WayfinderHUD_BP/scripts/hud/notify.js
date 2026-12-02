// hud/notify.js
// ---------------------------------------------------------------------------
// 2.0.1: big one-off notifications (arrival, route complete, milestones).
// With a corner panel the HUD itself travels on the title channel, so a
// real title would be overwritten within half a second; those players get
// the notification on the (now free) action bar instead. Action-bar HUD
// players get a normal title + subtitle as before.
// ---------------------------------------------------------------------------

import { getSettings } from "../storage/settings.js";
import { usesPanel } from "./hudRenderer.js";
import { safeRun } from "../core/logger.js";

export function notify(player, title, subtitle, stayTicks = 40) {
  safeRun(`notify:${player.id}`, () => {
    if (usesPanel(getSettings(player))) {
      player.onScreenDisplay.setActionBar(`${title} §r${subtitle}`);
    } else {
      player.onScreenDisplay.setTitle(title, { subtitle, fadeInDuration: 5, stayDuration: stayTicks, fadeOutDuration: 10 });
    }
  });
}
