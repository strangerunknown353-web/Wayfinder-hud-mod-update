import { H, Player, system } from "@minecraft/server";
import { UI } from "@minecraft/server-ui";
await import("./scripts/main.js");
const reg = { registerCommand(def, fn) { H.commands[def.name] = { def, fn }; }, registerEnum() {} };
const comps = {};
H.subs.startup[0]({ customCommandRegistry: reg, itemComponentRegistry: { registerCustomComponent(id, c) { comps[id] = c; } } });
console.log("item components:", Object.keys(comps).join(", "), "| commands:", Object.keys(H.commands).length);
const a = new Player("Alice", "a1"); H.players.push(a); H.subs.worldLoad[0]();
H.subs.playerSpawn[0]({ player: a, initialSpawn: true }); H.timeouts.forEach((t) => t.fn());
console.log("starter items given:", a.given.join(", "));
const tick = (n = 1) => { for (let i = 0; i < n; i++) { system.currentTick += 10; for (const iv of H.intervals) if (system.currentTick % iv.t === 0) iv.fn(); } };
const cmd = (name, p, ...args) => H.commands[name].fn({ initiator: p }, ...args);
tick(6);
console.log("biome toast:", a.actionbar.at(-1).split("\n")[0].replace(/§./g, ""));
// world info
for (const k of ["lookingAt", "dangerRadar", "effects", "toolDurability", "chunkInfo"]) cmd("wayfinder:settings", a, k, true);
cmd("wayfinder:style", a, "density", "detailed");
a.mobs = [{ typeId: "minecraft:creeper", location: { x: 104, y: 70, z: -40 } }, { typeId: "minecraft:zombie", location: { x: 90, y: 70, z: -30 } }];
a.effects = [{ typeId: "minecraft:speed", displayName: "Speed", amplifier: 1, duration: 1600 }, { typeId: "minecraft:night_vision", amplifier: 0, duration: 150 }];
a.held = { typeId: "minecraft:diamond_pickaxe", getComponent: () => ({ damage: 1500, maxDurability: 1561 }) };
a.location = { x: 160 * 16 + 3, y: 70, z: 0 };
tick(4);
console.log("---- HUD ----\n" + a.actionbar.at(-1).replace(/^§0§0§1§r/, ""));
console.log("tool warn:", a.msgs.at(-1).replace(/§./g, ""));
// items: marker quick place (custom component path) + itemUse fallback debounce
a.held = { typeId: "wayfinder:waypoint_marker", amount: 3 };
comps["wayfinder:waypoint_marker"].onUse({ source: a, itemStack: a.held });
H.subs.itemUse[0]({ source: a, itemStack: a.held }); // same tap via fallback -> debounced
console.log("marker:", a.msgs.at(-1).replace(/§./g, ""), "| held left:", a.held?.amount);
system.currentTick += 20;
a.isSneaking = false; comps["wayfinder:recall_map"].onUse({ source: a, itemStack: { typeId: "wayfinder:recall_map" } });
console.log("recall map:", a.msgs.at(-1).replace(/§./g, ""));
system.currentTick += 20;
cmd("wayfinder:sethome", a); comps["wayfinder:recall_map"].onUse({ source: a, itemStack: { typeId: "wayfinder:recall_map" } });
console.log("recall map:", a.msgs.at(-1).replace(/§./g, ""));
system.currentTick += 20;
UI.shown.length = 0; comps["wayfinder:compass"].onUse({ source: a, itemStack: { typeId: "wayfinder:compass" } });
await new Promise((r) => setTimeout(r, 5)); console.log("compass opened:", UI.shown.at(-1)?.t);
// milestones: walk 1km
for (let i = 1; i <= 25; i++) { a.location = { x: 2563 + i * 45, y: 70, z: 0 }; tick(2); }
console.log("milestone:", a.msgs.filter((m) => m.includes("Milestone")).map((m) => m.replace(/§./g, "")).join(" / "), "| xp:", a.xpGained);
// journal
UI.next.push({ selection: 1 }); system.currentTick += 20;
comps["wayfinder:explorer_journal"].onUse({ source: a, itemStack: { typeId: "wayfinder:explorer_journal" } });
await new Promise((r) => setTimeout(r, 5));
console.log("journal milestones page:\n" + UI.shown.at(-1).b.replace(/§./g, "").split("\n").slice(0, 4).join("\n"));
tick(60); console.log("stats persisted:", !!a.props["wayfinder:stats"], JSON.parse(a.props["wayfinder:stats"]).milestones);
