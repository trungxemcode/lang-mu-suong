import {
  createRoom, nextRoom, playerRoomView,
  COLORS, AVATARS, MIN_PLAYERS, MAX_PLAYERS, isCardPlayable, cardPoints
} from "./uno-game.mjs?v=uno-1";

const HOST_ID = "demo-player";
const BOT_NAMES = [
  "Minh Anh", "Bảo Long", "Khánh Vy", "Tuấn Kiệt", "Gia Hân",
  "Đức Huy", "Thảo Nhi", "Hoàng Nam", "Quỳnh Chi"
];

const TAUNTS_PLAY = [
  "Đánh nhẹ lá này thôi!",
  "Cẩn thận coi chừng bốc bài nhé!",
  "Đổi màu cho vui cửa vui nhà nào!"
];
const TAUNTS_ACTION = [
  "+2 nhẹ nhàng thôi nè!",
  "Đổi chiều gấp nha anh em!",
  "Cấm lượt! Ngồi nghỉ xíu đi!"
];
const TAUNTS_UNO = [
  "UNO rồi nha anh em!",
  "Còn 1 lá duy nhất, chuẩn bị về đích!"
];
const TAUNTS_CATCH = [
  "Bắt quả tang quên hô UNO nhé!",
  "Quên hô UNO là rút thêm 2 lá liền!"
];

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clampCount = n => Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Number.isFinite(Number(n)) ? Math.round(Number(n)) : 4));

export function createUnoDemo(onState, options = {}) {
  const clock = options.clock ?? Date.now;
  let offset = 0;
  let targetCount = clampCount(options.playerCount ?? 4);
  const now = () => clock() + offset;

  let record = createRoom("DEMO", HOST_ID, options.playerName || "Bạn", now(), "", "", {
    targetScore: options.targetScore ?? 500,
    turnSeconds: options.turnSeconds ?? 30,
    avatar: options.avatar ?? "0"
  });

  let pendingBotAt = 0;
  let pendingBotKey = "";
  let pendingCatchAt = 0;
  let pendingCatchKey = "";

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

  function dominantColor(hand, excludeId = null) {
    const counts = { R: 0, Y: 0, G: 0, B: 0 };
    for (const c of hand ?? []) {
      if (c.id !== excludeId && counts[c.color] !== undefined) counts[c.color]++;
    }
    return COLORS.slice().sort((a, b) => counts[b] - counts[a])[0] ?? "R";
  }

  function nextOpponentCount(core, botId) {
    const active = core.players.filter(p => !p.left);
    const idx = active.findIndex(p => p.id === botId);
    if (idx === -1 || active.length <= 1) return 7;
    const dir = core.direction === -1 ? -1 : 1;
    const nextIdx = (idx + dir + active.length) % active.length;
    return active[nextIdx].hand?.length ?? 7;
  }

  function choosePlayTarget(core, bot) {
    const hand = bot.hand ?? [];
    const top = core.discardPile?.[core.discardPile.length - 1] ?? null;

    if (core.turnStage === "drawn" && core.drawnCardId) {
      const drawn = hand.find(c => c.id === core.drawnCardId);
      if (drawn && isCardPlayable(drawn, top, core.activeColor)) {
        const unoSuffix = hand.length === 2 ? "_uno" : "";
        if (drawn.color === "W") {
          const color = dominantColor(hand, drawn.id);
          return `play_${drawn.id}_${color}${unoSuffix}`;
        }
        return `play_${drawn.id}${unoSuffix}`;
      }
      return "pass";
    }

    const playable = hand.filter(c => isCardPlayable(c, top, core.activeColor));
    if (!playable.length) return "draw";

    const nextCount = nextOpponentCount(core, bot.id);
    const nonWild = playable.filter(c => c.color !== "W");
    const wilds = playable.filter(c => c.value === "wild");
    const wild4s = playable.filter(c => c.value === "wild4");
    const hasColorMatch = hand.some(c => c.color === core.activeColor);

    let chosen = null;

    // Occasionally bluff Wild +4 (~15%) even when holding matching color
    if (wild4s.length && hasColorMatch && Math.random() < 0.15) {
      chosen = wild4s[0];
    } else if (nonWild.length) {
      // Prioritize action cards when next opponent is close to winning
      if (nextCount <= 2) {
        chosen = nonWild.find(c => c.value === "draw2" || c.value === "skip" || c.value === "reverse");
      }
      if (!chosen) {
        // Shed highest-point non-wild card first
        chosen = nonWild.slice().sort((a, b) => cardPoints(b) - cardPoints(a))[0];
      }
    } else if (wilds.length) {
      chosen = wilds[0];
    } else {
      chosen = wild4s[0];
    }

    const colorPart = chosen.color === "W" ? "_" + dominantColor(hand, chosen.id) : "";
    // ~18% chance bot forgets to call UNO so the human can catch them!
    const unoPart = hand.length === 2 && Math.random() < 0.82 ? "_uno" : "";
    return `play_${chosen.id}${colorPart}${unoPart}`;
  }

  function chooseChallengeDecision(core) {
    const offender = core.players.find(p => p.id === core.pendingChallenge?.offenderId);
    const offenderCount = offender?.hand?.length ?? 4;
    const challengeChance = offenderCount >= 5 ? 0.45 : 0.30;
    return Math.random() < challengeChance ? "challenge_wd4" : "accept_wd4";
  }

  function runCatchIfDue(at) {
    const core = record.core;
    if (!["turn", "challenge"].includes(core.phase)) {
      pendingCatchAt = 0;
      pendingCatchKey = "";
      return false;
    }
    const vulnerable = core.players.find(p => !p.left && p.unoVulnerable && (p.hand?.length ?? 0) === 1);
    if (!vulnerable) {
      pendingCatchAt = 0;
      pendingCatchKey = "";
      return false;
    }
    const bots = core.players.filter(p => !p.left && p.id !== HOST_ID && p.id !== vulnerable.id);
    if (!bots.length) return false;

    const key = `catch:${core.round}:${core.eventSeq}:${vulnerable.id}`;
    if (key !== pendingCatchKey) {
      pendingCatchKey = key;
      // Give human player ~2.3-3.5s window to react!
      pendingCatchAt = at + 2300 + Math.floor(Math.random() * 1200);
    }
    if (at < pendingCatchAt) return false;

    pendingCatchKey = "";
    pendingCatchAt = 0;
    const catcher = pick(bots);
    const cmds = [
      [catcher.id, "vote", { round: core.round, target: "catch_" + vulnerable.id }],
      [catcher.id, "chat", { text: pick(TAUNTS_CATCH) }]
    ];
    return tick(at, cmds);
  }

  function runBotIfDue(at) {
    const core = record.core;
    let botId = null;
    let key = "";
    if ((core.phase === "turn" || core.phase === "choose_start_color") && core.turnId && core.turnId !== HOST_ID) {
      botId = core.turnId;
      key = `${core.phase}:${core.round}:${core.phaseStartedAt}:${botId}:${core.turnStage}`;
    } else if (core.phase === "challenge" && core.pendingChallenge?.victimId && core.pendingChallenge.victimId !== HOST_ID) {
      botId = core.pendingChallenge.victimId;
      key = `chal:${core.round}:${core.phaseStartedAt}:${botId}`;
    } else {
      pendingBotAt = 0;
      pendingBotKey = "";
      return false;
    }

    if (key !== pendingBotKey) {
      pendingBotKey = key;
      pendingBotAt = at + 900 + Math.floor(Math.random() * 800);
    }
    if (at < pendingBotAt) return false;

    const bot = core.players.find(p => p.id === botId && !p.left);
    if (!bot) return false;
    pendingBotKey = "";
    pendingBotAt = 0;

    let target;
    if (core.phase === "choose_start_color") {
      target = "color_" + dominantColor(bot.hand);
    } else if (core.phase === "challenge") {
      target = chooseChallengeDecision(core);
    } else {
      target = choosePlayTarget(core, bot);
    }

    const cmds = [[botId, "vote", { round: core.round, target }]];
    if (core.phase === "turn" && Math.random() < 0.22) {
      if (target.endsWith("_uno")) cmds.push([botId, "chat", { text: pick(TAUNTS_UNO) }]);
      else if (target.includes("draw2") || target.includes("_W") || target.startsWith("play_")) {
        const isAction = /_uno$/.test(target) ? false : Math.random() < 0.5;
        cmds.push([botId, "chat", { text: isAction ? pick(TAUNTS_ACTION) : pick(TAUNTS_PLAY) }]);
      }
    }
    return tick(at, cmds);
  }

  function step() {
    const core = record.core;
    if (core.phase === "lobby" || core.phase === "finished") return;
    if ((core.phase === "turn" || core.phase === "choose_start_color") && core.turnId && core.turnId !== HOST_ID) {
      pendingBotAt = now();
      if (runBotIfDue(now())) { render(); return; }
    }
    if (core.phase === "challenge" && core.pendingChallenge?.victimId && core.pendingChallenge.victimId !== HOST_ID) {
      pendingBotAt = now();
      if (runBotIfDue(now())) { render(); return; }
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
      changed = runCatchIfDue(currentNow) || runBotIfDue(currentNow);
    }
    if (changed) render();
  }, 150);

  return {
    render,
    step,
    setPlayerCount(count) {
      syncBots(count);
      render();
    },
    setConfig(targetScore, turnSeconds) {
      if (record.core.phase !== "lobby") return;
      const cmds = [];
      if (targetScore !== undefined && targetScore !== null) {
        cmds.push([HOST_ID, "vote", { round: 1, target: "cfg_target_" + targetScore }]);
      }
      if (turnSeconds) {
        cmds.push([HOST_ID, "vote", { round: 1, target: "cfg_turn_" + turnSeconds }]);
      }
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
        targetCount = Math.max(MIN_PLAYERS, record.core.players.filter(p => !p.left).length);
      } else {
        if (record.core.deadline && now() >= record.core.deadline) tick(now());
        tick(now(), [[HOST_ID, action, data]]);
        const receipt = record.private[HOST_ID]?.receipt;
        if (receipt && !receipt.ok) throw new Error(receipt.error);
      }
      render();
    },
    stop() { clearInterval(timer); },
    getAvatars: () => AVATARS
  };
}
