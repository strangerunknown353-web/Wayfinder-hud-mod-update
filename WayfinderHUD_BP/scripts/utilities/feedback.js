// utilities/feedback.js
// ---------------------------------------------------------------------------
// 2.0 Step 1: central sound + particle feedback.
//
// Every sound/particle Wayfinder plays goes through one of the named cues
// below, so:
//   - players can turn sounds and particles off independently
//     (settings.sounds / settings.particles),
//   - sounds are played with Player#playSound, which only the player
//     themself hears - Wayfinder never makes noise for anybody else,
//   - particles are spawned with Dimension#spawnParticle at the player's own
//     location and are short one-shot bursts,
//   - everything is wrapped in safeRun, so an unknown sound or particle id in
//     a future game version degrades to silence, never a crash.
// Later steps add custom sounds from the Wayfinder resource pack; cues fall
// back to these vanilla ids when the resource pack isn't installed.
// ---------------------------------------------------------------------------

import { safeRun } from "../core/logger.js";
import { getSettings } from "../storage/settings.js";

// cue -> { sound, pitch, volume, particle }
// `custom` is the resource-pack sound event (sounds/sound_definitions.json in
// WayfinderHUD_RP) used when settings.soundSet === "wayfinder"; `sound` is
// the vanilla fallback used with soundSet "vanilla".
export const CUES = {
  arrive: { custom: "wayfinder.arrive", sound: "random.levelup", pitch: 1.6, volume: 0.6, particle: "minecraft:totem_particle" },
  setHome: { custom: "wayfinder.set_home", sound: "random.orb", pitch: 0.8, volume: 0.8, particle: "minecraft:villager_happy" },
  waypointAdd: { custom: "wayfinder.waypoint_add", sound: "random.orb", pitch: 1.2, volume: 0.7, particle: "minecraft:villager_happy" },
  waypointRemove: { custom: "wayfinder.waypoint_remove", sound: "random.break", pitch: 1.2, volume: 0.5 },
  targetSet: { custom: "wayfinder.target_set", sound: "note.pling", pitch: 1.4, volume: 0.7 },
  targetClear: { custom: "wayfinder.target_clear", sound: "note.bass", pitch: 1.0, volume: 0.6 },
  menuOpen: { custom: "wayfinder.menu_open", sound: "random.click", pitch: 1.0, volume: 0.5 },
  toggleOn: { custom: "wayfinder.click_on", sound: "random.click", pitch: 1.3, volume: 0.5 },
  toggleOff: { custom: "wayfinder.click_off", sound: "random.click", pitch: 0.8, volume: 0.5 },
  death: { custom: "wayfinder.death", sound: "note.bass", pitch: 0.5, volume: 0.8 },
  error: { custom: "wayfinder.error", sound: "note.didgeridoo", pitch: 0.8, volume: 0.6 },
  welcome: { custom: "wayfinder.welcome", sound: "random.levelup", pitch: 1.0, volume: 0.5, particle: "minecraft:villager_happy" },
  shareReceived: { custom: "wayfinder.share", sound: "random.orb", pitch: 1.5, volume: 0.8 },
  shareSent: { custom: "wayfinder.target_set", sound: "note.pling", pitch: 1.8, volume: 0.6 },
  routeNext: { custom: "wayfinder.route_next", sound: "note.pling", pitch: 1.2, volume: 0.8, particle: "minecraft:villager_happy" },
  routeDone: { custom: "wayfinder.route_done", sound: "random.levelup", pitch: 1.2, volume: 0.8, particle: "minecraft:totem_particle" },
  portalSaved: { custom: "wayfinder.portal", sound: "random.orb", pitch: 0.6, volume: 0.7, particle: "minecraft:endrod" },
  favorite: { custom: "wayfinder.favorite", sound: "note.chime", pitch: 1.4, volume: 0.6 },
  publicAdd: { custom: "wayfinder.waypoint_add", sound: "note.bell", pitch: 1.2, volume: 0.7, particle: "minecraft:villager_happy" },
  toast: { custom: "wayfinder.toast", sound: "random.pop", pitch: 1.4, volume: 0.4 },
  discovery: { custom: "wayfinder.discovery", sound: "random.levelup", pitch: 1.8, volume: 0.6, particle: "minecraft:totem_particle" }
};

/** Plays a named feedback cue for `player` only, honouring their settings. */
export function cue(player, name) {
  const def = CUES[name];
  if (!def || !player) return;
  const settings = safeRun(`feedback:settings:${player.id}`, () => getSettings(player), null);
  if (!settings) return;

  if (settings.sounds && (def.sound || def.custom)) {
    safeRun(`feedback:sound:${name}`, () => {
      if (settings.soundSet === "wayfinder" && def.custom) player.playSound(def.custom, { volume: 1 });
      else player.playSound(def.sound, { pitch: def.pitch ?? 1, volume: def.volume ?? 1 });
    });
  }
  if (settings.particles && def.particle) {
    safeRun(`feedback:particle:${name}`, () => {
      const { x, y, z } = player.location;
      // A small ring of bursts around the player rather than one point -
      // reads as a deliberate "effect" without being noisy.
      // 2.0 Step 2: Player#spawnParticle (visible only to this player) when
      // available, matching the private-HUD rule; world-visible fallback
      // only on game versions without it.
      const spawn =
        typeof player.spawnParticle === "function"
          ? (loc) => player.spawnParticle(def.particle, loc)
          : (loc) => player.dimension.spawnParticle(def.particle, loc);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        spawn({ x: x + Math.cos(a) * 0.8, y: y + 1, z: z + Math.sin(a) * 0.8 });
      }
    });
  }
}
