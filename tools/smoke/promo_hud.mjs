// Produces real HUD text (via the actual add-on code + mocks) for tools/make_promo.py.
import { H, Player, system } from "@minecraft/server";
import { writeFileSync } from "node:fs";
await import("./scripts/main.js");
const reg = { registerCommand(def, fn) { H.commands[def.name] = { def, fn }; }, registerEnum() {} };
H.subs.startup[0]({ customCommandRegistry: reg, itemComponentRegistry: { registerCustomComponent() {} } });
const a = new Player("Steve", "p1"); H.players.push(a); H.subs.worldLoad[0]();
const tick = (n = 1) => { for (let i = 0; i < n; i++) { system.currentTick += 10; for (const iv of H.intervals) if (system.currentTick % iv.t === 0) iv.fn(); } };
const cmd = (name, ...args) => H.commands[name].fn({ initiator: a }, ...args);
a.location = { x: 512, y: 71, z: -300 }; cmd("wayfinder:waypoint", "add", "Ancient City", "structure");
a.location = { x: 288, y: 74, z: -120 };
cmd("wayfinder:target", "waypoint", "Ancient City");
cmd("wayfinder:preset", "navigator");
for (const k of ["statusHealth", "statusHunger", "statusXp", "biome", "time", "dangerRadar"]) cmd("wayfinder:settings", k, true);
cmd("wayfinder:style", "density", "detailed"); cmd("wayfinder:style", "time", "12h");
a.dimension.getLightLevel = () => 12;
a.mobs = [{ typeId: "minecraft:creeper", location: { x: 300, y: 74, z: -132 } }];
a.rot = { x: 0, y: -135 }; // facing NE
for (let i = 0; i < 6; i++) { a.location = { x: 288 + i * 4, y: 74, z: -120 - i * 4 }; tick(2); }
a.held = undefined;
writeFileSync(process.argv[2], JSON.stringify({ hud: a.actionbar.at(-1).replace(/^§0§0§\d§r/, "") }));
console.log(a.actionbar.at(-1));
