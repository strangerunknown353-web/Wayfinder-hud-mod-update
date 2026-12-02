export const H = { intervals: [], timeouts: [], commands: {}, enums: {}, subs: {}, players: [], chat: [] };
const ev = (name) => ({ subscribe: (fn) => { (H.subs[name] ??= []).push(fn); return fn; } });
export const system = {
  currentTick: 0,
  run(fn) { fn(); return 1; },
  runInterval(fn, t) { H.intervals.push({ fn, t }); return H.intervals.length; },
  runTimeout(fn, t) { H.timeouts.push({ fn, t }); return 99; },
  clearRun() {},
  beforeEvents: { startup: ev("startup") }
};
export const world = {
  afterEvents: { worldLoad: ev("worldLoad"), playerSpawn: ev("playerSpawn"), playerLeave: ev("playerLeave"), entityDie: ev("entityDie"), playerDimensionChange: ev("playerDimensionChange"), itemUse: ev("itemUse") },
  props: {}, getDynamicProperty(k) { return this.props[k]; }, setDynamicProperty(k, v) { if (v === undefined) delete this.props[k]; else this.props[k] = v; },
  getAllPlayers: () => H.players,
  sendMessage: (m) => H.chat.push(["world", m]),
  scoreboard: { getObjective: () => undefined },
  getTimeOfDay: () => 18000, getDay: () => 7, getMoonPhase: () => "FullMoon"
};
export const DisplaySlotId = { Sidebar: "sidebar" };
export const CommandPermissionLevel = { Any: 0, GameDirectors: 1 };
export const CustomCommandStatus = { Success: 0, Failure: 1 };
export const CustomCommandParamType = { Enum: "enum", String: "string", Integer: "int", Boolean: "bool", PlayerSelector: "players" };
export const EntityComponentTypes = { Inventory: "inventory", Health: "health", Equippable: "equippable" };
export const ItemComponentTypes = { Book: "book" };
export const EquipmentSlot = { Mainhand: "Mainhand" };
export const GameMode = { Creative: "creative", Survival: "survival" };
export const BiomeTypes = { getAll: () => new Array(87).fill(0) };
export class ItemStack { constructor(id, amount = 1) { this.typeId = id; this.amount = amount; } getComponent() { return { setContents() {}, signBook() {} }; } }
export class Player {
  constructor(name, id) {
    this.name = name; this.id = id; this.props = {}; this.msgs = []; this.sounds = []; this.actionbar = []; this.titles = [];
    this.location = { x: 100.5, y: 70, z: -40.2 }; this.rot = { x: 0, y: 30 }; this.isValid = true;
    this.dimension = { id: "minecraft:overworld", getBiome: () => ({ id: "minecraft:cherry_grove" }), getPlayers: () => H.players,
      getLightLevel: () => 0, getEntities: (q) => (q.families ? (this.mobs ?? []) : []), getSkyLightLevel: () => 15, getWeather: () => "Rain", spawnParticle: () => { this.particles = (this.particles||0)+1; }, spawnItem() {} };
    this.onScreenDisplay = { setActionBar: (t) => this.actionbar.push(t), setTitle: (t, o) => { this.titles.push([t, o]); if (/^_wf\d_/.test(t)) this.actionbar.push(t.replace(/^_wf\d_/, '')); } };
    this.level = 5; this.xpEarnedAtCurrentLevel = 1; this.totalXpNeededForNextLevel = 10;
    this.isOnGround = true;
  }
  getDynamicProperty(k) { this.reads = (this.reads||0)+1; return this.props[k]; }
  setDynamicProperty(k, v) { if (v === undefined) delete this.props[k]; else this.props[k] = v; }
  sendMessage(m) { this.msgs.push(m); }
  playSound(id, o) { this.sounds.push(id); }
  getRotation() { return this.rot; }
  addExperience(n) { this.xpGained = (this.xpGained || 0) + n; }
  getEffects() { return this.effects ?? []; }
  getBlockFromViewDirection() { return { block: { typeId: "minecraft:diamond_ore", isAir: false, location: { x: 3, y: -50, z: 7 } } }; }
  getEntitiesFromViewDirection() { return this.lookEntity ? [{ entity: this.lookEntity, distance: 5.2 }] : []; }
  spawnParticle(id, loc) { this.privateParticles = (this.privateParticles||0)+1; this.lastParticle = id; }
  getSpawnPoint() { return { x: 0, y: 64, z: 0, dimension: { id: "minecraft:overworld" } }; }
  get commandPermissionLevel() { return this.op ? 2 : 0; }
  getVelocity() { return { x: 0.2, y: 0, z: 0 }; }
  getGameMode() { return "survival"; }
  getComponent(t) {
    if (t === "inventory") return { container: { addItem: (it) => { (this.given ??= []).push(it.typeId); return undefined; } } };
    if (t === "health") return { currentValue: 18, effectiveMax: 20 };
    if (t === "equippable") return { totalArmor: 7, getEquipment: () => this.held, setEquipment: (slot, item) => { this.held = item; } };
    return undefined;
  }
}

/**
 * Command registry that enforces the real game's rules (added in 2.0.1 after
 * a registration bug only showed up in-game): enums must be registered
 * before use, and an Enum parameter's `name` must be a registered enum name.
 */
export function makeRegistry() {
  const enums = new Set();
  return {
    registerEnum(name, values) {
      if (!/^[a-z0-9_]+:[A-Za-z0-9_]+$/.test(name)) throw new Error(`bad enum name ${name}`);
      enums.add(name);
      H.enums[name] = values;
    },
    registerCommand(def, fn) {
      if (H.commands[def.name]) throw new Error(`duplicate command ${def.name}`);
      const params = [...(def.mandatoryParameters ?? []), ...(def.optionalParameters ?? [])];
      const unknown = params.filter((p) => p.type === "enum" && !enums.has(p.name)).map((p) => p.name);
      if (unknown.length) throw new Error(`CustomCommandError: Custom Command depends on one or more unknown enums [${unknown.join(", ")}].`);
      H.commands[def.name] = { def, fn };
    }
  };
}
