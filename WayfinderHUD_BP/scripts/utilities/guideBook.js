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
  "§lWayfinder HUD 2.0§r\n\nA private, per-player HUD and navigation system. Everything you see is yours alone.\n\nStart here:\n§l/wayfinder:menu§r\n\nOne menu for targets, waypoints, routes, presets, settings and more.",
  "§lWhat's new in 2.0§r\n- Main menu & quick targets\n- Particle guide trail + beam\n- 50 waypoints: colours, icons, notes, favourites\n- Routes, sharing, public waypoints\n- Back, retrace, spawn\n- Auto portal links\n- Death causes + timer",
  "§lNavigate§r\n/wayfinder:target home | death | back | spawn | retrace | waypoint <name> | public <name> | clear\n\nA sparkle trail and a beam (within 64m) lead the way. Only you can see them.",
  "§lWaypoints§r\n/wayfinder:waypoint opens the manager: search, sort, edit colour/icon/note/coords, favourite.\n\nCommands: add, remove, list, goto, info, link, favorite, near",
  "§lShare & public§r\n/wayfinder:share <waypoint> <player>\n/wayfinder:inbox to accept\n\n/wayfinder:public - waypoints everyone in the world can see.",
  "§lRoutes§r\n/wayfinder:route - pick stops, Wayfinder orders them for the shortest trip and moves to the next stop when you arrive.\n\n/wayfinder:route skip | cancel | info",
  "§lDeaths & Back§r\n/wayfinder:deaths - last 10 deaths with cause, day and a 5-minute item timer.\n\n/wayfinder:back - where you were before your last teleport, portal or death.",
  "§lPortals§r\nTravel Overworld <-> Nether and both sides are saved as one linked \"Portal\" waypoint automatically.\n\nCross-dimension targets point to the estimated spot (~).",
  "§lHUD§r\n/wayfinder:preset - minimal, explorer, survival, navigator, builder, full\n/wayfinder:settings\n/wayfinder:map - show/hide\n/wayfinder:whereami",
  "§lLook & sound§r\nSettings > Appearance, or:\n/wayfinder:style position top_left|top_right|middle_left|middle_right|actionbar\n/wayfinder:style theme ocean\n/wayfinder:style status bars\n/wayfinder:style compass ribbon",
  "§lItems§r\nWayfinder Compass: use = menu, sneak = quick navigate (/wayfinder:kit)\nWaypoint Marker x4: paper, red dye, stick\nRecall Map: empty map + ender pearl\nExplorer's Journal: book + feather + ink sac",
  "§lExplore§r\nNew biomes and milestones give toasts, sounds and XP. See them in the Explorer's Journal (/wayfinder:journal).\n\nSettings > World Info: looking-at, danger radar, effects, tool durability, slime chunks."
,  "§lData§r\n/wayfinder:reset - clear your own data\n/wayfinder:waypoint export | import - back up or move waypoints (or Waypoints > Export / Import)\n\nServer operators: /wayfinder:admin"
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
