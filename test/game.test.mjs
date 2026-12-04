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
  assert.equal(room.public.phase, "preparation");
  assert.deepEqual(room.public.lineup.darkRoles, [room.core.players.find(p => p.faction === "dark").role]);
  assert.equal(room.public.deadline - now, 30_000);
  for (const player of room.core.players) {
    const view = room.private[player.id].view;
    assert.equal(view.role.length, 5);
    assert.ok(view.role[0] && view.role[1] && view.role[2] && view.role[3]);
    assert.equal(view.canChat, false);
    assert.equal(view.night, undefined);
  }
  assert.ok(room.public.players.every(p => !p.role && !p.ally));
  assert.equal(send("host", "night", { target: "skill-skip", round: 1 }).ok, false);
  assert.equal(nextRoom(room, room.public.deadline - 1), undefined);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "night");
  assert.ok(room.public.players.every(p => !p.role && !p.ally));
  const shade = room.core.players.find(p => p.faction === "dark").id;
  const doctor = room.core.players.find(p => p.role === "doctor").id;
  const protectedId = room.core.players.find(p => p.faction === "light" && p.id !== doctor).id;
  assert.equal(send(shade, "chat", { text: "Chọn mục tiêu", target: "dark", round: 1 }).ok, true);
  assert.equal(room.private[shade].view.privateMessages[0].text, "Chọn mục tiêu");
  assert.equal(room.public.messages, undefined);
  assert.equal(room.private[doctor].view.privateMessages, undefined);
  assert.equal(send(doctor, "chat", { text: "Không được", target: "dark", round: 1 }).ok, false);
  assert.equal(send(doctor, "night", { target: "skill-" + doctor, round: 1 }).ok, false);
  assert.equal(send(doctor, "night", { target: "skill-" + protectedId, round: 1 }).ok, true);
  assert.equal(send(shade, "night", { target: "kill-" + protectedId, round: 1 }).ok, true);
  for (const p of room.core.players.map(p => p.id)) {
    if (p !== doctor && room.private[p].view.night?.skill) {
      assert.equal(send(p, "night", { target: "skill-skip", round: 1 }).ok, true);
    }
  }
  assert.equal(room.public.phase, "night");
  assert.equal(room.public.deadline - now, 30_000);
  assert.equal(room.public.morning, undefined);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "replay");
  assert.equal(room.public.deadline - now, 9000);
  assert.equal(room.public.replay, undefined);
  assert.equal(room.public.morning, undefined);
  assert.ok(room.private[doctor].view.replay.some(event => event.kind === "heal"));
  const residentReplay = room.private[protectedId].view.replay;
  const visits = residentReplay.filter(event => event.kind === "visitor");
  assert.equal(visits.length, 2);
  for (const event of visits) {
    assert.deepEqual(event, { wave: event.wave, kind: "visitor", target: protectedId });
  }
  assert.equal(room.private[doctor].view.intel, undefined);
  // Rooms already replaying may contain the old event format.
  const legacyVisit = room.core.replayEffects[protectedId].find(event => event.kind === "visitor");
  Object.assign(legacyVisit, { from: shade, label: "Thông tin cũ" });
  assert.equal(send(shade, "night", { target: "kill-skip", round: 1 }).ok, false);
  assert.deepEqual(room.private[protectedId].view.replay.filter(event => event.kind === "visitor"), visits);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "discussion");
  assert.equal(room.private[doctor].view.replay, undefined);
  assert.equal(room.private[protectedId].view.nightVisitors, 2);
  assert.equal(room.private[doctor].view.nightVisitors, 0);
  assert.equal(room.public.nightVisitors, undefined);
  assert.ok(room.private[doctor].view.intel.some(line => line.includes("bảo vệ thành công")));
  assert.ok(room.public.players.every(p => p.alive));
  assert.equal(room.public.intel, undefined);
  assert.equal(send(shade, "chat", { text: "Vừa chuyển pha", target: "dark", round: 1 }).ok, false);
  now = room.public.deadline + 1;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "vote");
  assert.equal(room.private[protectedId].view.nightVisitors, 2);
  assert.ok(Object.values(room.public.voteCounts).every(count => count === 0));
  const [first, second, other] = room.public.players.filter(p => p.id !== shade);
  assert.equal(send(first.id, "vote", { target: shade, round: 1 }).ok, true);
  assert.equal(send(second.id, "vote", { target: other.id, round: 1 }).ok, true);
  assert.equal(room.public.voteCounts[shade], 1);
  assert.equal(room.public.voteCounts[other.id], 1);
  assert.equal(room.public.votes, undefined);
  assert.equal(room.public.selected, undefined);
  assert.equal(room.private[first.id].view.selected, shade);
  assert.equal(room.private[other.id].view.selected, undefined);
  assert.equal(send(second.id, "vote", { target: shade, round: 1 }).ok, true);
  assert.equal(room.public.voteCounts[shade], 2);
  assert.equal(room.public.voteCounts[other.id], 0);
  for (const p of room.public.players) {
    assert.equal(send(p.id, "vote", { target: p.id === shade ? "skip" : shade, round: 1 }).ok, true);
  }
  assert.equal(room.public.winner, "Dân Làng");
  assert.equal(room.public.voteCounts[shade], 4);
  assert.equal(room.presence.lastSeen, lastSeen);
  assert.equal(send("host", "reset").ok, true);
  assert.equal(room.public.phase, "lobby");
  assert.equal(room.public.voteCounts, undefined);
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



test("custom room timing drives each phase and persists across matches", () => {
  let now = 100_000;
  const timings = { night: 18, replay: 3.5, discussion: 95 };
  let room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof", timings));
  const run = commands => {
    room.commands = commands;
    room = wire(nextRoom(room, now));
  };
  for (const id of ["b", "c", "d", "e"]) {
    run({ [id]: { id, action: "join", name: id, proof: "proof", sent: now } });
  }
  run({ host: { id: "s", action: "start", sent: now } });
  assert.equal(room.public.phase, "preparation");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 30000);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "night");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 18000);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "replay");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 3500);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "discussion");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 95000);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "vote");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 30000);
  const darkId = room.core.players.find(p => p.faction === "dark").id;
  run(Object.fromEntries(room.core.players.map(p => [p.id, {
    id: p.id, action: "vote", round: 1, target: p.id === darkId ? "skip" : darkId, sent: now
  }])));
  assert.equal(room.public.phase, "finished");
  run({ host: { id: "r", action: "reset", sent: now } });
  run({ host: { id: "s", action: "start", sent: now } });
  assert.deepEqual(room.core.timings, timings);
  assert.equal(room.public.phase, "preparation");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 30000);
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "night");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 18000);
});

test("room timing bounds reject invalid overrides and old rooms use defaults", () => {
  const now = 100_000;
  for (const bad of [{ night: 0 }, { discussion: 301 }, { replay: 2.25 }, { night: null }]) {
    assert.throws(() => createRoom("ABC234", "host", "An", now, "salt", "proof", bad), RangeError);
  }
  let room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof"));
  delete room.core.timings;
  for (const id of ["b", "c", "d", "e"]) {
    room.commands = { [id]: { id, action: "join", name: id, proof: "proof", sent: now } };
    room = wire(nextRoom(room, now));
  }
  room.commands = { host: { id: "s", action: "start", sent: now } };
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "preparation");
  room = wire(nextRoom(room, room.public.deadline));
  assert.equal(room.public.phase, "night");
  assert.equal(room.public.deadline - room.public.phaseStartedAt, 30_000);

});


test("majority threshold is required to banish and eliminated players reveal their roles", () => {
  let now = 100_000;
  let room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof"));
  const send = (uid, action, data = {}) => {
    room.commands = { [uid]: { id: uid + "-" + now, action, proof: "proof", sent: now, ...data } };
    room = wire(nextRoom(room, now));
  };
  for (const id of ["b", "c", "d", "e"]) send(id, "join", { name: id });
  send("host", "start");
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  const darkId = room.core.players.find(p => p.faction === "dark").id;
  const targets = room.core.players.filter(p => p.id !== darkId);
  for (const p of room.core.players) {
    if (room.private[p.id].view.night?.skill) send(p.id, "night", { target: "skill-skip", round: 1 });
    if (room.private[p.id].view.night?.kill) send(p.id, "night", { target: "kill-skip", round: 1 });
  }
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "replay");
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "discussion");
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  assert.equal(room.public.phase, "vote");
  assert.equal(room.public.voteMajority, 3);
  send(targets[0].id, "vote", { target: darkId, round: 1 });
  send(targets[1].id, "vote", { target: darkId, round: 1 });
  send(targets[2].id, "vote", { target: targets[3].id, round: 1 });
  send(targets[3].id, "vote", { target: "skip", round: 1 });
  send(darkId, "vote", { target: "skip", round: 1 });
  assert.equal(room.public.phase, "night");
  assert.equal(room.public.round, 2);
  assert.ok(room.public.players.every(p => p.alive && !p.role));

  send(darkId, "night", { target: "kill-" + targets[0].id, round: 2 });
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  now = room.public.deadline;
  room = wire(nextRoom(room, now));
  const deadPublic = room.public.players.find(p => p.id === targets[0].id);
  assert.equal(deadPublic.alive, false);
  assert.ok(deadPublic.role && deadPublic.role !== "Không rõ");
});

test("skipVotes, lastExile, roleKey, privateLog, publicLog and endgame true roles work across 5-16 players", async () => {
  const { createDemo } = await import("../docs/demo.mjs");
  for (const count of [5, 12, 16]) {
    let latest;
    const demo = createDemo(s => { latest = s; }, { playerCount: count, startInLobby: true });
    demo.render();
    assert.equal(latest.phase, "lobby");
    assert.equal(latest.players.length, count);
    demo.setPlayerCount(count === 16 ? 5 : 16);
    assert.equal(latest.players.length, count === 16 ? 5 : 16);
    demo.setPlayerCount(count);
    assert.equal(latest.players.length, count);
    demo.send("start", {});
    assert.equal(latest.phase, "preparation");
    assert.equal(latest.players.length, count);
    assert.ok(latest.me.roleKey);
    assert.ok(latest.players.every(p => !p.role && !p.trueRoleKey));
    demo.step(); // night
    assert.equal(latest.phase, "night");
    demo.step(); // replay
    assert.equal(latest.phase, "replay");
    assert.equal(latest.me.privateLog.length, 0);
    demo.step(); // discussion
    assert.equal(latest.phase, "discussion");
    demo.step(); // vote
    assert.equal(latest.phase, "vote");
    demo.send("vote", { target: "skip", round: latest.round });
    assert.ok(latest.skipVotes >= 1);
    assert.equal(latest.voteCounts.skip, undefined);
    demo.stop();
  }
});

test("lastExile and finished view expose accurate exile metadata and true roles without active leaks", () => {
  let now = 100_000;
  let room = wire(createRoom("ABC234", "host", "An", now, "salt", "proof"));
  const send = (uid, action, data = {}) => {
    room.commands = { [uid]: { id: uid + "-" + now, action, proof: "proof", sent: now, ...data } };
    room = wire(nextRoom(room, now));
  };
  for (const id of ["b", "c", "d", "e"]) send(id, "join", { name: id });
  send("host", "start");
  now = room.public.deadline;
  room = wire(nextRoom(room, now)); // night
  const darkId = room.core.players.find(p => p.faction === "dark").id;
  for (const p of room.core.players) {
    if (room.private[p.id].view.night?.skill) send(p.id, "night", { target: "skill-skip", round: 1 });
    if (room.private[p.id].view.night?.kill) send(p.id, "night", { target: "kill-skip", round: 1 });
  }
  now = room.public.deadline;
  room = wire(nextRoom(room, now)); // replay
  now = room.public.deadline;
  room = wire(nextRoom(room, now)); // discussion
  now = room.public.deadline;
  room = wire(nextRoom(room, now)); // vote
  for (const p of room.core.players) {
    send(p.id, "vote", { target: p.id === darkId ? "skip" : darkId, round: 1 });
  }
  assert.equal(room.public.phase, "finished");
  assert.equal(room.public.lastExile.target, darkId);
  assert.equal(room.public.lastExile.votes, 4);
  assert.equal(room.public.skipVotes, 1);
  assert.equal(room.public.voteCounts.skip, undefined);
  assert.ok(room.public.publicLog.some(entry => entry.kind === "vote-exile" && entry.targetId === darkId));
  for (const p of room.core.players) {
    const publicPlayer = room.public.players.find(other => other.id === p.id);
    assert.equal(publicPlayer.trueRoleKey, p.role);
    assert.equal(publicPlayer.trueFaction, p.faction);
    if (p.role === "mad") assert.equal(publicPlayer.coverRoleKey, p.cover);
  }
  const lightPlayer = room.core.players.find(p => p.faction === "light");
  assert.equal(room.private[lightPlayer.id].view.won, true);
  assert.equal(room.private[darkId].view.won, false);
});
