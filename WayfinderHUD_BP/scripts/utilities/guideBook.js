// utilities/guideBook.js
import { ItemStack, ItemComponentTypes, EntityComponentTypes } from "@minecraft/server";
import { KEYS, PREFIX } from "../core/constants.js";
import { readRaw, writeRaw } from "../storage/dynamicProperties.js";
import { safeRun } from "../core/logger.js";

const BOOK_TITLE = "Wayfinder Guide";
const BOOK_AUTHOR = "Wayfinder HUD";

// Each page must stay under Bedrock's 256-character cap. Every command below
// is written with its full "wayfinder:" namespace, because that's what
// Bedrock actually requires you to type for a custom command.
const BOOK_PAGES = [
  "Wayfinder HUD\n\nA private, per-player HUD and navigation system. Position, facing, biome, time, weather, status, and distance/direction to Home, deaths, and waypoints.\n\nFast, mobile-friendly, fully customizable.",
  "Quick start - try a preset:\n/wayfinder:preset\n\nminimal, explorer, survival, navigator, or full - each turns on a sensible bundle of HUD sections in one command.",
  "Open the settings menu:\n/wayfinder:settings\n\nOrganized by category - HUD, Navigation, Player, Environment, Radar, Waypoints, Performance. Toggle your HUD:\n/wayfinder:map",
  "Home:\n/wayfinder:sethome\n/wayfinder:delhome\n/wayfinder:home\n\nDeaths:\n/wayfinder:death\n/wayfinder:deaths\n/wayfinder:death save <name>\n/wayfinder:death clear",
  "Waypoints - open the menu:\n/wayfinder:waypoint\n\nOr use commands:\nadd/remove/list/clear/goto/info/link\n\nRename:\n/wayfinder:waypointrename <old> <new>",
  "Active target - shows on your HUD with distance and direction:\n/wayfinder:target home\n/wayfinder:target waypoint <name>\n/wayfinder:target death\n/wayfinder:target clear\n/wayfinder:target - full readout",
  "Portals: make a \"portal\" category waypoint on one side, travel through, then run /wayfinder:waypoint link <name> on the other side.\n\nNether coordinates shown are always estimates, not guarantees.",
  "Radar shows nearby players in your dimension only. Adjust it:\n/wayfinder:radardistance <blocks>\nor in Settings > Radar - toggle names/distance/direction independently.",
  "Data:\n/wayfinder:reset - clear your own data\n\nEvery player has fully independent settings, Home, deaths, and waypoints. No mods or hacks - official Bedrock scripting only."
];

export function giveGuideBookIfNeeded(player) {
  safeRun(`guideBook:${player.id}`, () => {
    if (readRaw(player, KEYS.hasBook)) return;

    const inventory = player.getComponent(EntityComponentTypes.Inventory);
    if (!inventory || !inventory.container) return;

    const book = new ItemStack("minecraft:writable_book", 1);
    const bookComponent = book.getComponent(ItemComponentTypes.Book);
    if (bookComponent) {
      bookComponent.setContents(BOOK_PAGES);
      bookComponent.signBook(BOOK_TITLE, BOOK_AUTHOR);
    }

    inventory.container.addItem(book);
    writeRaw(player, KEYS.hasBook, true);
    player.sendMessage(`${PREFIX}You received the Wayfinder Guide book - check your inventory!`);
  });
}
