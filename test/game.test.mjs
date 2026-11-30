import assert from "node:assert/strict";
import test from "node:test";
import { createRoom, nextRoom, absentTime } from "../docs/game.mjs";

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
  let room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof"));
  const lastSeen = room.presence.lastSeen;
  const send = (uid, action, data = {}) => {
    const id = String(++sequence);
    room.commands = { [uid]: { proof: "proof", ...data, id, action, sent: now } };
    room = wire(nextRoom(room, now));
    return room?.private[uid]?.receipt;
  };
  assert.equal(send("guest", "start").ok, false);
  assert.equal(room.presence.lastSeen, lastSeen);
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
  assert.equal(room.presence.lastSeen, lastSeen);
  assert.equal(send("host", "reset").ok, true);
  assert.equal(room.public.phase, "lobby");
  assert.equal(room.presence.lastSeen, lastSeen);
  assert.equal(send("Êm", "leave").ok, true);
  assert.equal(room.private["Êm"].view, undefined);
  assert.equal(room.public.players.length, 4);
  assert.equal(nextRoom(room, lastSeen + absentTime), null);
});

test("quiet rooms need no writes and stale commands do not revive a room", () => {
  const now = 100_000;
  const room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof"));
  assert.equal(nextRoom(structuredClone(room), now + 20_000), undefined);
  room.commands = { late: { id: "late", action: "join", name: "Trễ", sent: now } };
  const updated = nextRoom(room, now + 30_000);
  assert.equal(updated.private.late.receipt.ok, false);
  assert.equal(updated.presence.lastSeen, now);
  assert.equal(updated.public.players.length, 1);
});


test("room password, capacity of sixteen, admin kick and absence are enforced", () => {
  const now = 100_000;
  let room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof"));
  const apply = (uid, action, data = {}) => {
    room.commands = { [uid]: { id: "command", action, sent: now + 1, proof: "proof", ...data } };
    room = wire(nextRoom(room, now + 1));
    return room.private[uid].receipt;
  };
  assert.equal(apply("bad", "join", { name: "Bad", proof: "incorrect" }).ok, false);
  for (let i = 1; i <= 15; i++) assert.equal(apply("guest" + i, "join", { name: "Khách " + i }).ok, true);
  assert.equal(room.public.players.length, 16);
  assert.equal(apply("overflow", "join", { name: "Overflow" }).ok, false);
  assert.equal(apply("guest1", "kick", { target: "guest2" }).ok, false);
  assert.equal(apply("host", "kick", { target: "guest2" }).ok, true);
  assert.equal(room.private.guest2.kicked, true);
  assert.equal(room.private.guest2.view, undefined);
  assert.equal(apply("guest2", "join", { name: "Again" }).ok, false);
  assert.equal(apply("overflow", "join", { name: "Overflow" }).ok, true);
  assert.equal(nextRoom(structuredClone(room), now + absentTime - 1), undefined);
  assert.equal(nextRoom(room, now + absentTime), null);
});
