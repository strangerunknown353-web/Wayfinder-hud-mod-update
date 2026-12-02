// utilities/status.js
// ---------------------------------------------------------------------------
// Reads player status values, using only APIs confirmed against current
// official documentation:
//   - Health: EntityComponentTypes.Health ("minecraft:health") -
//     currentValue/effectiveMax. Confirmed, documented, stable.
//   - XP: Player#level, Player#xpEarnedAtCurrentLevel,
//     Player#totalXpNeededForNextLevel - confirmed, documented, direct
//     properties on Player, no component lookup needed.
//   - Armor (Step 4): EntityComponentTypes.Equippable's `totalArmor`
//     (and `totalToughness`) - confirmed, documented, direct read-only
//     properties: "Returns the total Armor level of the owner." This
//     resolves what Steps 2-3 documented as a limitation - the earlier
//     conclusion that no reliable armor API existed was wrong; this
//     property was simply not found during that research.
//   - Game mode (Step 4): Player#getGameMode() - confirmed, documented,
//     explicitly safe to call even in restricted-execution contexts per the
//     official scripting-execution-privilege documentation.
//   - Hunger: Bedrock documents a player-only "hunger" component exists
//     ("Use this component to read the hunger of a player. This is only
//     available on players.") but its exact TypeScript property shape
//     wasn't confirmable from available documentation. Rather than guess at
//     a shape and risk silently showing a wrong number, this reads the
//     component defensively - it tries the property names components of
//     this kind use elsewhere in the API (`currentValue`, then `value`) and
//     reports hunger as unavailable (rather than 0, and rather than
//     throwing) if neither is present.
// ---------------------------------------------------------------------------

import { EntityComponentTypes } from "@minecraft/server";
import { safeRun } from "../core/logger.js";

export function getHealth(player) {
  return safeRun(
    `status:health:${player.id}`,
    () => {
      const health = player.getComponent(EntityComponentTypes.Health);
      if (!health) return null;
      return { current: Math.round(health.currentValue), max: Math.round(health.effectiveMax) };
    },
    null
  );
}

export function getXp(player) {
  return safeRun(
    `status:xp:${player.id}`,
    () => ({
      level: player.level,
      earned: player.xpEarnedAtCurrentLevel,
      needed: player.totalXpNeededForNextLevel
    }),
    null
  );
}

/** Total armor points via EntityEquippableComponent#totalArmor. Returns null if unavailable. */
export function getArmor(player) {
  return safeRun(
    `status:armor:${player.id}`,
    () => {
      const equippable = player.getComponent(EntityComponentTypes.Equippable);
      if (!equippable) return null;
      return Math.round(equippable.totalArmor);
    },
    null
  );
}

/** Current game mode label via Player#getGameMode(). Returns null if unavailable. */
export function getGameModeLabel(player) {
  return safeRun(
    `status:gamemode:${player.id}`,
    () => {
      const mode = player.getGameMode();
      if (!mode) return null;
      return mode.charAt(0).toUpperCase() + mode.slice(1);
    },
    null
  );
}

/** Best-effort hunger read - see file header. Returns null if unavailable. */
export function getHunger(player) {
  return safeRun(
    `status:hunger:${player.id}`,
    () => {
      const hunger = player.getComponent("minecraft:player.hunger");
      if (!hunger) return null;
      const value = typeof hunger.currentValue === "number" ? hunger.currentValue : typeof hunger.value === "number" ? hunger.value : null;
      if (value === null) return null;
      return { current: Math.round(value), max: 20 };
    },
    null
  );
}

/**
 * Builds the status line from whichever items are individually toggled on
 * AND actually obtainable. Uses plain, always-safe text labels (HP/Food/
 * Armor/XP) rather than icons - the status line is already dense with
 * numbers, and vanilla Minecraft itself shows health/hunger as bars, not
 * glyphs, so text labels read at least as "Minecraft-friendly" here without
 * any font-support risk at all.
 *
 * @param {object} settings - must have statusHealth/statusHunger/statusArmor/statusXp/statusGameMode booleans
 */
/**
 * 2.0 Step 3: 10-segment text bar, e.g. bar(14, 20, "§c") -> "§c■■■■■■■§8■■■".
 * Rounds up so any non-zero value shows at least one segment.
 */
export function bar(current, max, color, segments = 10) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  const filled = current > 0 ? Math.max(1, Math.ceil(ratio * segments)) : 0;
  return `${color}${"■".repeat(filled)}§8${"■".repeat(segments - filled)}`;
}

export function getStatusLines(player, settings) {
  return settings.statusStyle === "bars" ? getStatusBarLines(player, settings) : getStatusNumberLines(player, settings);
}

/** 1.x-style single line of numbers. */
function getStatusNumberLines(player, settings) {
  const parts = [];

  if (settings.statusHealth) {
    const health = getHealth(player);
    if (health) parts.push(`§cHP ${health.current}/${health.max}`);
  }
  if (settings.statusHunger) {
    const hunger = getHunger(player);
    if (hunger) parts.push(`§6Food ${hunger.current}/${hunger.max}`);
  }
  if (settings.statusArmor) {
    const armor = getArmor(player);
    if (armor !== null) parts.push(`§bArmor ${armor}`);
  }
  if (settings.statusXp) {
    const xp = getXp(player);
    if (xp) parts.push(`§aXP ${xp.level}`);
  }
  if (settings.statusGameMode) {
    const mode = getGameModeLabel(player);
    if (mode) parts.push(`§7${mode}`);
  }

  return parts.length > 0 ? [`§7${parts.join("  §7|  ")}`] : [];
}

/**
 * 2.0 Step 3: graphical bars, one per line. Health flashes to a brighter
 * colour at 30% or below so low health stands out.
 */
function getStatusBarLines(player, settings) {
  const lines = [];
  if (settings.statusHealth) {
    const h = getHealth(player);
    if (h) {
      const low = h.max > 0 && h.current / h.max <= 0.3;
      lines.push(`§cHP   ${bar(h.current, h.max, low ? "§4" : "§c")} §7${h.current}${low ? " §c§l!" : ""}`);
    }
  }
  if (settings.statusHunger) {
    const f = getHunger(player);
    if (f) lines.push(`§6Food ${bar(f.current, f.max, "§6")} §7${f.current}`);
  }
  if (settings.statusArmor) {
    const a = getArmor(player);
    if (a !== null) lines.push(`§bArm  ${bar(a, 20, "§b")} §7${a}`);
  }
  if (settings.statusXp) {
    const xp = getXp(player);
    if (xp) lines.push(`§aLv${String(xp.level).padEnd(3)}${bar(xp.earned, xp.needed, "§a")}`);
  }
  if (settings.statusGameMode) {
    const mode = getGameModeLabel(player);
    if (mode) lines.push(`§7${mode}`);
  }
  return lines;
}
