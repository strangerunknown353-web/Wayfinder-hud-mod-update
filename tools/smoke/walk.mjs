import { H, makeRegistry, Player, system } from "@minecraft/server";
await import("./scripts/main.js");
const p = new Player("W","w1"); H.players.push(p); H.subs.worldLoad[0]();
for (let i=0;i<20;i++){ system.currentTick += 20; p.location = { x: 100 + i*5, y: 70, z: 0 }; for (const iv of H.intervals) if (iv.t===20) iv.fn(); }
p.location = { x: 5000, y: 70, z: 0 }; system.currentTick += 20; for (const iv of H.intervals) if (iv.t===20) iv.fn();
const { getSessionSummary } = await import("./scripts/player/sessionStats.js");
console.log(getSessionSummary(p));
