import {
  createRoom, nextRoom, playerRoomView,
  BOARD_TILES, COLOR_GROUPS, MIN_PLAYERS, MAX_PLAYERS,
  cityInvested, upgradeCost, calcTakeoverCost, calcTileRent,
  hasColorMonopoly, countOwnedResorts, formatMoney
} from "./monopoly-game.mjs?v=mono-2";

const HOST_ID = "demo-player";
const BOT_NAMES = ["Shark Độ", "Thầy Pino", "Aben", "Boongminz", "Cá Mập Hải"];
const TAUNTS = [
  "Ôi dồi ôi vào đúng ô Khách Sạn rồi!",
  "Quả này bỏ nghề đi bán đất mất thôi!",
  "Cúp Thế Giới x5 thì đỡ bằng niềm tin!",
  "Thâu tóm luôn thành phố này cho nóng!"
];

const clampCount = n => Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Number.isFinite(Number(n)) ? Math.round(Number(n)) : 4));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function createMonopolyDemo(onState, options = {}) {
  const clock = options.clock ?? Date.now;
  let offset = 0;
  let targetCount = clampCount(options.playerCount ?? 4);
  const now = () => clock() + offset;

  let record = createRoom("DEMO", HOST_ID, options.playerName || "Bạn", now(), "", "", {
    startingCash: options.startingCash ?? 2000,
    maxRounds: options.maxRounds ?? 25,
    turnSeconds: options.turnSeconds ?? 30,
    avatar: options.avatar ?? "0"
  });

  let pendingBotAt = 0;
  let pendingBotKey = "";

  function render() {
    const player = record.core.players.find(p => p.id === HOST_ID);
    if (player) onState(playerRoomView(record.core, player, now()));
  }

  function tick(at, pending = []) {
    record.presence.lastSeen = at;
    record.commands = Object.fromEntries(pending.map(([id, action, data]) => [
      id, { id: crypto.randomUUID(), action, ...data, sent: at }
    ]));
    const updated = nextRoom(record, at);
    if (updated) record = updated;
    else delete record.commands;
    return Boolean(updated);
  }

  function syncBots(count = targetCount) {
    targetCount = clampCount(count);
    if (record.core.phase !== "lobby") return;
    const desiredBots = targetCount - 1;
    const currentBots = record.core.players.filter(p => p.id !== HOST_ID && !p.left);
    const currentIds = new Set(currentBots.map(p => p.id));
    const commands = [];
    const usedNames = new Set(
      record.core.players.filter(p => !p.left).map(p => p.name?.toLowerCase()).filter(Boolean)
    );
    for (let i = 0; i < desiredBots; i++) {
      const id = "bot-" + i;
      if (!currentIds.has(id)) {
        const candidate = BOT_NAMES.find(n => !usedNames.has(n.toLowerCase())) ?? ("Bot " + (i + 1));
        usedNames.add(candidate.toLowerCase());
        commands.push([id, "join", { name: candidate, proof: "" }]);
      }
    }
    for (const bot of currentBots) {
      const idx = Number(bot.id.replace("bot-", ""));
      if (!Number.isInteger(idx) || idx >= desiredBots) commands.push([bot.id, "leave", {}]);
    }
    if (commands.length) tick(now(), commands);
  }

  function wouldCompleteMonopoly(core, playerId, tileIdx) {
    const tile = BOARD_TILES[tileIdx];
    if (!tile) return false;
    if (tile.type === "resort") return countOwnedResorts(core, playerId) === 3;
    const group = COLOR_GROUPS[tile.group];
    if (!group) return false;
    return group.tiles.every(idx => idx === tileIdx || core.board[idx]?.owner === playerId);
  }

  function chooseBotTarget(core, bot) {
    const tileIdx = bot.tile ?? 0;
    const tile = BOARD_TILES[tileIdx];
    const cell = core.board[tileIdx];

    switch (core.turnStage) {
      case "world_tour": {
        const candidates = BOARD_TILES.filter(t => t.idx !== 24 && (t.type === "city" || t.type === "resort"));
        const winMove = candidates.find(t => !core.board[t.idx].owner && wouldCompleteMonopoly(core, bot.id, t.idx) && bot.cash >= (t.price ?? t.costs[0]) + 50);
        if (winMove) return `tour_${winMove.idx}`;
        const unowned = candidates
          .filter(t => !core.board[t.idx].owner && bot.cash >= (t.price ?? t.costs[0]) + 150)
          .sort((a, b) => (b.price ?? b.costs[0]) - (a.price ?? a.costs[0]));
        if (unowned.length) return `tour_${unowned[0].idx}`;
        const ownUp = candidates.find(t => core.board[t.idx].owner === bot.id && t.type === "city" && core.board[t.idx].level < 4);
        if (ownUp) return `tour_${ownUp.idx}`;
        return "tour_0";
      }
      case "roll": {
        if (bot.islandTurns > 0) {
          if (bot.escapeCards > 0) return "island_card";
          if (bot.cash >= 900) return "island_pay";
        }
        return "roll";
      }
      case "buy": {
        if (tile.type === "resort") {
          return bot.cash >= tile.price ? "buy_0" : "pass";
        }
        if (tile.type === "city") {
          const urgent = wouldCompleteMonopoly(core, bot.id, tileIdx);
          for (let lvl = 2; lvl >= 0; lvl--) {
            const cost = cityInvested(tile, lvl);
            const reserve = urgent ? 80 : (lvl === 0 ? 100 : 280);
            if (bot.cash - cost >= reserve) return `buy_${lvl}`;
          }
          if (bot.cash >= tile.costs[0]) return "buy_0";
        }
        return "pass";
      }
      case "upgrade": {
        if (tile.type === "city") {
          const maxTarget = cell.level <= 1 ? 3 : 4;
          for (let lvl = maxTarget; lvl > cell.level; lvl--) {
            const cost = upgradeCost(tile, cell.level, lvl);
            if (bot.cash - cost >= 200) return `upgrade_${lvl}`;
          }
          const minCost = upgradeCost(tile, cell.level, cell.level + 1);
          if (bot.cash >= minCost + 80) return `upgrade_${cell.level + 1}`;
        }
        return "pass";
      }
      case "takeover": {
        const cost = calcTakeoverCost(tile, cell.level);
        const urgent = wouldCompleteMonopoly(core, bot.id, tileIdx);
        if (bot.cash - cost >= (urgent ? 120 : 450)) return "takeover";
        return "pass";
      }
      case "world_championship": {
        const owned = core.board
          .filter(c => c.owner === bot.id)
          .sort((a, b) => calcTileRent(core, b.idx) - calcTileRent(core, a.idx));
        if (owned.length) return `wc_${owned[0].idx}`;
        return "pass";
      }
      case "debt":
        return "sell_auto";
      default:
        return "pass";
    }
  }

  function nextAction() {
    const core = record.core;
    if (core.phase !== "playing") return null;
    const turnPlayer = core.players.find(p => p.id === core.turnId && !p.left && !p.bankrupt);
    if (!turnPlayer || turnPlayer.id === HOST_ID) return null;

    const target = chooseBotTarget(core, turnPlayer);
    const key = `${core.round}:${core.turnId}:${core.turnStage}:${target}`;
    return {
      key,
      delay: core.turnStage === "roll" ? 950 : 750,
      run: () => {
        const cmds = [[turnPlayer.id, "vote", { round: core.round, target }]];
        if (Math.random() < 0.08 && core.turnStage === "buy") {
          cmds.push([turnPlayer.id, "chat", { text: pick(TAUNTS) }]);
        }
        return cmds;
      }
    };
  }

  function schedule() {
    const t = now();
    const act = nextAction();
    if (!act) {
      pendingBotAt = 0;
      pendingBotKey = "";
      return;
    }
    if (pendingBotKey !== act.key) {
      pendingBotKey = act.key;
      pendingBotAt = t + act.delay;
    }
  }

  syncBots(targetCount);

  const loop = setInterval(() => {
    const t = now();
    let changed = false;
    const act = nextAction();
    if (act && pendingBotKey === act.key && t >= pendingBotAt) {
      pendingBotKey = "";
      pendingBotAt = 0;
      changed = tick(t, act.run()) || changed;
    }
    if (record.core.deadline && t >= record.core.deadline) {
      changed = tick(t) || changed;
    }
    schedule();
    if (changed) render();
  }, 160);

  return {
    render() {
      schedule();
      render();
    },
    send(action, data = {}) {
      if (action === "vote" && String(data.target ?? "").startsWith("cfg_bots_")) {
        const count = Number(String(data.target).slice("cfg_bots_".length));
        syncBots(count);
        render();
        return;
      }
      tick(now(), [[HOST_ID, action, data]]);
      schedule();
      render();
    },
    step() {
      const act = nextAction();
      if (act) {
        pendingBotKey = "";
        pendingBotAt = 0;
        if (tick(now(), act.run())) {
          schedule();
          render();
          return true;
        }
      }
      if (record.core.deadline) {
        offset += Math.max(0, record.core.deadline - now()) + 50;
        if (tick(now())) {
          schedule();
          render();
          return true;
        }
      }
      return false;
    },
    stop() {
      clearInterval(loop);
    }
  };
}
