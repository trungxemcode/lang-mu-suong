import assert from "node:assert/strict";
import test from "node:test";
import {
  createRoom, nextRoom,
  SAFE_TRACK_INDICES, HOME_POS,
  getGlobalTrackIndex, getLegalMoves, inspectTokenMoves
} from "../docs/ludo-game.mjs";

const SALT_32 = "0123456789abcdef0123456789abcdef";
const PROOF_64 = "a".repeat(64);
const VALID_TARGET = /^[a-zA-Z0-9_-]{1,128}$/;

function wire(value) {
  if (value == null || typeof value !== "object") return value ?? undefined;
  const entries = Object.entries(value).map(([k, v]) => [k, wire(v)]).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return undefined;
  return Array.isArray(value) ? entries.map(([, v]) => v) : Object.fromEntries(entries);
}

function makeHarness(options = {}) {
  let now = 100_000;
  let seq = 0;
  let room = wire(createRoom("LUDO66", "host", "Minh", now, SALT_32, PROOF_64, options));

  function send(uid, action, data = {}) {
    if (action === "vote") {
      assert.ok(VALID_TARGET.test(String(data.target)), `Invalid Firebase target: ${data.target}`);
      assert.ok(Number.isInteger(data.round) && data.round >= 1 && data.round <= 5000, `Invalid round: ${data.round}`);
    }
    const id = "00000000-0000-4000-8000-" + String(++seq).padStart(12, "0");
    room.commands = { [uid]: { proof: PROOF_64, ...data, id, action, sent: now } };
    room = wire(nextRoom(room, now));
    return room?.private?.[uid]?.receipt;
  }

  function vote(uid, target) {
    const round = room.core.phase === "lobby" ? 1 : room.core.round;
    return send(uid, "vote", { round, target });
  }

  function advanceToDeadline(extra = 0) {
    assert.ok(room.core.deadline, "Expected active deadline");
    now = room.core.deadline + extra;
    room = wire(nextRoom(room, now));
    return room;
  }

  function setDiceQueue(rolls) {
    room.core._testDice = rolls.slice();
  }

  return {
    get room() { return room; },
    get now() { return now; },
    set now(v) { now = v; },
    send,
    vote,
    advanceToDeadline,
    setDiceQueue
  };
}

test("room lifecycle, Firebase rules compatibility, 4-player cap, opposite 2P color, kick & expiry", () => {
  const h = makeHarness();
  assert.equal(h.room.meta.owner, "host");
  assert.equal(h.room.meta.game, "ludo");
  assert.equal(h.room.public.players[0].color, "red");

  assert.equal(h.send("host", "start").ok, false);
  assert.equal(h.send("p2", "join", { name: "Wrong", proof: "bad" }).ok, false);

  // 2nd player automatically takes opposite corner (yellow) when host is red
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.room.public.players[1].color, "yellow");

  assert.equal(h.send("p3", "join", { name: "Vy" }).ok, true);
  assert.equal(h.send("p4", "join", { name: "An" }).ok, true);
  assert.equal(h.room.public.players.length, 4);
  assert.equal(h.send("p5", "join", { name: "Extra" }).ok, false);

  // Config & color change
  assert.equal(h.vote("p2", "cfg_mode_quick").ok, false);
  assert.equal(h.vote("host", "cfg_mode_quick").ok, true);
  assert.equal(h.vote("host", "cfg_turn_40").ok, true);
  assert.equal(h.room.public.mode, "quick");
  assert.equal(h.room.public.turnSeconds, 40);

  assert.equal(h.vote("p2", "color_red").ok, false);
  const p4Col = h.room.private.p4.view.color;
  assert.equal(h.send("host", "kick", { target: "p4" }).ok, true);
  assert.equal(h.room.private.p4.kicked, true);
  assert.equal(h.vote("p2", "color_" + p4Col).ok, true);

  assert.equal(h.send("host", "leave"), undefined);
  assert.equal(h.room, undefined);

  const h2 = makeHarness();
  h2.now += 60 * 60 * 1000;
  assert.equal(nextRoom(h2.room, h2.now), null);
});

test("deploy strictly on 6, bonus roll on 6, and quick mode starting token", () => {
  const h = makeHarness({ diceQueue: [4, 6, 3] });
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // Classic mode: all 4 tokens in yard (-1). Rolling 4 -> no legal moves -> turn passes to p2
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.public.turnId, "p2");

  // p2 rolls 6 -> can deploy any of 4 tokens, moves token 0 to pos 0, gets bonus roll!
  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.room.public.turnStage, "choose");
  assert.equal(h.room.private.p2.view.legalMoves.length, 4);
  assert.equal(h.vote("p2", "move_0").ok, true);
  assert.equal(h.room.private.p2.view.tokens[0], 0);
  assert.equal(h.room.public.turnId, "p2");
  assert.equal(h.room.public.turnStage, "roll");

  // Quick mode check
  const q = makeHarness({ mode: "quick" });
  assert.equal(q.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(q.send("host", "start").ok, true);
  assert.deepEqual(q.room.private.host.view.tokens, [0, -1, -1, -1]);
  assert.deepEqual(q.room.private.p2.view.tokens, [0, -1, -1, -1]);
});

test("52-cell clockwise wrap, home column entry, and exact roll required to finish", () => {
  const h = makeHarness({ mode: "quick" });
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // Verify yellow (p2) wraps around 52 cleanly: startIndex = 26, pos 30 -> track (26+30)%52 = 4
  assert.equal(getGlobalTrackIndex("yellow", 30), 4);
  assert.equal(getGlobalTrackIndex("yellow", 50), 24);
  assert.equal(getGlobalTrackIndex("yellow", 51), -1); // Inside private home column

  // Place host token 0 at pos 53 (needs exact 3 to reach HOME_POS = 56)
  h.room.core.players[0].tokens = [53, 56, 56, 56];
  h.setDiceQueue([5, 4, 3]);

  // Roll 5 -> overshoot (53+5 = 58 > 56), no legal moves, passes turn
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.public.turnId, "p2");

  // p2 rolls 4 and moves token 0
  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.vote("p2", "move_0").ok, true);
  assert.equal(h.room.public.turnId, "host");

  // Host rolls exact 3 -> moves to 56 -> all 4 home -> victory!
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "move_0").ok, true);
  assert.equal(h.room.public.phase, "finished");
  assert.equal(h.room.public.winnerId, "host");
});

test("path blocking (no jumping over own/opponent tokens), exact-roll capture, deploy capture, and home column blocking", () => {
  const h = makeHarness({ mode: "quick" });
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);
  assert.equal(SAFE_TRACK_INDICES.size, 0);

  // 1. Opponent blocking path + exact-roll capture:
  // Host (red, start 0) token 0 at pos 2 (track 2).
  // Yellow (p2, start 26) token 0 at pos 30 -> globalTrack = (26+30)%52 = 4 (2 steps ahead of host).
  h.room.core.players[0].tokens = [2, -1, -1, -1];
  h.room.core.players[1].tokens = [30, -1, -1, -1];

  // Rolling 3, 4, 5, 6 cannot jump over opponent at track 4!
  for (const die of [3, 4, 5, 6]) {
    const inspected = inspectTokenMoves(h.room.core, h.room.core.players[0], die);
    const t0 = inspected.find(m => m.tokenIdx === 0);
    assert.equal(t0.legal, false, `Expected die ${die} to be blocked`);
    assert.equal(t0.reason, "blocked_path");
  }
  // Rolling 1 is legal (lands at pos 3, before opponent)
  assert.equal(getLegalMoves(h.room.core, h.room.core.players[0], 1).length, 1);

  // Rolling exact 2 captures opponent at track 4 -> victim returns to -1, host gets bonus roll!
  h.setDiceQueue([2]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.private.host.view.legalMoves[0].captures.length, 1);
  assert.equal(h.vote("host", "move_0").ok, true);
  assert.equal(h.room.core.players[1].tokens[0], -1);
  assert.equal(h.room.public.turnId, "host");
  assert.equal(h.room.public.turnStage, "roll");

  // 2. Double-line blocking: Opponent A at track 4, Opponent B at track 6.
  // Host at pos 2 rolling 4 CANNOT jump over Opponent A to capture Opponent B!
  h.room.core.players[0].tokens = [2, -1, -1, -1];
  h.room.core.players[1].tokens = [30, 32, -1, -1]; // track 4 & track 6
  const blockedDouble = inspectTokenMoves(h.room.core, h.room.core.players[0], 4);
  assert.equal(blockedDouble[0].legal, false);
  assert.equal(blockedDouble[0].reason, "blocked_path");

  // 3. Self-blocking on main track & Start gate vs deploy capture:
  // Host has token 0 at pos 4, token 1 at pos 2: token 1 cannot roll 2 (lands on self) or 3 (jumps self).
  h.room.core.players[0].tokens = [4, 2, -1, -1];
  h.room.core.players[1].tokens = [-1, -1, -1, -1];
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 2)[1].reason, "blocked_self");
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 3)[1].reason, "blocked_path");

  // Own token at pos 0 blocks deploying another from yard on 6:
  h.room.core.players[0].tokens = [0, -1, -1, -1];
  const selfStart = inspectTokenMoves(h.room.core, h.room.core.players[0], 6);
  assert.equal(selfStart[1].legal, false);
  assert.equal(selfStart[1].reason, "blocked_start_self");

  // Opponent camping on Host's Start gate (track 0 -> yellow pos 26) IS captured when Host rolls 6 and deploys!
  h.room.core.players[0].tokens = [-1, -1, -1, -1];
  h.room.core.players[1].tokens = [26, -1, -1, -1]; // globalTrack = (26+26)%52 = 0!
  h.setDiceQueue([6]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.private.host.view.legalMoves[0].isDeploy, true);
  assert.equal(h.room.private.host.view.legalMoves[0].captures.length, 1);
  assert.equal(h.vote("host", "move_0").ok, true);
  assert.equal(h.room.core.players[0].tokens[0], 0);
  assert.equal(h.room.core.players[1].tokens[0], -1);

  // 4. Home column blocking vs Goal (pos 56) non-blocking:
  h.room.core.players[0].tokens = [53, 51, -1, -1];
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 2)[1].reason, "blocked_home");
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 3)[1].reason, "blocked_home");
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 5)[1].reason, "blocked_home");
  // Once front horse reaches HOME_POS (56), rear horse at 51 CAN roll 5 directly to 56!
  h.room.core.players[0].tokens = [56, 51, -1, -1];
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 5)[1].legal, true);
  assert.equal(inspectTokenMoves(h.room.core, h.room.core.players[0], 5)[1].isHome, true);

  // 5. All active horses roadblocked -> no_moves with blocked: true passes turn cleanly:
  h.room.core.turnId = "host";
  h.room.core.turnStage = "roll";
  h.room.core.players[0].tokens = [2, -1, -1, -1];
  h.room.core.players[1].tokens = [30, -1, -1, -1]; // opponent at track 4
  h.setDiceQueue([5]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.public.turnId, "p2");
  const lastFx = h.room.public.recentFx[h.room.public.recentFx.length - 1];
  assert.equal(lastFx.kind, "no_moves");
  assert.equal(lastFx.blocked, true);
});

test("three consecutive 6s rule forfeits turn immediately without moving", () => {
  const h = makeHarness({ mode: "quick", diceQueue: [6, 6, 6] });
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // 1st 6 -> move token 0 from 0 to 6 -> bonus roll
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "move_0").ok, true);
  assert.equal(h.room.public.turnId, "host");

  // 2nd 6 -> move token 0 from 6 to 12 -> bonus roll
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "move_0").ok, true);
  assert.equal(h.room.public.turnId, "host");

  // 3rd 6 -> immediate triple_six penalty! Turn passes to p2 without moving!
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.public.turnId, "p2");
  assert.equal(h.room.core.players[0].tokens[0], 12);
  assert.equal(h.room.core.players[0].sixStreak, 0);
  assert.ok(h.room.public.recentFx.some(f => f.kind === "triple_six"));
});

test("bonus roll on reaching home and reset to lobby after victory", () => {
  const h = makeHarness({ mode: "quick" });
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  h.room.core.players[0].tokens = [52, 10, -1, -1];
  h.setDiceQueue([4, 2]);

  // Roll 4 -> token 0 reaches 56 (HOME) -> bonus roll even though die wasn't 6!
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "move_0").ok, true);
  assert.equal(h.room.core.players[0].tokens[0], HOME_POS);
  assert.equal(h.room.public.turnId, "host");
  assert.equal(h.room.public.turnStage, "roll");

  // Win match and test reset
  h.room.core.players[0].tokens = [56, 56, 56, 54];
  h.setDiceQueue([2]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "move_3").ok, true);
  assert.equal(h.room.public.phase, "finished");
  assert.equal(h.send("host", "reset").ok, true);
  assert.equal(h.room.public.phase, "lobby");
});

test("turn timeout auto-roll/auto-move and mid-match leave never stall room", () => {
  const h = makeHarness({ mode: "quick", diceQueue: [3, 2] });
  assert.equal(h.send("p2", "join", { name: "Tung" }).ok, true);
  assert.equal(h.send("p3", "join", { name: "Vy" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // Timeout during roll -> auto-rolls 3 and enters choose stage
  h.advanceToDeadline(10);
  assert.equal(h.room.public.turnId, "host");
  assert.equal(h.room.public.turnStage, "choose");

  // Timeout during choose -> auto-moves token 0 and passes turn to next clockwise player (green = p3)
  h.advanceToDeadline(10);
  assert.equal(h.room.core.players[0].tokens[0], 3);
  assert.notEqual(h.room.public.turnId, "host");

  // Current turn player leaves -> advances turn cleanly to remaining player
  const leavingId = h.room.public.turnId;
  assert.equal(h.send(leavingId, "leave").ok, true);
  assert.equal(h.room.public.phase, "playing");
  assert.notEqual(h.room.public.turnId, leavingId);

  // One more non-host player leaves -> only host remains -> automatic victory
  const otherId = h.room.public.players.find(p => !p.left && p.id !== "host").id;
  assert.equal(h.send(otherId, "leave").ok, true);
  assert.equal(h.room.public.phase, "finished");
  assert.equal(h.room.public.winnerId, "host");
});
