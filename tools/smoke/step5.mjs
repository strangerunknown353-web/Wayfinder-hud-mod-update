import { H, Player, system, world } from "@minecraft/server";
import { UI } from "@minecraft/server-ui";
await import("./scripts/main.js");
const reg = { registerCommand(def, fn) { H.commands[def.name] = { def, fn }; }, registerEnum() {} };
H.subs.startup[0]({ customCommandRegistry: reg, itemComponentRegistry: { registerCustomComponent() {} } });
const op = new Player("Op", "o1"); op.op = true; const a = new Player("Alice", "a1"); const b = new Player("Bob", "b1");
b.location = { x: 120, y: 70, z: -40 };
H.players.push(op, a, b); H.subs.worldLoad[0]();
const tick = (n = 1) => { for (let i = 0; i < n; i++) { system.currentTick += 10; for (const iv of H.intervals) if (system.currentTick % iv.t === 0) iv.fn(); } };
const cmd = (name, p, ...args) => H.commands[name].fn({ initiator: p }, ...args);
const wait = () => new Promise((r) => setTimeout(r, 5));
console.log("commands:", Object.keys(H.commands).length, "| admin perm:", H.commands["wayfinder:admin"].def.permissionLevel);
// non-op cannot open panel
cmd("wayfinder:admin", a); await wait(); console.log("non-op:", a.msgs.at(-1).replace(/§./g, ""));
// op disables coordinates + radar + sharing, limit 5 waypoints
UI.next.push({ selection: 0 }, (f) => ({ formValues: f.ctrls.map((c) => c[0] === "toggle" ? !/Coordinates|Player radar|share/.test(c[1]) : c[1].startsWith("Max waypoints") ? 5 : 100) }));
cmd("wayfinder:admin", op); await wait(); console.log("op:", op.msgs.at(-1).replace(/§./g, ""), "| config:", world.props["wayfinder:config"]);
tick(4); console.log("---- Alice HUD with server restrictions ----\n" + a.actionbar.at(-1).replace(/^§0§0§1§r/, ""));
cmd("wayfinder:whereami", a); console.log("whereami:", a.msgs.at(-1).replace(/§./g, ""));
for (let i = 1; i <= 6; i++) cmd("wayfinder:waypoint", a, "add", `Spot ${i}`);
console.log("limit:", a.msgs.at(-1).replace(/§./g, ""));
cmd("wayfinder:share", a, "Spot 1", [b]); console.log("share:", a.msgs.at(-1).replace(/§./g, ""));
// export / import roundtrip to Bob (Bob limit 5 too)
cmd("wayfinder:waypoint", a, "favorite", "Spot 2");
cmd("wayfinder:waypoint", a, "export"); const code = a.msgs.at(-1);
console.log("export code:", code.slice(0, 90) + "...");
cmd("wayfinder:waypoint", b, "add", "Spot 3");
cmd("wayfinder:waypoint", b, "import", code); console.log("bob import:", b.msgs.at(-1).replace(/§./g, ""));
const { getWaypoints } = await import("./scripts/navigation/waypoints.js");
console.log("bob has:", getWaypoints(b).map((w) => w.name + (w.favorite ? "★" : "")).join(", "));
cmd("wayfinder:waypoint", b, "import", "garbage"); console.log("garbage:", b.msgs.at(-1).replace(/§./g, ""));
// reset config
UI.next.push({ selection: 3 }, { selection: 1 }); cmd("wayfinder:admin", op); await wait();
console.log("reset:", op.msgs.at(-1).replace(/§./g, ""), "| config prop:", world.props["wayfinder:config"]);
tick(2); console.log("coords back:", a.actionbar.at(-1).includes("Pos:"));
