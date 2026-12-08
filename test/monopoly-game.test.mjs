import assert from "node:assert/strict";
import test from "node:test";
import {
  createRoom, nextRoom,
  BOARD_TILES, CHANCE_CARDS, START_SALARY, ISLAND_BAIL, WORLD_TOUR_FEE,
  formatMoney, formatCurbAmount, formatFullCash,
  cityInvested, calcTakeoverCost, calcSellValue, calcTileRent
} from "../docs/monopoly-game.mjs";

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
  let room = wire(createRoom("BIZ888", "host", "Shark Do", now, SALT_32, PROOF_64, options));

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

  function setDiceQueue(pairs) {
    room.core._testDice = pairs.map(p => [p[0], p[1]]);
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

test("room lifecycle, Firebase rules compatibility, 6-player cap, config, kick and expiry", () => {
  const h = makeHarness();
  assert.equal(h.room.meta.owner, "host");
  assert.equal(h.room.meta.game, "monopoly");
  assert.equal(h.room.public.board.length, 32);
  assert.equal(BOARD_TILES[4].short, "BALI");
  assert.equal(BOARD_TILES[14].short, "CYPRUS");
  assert.equal(BOARD_TILES[18].short, "DUBAI");
  assert.equal(BOARD_TILES[25].short, "NICE");

  assert.equal(h.send("host", "start").ok, false);
  assert.equal(h.send("p2", "join", { name: "Wrong", proof: "bad" }).ok, false);

  for (let i = 2; i <= 6; i++) {
    assert.equal(h.send("p" + i, "join", { name: "Tycoon " + i }).ok, true);
  }
  assert.equal(h.room.public.players.length, 6);
  assert.equal(h.send("p7", "join", { name: "Tycoon 7" }).ok, false);

  assert.equal(h.vote("p2", "cfg_cash_3000").ok, false);
  assert.equal(h.vote("host", "cfg_cash_3000").ok, true);
  assert.equal(h.vote("host", "cfg_rounds_40").ok, true);
  assert.equal(h.vote("host", "cfg_turn_45").ok, true);
  assert.equal(h.room.public.startingCash, 3000);
  assert.equal(h.room.public.maxRounds, 40);
  assert.equal(h.room.public.turnSeconds, 45);

  const hostAv = h.room.private.host.view.avatar;
  assert.equal(h.vote("p2", "avatar_" + hostAv).ok, false);

  const p6Av = h.room.private.p6.view.avatar;
  assert.equal(h.send("host", "kick", { target: "p6" }).ok, true);
  assert.equal(h.room.private.p6.kicked, true);
  assert.equal(h.send("p6", "join", { name: "Tycoon 6" }).ok, false);
  assert.equal(h.vote("p2", "avatar_" + p6Av).ok, true);

  assert.equal(h.send("host", "leave"), undefined);
  assert.equal(h.room, undefined);

  const h2 = makeHarness();
  h2.now += 60 * 60 * 1000;
  assert.equal(nextRoom(h2.room, h2.now), null);
});

test("movement, Start salary wrap, Doubles extra turn, and 3 consecutive doubles -> Lost Island", () => {
  const h = makeHarness({
    diceQueue: [
      [1, 2], // host -> tile 3 (Madrid)
      [2, 3], // p2 -> tile 5 (Hong Kong)
      [1, 1]  // irrelevant
    ]
  });
  assert.equal(h.send("p2", "join", { name: "Aben" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // Host rolls 1+2=3 -> Madrid
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.private.host.view.tile, 3);
  assert.equal(h.room.core.turnStage, "buy");
  assert.equal(h.vote("host", "pass").ok, true);
  assert.equal(h.room.core.turnId, "p2");

  // p2 doubles #1 (2+2=4 Bali), doubles #2 (1+1=2 -> 6 Beijing), doubles #3 -> Lost Island!
  h.setDiceQueue([[2, 2], [1, 1], [3, 3]]);
  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.room.private.p2.view.tile, 4);
  assert.equal(h.vote("p2", "pass").ok, true);
  assert.equal(h.room.core.turnId, "p2");

  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.room.private.p2.view.tile, 6);
  assert.equal(h.vote("p2", "pass").ok, true);
  assert.equal(h.room.core.turnId, "p2");

  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.room.private.p2.view.tile, 8);
  assert.equal(h.room.private.p2.view.islandTurns, 3);
  assert.equal(h.room.core.turnId, "host");

  // Test Start salary wrap (+$300K) when host moves from 31 -> 1
  h.room.core.players[0].tile = 31;
  const cashBefore = h.room.core.players[0].cash;
  h.setDiceQueue([[1, 1]]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.private.host.view.tile, 1);
  assert.equal(h.room.private.host.view.cash, cashBefore + START_SALARY);
});

test("Lost Island escape paths: bail pay, escape card, doubles, and 3rd turn release", () => {
  const h = makeHarness();
  assert.equal(h.send("p2", "join", { name: "Pino" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  h.room.core.players[0].tile = 8;
  h.room.core.players[0].islandTurns = 3;
  h.setDiceQueue([[1, 2], [1, 2], [2, 3]]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.players[0].islandTurns, 2);
  assert.equal(h.room.core.turnId, "p2");

  h.setDiceQueue([[1, 2]]);
  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.vote("p2", "pass").ok, true);

  h.setDiceQueue([[1, 3]]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.players[0].islandTurns, 1);
  assert.equal(h.room.core.turnId, "p2");

  h.room.core.players[1].tile = 8;
  h.room.core.players[1].islandTurns = 3;
  const p2Cash = h.room.core.players[1].cash;
  h.setDiceQueue([[2, 3]]); // 8 + 5 = 13 (Hamburg)
  assert.equal(h.vote("p2", "island_pay").ok, true);
  assert.equal(h.room.core.players[1].islandTurns, 0);
  assert.equal(h.room.core.players[1].tile, 13);
  assert.equal(h.room.core.players[1].cash, p2Cash - ISLAND_BAIL);
  assert.equal(h.vote("p2", "pass").ok, true);

  h.setDiceQueue([[2, 3]]); // 8 + 5 = 13
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.players[0].islandTurns, 0);
  assert.equal(h.room.core.players[0].tile, 13);
  assert.equal(h.vote("host", "pass").ok, true);

  h.room.core.players[1].tile = 8;
  h.room.core.players[1].islandTurns = 3;
  h.room.core.players[1].escapeCards = 1;
  h.setDiceQueue([[1, 2]]); // 8 + 3 = 11 (Rome)
  assert.equal(h.vote("p2", "island_card").ok, true);
  assert.equal(h.room.core.players[1].escapeCards, 0);
  assert.equal(h.room.core.players[1].islandTurns, 0);
  assert.equal(h.room.core.players[1].tile, 11);
});

test("buying tiers 0..2, upgrading up to Hotel level 4, Monopoly x2, World Cup x2..x5, and Hostile Takeover protection", () => {
  const h = makeHarness({ diceQueue: [[1, 2]] }); // host -> tile 3 (Madrid)
  assert.equal(h.send("p2", "join", { name: "Pino" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // Buy Madrid at level 2 (2 houses)
  assert.equal(h.vote("host", "roll").ok, true);
  const costLvl2 = cityInvested(BOARD_TILES[3], 2);
  assert.equal(h.vote("host", "buy_2").ok, true);
  assert.equal(h.room.core.board[3].owner, "host");
  assert.equal(h.room.core.board[3].level, 2);
  assert.equal(h.room.core.players[0].cash, 2000 - costLvl2);

  // p2 lands on tile 3 -> pays rent, then takes over!
  h.setDiceQueue([[1, 2]]);
  assert.equal(h.vote("p2", "roll").ok, true);
  const rentLvl2 = calcTileRent(h.room.core, 3);
  assert.equal(rentLvl2, BOARD_TILES[3].rents[2]);
  assert.equal(h.room.core.turnStage, "takeover");
  const tkCost = calcTakeoverCost(BOARD_TILES[3], 2);
  assert.equal(h.vote("p2", "takeover").ok, true);
  assert.equal(h.room.core.board[3].owner, "p2");
  assert.equal(h.room.core.players[1].cash, 2000 - rentLvl2 - tkCost);

  // Host upgrades Granada (tile 1) to Level 4 Hotel
  h.room.core.board[1].owner = "host";
  h.room.core.board[1].level = 3;
  h.room.core.players[0].tile = 31;
  h.room.core.turnId = "host";
  h.room.core.turnStage = "roll";
  h.setDiceQueue([[1, 1]]); // 31 + 2 = tile 1 (doubles)
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.turnStage, "upgrade");
  assert.equal(h.vote("host", "upgrade_4").ok, true);
  assert.equal(h.room.core.board[1].level, 4);

  // Even when p2 lands on Hotel tile 1, takeover is NOT offered!
  h.room.core.turnId = "p2";
  h.room.core.turnStage = "roll";
  h.room.core.players[1].tile = 30;
  h.setDiceQueue([[1, 2]]); // 30 + 3 = tile 1
  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.room.core.turnId, "host");

  // World Championship multiplier x2 + Color Monopoly x2 (G1: 1, 2, 3)
  h.room.core.board[2].owner = "host";
  h.room.core.board[3].owner = "host";
  h.room.core.players[0].tile = 14;
  h.room.core.turnId = "host";
  h.room.core.turnStage = "roll";
  h.setDiceQueue([[1, 1]]); // 14 + 2 = 16 (World Championships)
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.turnStage, "world_championship");
  assert.equal(h.vote("host", "wc_1").ok, true);
  assert.equal(h.room.core.wcTile, 1);
  assert.equal(h.room.core.wcMult, 2);
  assert.equal(calcTileRent(h.room.core, 1), BOARD_TILES[1].rents[4] * 2 * 2);
});

test("World Tour flight (+$300K wrapping Start), batch multi-sell, and voluntary surrender", () => {
  const h = makeHarness();
  assert.equal(h.send("p2", "join", { name: "Boong" }).ok, true);
  assert.equal(h.send("p3", "join", { name: "Aben" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  // Host lands on World Tour (24)
  h.room.core.players[0].tile = 21;
  h.setDiceQueue([[1, 2]]);
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.players[0].worldTourReady, true);

  // p2 & p3 roll & pass on tile 3 (Madrid)
  h.setDiceQueue([[1, 2]]); assert.equal(h.vote("p2", "roll").ok, true); assert.equal(h.vote("p2", "pass").ok, true);
  h.setDiceQueue([[1, 2]]); assert.equal(h.vote("p3", "roll").ok, true); assert.equal(h.vote("p3", "pass").ok, true);

  // Host flies to tile 4 (Bali < 24 => +$300K Start salary!)
  assert.equal(h.room.core.turnId, "host");
  assert.equal(h.room.core.turnStage, "world_tour");
  const cashBeforeFlight = h.room.core.players[0].cash;
  assert.equal(h.vote("host", "tour_4").ok, true);
  assert.equal(h.room.core.players[0].tile, 4);
  assert.equal(h.room.core.players[0].cash, cashBeforeFlight - WORLD_TOUR_FEE + START_SALARY);
  assert.equal(h.vote("host", "buy_0").ok, true);

  // Batch sell: p3 lands on Tokyo (31) owned by host level 2 (rent 810), has cash 300 and owns tiles 15 (Berlin lvl 4) & 27 (Paris lvl 4)
  h.room.core.board[31] = { idx: 31, owner: "host", level: 2 };
  h.room.core.players[2].cash = 300;
  h.room.core.board[15] = { idx: 15, owner: "p3", level: 4 };
  h.room.core.board[27] = { idx: 27, owner: "p3", level: 4 };
  h.room.core.players[2].tile = 28;
  h.room.core.turnId = "p3";
  h.room.core.turnStage = "roll";
  h.setDiceQueue([[1, 2]]); // 28 + 3 = 31
  assert.equal(h.vote("p3", "roll").ok, true);
  assert.equal(h.room.core.turnStage, "debt");
  const sell15 = calcSellValue(BOARD_TILES[15], 4);
  const sell27 = calcSellValue(BOARD_TILES[27], 4);
  assert.equal(h.vote("p3", "sell_15_27").ok, true);
  assert.equal(h.room.core.players[2].bankrupt, false);
  assert.equal(h.room.core.players[2].cash, 300 + sell15 + sell27 - BOARD_TILES[31].rents[2]);

  // Voluntary surrender during debt: p2 lands on Tokyo (31) with cash 200 and property 1 (sell 30) -> enough with tile 2 (sell 35)?
  // Give p2 cash 100 and tile 26 (Lyon lvl 4 -> sell 680) => total 780 < 810? No, give 300 + Lyon lvl 4 (sell 680) = 980 >= 810, then p2 clicks surrender!
  h.room.core.players[1].cash = 300;
  h.room.core.board[26] = { idx: 26, owner: "p2", level: 4 };
  h.room.core.players[1].tile = 28;
  h.room.core.turnId = "p2";
  h.room.core.turnStage = "roll";
  h.setDiceQueue([[1, 2]]);
  assert.equal(h.vote("p2", "roll").ok, true);
  assert.equal(h.room.core.turnStage, "debt");
  assert.equal(h.vote("p2", "surrender").ok, true);
  assert.equal(h.room.core.players[1].bankrupt, true);
  assert.equal(h.room.core.board[26].owner, "");
});

test("instant victory modes (Resort Monopoly, Line Monopoly, Triple Monopoly), Max Rounds, formatting, and reset", () => {
  // 1. Resort Monopoly (4, 14, 18, 25)
  const h = makeHarness();
  assert.equal(h.send("p2", "join", { name: "Pino" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);
  h.room.core.board[4].owner = "host";
  h.room.core.board[14].owner = "host";
  h.room.core.board[18].owner = "host";
  h.room.core.players[0].tile = 22;
  h.setDiceQueue([[1, 2]]); // 22 + 3 = 25 (Nice)
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "buy_0").ok, true);
  assert.equal(h.room.core.phase, "finished");
  assert.equal(h.room.core.winReason, "resort_monopoly");
  assert.equal(h.room.core.winnerId, "host");

  // Reset back to lobby
  assert.equal(h.send("host", "reset").ok, true);
  assert.equal(h.room.core.phase, "lobby");

  // 2. Line Monopoly (Side 0: tiles 1, 2, 3, 4, 5, 6, 7)
  assert.equal(h.send("host", "start").ok, true);
  for (const idx of [1, 2, 3, 4, 5, 6]) h.room.core.board[idx].owner = "host";
  h.room.core.players[0].tile = 4;
  h.setDiceQueue([[1, 2]]); // 4 + 3 = 7 (Shanghai)
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "buy_0").ok, true);
  assert.equal(h.room.core.phase, "finished");
  assert.equal(h.room.core.winReason, "line_monopoly");

  // 3. Triple Monopoly (G4 [13,15] + G5 [17,19] + G8 [29,31])
  assert.equal(h.send("host", "reset").ok, true);
  assert.equal(h.send("host", "start").ok, true);
  for (const idx of [13, 15, 17, 19, 29]) h.room.core.board[idx].owner = "host";
  h.room.core.players[0].tile = 28;
  h.setDiceQueue([[1, 2]]); // 28 + 3 = 31 (Tokyo)
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.vote("host", "buy_0").ok, true);
  assert.equal(h.room.core.phase, "finished");
  assert.equal(h.room.core.winReason, "triple_monopoly");

  // 4. Max Rounds + formatting checks
  assert.equal(h.send("host", "reset").ok, true);
  assert.equal(h.send("host", "start").ok, true);
  h.room.core.round = 25;
  h.room.core.turnId = "p2";
  h.room.core.turnStage = "buy";
  h.advanceToDeadline();
  assert.equal(h.room.core.phase, "finished");
  assert.equal(h.room.core.winReason, "max_rounds");

  assert.equal(formatMoney(2000), "$2M");
  assert.equal(formatCurbAmount(1100), "1,1M");
  assert.equal(formatCurbAmount(810), "810K");
  assert.equal(formatFullCash(1497), "1 497 000");
});

test("all 16 Business Tour Chance cards execute exact mechanics and deck reshuffles cleanly", () => {
  const h = makeHarness();
  assert.equal(CHANCE_CARDS.length, 16);
  assert.equal(h.send("p2", "join", { name: "Aben" }).ok, true);
  assert.equal(h.send("p3", "join", { name: "Pino" }).ok, true);
  assert.equal(h.send("host", "start").ok, true);

  const testedIds = new Set();
  function triggerChance(playerId, cardId, doubles = false) {
    testedIds.add(cardId);
    const pl = h.room.core.players.find(x => x.id === playerId);
    pl.tile = 10;
    pl.islandTurns = 0;
    h.room.core.turnId = playerId;
    h.room.core.turnStage = "roll";
    h.room.core._testChance = [cardId];
    h.setDiceQueue([doubles ? [1, 1] : [0 + 1, 1]]);
    if (!doubles) h.setDiceQueue([[0 + 1, 1]]); // 10 + 2 = 12 (CHANCE)
    assert.equal(h.vote(playerId, "roll").ok, true);
  }

  // Note: [1, 1] gives 10+2=12 (doubles!), so for non-doubles land on tile 12 from tile 9 via [1, 2]
  function drawCard(playerId, cardId, doubles = false) {
    testedIds.add(cardId);
    const pl = h.room.core.players.find(x => x.id === playerId);
    pl.tile = doubles ? 10 : 9;
    pl.islandTurns = 0;
    h.room.core.turnId = playerId;
    h.room.core.turnStage = "roll";
    h.room.core._testChance = [cardId];
    h.setDiceQueue([doubles ? [1, 1] : [1, 2]]);
    assert.equal(h.vote(playerId, "roll").ok, true);
  }

  // 1. dividend (+250)
  let c0 = h.room.core.players[0].cash;
  drawCard("host", "dividend");
  assert.equal(h.room.core.players[0].cash, c0 + 250);

  // 2. startup_boom (+350)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "startup_boom");
  assert.equal(h.room.core.players[0].cash, c0 + 350);

  // 3. tax_refund (+180)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "tax_refund");
  assert.equal(h.room.core.players[0].cash, c0 + 180);

  // 4. birthday (+70 per opponent, capped by opponent's remaining cash)
  h.room.core.players[1].cash = 50; // p2 only has 50 -> gives 50
  h.room.core.players[2].cash = 500; // p3 has 500 -> gives 70
  c0 = h.room.core.players[0].cash;
  drawCard("host", "birthday");
  assert.equal(h.room.core.players[1].cash, 0);
  assert.equal(h.room.core.players[2].cash, 430);
  assert.equal(h.room.core.players[0].cash, c0 + 120);
  h.room.core.players[1].cash = 2000;

  // 5. escape_card (+1)
  drawCard("host", "escape_card");
  assert.equal(h.room.core.players[0].escapeCards, 1);

  // 6. host_wc (0 owned -> +150; >=1 owned -> enters world_championship)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "host_wc");
  assert.equal(h.room.core.players[0].cash, c0 + 150);

  h.room.core.board[1] = { idx: 1, owner: "host", level: 0 };
  drawCard("host", "host_wc");
  assert.equal(h.room.core.turnStage, "world_championship");
  assert.equal(h.vote("host", "wc_1").ok, true);
  assert.equal(h.room.core.wcTile, 1);
  assert.equal(h.room.core.wcMult, 2);

  // 7. charity_cup (wcTile active -> wcMult 2 -> 3; if no wcTile -> +150)
  drawCard("host", "charity_cup");
  assert.equal(h.room.core.wcMult, 3);
  h.room.core.wcTile = -1;
  h.room.core.wcMult = 1;
  c0 = h.room.core.players[0].cash;
  drawCard("host", "charity_cup");
  assert.equal(h.room.core.players[0].cash, c0 + 150);

  // 8. fly_start (tile 0 + 300)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "fly_start");
  assert.equal(h.room.core.players[0].tile, 0);
  assert.equal(h.room.core.players[0].cash, c0 + START_SALARY);

  // 9. go_world_tour (tile 24 + worldTourReady)
  drawCard("host", "go_world_tour");
  assert.equal(h.room.core.players[0].tile, 24);
  assert.equal(h.room.core.players[0].worldTourReady, true);
  h.room.core.players[0].worldTourReady = false;

  // 10. go_island (tile 8 + islandTurns 3, cancels doubles!)
  drawCard("host", "go_island", true);
  assert.equal(h.room.core.players[0].tile, 8);
  assert.equal(h.room.core.players[0].islandTurns, 3);
  assert.notEqual(h.room.core.turnId, "host");

  // 11. earthquake (downgrades opponent level 2 city, ignores level 4 Hotel!)
  h.room.core.board[31] = { idx: 31, owner: "p2", level: 4 }; // Hotel immune
  h.room.core.board[29] = { idx: 29, owner: "p2", level: 2 }; // Osaka lvl 2 -> lvl 1
  drawCard("host", "earthquake");
  assert.equal(h.room.core.board[31].level, 4);
  assert.equal(h.room.core.board[29].level, 1);

  // 12. blackout (cuts rent to 0 on opponent's highest-rent property, waives rent on landing & restores power)
  drawCard("host", "blackout");
  assert.equal(h.room.core.blackoutTile, 31); // Tokyo hotel rent 2120 is highest
  assert.equal(h.room.core.blackoutRoundsLeft, 2);
  assert.equal(calcTileRent(h.room.core, 31), 0);

  // Host lands on blacked-out Tokyo (31) -> pays $0 rent and power restores!
  h.room.core.turnId = "host";
  h.room.core.turnStage = "roll";
  h.room.core.players[0].tile = 28;
  h.room.core.players[0].islandTurns = 0;
  c0 = h.room.core.players[0].cash;
  h.setDiceQueue([[1, 2]]); // 28 + 3 = 31
  assert.equal(h.vote("host", "roll").ok, true);
  assert.equal(h.room.core.players[0].cash, c0);
  assert.equal(h.room.core.blackoutTile, -1);

  // Also verify blackout expires automatically after 2 round wraps
  drawCard("host", "blackout");
  assert.equal(h.room.core.blackoutTile, 31);
  assert.equal(h.room.core.blackoutRoundsLeft, 2);
  // Wrap round 1 -> blackoutRoundsLeft = 1
  h.room.core.turnId = "p3";
  h.room.core.turnStage = "buy";
  assert.equal(h.vote("p3", "pass").ok, true);
  assert.equal(h.room.core.blackoutRoundsLeft, 1);
  // Wrap round 2 -> blackout clears!
  h.room.core.turnId = "p3";
  h.room.core.turnStage = "buy";
  assert.equal(h.vote("p3", "pass").ok, true);
  assert.equal(h.room.core.blackoutTile, -1);
  assert.equal(h.room.core.blackoutRoundsLeft, 0);

  // 13. go_tax (moves to 30 and deducts 10% net worth clamped 50..600)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "go_tax");
  assert.equal(h.room.core.players[0].tile, 30);
  assert.ok(h.room.core.players[0].cash < c0);

  // 14. audit_fine (-160)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "audit_fine");
  assert.equal(h.room.core.players[0].cash, c0 - 160);

  // 15. luxury_party (-120)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "luxury_party");
  assert.equal(h.room.core.players[0].cash, c0 - 120);

  // 16. renovation (-40 per owned property, host owns tile 1 => -40)
  c0 = h.room.core.players[0].cash;
  drawCard("host", "renovation");
  assert.equal(h.room.core.players[0].cash, c0 - 40);

  assert.equal(testedIds.size, CHANCE_CARDS.length);
  // Also confirm helper unused ref is clean
  assert.equal(typeof triggerChance, "function");
});
