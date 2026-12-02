// ui/journalUI.js
// ---------------------------------------------------------------------------
// 2.0 Step 4: Explorer's Journal - lifetime stats, milestones (with
// progress), discovered biomes and this session. Opened by the Explorer's
// Journal item, /wayfinder:journal or the main menu.
// ---------------------------------------------------------------------------

import { ActionFormData } from "@minecraft/server-ui";
import { safeShowForm, wasCancelled } from "./formHelpers.js";
import { getStats, totalDistance, MILESTONES } from "../player/lifetimeStats.js";
import { getDiscoveredBiomes, getTotalBiomeCount } from "../player/biomeDiscovery.js";
import { getSessionSummary, formatDuration } from "../player/sessionStats.js";
import { formatMeters } from "../utilities/distance.js";
import { getDimensionLabel } from "../utilities/dimension.js";
import { prettyId } from "../utilities/worldInfo.js";
import { cue } from "../utilities/feedback.js";

function km(m) {
  return formatMeters(Math.round(m));
}

export async function openJournal(player) {
  const s = getStats(player);
  const done = s.milestones.length;
  const form = new ActionFormData()
    .title("§l§6Explorer's Journal")
    .body(`§7Travelled §f${km(totalDistance(s))}§7 · Biomes §f${s.biomesFound}§7 · Milestones §f${done}/${MILESTONES.length}`);
  form.button("Statistics", "textures/items/book_written");
  form.button(`Milestones §8(${done}/${MILESTONES.length})`, "textures/items/nether_star");
  form.button(`Biomes Discovered §8(${s.biomesFound})`, "textures/items/sapling_oak");
  form.button("This Session", "textures/items/clock_item");
  cue(player, "menuOpen");
  const response = await safeShowForm(`ui:journal:${player.id}`, () => form.show(player));
  if (wasCancelled(response)) return;
  const pages = [statsPage, milestonesPage, biomesPage, sessionPage];
  await pages[response.selection]?.(player);
}

async function page(player, title, body) {
  const form = new ActionFormData().title(title).body(body).button("« Back");
  const r = await safeShowForm(`ui:journal:page:${player.id}`, () => form.show(player));
  if (!wasCancelled(r)) await openJournal(player);
}

function statsPage(player) {
  const s = getStats(player);
  const lines = [
    `§7Total distance: §f${km(totalDistance(s))}`,
    `§7  Overworld: §f${km(s.distOverworld)}   §7Nether: §f${km(s.distNether)}   §7End: §f${km(s.distEnd)}`,
    `§7Farthest from 0,0: §f${km(s.farthest)}`,
    `§7Highest Y: §f${Number.isFinite(s.maxY) ? s.maxY : "-"}   §7Lowest Y: §f${Number.isFinite(s.minY) ? s.minY : "-"}`,
    `§7Dimensions visited: §f${s.dimensions.map(getDimensionLabel).join(", ") || "-"}`,
    `§7Biomes discovered: §f${s.biomesFound}`,
    `§7Waypoints created: §f${s.waypointsCreated}`,
    `§7Arrivals: §f${s.arrivals}   §7Routes completed: §f${s.routesCompleted}`,
    `§7Portal trips: §f${s.portalTrips}`,
    `§7Deaths: §f${s.deaths}`,
    `§7Sessions: §f${s.sessions}`,
    `§7Exploring since: §f${new Date(s.firstSeen).toISOString().slice(0, 10)}`
  ];
  return page(player, "Statistics", lines.join("\n"));
}

function milestonesPage(player) {
  const s = getStats(player);
  const lines = MILESTONES.map((m) => {
    if (s.milestones.includes(m.id)) return `§a✔ §f${m.title} §7- ${m.desc}`;
    const [cur, goal] = m.progress(s);
    const pct = Math.min(99, Math.floor((cur / goal) * 100));
    return `§8✖ §7${m.title} §8- ${m.desc} §7(${pct}%%)`.replace("%%", "%");
  });
  return page(player, "Milestones", lines.join("\n"));
}

function biomesPage(player) {
  const found = getDiscoveredBiomes(player);
  const total = getTotalBiomeCount();
  const header = total > 0 ? `§7${found.length} of ${total} biomes discovered\n\n` : `§7${found.length} biomes discovered\n\n`;
  const list = found.length > 0 ? found.map((id) => `§a• §f${prettyId(id)}`).join("\n") : "§7None yet - go explore!";
  return page(player, "Biomes", header + list);
}

function sessionPage(player) {
  const sum = getSessionSummary(player);
  return page(
    player,
    "This Session",
    `§7Play time: §f${formatDuration(sum.seconds)}\n§7Travelled: §f${km(sum.distance)}\n§7Top speed: §f${sum.topSpeed.toFixed(1)} blocks/s`
  );
}
