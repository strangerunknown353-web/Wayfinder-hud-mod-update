// utilities/time.js
import { world } from "@minecraft/server";
import { getIcon } from "./symbols.js";

function pad2(n) {
  return n.toString().padStart(2, "0");
}

// Converts the 0-24000 tick clock into an HH:MM + day/night readout.
// World time and day count are single shared values (not per-player), so
// this is cheap - it's computed once per SLOW tier tick (see
// core/updateEngine.js) and reused for every player that tick.
export function getTimeLine(symbolStyle) {
  const ticks = world.getTimeOfDay();
  const totalMinutes = Math.floor(((ticks / 1000) * 60 + 6 * 60) % (24 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const isDay = ticks < 13000;
  const day = typeof world.getDay === "function" ? world.getDay() : undefined;
  const dayPart = day !== undefined ? ` · Day ${day}` : "";
  const icon = getIcon(isDay ? "day" : "night", symbolStyle);
  return `${isDay ? "§f" : "§9"}${icon} ${pad2(hours)}:${pad2(minutes)}${dayPart}`;
}
