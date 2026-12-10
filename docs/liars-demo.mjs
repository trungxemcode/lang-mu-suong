import { createRoom, nextRoom, playerRoomView, CHARACTERS, MODES } from "./liars-game.mjs?v=liars-3";

const HOST_ID = "demo-player";
const BOT_NAMES = ["A Tam", "A Thập", "A Six", "A Cẩu"];
const TAUNTS_PLAY = [
  "Tin tao đi, hàng thật 100%!",
  "Đánh nhẹ vài lá cho vui thôi.",
  "Cẩn thận coi chừng bóp cò đó!",
  "Không dám bắt đâu đúng không?"
];
const TAUNTS_CHALLENGE = [
  "Xạo quá rồi bạn ơi!",
  "Mặt này mà cũng dám úp hả?",
  "Lật bài lên xem nào!"
];

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clampCount = n => Math.max(2, Math.min(4, Number.isFinite(Number(n)) ? Math.round(Number(n)) : 4));

const clampLookYaw = y => Math.max(-65, Math.min(65, Math.round(y)));
const clampLookPitch = p => Math.max(-45, Math.min(25, Math.round(p)));

function seatLookYawDeg(players, fromId, targetId) {
  if (!targetId || fromId === targetId) return 0;
  const fIdx = players.findIndex(p => p.id === fromId);
  const tIdx = players.findIndex(p => p.id === targetId);
  if (fIdx < 0 || tIdx < 0) return 0;
  const n = players.length;
  const rel = (tIdx - fIdx + n) % n;
  if (n === 2) return 0;
  if (n === 3) return rel === 1 ? 38 : -38;
  if (rel === 1) return 42;
  if (rel === 3) return -42;
  return 0;
}

export function createLiarsDemo(onState, options = {}) {
  const clock = options.clock ?? Date.now;
  let offset = 0;
  let targetCount = clampCount(options.playerCount ?? 4);
  const now = () => clock() + offset;

  let record = createRoom("DEMO", HOST_ID, options.playerName || "Bạn", now(), "", "", {
    mode: options.mode ?? "deck",
    variant: options.variant ?? "classic",
    turnSeconds: options.turnSeconds ?? 30,
    char: options.char ?? "dog"
  });

  let pendingBotAt = 0;
  let pendingBotKey = "";
  let lastBotGazeSyncAt = 0;

  function syncBotsGaze(at) {
    const core = record.core;
    if (["lobby", "finished"].includes(core.phase)) return false;
    if (at - lastBotGazeSyncAt < 380) return false;
    lastBotGazeSyncAt = at;
    let changed = false;

    for (const bot of core.players) {
      if (bot.id === HOST_ID || bot.left || bot.alive === false) continue;
      let wantYaw = 0;
      let wantPitch = -4;

      if (core.phase === "deal") {
        wantYaw = 0;
        wantPitch = -33; // Look down at dealt cards/dice
      } else if (core.phase === "turn") {
        if (core.turnId === bot.id) {
          // First 55% of turn: inspect own cards/dice (-33 deg); final 45%: lift head & eye opponent (-3 deg)
          const remaining = Math.max(0, pendingBotAt - at);
          if (remaining > 560) {
            wantYaw = 0;
            wantPitch = -33;
          } else {
            wantYaw = seatLookYawDeg(core.players, bot.id, HOST_ID);
            wantPitch = -3;
          }
        } else {
          // Watching active turn player (with slight natural glances)
          wantYaw = seatLookYawDeg(core.players, bot.id, core.turnId);
          wantPitch = -4;
        }
      } else if (core.phase === "reveal") {
        wantYaw = 0;
        wantPitch = -16; // Look down at flipped showdown cards on center table
      } else if (core.phase === "penalty") {
        if (core.penaltyTargetId === bot.id) {
          wantYaw = seatLookYawDeg(core.players, bot.id, HOST_ID);
          wantPitch = -2;
        } else {
          wantYaw = seatLookYawDeg(core.players, bot.id, core.penaltyTargetId);
          wantPitch = -3;
        }
      }

      if (Math.abs((bot.lookYaw ?? 0) - wantYaw) >= 2 || Math.abs((bot.lookPitch ?? -4) - wantPitch) >= 2) {
        bot.lookYaw = clampLookYaw(wantYaw);
        bot.lookPitch = clampLookPitch(wantPitch);
        changed = true;
      }
    }
    return changed;
  }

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
    const usedNames = new Set([record.core.players.find(p => p.id === HOST_ID)?.name?.toLowerCase()]);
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

  function chooseDeckAction(core, bot) {
    const hand = bot.hand ?? [];
    if (core.forcedLiar || hand.length === 0) return "liar";
    if (core.lastPlay) {
      const callProb = core.lastPlay.count === 3 ? 0.52 : core.lastPlay.count === 2 ? 0.32 : 0.22;
      if (Math.random() < callProb) return "liar";
    }
    const matching = hand.filter(c => c.rank === core.tableCard || c.rank === "JOKER");
    const devil = hand.find(c => c.rank === "DEVIL");
    const nonDevil = hand.filter(c => c.rank !== "DEVIL");

    if (devil && hand.length === 1) return "play_" + devil.id;
    if (devil && Math.random() < 0.26) return "play_" + devil.id;

    if (matching.length > 0 && Math.random() < 0.72) {
      const count = Math.min(matching.length, Math.random() < 0.5 ? 1 : 2);
      return "play_" + matching.slice(0, count).map(c => c.id).join("_");
    }
    const pool = nonDevil.length ? nonDevil : hand;
    const count = Math.min(pool.length, Math.random() < 0.65 ? 1 : 2);
    return "play_" + pool.slice(0, count).map(c => c.id).join("_");
  }

  function chooseDiceAction(core, bot) {
    const living = core.players.filter(p => p.alive && !p.left);
    const totalDice = living.length * 5;
    const wildOnes = core.variant === "traditional";
    const cur = core.currentBid;

    if (core.forcedLiar && cur) return "liar";

    if (!cur) {
      const counts = new Map();
      for (const d of bot.dice ?? []) {
        counts.set(d, (counts.get(d) ?? 0) + 1);
      }
      let bestFace = 2;
      let bestScore = -1;
      for (let f = 2; f <= 6; f++) {
        const score = (counts.get(f) ?? 0) + (wildOnes ? (counts.get(1) ?? 0) : 0);
        if (score > bestScore) {
          bestScore = score;
          bestFace = f;
        }
      }
      const qty = Math.max(1, Math.min(3, bestScore || 1));
      return `bid_${qty}_${bestFace}`;
    }

    const ownSupport = (bot.dice ?? []).filter(d => d === cur.face || (wildOnes && cur.face !== 1 && d === 1)).length;
    const otherDice = Math.max(0, totalDice - 5);
    const pSingle = wildOnes && cur.face !== 1 ? 1 / 3 : 1 / 6;
    const expectedTotal = ownSupport + otherDice * pSingle;

    if (core.variant === "traditional" && Math.abs(expectedTotal - cur.qty) < 0.35 && Math.random() < 0.14) {
      return "spot";
    }
    if (cur.qty > expectedTotal + 1.1 || (cur.qty > totalDice * 0.55 && Math.random() < 0.7)) {
      return "liar";
    }

    if (cur.face < 6 && Math.random() < 0.55) {
      return `bid_${cur.qty}_${cur.face + 1}`;
    }
    if (cur.qty < totalDice) {
      const nextFace = cur.qty + 1 <= Math.ceil(expectedTotal) ? cur.face : Math.max(2, cur.face);
      return `bid_${cur.qty + 1}_${nextFace}`;
    }
    return "liar";
  }

  function runBotIfDue(at) {
    const core = record.core;
    let botId = null;
    let key = "";
    if (core.phase === "turn" && core.turnId && core.turnId !== HOST_ID) {
      botId = core.turnId;
      key = `turn:${core.round}:${core.phaseStartedAt}:${botId}`;
    } else if (core.phase === "penalty" && core.penaltyStage === "aim" && core.penaltyTargetId && core.penaltyTargetId !== HOST_ID) {
      botId = core.penaltyTargetId;
      key = `pen:${core.round}:${core.phaseStartedAt}:${botId}`;
    } else {
      pendingBotAt = 0;
      pendingBotKey = "";
      return false;
    }

    if (key !== pendingBotKey) {
      pendingBotKey = key;
      pendingBotAt = at + 1150 + Math.floor(Math.random() * 850);
    }
    if (at < pendingBotAt) return false;

    const bot = core.players.find(p => p.id === botId && p.alive && !p.left);
    if (!bot) return false;
    pendingBotKey = "";
    pendingBotAt = 0;

    let target;
    if (core.phase === "penalty") {
      target = core.mode === "deck" ? "pull" : "drink";
    } else if (core.mode === "deck") {
      target = chooseDeckAction(core, bot);
    } else {
      target = chooseDiceAction(core, bot);
    }

    const cmds = [[botId, "vote", { round: core.round, target }]];
    if (core.phase === "turn" && Math.random() < 0.28) {
      const text = target === "liar" ? pick(TAUNTS_CHALLENGE) : pick(TAUNTS_PLAY);
      cmds.push([botId, "chat", { text }]);
    }
    return tick(at, cmds);
  }

  function step() {
    const core = record.core;
    if (core.phase === "lobby" || core.phase === "finished") return;
    if (core.phase === "turn" && core.turnId && core.turnId !== HOST_ID) {
      pendingBotAt = now();
      if (runBotIfDue(now())) {
        render();
        return;
      }
    }
    if (core.phase === "penalty" && core.penaltyStage === "aim" && core.penaltyTargetId && core.penaltyTargetId !== HOST_ID) {
      pendingBotAt = now();
      if (runBotIfDue(now())) {
        render();
        return;
      }
    }
    if (core.deadline) {
      offset = Math.max(offset, core.deadline - clock());
      tick(now());
      render();
    }
  }

  syncBots(targetCount);
  if (options.startImmediately) tick(now(), [[HOST_ID, "start", {}]]);

  const timer = setInterval(() => {
    const currentNow = now();
    let changed = false;
    if (record.core.deadline && currentNow >= record.core.deadline) {
      changed = tick(currentNow);
    } else {
      changed = runBotIfDue(currentNow);
    }
    if (syncBotsGaze(currentNow)) changed = true;
    if (changed) render();
  }, 150);

  return {
    render,
    step,
    setPlayerCount(count) {
      syncBots(count);
      render();
    },
    setConfig(modeKey, turnSeconds) {
      if (record.core.phase !== "lobby") return;
      const cmds = [];
      if (modeKey && MODES[modeKey]) cmds.push([HOST_ID, "vote", { round: 1, target: "cfg_" + modeKey }]);
      if (turnSeconds) cmds.push([HOST_ID, "vote", { round: 1, target: "cfg_turn_" + turnSeconds }]);
      if (cmds.length) tick(now(), cmds);
      render();
    },
    send(action, data = {}) {
      if (action === "start") {
        tick(now(), [[HOST_ID, "start", {}]]);
      } else if (action === "reset") {
        tick(now(), [[HOST_ID, "reset", {}]]);
        syncBots(targetCount);
      } else if (action === "kick") {
        tick(now(), [[HOST_ID, "kick", data]]);
        targetCount = Math.max(2, record.core.players.filter(p => !p.left).length);
      } else if (action === "night" && /^look_(m?\d{1,3})_(m?\d{1,3})$/.test(String(data.target ?? ""))) {
        const m = /^look_(m?\d{1,3})_(m?\d{1,3})$/.exec(String(data.target));
        const me = record.core.players.find(p => p.id === HOST_ID);
        if (me) {
          const pd = t => (t.startsWith("m") ? -Number(t.slice(1)) : Number(t));
          me.lookYaw = clampLookYaw(pd(m[1]));
          me.lookPitch = clampLookPitch(pd(m[2]));
        }
        return;
      } else {
        if (record.core.deadline && now() >= record.core.deadline) tick(now());
        tick(now(), [[HOST_ID, action, data]]);
        const receipt = record.private[HOST_ID]?.receipt;
        if (receipt && !receipt.ok) throw new Error(receipt.error);
      }
      render();
    },
    stop() { clearInterval(timer); },
    getCharacters: () => CHARACTERS
  };
}
