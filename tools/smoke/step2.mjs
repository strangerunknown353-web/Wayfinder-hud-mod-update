import { H, Player, system, world } from "@minecraft/server";
import { UI } from "@minecraft/server-ui";
await import("./scripts/main.js");
const reg = { registerCommand(def, fn) { H.commands[def.name] = { def, fn }; }, registerEnum(n, v) { H.enums[n] = v; } };
H.subs.startup[0]({ customCommandRegistry: reg });
console.log("commands:", Object.keys(H.commands).length);
const a = new Player("Alice", "a1"); const b = new Player("Bob", "b1");
a.location = { x: 0, y: 64, z: 0 }; b.location = { x: 500, y: 64, z: 500 };
H.players.push(a, b); H.subs.worldLoad[0]();
const tick = (n = 1) => { for (let i = 0; i < n; i++) { system.currentTick += 10; for (const iv of H.intervals) if (system.currentTick % iv.t === 0) iv.fn(); } };
const cmd = (name, p, ...args) => H.commands[name].fn({ initiator: p }, ...args);
const wait = () => new Promise((r) => setTimeout(r, 5));
// 1.6 waypoint data migrates to v3
a.props["wayfinder:waypoints"] = JSON.stringify({ v: 2, entries: [{ id: "wp1", name: "Old Village", x: 100, y: 64, z: 0, dimension: "minecraft:overworld", category: "village", createdAtTick: 5 }] });
a.props["wayfinder:deaths"] = JSON.stringify({ v: 2, entries: [{ x: 5, y: 60, z: 5, dimension: "minecraft:overworld" }] });
const { getWaypoints } = await import("./scripts/navigation/waypoints.js");
console.log("migrated wp:", JSON.stringify(getWaypoints(a)[0]));
// add waypoints & walk with target to test ETA + trail + arrival + visits
cmd("wayfinder:waypoint", a, "add", "Mine", "mine");
a.location = { x: 0, y: 64, z: 0 };
cmd("wayfinder:target", a, "waypoint", "Old Village");
for (let i = 0; i < 6; i++) { a.location = { x: i * 6, y: 64, z: 0 }; tick(2); }
console.log("HUD while walking:\n" + a.actionbar.at(-1));
console.log("private particles drawn:", a.privateParticles, a.lastParticle);
a.location = { x: 98, y: 64, z: 0 }; tick(2);
console.log("arrival:", a.msgs.at(-1).replace(/§./g, ""), "| visits:", getWaypoints(a).find(w => w.name === "Old Village").visits);
// route: Mine -> Old Village via UI
UI.next.push((f) => ({ formValues: ["Trip", ...f.ctrls.slice(1).map((c, i) => i < 2) ] }));
const { openRouteMenu } = await import("./scripts/ui/navigationUI.js");
cmd("wayfinder:target", a, "clear"); a.location = { x: 300, y: 64, z: 300 }; tick(2);
await openRouteMenu(a); await wait();
console.log("route start:", a.msgs.at(-1).replace(/§./g, ""));
a.location = { x: 60, y: 64, z: 0 }; a.location = { x: 60, y: 64, z: 0 }; tick(2); console.log("route HUD line:", a.actionbar.at(-1).split("\n").find(l => l.includes("[")));
a.location = { x: 99, y: 64, z: 1 }; tick(2); console.log("route step:", a.msgs.at(-1).replace(/§./g, ""));
a.location = { x: 0, y: 64, z: 1 }; tick(2); console.log("route end:", a.msgs.at(-1).replace(/§./g, ""), a.titles.at(-1)[1].subtitle);
// teleport -> back point
a.location = { x: 3000, y: 70, z: 3000 }; tick(2);
cmd("wayfinder:back", a); console.log("back:", a.msgs.at(-1).replace(/§./g, ""));
// portal auto-link
H.subs.playerDimensionChange[0]({ player: a, fromDimension: { id: "minecraft:overworld" }, fromLocation: { x: 800, y: 64, z: 800 }, toDimension: { id: "minecraft:nether" }, toLocation: { x: 100, y: 70, z: 100 } });
H.subs.playerDimensionChange[0]({ player: a, fromDimension: { id: "minecraft:nether" }, fromLocation: { x: 101, y: 70, z: 100 }, toDimension: { id: "minecraft:overworld" }, toLocation: { x: 801, y: 64, z: 800 } });
console.log("portal waypoints:", getWaypoints(a).filter(w => w.category === "portal").map(w => `${w.name} link=${!!w.link}`).join(", "), "|", a.msgs.slice(-2).map(m=>m.replace(/§./g,"")).join(" / "));
// public waypoints
cmd("wayfinder:public", a, "add", "Spawn Town");
cmd("wayfinder:public", b, "remove", "Spawn Town"); console.log("bob remove (not owner):", b.msgs.at(-1).replace(/§./g, ""));
cmd("wayfinder:public", b, "goto", "Spawn Town"); tick(2); console.log("bob public target line:", b.actionbar.at(-1).split("\n").find(l => l.includes("public")));
// share
cmd("wayfinder:share", a, "Mine", [b]); console.log("bob notified:", b.msgs.at(-1).replace(/§./g, ""));
UI.next.push({ selection: 0 }, { selection: 1 });
cmd("wayfinder:inbox", b); await wait(); console.log("bob accepted:", b.msgs.at(-1).replace(/§./g, ""), getWaypoints(b).map(w => w.name));
// death with cause + timer
b.location = { x: 510, y: 64, z: 500 };
H.subs.entityDie[0]({ deadEntity: Object.assign(b, { typeId: "minecraft:player" }), damageSource: { cause: "entityAttack", damagingEntity: { typeId: "minecraft:zombie" } } });
console.log("death msg:", b.msgs.at(-1).replace(/§./g, ""));
cmd("wayfinder:target", b, "death"); b.location = { x: 400, y: 64, z: 500 }; tick(2);
console.log("death target HUD:\n" + b.actionbar.at(-1), b.props["wayfinder:activeTarget"]);
// retrace
for (let i = 0; i < 10; i++) { b.location = { x: 400 + i * 20, y: 64, z: 500 }; tick(2); }
cmd("wayfinder:target", b, "retrace"); tick(2); console.log("retrace line:", b.actionbar.at(-1).split("\n").find(l => l.includes("Retrace")));
// waypoint UI list renders with sort header
UI.shown.length = 0; const { openWaypointList } = await import("./scripts/ui/waypointUI.js");
await openWaypointList(a); console.log("wp list buttons:", UI.shown.at(-1).btns.map(x => x[0].split("\n")[0].replace(/§./g, "")).join(" | "));
// edit waypoint via UI
const mineId = getWaypoints(a).find(w => w.name === "Mine").id;
UI.next.push((f) => ({ formValues: ["Deep Mine", 2, 3, 1, "diamonds!", true, "10", "-30", "20", 0, false] }));
const { openEditWaypoint } = await import("./scripts/ui/waypointUI.js");
await openEditWaypoint(a, mineId); console.log("edited:", JSON.stringify(getWaypoints(a).find(w => w.id === mineId)));
console.log("settings v:", JSON.parse(a.props["wayfinder:settings"] ?? '{"v":"default"}').v, "| world props:", Object.keys(world.props));
