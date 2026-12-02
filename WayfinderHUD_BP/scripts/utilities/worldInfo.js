// utilities/worldInfo.js
// ---------------------------------------------------------------------------
// 2.0 Step 4 HUD readouts about the world around you. Every API call is
// feature-detected and wrapped in safeRun, so a game version that lacks one
// simply hides that line.
//
//   lookingAt  - block or mob under the crosshair (Player#getBlockFromViewDirection
//                / #getEntitiesFromViewDirection), with mob health
//   danger     - hostile mobs ("monster" family) within TUNING.dangerRange,
//                with the nearest one's distance and direction
//   effects    - active status effects with level and time left
//   tool       - held item durability; warns once below TUNING.toolWarnPercent
// ---------------------------------------------------------------------------

import { EntityComponentTypes, EquipmentSlot } from "@minecraft/server";
import { TUNING, PREFIX } from "../core/constants.js";
import { safeRun } from "../core/logger.js";
import { getBearing, distance2D } from "./geometry.js";
import { cue } from "./feedback.js";

export function prettyId(typeId) {
  return String(typeId)
    .replace(/^[a-z0-9_]+:/, "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function healthOf(entity) {
  const h = entity.getComponent(EntityComponentTypes.Health);
  return h ? `§c${Math.ceil(h.currentValue)}/${Math.round(h.effectiveMax)}` : "";
}

export function getLookingAtLine(player) {
  return safeRun(
    `look:${player.id}`,
    () => {
      if (typeof player.getEntitiesFromViewDirection === "function") {
        const hits = player.getEntitiesFromViewDirection({ maxDistance: TUNING.lookRange });
        const hit = hits && hits.find((h) => h.entity && h.entity.id !== player.id);
        if (hit) {
          const e = hit.entity;
          const name = e.typeId === "minecraft:player" ? e.name : e.nameTag || prettyId(e.typeId);
          return `§fLooking at: §e${name} ${healthOf(e)} §7${Math.round(hit.distance)}m`;
        }
      }
      if (typeof player.getBlockFromViewDirection === "function") {
        const result = player.getBlockFromViewDirection({ maxDistance: TUNING.lookRange });
        const block = result && result.block;
        if (block && !block.isAir) {
          const l = block.location;
          return `§fLooking at: §b${prettyId(block.typeId)} §7(${l.x}, ${l.y}, ${l.z})`;
        }
      }
      return null;
    },
    null
  );
}

export function getDangerLine(player) {
  return safeRun(
    `danger:${player.id}`,
    () => {
      const mobs = player.dimension.getEntities({ location: player.location, maxDistance: TUNING.dangerRange, families: ["monster"] });
      if (!mobs || mobs.length === 0) return null;
      let nearest = null;
      let best = Infinity;
      for (const m of mobs) {
        const d = distance2D(player.location, m.location);
        if (d < best) {
          best = d;
          nearest = m;
        }
      }
      const b = getBearing(player.location.x, player.location.z, nearest.location.x, nearest.location.z);
      const color = best <= 6 ? "§4§l" : "§c";
      return `${color}⚔ ${mobs.length} hostile §r§7· ${prettyId(nearest.typeId)} ${Math.round(best)}m ${b.arrow}${b.label}`;
    },
    null
  );
}

const ROMAN = ["", "", " II", " III", " IV", " V", " VI", " VII", " VIII", " IX", " X"];

function fmtTicks(ticks) {
  if (!Number.isFinite(ticks) || ticks < 0 || ticks > 20 * 60 * 60 * 24) return "∞";
  const s = Math.floor(ticks / 20);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function getEffectsLine(player) {
  return safeRun(
    `effects:${player.id}`,
    () => {
      if (typeof player.getEffects !== "function") return null;
      const effects = player.getEffects();
      if (!effects || effects.length === 0) return null;
      const parts = effects.slice(0, 4).map((e) => {
        const name = e.displayName || prettyId(e.typeId);
        const level = ROMAN[(e.amplifier ?? 0) + 1] ?? ` ${(e.amplifier ?? 0) + 1}`;
        const low = Number.isFinite(e.duration) && e.duration < 200 ? "§c" : "§f";
        return `§d${name}${level} ${low}${fmtTicks(e.duration)}`;
      });
      if (effects.length > 4) parts.push(`§7+${effects.length - 4}`);
      return parts.join(" §8· ");
    },
    null
  );
}

const warned = new Map(); // playerId -> "typeId:damage" already warned for

export function getToolLine(player) {
  return safeRun(
    `tool:${player.id}`,
    () => {
      const equippable = player.getComponent(EntityComponentTypes.Equippable);
      if (!equippable) return null;
      const item = equippable.getEquipment(EquipmentSlot.Mainhand);
      if (!item) return null;
      const dur = item.getComponent("minecraft:durability");
      if (!dur || !Number.isFinite(dur.maxDurability) || dur.maxDurability <= 0) return null;
      const left = dur.maxDurability - dur.damage;
      const pct = Math.round((left / dur.maxDurability) * 100);
      const color = pct <= TUNING.toolWarnPercent ? "§c" : pct <= 30 ? "§6" : "§a";
      if (pct <= TUNING.toolWarnPercent && warned.get(player.id) !== item.typeId) {
        warned.set(player.id, item.typeId);
        player.sendMessage(`${PREFIX}§c⚠ Your ${prettyId(item.typeId)} is almost broken (${left} uses left).`);
        cue(player, "error");
      } else if (pct > TUNING.toolWarnPercent && warned.get(player.id) === item.typeId) {
        warned.delete(player.id); // repaired / swapped - can warn again later
      }
      return `§7Tool: §f${item.nameTag || prettyId(item.typeId)} ${color}${left}/${dur.maxDurability} §7(${pct}%)`;
    },
    null
  );
}

export function forgetToolWarning(playerId) {
  warned.delete(playerId);
}
