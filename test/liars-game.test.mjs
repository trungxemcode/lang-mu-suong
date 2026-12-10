import assert from "node:assert/strict";
import test from "node:test";
import { createRoom, nextRoom, absentTime } from "../docs/liars-game.mjs";

const SALT_32 = "0123456789abcdef0123456789abcdef";
const PROOF_64 = "a".repeat(64);
const VALID_TARGET = /^[a-zA-Z0-9_-]{1,128}$/;

// Mirrors Firebase Realtime Database stripping of null/undefined/empty containers.
function wire(value) {
  if (value == null || typeof value !== "object") return value ?? undefined;
  const entries = Object.entries(value).map(([k, v]) => [k, wire(v)]).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return undefined;
  return Array.isArray(value) ? entries.map(([, v]) => v) : Object.fromEntries(entries);
}

function makeHarness(options = {}) {
  let now = 100_000;
  let seq = 0;
  let room = wire(createRoom("BAR789", "host", "A Tam", now, SALT_32, PROOF_64, options));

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

  function advanceToDeadline(extra = 0) {
    assert.ok(room.core.deadline, "Expected active deadline");
    now = room.core.deadline + extra;
    room = wire(nextRoom(room, now));
    return room;
  }

  return {
    get room() { return room; },
    get now() { return now; },
    set now(v) { now = v; },
    send,
    advanceToDeadline,
    stepTime(ms) {
      now += ms;
      const next = nextRoom(room, now);
      if (next !== undefined) room = wire(next);
      return next;
    }
  };
}

test("room lifecycle, Firebase rules compatibility, 4-player cap, kick and expiry", () => {
  const h = makeHarness();
  assert.equal(h.room.meta.owner, "host");
  assert.match(h.room.meta.salt, /^[a-f0-9]{32}$/);
  assert.equal(h.room.meta.game, "liars");

  assert.equal(h.send("host", "start").ok, false);
  assert.equal(h.send("p2", "join", { name: "A Thập", proof: "wrong" }).ok, false);
  assert.equal(h.send("p2", "join", { name: "A Thập" }).ok, true);
  assert.equal(h.send("p3", "join", { name: "A Thập" }).ok, false);
  assert.equal(h.send("p3", "join", { name: "A Six" }).ok, true);
  assert.equal(h.send("p4", "join", { name: "A Cẩu" }).ok, true);
  assert.equal(h.send("p5", "join", { name: "Người thứ 5" }).ok, false);
  assert.equal(h.room.public.players.length, 4);

  // Only host can change game config in lobby
  assert.equal(h.send("p2", "vote", { round: 1, target: "cfg_deck_devil" }).ok, false);
  assert.equal(h.send("host", "vote", { round: 1, target: "cfg_deck_devil" }).ok, true);
  assert.equal(h.room.public.variant, "devil");

  // Character selection rejects duplicate
  const hostChar = h.room.private.host.view.char;
  assert.equal(h.send("p2", "vote", { round: 1, target: "char_" + hostChar }).ok, false);
  assert.equal(h.send("p2", "vote", { round: 1, target: "char_cat" }).ok, true);

  // Kick & block
  assert.equal(h.send("host", "kick", { target: "p4" }).ok, true);
  assert.equal(h.room.private.p4.kicked, true);
  assert.equal(h.send("p4", "join", { name: "A Cẩu" }).ok, false);

  // Host leave closes room
  assert.equal(h.send("host", "leave"), undefined);
  assert.equal(h.room, undefined);

  // Expiry after 1 hour absence
  const h2 = makeHarness();
  h2.now += absentTime;
  assert.equal(nextRoom(h2.room, h2.now), null);
});

test("Liar's Deck classic: 20-card deck, zero-leak, truth vs lie challenge and revolver elimination", () => {
  const h = makeHarness({ mode: "deck", variant: "classic" });
  h.send("p2", "join", { name: "A Thập" });
  h.send("p3", "join", { name: "A Six" });
  h.send("p4", "join", { name: "A Cẩu" });
  assert.equal(h.send("host", "start").ok, true);
  assert.equal(h.room.public.phase, "deal");

  // Verify 20-card composition across 4 hands: 6A, 6K, 6Q, 2 JOKER
  const allCards = h.room.core.players.flatMap(p => p.hand);
  assert.equal(allCards.length, 20);
  const counts = allCards.reduce((acc, c) => ((acc[c.rank] = (acc[c.rank] ?? 0) + 1), acc), {});
  assert.deepEqual(counts, { A: 6, K: 6, Q: 6, JOKER: 2 });

  // Zero-leak: public and private views never expose bulletChamber or other hands
  assert.equal(h.room.public.players.some(p => p.hand || p.bulletChamber !== undefined), false);
  assert.equal(h.room.private.p2.view.bulletChamber, undefined);

  h.advanceToDeadline();
  assert.equal(h.room.public.phase, "turn");

  const tableCard = h.room.core.tableCard;
  const firstId = h.room.core.turnId;
  const firstPlayer = h.room.core.players.find(p => p.id === firstId);

  // Find a truthful card (matching tableCard or JOKER)
  const truthCard = firstPlayer.hand.find(c => c.rank === tableCard || c.rank === "JOKER");
  assert.ok(truthCard, "Expected at least one matching card or test fallback");
  assert.equal(h.send(firstId, "vote", { round: 1, target: "play_" + truthCard.id }).ok, true);

  // Before reveal, lastPlay.cards must NOT appear in public or private views
  assert.equal(h.room.public.lastPlay.cards, undefined);
  assert.equal(h.room.public.showdown, undefined);

  const secondId = h.room.core.turnId;
  assert.equal(h.send(secondId, "vote", { round: 1, target: "liar" }).ok, true);
  assert.equal(h.room.public.phase, "reveal");
  assert.equal(h.room.public.showdown.outcome, "truth");
  assert.deepEqual(h.room.public.showdown.targets, [secondId]);

  // Force deterministic bulletChamber = 0 for secondId so first pull hits
  const secondCore = h.room.core.players.find(p => p.id === secondId);
  secondCore.bulletChamber = 0;
  secondCore.shotsFired = 0;

  h.advanceToDeadline(); // -> penalty aim
  assert.equal(h.room.public.phase, "penalty");
  assert.equal(h.room.public.penaltyTargetId, secondId);
  assert.equal(h.send(secondId, "vote", { round: 1, target: "pull" }).ok, true);
  assert.equal(h.room.public.penaltyStage, "shot");
  assert.equal(h.room.public.penaltyResult.kind, "bang");
  assert.equal(h.room.core.players.find(p => p.id === secondId).alive, false);

  h.advanceToDeadline(); // -> next round deal
  assert.equal(h.room.public.phase, "deal");
  assert.equal(h.room.public.round, 2);
});

test("Liar's Deck empty hand rule: safeThisRound and forcedLiar when 1 holder remains", () => {
  const h = makeHarness({ mode: "deck", variant: "classic" });
  h.send("p2", "join", { name: "B" });
  h.send("p3", "join", { name: "C" });
  h.send("host", "start");
  h.advanceToDeadline(); // -> turn

  // Trim hands deterministically for clean empty-hand test
  const [p1, p2, p3] = h.room.core.players;
  const tc = h.room.core.tableCard;
  p1.hand = [{ id: "t1", rank: tc }];
  p2.hand = [{ id: "t2", rank: tc }];
  p3.hand = [{ id: "t3", rank: tc }, { id: "t4", rank: tc }];
  h.room.core.turnId = p1.id;

  // p1 empties hand while p2 & p3 still hold cards
  assert.equal(h.send(p1.id, "vote", { round: 1, target: "play_t1" }).ok, true);
  assert.equal(h.room.core.turnId, p2.id);
  assert.equal(h.room.core.forcedLiar, false);

  // p2 plays instead of calling liar -> p1 becomes safeThisRound, p3 is sole remaining holder -> forcedLiar!
  assert.equal(h.send(p2.id, "vote", { round: 1, target: "play_t2" }).ok, true);
  assert.equal(h.room.core.players.find(p => p.id === p1.id).safeThisRound, true);
  assert.equal(h.room.core.turnId, p3.id);
  assert.equal(h.room.core.forcedLiar, true);

  // p3 cannot play cards when forcedLiar is active
  assert.equal(h.send(p3.id, "vote", { round: 1, target: "play_t3" }).ok, false);
  assert.equal(h.send(p3.id, "vote", { round: 1, target: "liar" }).ok, true);
  assert.equal(h.room.public.phase, "reveal");
});

test("Devil's Deck: DEVIL cannot be combined and triggers multi-player penalty queue", () => {
  const h = makeHarness({ mode: "deck", variant: "devil" });
  h.send("p2", "join", { name: "B" });
  h.send("p3", "join", { name: "C" });
  h.send("host", "start");

  const allCards = h.room.core.players.flatMap(p => p.hand);
  assert.equal(allCards.length, 15);
  h.advanceToDeadline();

  const [p1, p2, p3] = h.room.core.players;
  p1.hand = [{ id: "d1", rank: "DEVIL" }, { id: "x1", rank: "A" }];
  p1.bulletChamber = 5;
  p2.bulletChamber = 5;
  p3.bulletChamber = 5;
  h.room.core.turnId = p1.id;

  // Cannot combine DEVIL with another card
  assert.equal(h.send(p1.id, "vote", { round: 1, target: "play_d1_x1" }).ok, false);
  // Playing DEVIL solo succeeds
  assert.equal(h.send(p1.id, "vote", { round: 1, target: "play_d1" }).ok, true);

  // p2 challenges -> DEVIL triggers penalties for BOTH p2 and p3
  assert.equal(h.send(p2.id, "vote", { round: 1, target: "liar" }).ok, true);
  assert.equal(h.room.public.showdown.outcome, "devil");
  assert.deepEqual(h.room.public.showdown.targets, [p2.id, p3.id]);

  h.advanceToDeadline(); // -> penalty for p2
  assert.equal(h.room.public.penaltyTargetId, p2.id);
  h.advanceToDeadline(); // aim timeout -> shot
  assert.equal(h.room.public.penaltyStage, "shot");
  assert.equal(h.room.public.penaltyResult.kind, "blank");

  h.advanceToDeadline(); // -> penalty for p3
  assert.equal(h.room.public.penaltyTargetId, p3.id);
  h.send(p3.id, "vote", { round: 1, target: "pull" });
  h.advanceToDeadline(); // -> next round
  assert.equal(h.room.public.phase, "deal");
  assert.equal(h.room.public.round, 2);
});

test("Liar's Dice Traditional & Basic: Wild 1s, Spot On, and 2 poison bottles elimination", () => {
  // Basic mode: 1s are NOT wild
  const hb = makeHarness({ mode: "dice", variant: "basic" });
  hb.send("p2", "join", { name: "B" });
  hb.send("host", "start");
  hb.advanceToDeadline();
  const [b1, b2] = hb.room.core.players;
  b1.dice = [1, 1, 5, 2, 3];
  b2.dice = [1, 4, 6, 2, 3];
  hb.room.core.turnId = b1.id;

  // Spot On is disabled in basic mode
  assert.equal(hb.send(b1.id, "vote", { round: 1, target: "bid_2_5" }).ok, true);
  assert.equal(hb.send(b2.id, "vote", { round: 1, target: "spot" }).ok, false);
  assert.equal(hb.send(b2.id, "vote", { round: 1, target: "liar" }).ok, true);
  assert.equal(hb.room.public.showdown.actualCount, 1);
  assert.equal(hb.room.public.showdown.outcome, "lie");

  // Traditional mode: 1s ARE wild for 2..6, NOT doubled for 1, Spot On hits everyone else
  const ht = makeHarness({ mode: "dice", variant: "traditional" });
  ht.send("p2", "join", { name: "B" });
  ht.send("p3", "join", { name: "C" });
  ht.send("host", "start");
  ht.advanceToDeadline();

  const [t1, t2, t3] = ht.room.core.players;
  t1.dice = [1, 5, 2, 3, 4];
  t2.dice = [1, 6, 2, 3, 4];
  t3.dice = [5, 2, 3, 4, 6];
  ht.room.core.turnId = t1.id;

  // Bid must raise strictly
  assert.equal(ht.send(t1.id, "vote", { round: 1, target: "bid_4_5" }).ok, true);
  assert.equal(ht.send(t2.id, "vote", { round: 1, target: "bid_4_5" }).ok, false);
  assert.equal(ht.send(t2.id, "vote", { round: 1, target: "bid_4_4" }).ok, false);

  // t2 calls Spot On! There are two 5s + two Wild 1s = 4 exact!
  assert.equal(ht.send(t2.id, "vote", { round: 1, target: "spot" }).ok, true);
  assert.equal(ht.room.public.showdown.actualCount, 4);
  assert.equal(ht.room.public.showdown.outcome, "spot_hit");
  assert.deepEqual(ht.room.public.showdown.targets, [t3.id, t1.id]);

  // Give t3 already 1 poison on the current room state so next drink eliminates t3
  ht.room.core.players.find(p => p.id === t3.id).poisonDrunk = 1;
  ht.advanceToDeadline(); // -> penalty t3
  assert.equal(ht.send(t3.id, "vote", { round: 1, target: "drink" }).ok, true);
  assert.equal(ht.room.public.penaltyResult.kind, "fatal");
  assert.equal(ht.room.core.players.find(p => p.id === t3.id).alive, false);

  ht.advanceToDeadline(); // -> penalty t1
  assert.equal(ht.room.public.penaltyTargetId, t1.id);
  ht.send(t1.id, "vote", { round: 1, target: "drink" });
  ht.advanceToDeadline(); // -> round 2 deal
  assert.equal(ht.room.public.round, 2);

  // Eliminate t1 via 2nd poison -> t2 wins!
  ht.room.core.players.find(p => p.id === t1.id).poisonDrunk = 1;
  ht.advanceToDeadline(); // -> round 2 turn
  const actor = ht.room.core.turnId;
  const other = actor === t1.id ? t2.id : t1.id;
  ht.send(actor, "vote", { round: 2, target: "bid_10_6" });
  ht.send(other, "vote", { round: 2, target: "liar" });
  // Ensure t1 is the loser in showdown (t1 bid 10x6 or t1 missed)
  if (ht.room.core.penaltyQueue.includes(t1.id)) {
    ht.advanceToDeadline();
    ht.send(t1.id, "vote", { round: 2, target: "drink" });
    ht.advanceToDeadline();
    assert.equal(ht.room.public.phase, "finished");
    assert.equal(ht.room.public.winnerId, t2.id);
    assert.equal(ht.send("host", "reset").ok, true);
    assert.equal(ht.room.public.phase, "lobby");
  }
});

test("Mid-match timeout and player departure never stall the room", () => {
  const h = makeHarness({ mode: "deck", variant: "classic" });
  h.send("p2", "join", { name: "B" });
  h.send("p3", "join", { name: "C" });
  h.send("host", "start");
  h.advanceToDeadline(); // -> turn

  // Turn timeout auto-plays 1 card and advances turn
  const firstTurn = h.room.core.turnId;
  h.advanceToDeadline();
  assert.equal(h.room.public.phase, "turn");
  assert.notEqual(h.room.core.turnId, firstTurn);

  // Current turn player leaves mid-turn -> turn passes cleanly
  const departing = h.room.core.turnId;
  if (departing !== "host") {
    assert.equal(h.send(departing, "leave").ok, true);
    assert.equal(h.room.public.phase, "turn");
    assert.notEqual(h.room.core.turnId, departing);
  }
});

test("night action syncs camera head-look yaw/pitch cleanly within Firebase rules", () => {
  const h = makeHarness({ mode: "deck", variant: "classic" });
  h.send("p2", "join", { name: "B" });
  h.send("host", "start");
  h.advanceToDeadline(); // -> turn

  const t1 = "look_m24_m32";
  assert.ok(VALID_TARGET.test(t1));
  assert.equal(h.send("p2", "night", { round: 1, target: t1 }).ok, true);
  const p2View = h.room.public.players.find(p => p.id === "p2");
  assert.equal(p2View.lookYaw, -24);
  assert.equal(p2View.lookPitch, -32);

  // Clamping & invalid target rejection
  assert.equal(h.send("p2", "night", { round: 1, target: "look_120_m80" }).ok, true);
  const p2Clamped = h.room.public.players.find(p => p.id === "p2");
  assert.equal(p2Clamped.lookYaw, 65);
  assert.equal(p2Clamped.lookPitch, -45);
  assert.equal(h.send("p2", "night", { round: 1, target: "bad_look" }).ok, false);
});
