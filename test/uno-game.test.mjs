import assert from "node:assert/strict";
import test from "node:test";
import {
  createRoom, nextRoom, absentTime,
  buildDeck, cardPoints, isCardPlayable, hasColorCard
} from "../docs/uno-game.mjs";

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
  let room = wire(createRoom("UNO789", "host", "Minh Anh", now, SALT_32, PROOF_64, options));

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
    advanceToDeadline
  };
}

test("room lifecycle, Firebase rules compatibility, 10-player cap, config, kick and expiry", () => {
  const h = makeHarness();
  assert.equal(h.room.meta.owner, "host");
  assert.match(h.room.meta.salt, /^[a-f0-9]{32}$/);
  assert.equal(h.room.meta.game, "uno");

  assert.equal(h.send("host", "start").ok, false);
  assert.equal(h.send("p2", "join", { name: "Wrong", proof: "bad" }).ok, false);

  for (let i = 2; i <= 10; i++) {
    assert.equal(h.send("p" + i, "join", { name: "Player " + i }).ok, true);
  }
  assert.equal(h.room.public.players.length, 10);
  // 11th player rejected
  assert.equal(h.send("p11", "join", { name: "Player 11" }).ok, false);

  // Only host can change targetScore / turnSeconds
  assert.equal(h.send("p2", "vote", { round: 1, target: "cfg_target_200" }).ok, false);
  assert.equal(h.send("host", "vote", { round: 1, target: "cfg_target_200" }).ok, true);
  assert.equal(h.room.public.targetScore, 200);
  assert.equal(h.send("host", "vote", { round: 1, target: "cfg_turn_45" }).ok, true);
  assert.equal(h.room.public.turnSeconds, 45);

  // Avatar selection rejects duplicate
  const hostAvatar = h.room.private.host.view.avatar;
  assert.equal(h.send("p2", "vote", { round: 1, target: "avatar_" + hostAvatar }).ok, false);
  const freeAv = h.room.private.p2.view.avatar === "9" ? "8" : "9";
  assert.equal(h.send("p3", "vote", { round: 1, target: "avatar_" + freeAv }).ok, false); // taken or check another
  const used = new Set(h.room.public.players.map(p => p.avatar));
  // All 10 slots use 0..9, so let's kick p10 and take p10's avatar
  const p10Avatar = h.room.private.p10.view.avatar;
  assert.equal(h.send("host", "kick", { target: "p10" }).ok, true);
  assert.equal(h.room.private.p10.kicked, true);
  assert.equal(h.send("p10", "join", { name: "Player 10" }).ok, false);
  assert.equal(h.send("p2", "vote", { round: 1, target: "avatar_" + p10Avatar }).ok, true);
  assert.ok(used.has(p10Avatar));

  // Host leave closes room
  assert.equal(h.send("host", "leave"), undefined);
  assert.equal(h.room, undefined);

  // 1 hour expiry
  const h2 = makeHarness();
  h2.now += absentTime;
  assert.equal(nextRoom(h2.room, h2.now), null);
});

test("official 108-card International deck composition and helper predicates", () => {
  const deck = buildDeck();
  assert.equal(deck.length, 108);

  const byColor = { R: [], Y: [], G: [], B: [], W: [] };
  for (const c of deck) byColor[c.color].push(c);

  for (const col of ["R", "Y", "G", "B"]) {
    assert.equal(byColor[col].length, 25);
    assert.equal(byColor[col].filter(c => c.value === "0").length, 1);
    for (let n = 1; n <= 9; n++) {
      assert.equal(byColor[col].filter(c => c.value === String(n)).length, 2);
    }
    for (const act of ["skip", "reverse", "draw2"]) {
      assert.equal(byColor[col].filter(c => c.value === act).length, 2);
    }
  }
  assert.equal(byColor.W.filter(c => c.value === "wild").length, 4);
  assert.equal(byColor.W.filter(c => c.value === "wild4").length, 4);

  assert.equal(cardPoints({ color: "R", value: "0" }), 0);
  assert.equal(cardPoints({ color: "G", value: "9" }), 9);
  assert.equal(cardPoints({ color: "B", value: "draw2" }), 20);
  assert.equal(cardPoints({ color: "Y", value: "skip" }), 20);
  assert.equal(cardPoints({ color: "R", value: "reverse" }), 20);
  assert.equal(cardPoints({ color: "W", value: "wild" }), 50);
  assert.equal(cardPoints({ color: "W", value: "wild4" }), 50);

  assert.equal(hasColorCard([{ color: "R", value: "3" }], "R"), true);
  assert.equal(hasColorCard([{ color: "W", value: "wild" }], "R"), false);
  assert.equal(isCardPlayable({ color: "R", value: "5" }, { color: "B", value: "5" }, "B"), true);
  assert.equal(isCardPlayable({ color: "R", value: "3" }, { color: "B", value: "5" }, "R"), true);
  assert.equal(isCardPlayable({ color: "R", value: "3" }, { color: "B", value: "5" }, "B"), false);
  assert.equal(isCardPlayable({ color: "W", value: "wild4" }, { color: "B", value: "5" }, "B"), true);
});

test("opening card effects: wild4 reshuffled, wild choose_start_color, skip, reverse, draw2", () => {
  const h = makeHarness();
  h.send("p2", "join", { name: "Bảo Long" });
  h.send("p3", "join", { name: "Khánh Vy" });
  assert.equal(h.send("host", "start").ok, true);
  assert.equal(h.room.public.phase, "deal");
  assert.notEqual(h.room.core.discardPile[0].value, "wild4");
  for (const p of h.room.core.players) assert.equal(p.hand.length, 7);

  // Test opening WILD -> choose_start_color
  const firstId = h.room.core.turnId;
  h.room.core.discardPile = [{ id: "openW", color: "W", value: "wild" }];
  h.advanceToDeadline();
  assert.equal(h.room.public.phase, "choose_start_color");
  assert.equal(h.room.public.turnId, firstId);
  assert.equal(h.send(firstId, "vote", { round: 1, target: "color_G" }).ok, true);
  assert.equal(h.room.public.phase, "turn");
  assert.equal(h.room.public.activeColor, "G");
  assert.equal(h.room.public.turnId, firstId);

  // Test opening SKIP -> skips firstId
  const hSkip = makeHarness();
  hSkip.send("p2", "join", { name: "B" });
  hSkip.send("p3", "join", { name: "C" });
  hSkip.send("host", "start");
  const skipFirst = hSkip.room.core.turnId;
  hSkip.room.core.discardPile = [{ id: "openS", color: "R", value: "skip" }];
  hSkip.advanceToDeadline();
  assert.equal(hSkip.room.public.phase, "turn");
  assert.equal(hSkip.room.public.activeColor, "R");
  assert.notEqual(hSkip.room.public.turnId, skipFirst);

  // Test opening REVERSE -> flips direction & goes to dealer
  const hRev = makeHarness();
  hRev.send("p2", "join", { name: "B" });
  hRev.send("p3", "join", { name: "C" });
  hRev.send("host", "start");
  const dealerId = hRev.room.core.dealerId;
  hRev.room.core.discardPile = [{ id: "openR", color: "B", value: "reverse" }];
  hRev.advanceToDeadline();
  assert.equal(hRev.room.public.direction, -1);
  assert.equal(hRev.room.public.turnId, dealerId);

  // Test opening DRAW2 -> firstId draws 2 and loses turn
  const hD2 = makeHarness();
  hD2.send("p2", "join", { name: "B" });
  hD2.send("p3", "join", { name: "C" });
  hD2.send("host", "start");
  const d2First = hD2.room.core.turnId;
  hD2.room.core.discardPile = [{ id: "openD2", color: "Y", value: "draw2" }];
  hD2.advanceToDeadline();
  assert.equal(hD2.room.core.players.find(p => p.id === d2First).hand.length, 9);
  assert.notEqual(hD2.room.public.turnId, d2First);
});

test("2-player Reverse acts as Skip and Draw Two executes immediately (no stacking)", () => {
  const h = makeHarness();
  h.send("p2", "join", { name: "Bảo Long" });
  h.send("host", "start");
  h.room.core.discardPile = [{ id: "top0", color: "R", value: "5" }];
  h.advanceToDeadline();

  const pA = h.room.core.turnId;
  const pB = pA === "host" ? "p2" : "host";
  const getP = id => h.room.core.players.find(p => p.id === id);

  getP(pA).hand = [
    { id: "revR", color: "R", value: "reverse" },
    { id: "d2R", color: "R", value: "draw2" },
    { id: "keep1", color: "B", value: "1" }
  ];
  getP(pB).hand = [
    { id: "d2B", color: "B", value: "draw2" },
    { id: "keep2", color: "G", value: "4" }
  ];

  // Reverse in 2-player returns turn immediately to pA
  assert.equal(h.send(pA, "vote", { round: 1, target: "play_revR" }).ok, true);
  assert.equal(h.room.public.turnId, pA);

  // Draw Two immediately makes pB draw 2 (now 4 cards) and skips pB back to pA (no stacking prompt!)
  assert.equal(h.send(pA, "vote", { round: 1, target: "play_d2R" }).ok, true);
  assert.equal(getP(pB).hand.length, 4);
  assert.equal(h.room.public.turnId, pA);
});

test("Draw 1 rule: non-playable passes automatically; playable enters drawn stage allowing play or pass", () => {
  const h = makeHarness();
  h.send("p2", "join", { name: "Bảo Long" });
  h.send("host", "start");
  h.room.core.discardPile = [{ id: "top0", color: "R", value: "5" }];
  h.advanceToDeadline();

  const pA = h.room.core.turnId;
  const pB = pA === "host" ? "p2" : "host";
  const getP = id => h.room.core.players.find(p => p.id === id);

  getP(pA).hand = [{ id: "a1", color: "B", value: "9" }, { id: "a2", color: "G", value: "3" }];
  h.room.core.drawPile = [{ id: "d_bad", color: "Y", value: "2" }];
  assert.equal(h.send(pA, "vote", { round: 1, target: "draw" }).ok, true);
  assert.equal(getP(pA).hand.length, 3);
  assert.equal(h.room.public.turnId, pB);

  // Now pB draws a playable card and must choose only drawn card or pass
  getP(pB).hand = [{ id: "b1", color: "R", value: "7" }, { id: "b2", color: "G", value: "8" }];
  h.room.core.drawPile = [{ id: "d_good", color: "R", value: "9" }];
  assert.equal(h.send(pB, "vote", { round: 1, target: "draw" }).ok, true);
  assert.equal(h.room.public.turnId, pB);
  assert.equal(h.room.public.turnStage, "drawn");
  assert.deepEqual(h.room.private[pB].view.playableIds, ["d_good"]);

  // Playing an older hand card is rejected
  assert.equal(h.send(pB, "vote", { round: 1, target: "play_b1" }).ok, false);
  // Playing drawn card succeeds
  assert.equal(h.send(pB, "vote", { round: 1, target: "play_d_good" }).ok, true);
  assert.equal(h.room.public.turnId, pA);

  // Also test pass from drawn stage
  getP(pA).hand = [{ id: "a3", color: "G", value: "4" }];
  h.room.core.drawPile = [{ id: "d_good2", color: "R", value: "1" }];
  assert.equal(h.send(pA, "vote", { round: 1, target: "draw" }).ok, true);
  assert.equal(h.room.public.turnStage, "drawn");
  assert.equal(h.send(pA, "vote", { round: 1, target: "pass" }).ok, true);
  assert.equal(h.room.public.turnId, pB);
  assert.equal(getP(pA).hand.length, 2);
});

test("Wild +4 Challenge: zero-leak before resolution, guilty (+4 to offender), innocent (+6 to challenger), accept (+4)", () => {
  const h = makeHarness();
  h.send("p2", "join", { name: "Bảo Long" });
  h.send("p3", "join", { name: "Khánh Vy" });
  h.send("host", "start");
  h.room.core.discardPile = [{ id: "top0", color: "R", value: "5" }];
  h.advanceToDeadline();

  const p1 = h.room.core.turnId;
  const idx1 = h.room.core.players.findIndex(p => p.id === p1);
  const p2 = h.room.core.players[(idx1 + 1) % 3].id;
  const p3 = h.room.core.players[(idx1 + 2) % 3].id;
  const getP = id => h.room.core.players.find(p => p.id === id);

  // Case A: Illegal Wild +4 (p1 still has Red card)
  getP(p1).hand = [{ id: "w4_a", color: "W", value: "wild4" }, { id: "red_a", color: "R", value: "8" }];
  getP(p2).hand = [{ id: "g1", color: "G", value: "1" }, { id: "g2", color: "G", value: "2" }];
  assert.equal(h.send(p1, "vote", { round: 1, target: "play_w4_a_B" }).ok, true);
  assert.equal(h.room.public.phase, "challenge");
  assert.equal(h.room.public.challenge.wasIllegal, undefined);
  assert.equal(h.room.public.challenge.offenderHand, undefined);

  assert.equal(h.send(p2, "vote", { round: 1, target: "challenge_wd4" }).ok, true);
  assert.equal(h.room.public.phase, "challenge_result");
  assert.equal(h.room.public.challengeResult.wasIllegal, true);
  assert.equal(getP(p1).hand.length, 5); // 1 remaining + 4 penalty
  assert.equal(getP(p2).hand.length, 2); // victim untouched
  h.advanceToDeadline();
  assert.equal(h.room.public.phase, "turn");
  assert.equal(h.room.public.turnId, p2); // victim keeps turn!

  // Case B: Legal Wild +4 (p2 has NO Blue cards)
  getP(p2).hand = [{ id: "w4_b", color: "W", value: "wild4" }, { id: "g3", color: "G", value: "4" }];
  getP(p3).hand = [{ id: "y1", color: "Y", value: "1" }, { id: "y2", color: "Y", value: "2" }];
  assert.equal(h.send(p2, "vote", { round: 1, target: "play_w4_b_G" }).ok, true);
  assert.equal(h.send(p3, "vote", { round: 1, target: "challenge_wd4" }).ok, true);
  assert.equal(h.room.public.challengeResult.wasIllegal, false);
  assert.equal(getP(p3).hand.length, 8); // 2 + 6 penalty
  h.advanceToDeadline();
  assert.equal(h.room.public.turnId, p1); // p3 lost turn!

  // Case C: Accept Wild +4 -> draws 4 and loses turn
  getP(p1).hand = [{ id: "w4_c", color: "W", value: "wild4" }, { id: "y9", color: "Y", value: "9" }];
  assert.equal(h.send(p1, "vote", { round: 1, target: "play_w4_c_Y" }).ok, true);
  const beforeLen = getP(p2).hand.length;
  assert.equal(h.send(p2, "vote", { round: 1, target: "accept_wd4" }).ok, true);
  assert.equal(getP(p2).hand.length, beforeLen + 4);
  assert.equal(h.room.public.turnId, p3);
});

test("UNO call (atomic pre-arm and post-play) and Catch (+2) with turn-action window closing", () => {
  const h = makeHarness();
  h.send("p2", "join", { name: "Bảo Long" });
  h.send("host", "start");
  h.room.core.discardPile = [{ id: "top0", color: "R", value: "5" }];
  h.advanceToDeadline();

  const p1 = h.room.core.turnId;
  const p2 = p1 === "host" ? "p2" : "host";
  const getP = id => h.room.core.players.find(p => p.id === id);

  // Atomic pre-arm UNO
  getP(p1).hand = [{ id: "r1", color: "R", value: "1" }, { id: "r2", color: "R", value: "2" }];
  assert.equal(h.send(p1, "vote", { round: 1, target: "play_r1_uno" }).ok, true);
  assert.equal(getP(p1).unoSafe, true);
  assert.equal(getP(p1).unoVulnerable, false);
  assert.equal(h.send(p2, "vote", { round: 1, target: "catch_" + p1 }).ok, false);

  // Forget UNO -> vulnerable -> caught by p1 -> +2 cards
  getP(p2).hand = [{ id: "r3", color: "R", value: "3" }, { id: "g4", color: "G", value: "4" }];
  assert.equal(h.send(p2, "vote", { round: 1, target: "play_r3" }).ok, true);
  assert.equal(getP(p2).unoVulnerable, true);
  assert.equal(h.send(p1, "vote", { round: 1, target: "catch_" + p2 }).ok, true);
  assert.equal(getP(p2).hand.length, 3);
  assert.equal(getP(p2).unoVulnerable, false);

  // Post-play UNO call before next player acts
  getP(p1).hand = [{ id: "r5", color: "R", value: "8" }, { id: "r6", color: "R", value: "9" }];
  assert.equal(h.send(p1, "vote", { round: 1, target: "play_r5" }).ok, true);
  assert.equal(getP(p1).unoVulnerable, true);
  assert.equal(h.send(p1, "vote", { round: 1, target: "uno" }).ok, true);
  assert.equal(getP(p1).unoSafe, true);
  assert.equal(getP(p1).unoVulnerable, false);
});

test("going out on draw2/wild4 forces penalty draw before official scoring & 500-point win", () => {
  const h = makeHarness({ targetScore: 500 });
  h.send("p2", "join", { name: "Bảo Long" });
  h.send("host", "start");
  h.room.core.discardPile = [{ id: "top0", color: "R", value: "5" }];
  h.advanceToDeadline();

  const p1 = h.room.core.turnId;
  const p2 = p1 === "host" ? "p2" : "host";
  const getP = id => h.room.core.players.find(p => p.id === id);

  getP(p1).hand = [{ id: "last_d2", color: "R", value: "draw2" }];
  getP(p2).hand = [{ id: "o1", color: "B", value: "7" }]; // 7 pts + 2 drawn cards
  h.room.core.drawPile = [
    { id: "dp1", color: "W", value: "wild" }, // 50 pts
    { id: "dp2", color: "G", value: "skip" }  // 20 pts
  ];

  assert.equal(h.send(p1, "vote", { round: 1, target: "play_last_d2" }).ok, true);
  assert.equal(h.room.public.phase, "round_end");
  assert.equal(getP(p1).score, 77); // 7 + 50 + 20 = 77

  // Next round -> win match when score >= 500
  assert.equal(h.send("host", "vote", { round: 1, target: "next_round" }).ok, true);
  assert.equal(h.room.public.phase, "deal");
  assert.equal(h.room.public.round, 2);

  h.room.core.discardPile = [{ id: "top2", color: "G", value: "3" }];
  h.advanceToDeadline();
  const r2Turn = h.room.core.turnId;
  const r2Other = r2Turn === "host" ? "p2" : "host";
  getP(r2Turn).score = 460;
  getP(r2Turn).hand = [{ id: "win_w4", color: "W", value: "wild4" }];
  getP(r2Other).hand = [{ id: "o2", color: "Y", value: "5" }, { id: "o3", color: "W", value: "wild" }];
  h.room.core.drawPile = [
    { id: "x1", color: "R", value: "1" },
    { id: "x2", color: "R", value: "2" },
    { id: "x3", color: "R", value: "3" },
    { id: "x4", color: "R", value: "4" }
  ];
  assert.equal(h.send(r2Turn, "vote", { round: 2, target: "play_win_w4_R" }).ok, true);
  assert.equal(h.room.public.phase, "finished");
  assert.equal(h.room.public.winnerId, r2Turn);
});

test("draw pile exhaustion reshuffles discard pile & mid-match leave/timeout never stalls", () => {
  const h = makeHarness({ targetScore: 0 });
  h.send("p2", "join", { name: "B" });
  h.send("p3", "join", { name: "C" });
  h.send("host", "start");
  h.room.core.discardPile = [
    { id: "old1", color: "R", value: "1" },
    { id: "old2", color: "G", value: "2" },
    { id: "top", color: "B", value: "5" }
  ];
  h.advanceToDeadline();

  const t1 = h.room.core.turnId;
  const coreT1 = h.room.core.players.find(p => p.id === t1);
  coreT1.hand = [{ id: "hold", color: "Y", value: "9" }];
  h.room.core.drawPile = []; // Force reshuffle of old1 & old2
  assert.equal(h.send(t1, "vote", { round: 1, target: "draw" }).ok, true);
  assert.equal(h.room.core.discardPile.length, 1);
  assert.equal(h.room.core.discardPile[0].id, "top");
  assert.equal(coreT1.hand.length, 2);

  // Timeout auto-draws 1 and advances turn
  const t2 = h.room.core.turnId;
  h.advanceToDeadline();
  assert.notEqual(h.room.public.turnId, t2);

  // Player exit mid-match returns cards and advances turn
  const curTurn = h.room.core.turnId;
  const leavingId = curTurn === "host" ? "p2" : curTurn;
  if (leavingId === h.room.core.turnId) {
    assert.equal(h.send(leavingId, "leave").ok, true);
    assert.notEqual(h.room.public.turnId, leavingId);
  }
});
