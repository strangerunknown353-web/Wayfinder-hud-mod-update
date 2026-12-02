// navigation/sharing.js
// ---------------------------------------------------------------------------
// 2.0 Step 2: send a waypoint to another online player.
//
// Shares wait in the recipient's inbox (runtime only - both players are
// online by definition) until accepted, declined or expired
// (TUNING.shareExpiryTicks). Accepting copies the waypoint into the
// recipient's own list; the sender's waypoint is unaffected. A recipient's
// inbox holds at most 10 shares, so nobody can be flooded.
// ---------------------------------------------------------------------------

import { system } from "@minecraft/server";
import { TUNING } from "../core/constants.js";

const MAX_INBOX = 10;
const inboxes = new Map(); // recipientId -> [{ id, from, fromId, waypoint, tick }]
let nextShareId = 1;

function inboxFor(playerId) {
  const now = system.currentTick;
  const list = (inboxes.get(playerId) ?? []).filter((s) => now - s.tick < TUNING.shareExpiryTicks);
  inboxes.set(playerId, list);
  return list;
}

/** @returns {{ok:true}|{ok:false, reason:string}} */
export function sendShare(sender, recipient, waypoint) {
  if (sender.id === recipient.id) return { ok: false, reason: "You can't share a waypoint with yourself." };
  const list = inboxFor(recipient.id);
  if (list.length >= MAX_INBOX) return { ok: false, reason: `${recipient.name}'s inbox is full.` };
  const snapshot = {
    name: waypoint.name,
    x: waypoint.x,
    y: waypoint.y,
    z: waypoint.z,
    dimension: waypoint.dimension,
    category: waypoint.category,
    color: waypoint.color,
    icon: waypoint.icon,
    note: waypoint.note ?? ""
  };
  if (waypoint.link) snapshot.link = { ...waypoint.link };
  list.push({ id: nextShareId++, from: sender.name, fromId: sender.id, waypoint: snapshot, tick: system.currentTick });
  return { ok: true };
}

export function getInbox(player) {
  return inboxFor(player.id);
}

export function takeShare(player, shareId) {
  const list = inboxFor(player.id);
  const index = list.findIndex((s) => s.id === shareId);
  if (index < 0) return null;
  return list.splice(index, 1)[0];
}

export function clearInbox(playerId) {
  inboxes.delete(playerId);
}

export function pruneOrphanedInboxes(onlineIds) {
  for (const id of inboxes.keys()) if (!onlineIds.has(id)) inboxes.delete(id);
}
