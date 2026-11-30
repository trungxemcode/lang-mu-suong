import assert from "node:assert/strict";
import test from "node:test";
import { createRoom, nextRoom } from "../docs/game.mjs";

// Realtime Database removes nulls and empty collections when it stores a tree.
function wire(value) {
  if (value == null || typeof value !== "object") return value ?? undefined;
  const entries = Object.entries(value).map(([k, v]) => [k, wire(v)]).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return undefined;
  return Array.isArray(value) ? entries.map(([, v]) => v) : Object.fromEntries(entries);
}

test("five mobile clients can join, act privately and finish a match", () => {
  let now = 100_000;
  let sequence = 0;
  let room = wire(createRoom("ABC234", "host", "An", now));
  const originalExpiry = room.meta.expires;
  const send = (uid, action, data = {}) => {
    const id = String(++sequence);
    room.commands = { [uid]: { ...data, id, action, sent: now } };
    room = wire(nextRoom(room, now));
    return room?.private[uid]?.receipt;
  };
  assert.equal(send("guest", "start").ok, false);
  assert.equal(room.meta.expires, originalExpiry);
  assert.equal(send("host", "start").ok, false);
  for (const name of ["Bình", "Chi", "Duy", "Êm"]) assert.equal(send(name, "join", { name }).ok, true);
  assert.equal(send("outsider", "join", { name: "Duy" }).ok, false);
  assert.equal(room.private.outsider.view, undefined);
  assert.equal(room.public.players.length, 5);
  assert.equal(send("host", "start").ok, true);
  assert.equal(room.public.phase, "night");
  assert.ok(room.public.players.every(p => !p.role && !p.ally));
  const shade = room.core.players.find(p => p.role === "shade").id;
  const keeper = room.core.players.find(p => p.role === "keeper").id;
  const tracker = room.core.players.find(p => p.role === "tracker").id;
  assert.equal(send(keeper, "night", { target: keeper, round: 1 }).ok, true);
  assert.equal(send(shade, "night", { target: keeper, round: 1 }).ok, true);
  assert.equal(send(tracker, "night", { target: shade, round: 1 }).ok, true);
  assert.equal(room.public.phase, "discussion");
  assert.match(room.private[tracker].view.intel[0], /đã sử dụng/);
  assert.ok(room.public.players.every(p => p.alive));
  assert.equal(room.public.intel, undefined);
  now = room.public.deadline + 1;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "vote");
  for (const p of room.public.players) {
    assert.equal(send(p.id, "vote", { target: p.id === shade ? "skip" : shade, round: 1 }).ok, true);
  }
  assert.equal(room.public.winner, "Làng");
  assert.equal(room.meta.expires, now + 300_000);
  assert.equal(send("host", "reset").ok, true);
  assert.equal(room.public.phase, "lobby");
  assert.equal(room.meta.expires, now + 7_200_000);
  assert.equal(send("Êm", "leave").ok, true);
  assert.equal(room.private["Êm"].view, undefined);
  assert.equal(room.public.players.length, 4);
  assert.equal(nextRoom(room, room.meta.expires), null);
});

test("quiet rooms need no writes and stale commands do not revive a room", () => {
  const now = 100_000;
  const room = wire(createRoom("ABC234", "host", "An", now));
  assert.equal(nextRoom(structuredClone(room), now + 20_000), undefined);
  room.commands = { late: { id: "late", action: "join", name: "Trễ", sent: now } };
  const updated = nextRoom(room, now + 30_000);
  assert.equal(updated.private.late.receipt.ok, false);
  assert.equal(updated.meta.expires, now + 7_200_000);
  assert.equal(updated.public.players.length, 1);
});
