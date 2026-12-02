// utilities/guideBook.js
import { ItemStack, ItemComponentTypes, EntityComponentTypes } from "@minecraft/server";
import { KEYS, PREFIX, GUIDE_BOOK_VERSION } from "../core/constants.js";
import { readRaw, writeRaw } from "../storage/dynamicProperties.js";
import { safeRun } from "../core/logger.js";

const BOOK_TITLE = "Wayfinder Guide";
const BOOK_AUTHOR = "Wayfinder HUD";

// Each page must stay under Bedrock's 256-character cap. Every command below
// is written with its full "wayfinder:" namespace, because that's what
// Bedrock actually requires you to type for a custom command.
const BOOK_PAGES = [
  "§lWayfinder HUD 2.0§r\n\nA private, per-player HUD and navigation system. Everything you see is yours alone.\n\nStart here:\n§l/wayfinder:menu§r\n\nOne menu for targets, waypoints, presets, settings and more.",
  "§lWhat's new in 2.0§r\n- Main menu\n- Quick target picker\n- Heading in degrees\n- Chunk info\n- Nether/Overworld coords\n- Light level\n- Session stats\n- 12h clock\n- Sounds & particles\n- HUD never fades",
  "Quick start - try a preset:\n/wayfinder:preset\n\nminimal, explorer, survival, navigator, builder, or full.",
  "Settings menu:\n/wayfinder:settings\n\nToggle your HUD:\n/wayfinder:map\n\nStyles:\n/wayfinder:style time 12h\n/wayfinder:style density detailed",
  "Home:\n/wayfinder:sethome\n/wayfinder:delhome\n/wayfinder:home\n\nDeaths:\n/wayfinder:death\n/wayfinder:deaths\n/wayfinder:death save <name>\n/wayfinder:death clear",
  "Waypoints - open the menu:\n/wayfinder:waypoint\n\nOr use commands:\nadd/remove/list/clear/goto/info/link\n\nRename:\n/wayfinder:waypointrename <old> <new>",
  "Active target - shown on your HUD with distance, direction and height:\n/wayfinder:target home\n/wayfinder:target waypoint <name>\n/wayfinder:target death\n/wayfinder:target clear",
  "Portals: make a \"portal\" waypoint, travel through, then run /wayfinder:waypoint link <name> on the other side.\n\nCross-dimension targets point to the estimated spot (~) in your dimension.",
  "Radar shows nearby players in your dimension. Range, number shown, names, distance and direction are all adjustable in Settings > Radar.",
  "Data:\n/wayfinder:reset - clear your own data\n\nSounds and particles can be switched off in Settings > Feedback.\n\nOfficial Bedrock scripting only - no hacks."
];

/**
 * Gives the guide book if the player has never had the CURRENT version.
 * 2.0: tracked by version number (KEYS.guideBookVersion) instead of the
 * 1.x boolean, so returning players get one refreshed copy when the pages
 * change. The legacy boolean is still respected as "has version 1".
 * @returns {boolean} true if a book was given
 */
export function giveGuideBookIfNeeded(player) {
  return safeRun(
    `guideBook:${player.id}`,
    () => {
      const stored = readRaw(player, KEYS.guideBookVersion);
      const had = Number.isFinite(stored) ? stored : readRaw(player, KEYS.hasBook) ? 1 : 0;
      if (had >= GUIDE_BOOK_VERSION) return false;
      if (!giveGuideBook(player)) return false;
      writeRaw(player, KEYS.guideBookVersion, GUIDE_BOOK_VERSION);
      writeRaw(player, KEYS.hasBook, true);
      player.sendMessage(had > 0 ? `${PREFIX}You received the updated Wayfinder Guide (2.0) - check your inventory!` : `${PREFIX}You received the Wayfinder Guide book - check your inventory!`);
      return true;
    },
    false
  );
}

/** Puts a fresh signed guide book in the player's inventory. Used by the menu too. */
export function giveGuideBook(player) {
  const inventory = player.getComponent(EntityComponentTypes.Inventory);
  if (!inventory || !inventory.container) return false;
  const book = new ItemStack("minecraft:writable_book", 1);
  const bookComponent = book.getComponent(ItemComponentTypes.Book);
  if (bookComponent) {
    bookComponent.setContents(BOOK_PAGES);
    bookComponent.signBook(BOOK_TITLE, BOOK_AUTHOR);
  }
  const leftover = inventory.container.addItem(book);
  if (leftover) {
    // Inventory full - drop it at the player's feet instead of losing it.
    player.dimension.spawnItem(leftover, player.location);
  }
  return true;
}
