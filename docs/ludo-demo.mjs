import {
  createRoom, nextRoom, playerRoomView,
  MIN_PLAYERS, MAX_PLAYERS, TRACK_LEN, HOME_ENTRY_POS,
  getGlobalTrackIndex, getLegalMoves
} from "./ludo-game.mjs?v=ludo-2";

const HOST_ID = "demo-player";
const BOT_NAMES = ["Kỳ Thủ Minh", "Sư Phụ Tùng", "Nữ Hiệp Vy"];
const TAUNTS = [
  "Chặn đầu rồi, đố nhảy qua được!",
  "Tung đúng số đá về chuồng nha!",
  "Kẹt đường rồi bạn ơi!",
  "Xuất chuồng phi nước đại nào!"
];

const clampCount = n => Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Number.isFinite(Number(n)) ? Math.round(Number(n)) : 4));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

function trackDistanceBehind(enemyTrack, targetTrack) {
  return (targetTrack - enemyTrack + TRACK_LEN) % TRACK_LEN;
}

function isThreatenedAt(core, bot, trackIdx) {
  if (trackIdx < 0) return false;
  for (const opp of core.players) {
    if (opp.left || opp.id === bot.id) continue;
    for (const pos of opp.tokens ?? []) {
      if (pos < 0 || pos > HOME_ENTRY_POS) continue;
      const oppTrack = getGlobalTrackIndex(opp.color, pos);
      const dist = trackDistanceBehind(oppTrack, trackIdx);
      if (dist >= 1 && dist <= 6) return true;
    }
  }
  return false;
}

export function createLudoDemo(onState, options = {}) {
  const clock = options.clock ?? Date.now;
  let offset = 0;
  let targetCount = clampCount(options.playerCount ?? 4);
  const now = () => clock() + offset;

  let record = createRoom("DEMO", HOST_ID, options.playerName || "Bạn", now(), "", "", {
    mode: options.mode ?? "classic",
    turnSeconds: options.turnSeconds ?? 25,
    color: options.color ?? "red"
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

  function chooseBotMove(core, bot) {
    if (core.turnStage === "roll") return { target: "roll", taunt: false };
    const legal = getLegalMoves(core, bot, core.currentDie);
    if (legal.length === 0) return { target: "roll", taunt: false };

    const activeOut = (bot.tokens ?? []).filter(p => p >= 0 && p < 56).length;
    let best = legal[0];
    let bestScore = -Infinity;

    for (const m of legal) {
      let score = 0;
      if ((m.captures?.length ?? 0) > 0) {
        const victim = core.players.find(pl => pl.id === m.captures[0].playerId);
        const vPos = victim?.tokens?.[m.captures[0].tokenIdx] ?? 0;
        score += 145 + Math.max(0, vPos) * 0.6 + (m.isDeploy ? 30 : 0);
      }
      if (m.isHome) score += 115;
      if (m.fromPos <= HOME_ENTRY_POS && m.toPos > HOME_ENTRY_POS && !m.isHome) score += 80;
      if (m.fromPos > HOME_ENTRY_POS) score += 30 + m.toPos * 0.5;
      if (m.fromPos === 0) score += 38;
      if (m.isDeploy) score += activeOut < 3 ? 62 : 42;

      const curTrack = m.fromPos >= 0 && m.fromPos <= HOME_ENTRY_POS ? getGlobalTrackIndex(bot.color, m.fromPos) : -1;
      if (curTrack >= 0 && isThreatenedAt(core, bot, curTrack)) score += 45;

      if (m.globalTrack >= 0 && isThreatenedAt(core, bot, m.globalTrack)) {
        score -= 28;
      }

      if (m.fromPos >= 0) score += m.fromPos * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }

    return {
      target: `move_${best.tokenIdx}`,
      taunt: (best.captures?.length ?? 0) > 0 || best.isHome
    };
  }

  function nextAction() {
    const core = record.core;
    if (core.phase !== "playing") return null;
    const turnPlayer = core.players.find(p => p.id === core.turnId && !p.left);
    if (!turnPlayer || turnPlayer.id === HOST_ID) return null;

    const decision = chooseBotMove(core, turnPlayer);
    const key = `${core.round}:${core.turnId}:${core.turnStage}:${core.currentDie}:${decision.target}`;
    return {
      key,
      delay: core.turnStage === "roll" ? 950 : 880,
      run: () => {
        const cmds = [[turnPlayer.id, "vote", { round: core.round, target: decision.target }]];
        if (decision.taunt && Math.random() < 0.45) {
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
