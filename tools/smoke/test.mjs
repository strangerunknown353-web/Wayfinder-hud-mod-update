import { H, Player, system } from "@minecraft/server";
import { UI } from "@minecraft/server-ui";
import assert from "node:assert";
await import("./scripts/main.js");
const reg = { registerCommand(def, fn) { H.commands[def.name] = { def, fn }; }, registerEnum(n, v) { H.enums[n] = v; } };
H.subs.startup[0]({ customCommandRegistry: reg });
console.log("commands:", Object.keys(H.commands).length, Object.keys(H.commands).join(" "));
const alice = new Player("Alice", "a1"); const bob = new Player("Bob", "b1");
bob.location = { x: 130, y: 70, z: -40 };
// simulate a 1.6 player: has book + v3 settings
alice.props["wayfinder:hasBook"] = true;
alice.props["wayfinder:settings"] = JSON.stringify({ v: 3, coordinates: true, compass: true, biome: true, time: true, statusHealth: true, density: "detailed", symbolStyle: "icons", radar: true });
H.players.push(alice, bob);
H.subs.worldLoad[0]();
H.subs.playerSpawn[0]({ player: alice, initialSpawn: true });
H.timeouts.forEach((t) => t.fn());
console.log("alice onboarding:", alice.msgs.join(" | "));
const tick = (n=1) => { for (let i=0;i<n;i++){ system.currentTick += 10; for (const iv of H.intervals) if (system.currentTick % iv.t === 0) iv.fn(); } };
tick(6);
const cmd = (name, p, ...args) => H.commands[name].fn({ initiator: p }, ...args);
cmd("wayfinder:sethome", alice);
alice.location = { x: 400, y: 50, z: 300 };
cmd("wayfinder:target", alice, "home");
cmd("wayfinder:settings", alice, "chunkInfo", true);
cmd("wayfinder:settings", alice, "lightLevel", true);
cmd("wayfinder:settings", alice, "compassDegrees", true);
cmd("wayfinder:settings", alice, "netherCoords", true);
cmd("wayfinder:settings", alice, "sessionStats", true);
cmd("wayfinder:style", alice, "time", "12h");
tick(6);
console.log("---- HUD alice ----\n" + alice.actionbar.at(-1));
// keepalive: standing still should still re-send
const before = alice.actionbar.length; tick(6); 
console.log("keepalive re-sends while still:", alice.actionbar.length - before);
// arrival
alice.location = { x: 101, y: 70, z: -40 };
tick(2);
console.log("arrival title:", JSON.stringify(alice.titles.at(-1)), "sounds:", alice.sounds.join(","));
// map toggle off/on re-render
cmd("wayfinder:map", alice); cmd("wayfinder:map", alice); const n = alice.actionbar.length; tick(1);
console.log("re-render after re-show:", alice.actionbar.length > n);
// cross-dim: nether
alice.dimension = { ...alice.dimension, id: "minecraft:nether" }; alice.location = { x: 0, y: 64, z: 0 };
tick(2); console.log("---- HUD alice (nether) ----\n" + alice.actionbar.at(-1));
// preset preserves timeFormat
cmd("wayfinder:preset", alice, "builder");
const st = JSON.parse(alice.props["wayfinder:settings"]); console.log("builder preset keeps 12h:", st.timeFormat, "density:", st.density, "v:", st.v);
// read cache effect
const r0 = alice.reads; tick(12); console.log("native reads over 6s of ticks:", alice.reads - r0);
// bob default HUD
console.log("---- HUD bob ----\n" + bob.actionbar.at(-1));
// main menu -> target picker -> pick first (home)
UI.next.push({ selection: 0 });
cmd("wayfinder:menu", bob);
await new Promise(r => setTimeout(r, 10));
console.log("bob menu buttons:", UI.shown[0].btns.map(b=>b[0].split("\n")[0]).join(" / "));
console.log("bob picker:", UI.shown[1]?.body, bob.msgs.at(-1));
// settings UI: HUD category with 9 controls
UI.next.push({ selection: 0 }, (f) => ({ formValues: f.ctrls.map(c => c[0]==='toggle'? true : c[0]==='dd' ? 1 : c[2].defaultValue) }));
cmd("wayfinder:settings", bob); await new Promise(r => setTimeout(r, 10)); cmd("wayfinder:sethome", bob); UI.next.push({ selection: 0 }, { selection: 0 }); cmd("wayfinder:menu", bob); await new Promise(r => setTimeout(r, 10)); console.log("bob picked:", bob.msgs.at(-1)); await new Promise(r => setTimeout(r, 10));
console.log("bob settings after HUD form:", JSON.stringify(JSON.parse(bob.props["wayfinder:settings"])).slice(0,260));
// whereami
cmd("wayfinder:whereami", bob); console.log(bob.msgs.slice(-7).join("\n"));
// death
H.subs.entityDie[0]({ deadEntity: Object.assign(bob, { typeId: "minecraft:player" }) });
console.log("death msg:", bob.msgs.at(-1));
// reset
cmd("wayfinder:reset", alice); console.log("alice props after reset:", Object.keys(alice.props));
console.log("chat world:", H.chat.map(c=>c[1]).join(" | "));
