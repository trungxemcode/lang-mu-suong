const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const absentTime = 60 * 60 * 1000;
const actionTime = 25_000;
const DEAL_DURATION = 2_600;
const REVEAL_DURATION = 3_600;
const PENALTY_AIM_DURATION = 4_500;
const PENALTY_SHOT_DURATION = 4_300;

export const CHARACTERS = [
  { id: "dog", name: "Scubby", title: "Chó Săn Bến Cảng", accent: "#d97706" },
  { id: "fox", name: "Foxy", title: "Cáo Đỏ Xảo Quyệt", accent: "#e11d48" },
  { id: "pig", name: "Bristle", title: "Lão Lợn Rừng", accent: "#ec4899" },
  { id: "bull", name: "Tusk", title: "Bò Tót Hầm Rượu", accent: "#dc2626" },
  { id: "rabbit", name: "Toar", title: "Thỏ Điên Sòng Bạc", accent: "#0ea5e9" },
  { id: "cat", name: "Kuro", title: "Mèo Đen Bóng Đêm", accent: "#8b5cf6" }
];

export const MODES = {
  deck_classic: { mode: "deck", variant: "classic", label: "Liar's Deck (Cổ điển)" },
  deck_devil: { mode: "deck", variant: "devil", label: "Devil's Deck (Lá Ác Quỷ)" },
  dice_basic: { mode: "dice", variant: "basic", label: "Liar's Dice (Cơ bản)" },
  dice_trad: { mode: "dice", variant: "traditional", label: "Liar's Dice (Truyền thống)" }
};

const VALID_CHARS = new Set(CHARACTERS.map(c => c.id));
const VALID_TURNS = new Set([20, 30, 45]);
const TABLE_RANKS = ["A", "K", "Q"];
const RANK_LABELS = { A: "Át (A)", K: "Già (K)", Q: "Đầm (Q)", JOKER: "Joker", DEVIL: "Ác Quỷ" };

function randomIndex(count) {
  const limit = 4294967296 - (4294967296 % count);
  let value;
  do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value >= limit);
  return value % count;
}

function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function makeCode() {
  return Array.from({ length: 6 }, () => alphabet[randomIndex(alphabet.length)]).join("");
}

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function clean(value, max) {
  return typeof value === "string"
    ? Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu, "").trim()).slice(0, max).join("")
    : "";
}

function present(p) { return !p.left; }
function active(p) { return !p.left && p.alive !== false; }

function serializable(record) {
  return JSON.parse(JSON.stringify(record));
}

function logEvent(room, text) {
  room.events = [...(room.events ?? []).slice(-13), text];
}

function sanitizeConfig(options = {}) {
  const mode = options?.mode === "dice" ? "dice" : "deck";
  const variant = mode === "deck"
    ? (options?.variant === "devil" ? "devil" : "classic")
    : (options?.variant === "basic" ? "basic" : "traditional");
  const turnSeconds = VALID_TURNS.has(Number(options?.turnSeconds)) ? Number(options.turnSeconds) : 30;
  return { mode, variant, turnSeconds };
}

function freeCharacter(room) {
  const used = new Set(room.players.filter(present).map(p => p.char));
  return CHARACTERS.find(c => !used.has(c.id))?.id ?? CHARACTERS[room.players.length % CHARACTERS.length].id;
}

function member(uid, nickname, charId) {
  const name = clean(nickname, 22);
  if (!name) fail("Hãy nhập biệt danh.");
  return {
    id: uid,
    name,
    char: VALID_CHARS.has(charId) ? charId : "dog",
    alive: true,
    shotsFired: 0,
    poisonDrunk: 0,
    hand: [],
    dice: [],
    lookYaw: 0,
    lookPitch: -4,
    stats: { plays: 0, liesCaught: 0, truthCalls: 0, pullsSurvived: 0 }
  };
}

function buildDeck(tableCard, variant) {
  const cards = [];
  let seq = 0;
  for (const rank of TABLE_RANKS) {
    const count = variant === "devil" && rank === tableCard ? 5 : 6;
    for (let i = 0; i < count; i++) cards.push({ id: "c" + seq++, rank });
  }
  for (let i = 0; i < 2; i++) cards.push({ id: "c" + seq++, rank: "JOKER" });
  if (variant === "devil") cards.push({ id: "c" + seq++, rank: "DEVIL" });
  return shuffle(cards);
}

function rollDice(count = 5) {
  return Array.from({ length: count }, () => randomIndex(6) + 1);
}

function nextClockwise(room, fromId, predicate = active) {
  const players = room.players;
  if (!players.length) return null;
  const startIdx = Math.max(0, players.findIndex(p => p.id === fromId));
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(startIdx + offset) % players.length];
    if (predicate(candidate)) return candidate;
  }
  return null;
}

function orderQueueClockwise(room, ids, startId) {
  const set = new Set(ids);
  const ordered = [];
  const startIdx = Math.max(0, room.players.findIndex(p => p.id === startId));
  for (let offset = 0; offset < room.players.length; offset++) {
    const candidate = room.players[(startIdx + offset) % room.players.length];
    if (set.has(candidate.id) && active(candidate)) ordered.push(candidate.id);
  }
  return ordered;
}

function startTurn(room, playerId, now, forcedLiar = false) {
  room.phase = "turn";
  room.turnId = playerId;
  room.forcedLiar = forcedLiar;
  room.phaseStartedAt = now;
  room.deadline = now + room.turnSeconds * 1000;
}

function startRound(room, now, preferredStarterId = null) {
  const living = room.players.filter(active);
  if (living.length <= 1) {
    finishGame(room, now);
    return;
  }
  room.round = (room.round ?? 0) + 1;
  room.phase = "deal";
  room.phaseStartedAt = now;
  room.deadline = now + DEAL_DURATION;
  room.forcedLiar = false;
  delete room.lastPlay;
  delete room.currentBid;
  delete room.showdown;
  delete room.penaltyTargetId;
  delete room.penaltyStage;
  delete room.penaltyResult;
  room.penaltyQueue = [];
  room.pileCount = 0;

  let starter = living.find(p => p.id === preferredStarterId);
  if (!starter) {
    starter = preferredStarterId
      ? nextClockwise(room, preferredStarterId, active) ?? living[0]
      : living[0];
  }
  room.turnId = starter.id;

  for (const p of room.players) {
    p.safeThisRound = false;
    p.lastActionText = "";
    p.lookYaw = 0;
    p.lookPitch = active(p) ? -32 : -4;
    if (!active(p)) {
      p.hand = [];
      p.dice = [];
    }
  }

  if (room.mode === "deck") {
    room.tableCard = TABLE_RANKS[randomIndex(TABLE_RANKS.length)];
    const deck = buildDeck(room.tableCard, room.variant);
    let cursor = 0;
    for (const p of living) {
      p.hand = deck.slice(cursor, cursor + 5);
      cursor += 5;
    }
    logEvent(room, `Ván ${room.round}: Bài bàn là ${RANK_LABELS[room.tableCard]}.`);
  } else {
    delete room.tableCard;
    for (const p of living) {
      p.dice = rollDice(5);
    }
    logEvent(room, `Ván ${room.round}: Mọi người đã lắc 5 xúc xắc mới.`);
  }
}

function finishGame(room, now) {
  const living = room.players.filter(active);
  room.phase = "finished";
  room.deadline = null;
  room.phaseStartedAt = now;
  delete room.turnId;
  delete room.penaltyTargetId;
  delete room.penaltyStage;
  room.penaltyQueue = [];
  room.forcedLiar = false;
  const champ = living[0] ?? null;
  room.winner = champ ? champ.name : "Hòa";
  room.winnerId = champ ? champ.id : null;
  if (champ) logEvent(room, `${champ.name} là người sống sót cuối cùng!`);
  else logEvent(room, "Không còn ai sống sót — ván đấu hòa.");
}

function begin(room, now) {
  room.players = room.players.filter(present);
  room.round = 0;
  room.events = [];
  room.messages = [];
  delete room.winner;
  delete room.winnerId;
  for (const p of room.players) {
    p.alive = true;
    p.shotsFired = 0;
    p.bulletChamber = randomIndex(6);
    p.poisonDrunk = 0;
    p.hand = [];
    p.dice = [];
    p.safeThisRound = false;
    p.lastActionText = "";
    p.stats = { plays: 0, liesCaught: 0, truthCalls: 0, pullsSurvived: 0 };
  }
  const starter = room.players[randomIndex(room.players.length)]?.id;
  startRound(room, now, starter);
}

function countMatchingDice(room, face) {
  const living = room.players.filter(active);
  const wildOnes = room.variant === "traditional" && face !== 1;
  let total = 0;
  const perPlayer = living.map(p => {
    const dice = p.dice ?? [];
    const matchCount = dice.filter(d => d === face || (wildOnes && d === 1)).length;
    total += matchCount;
    return { id: p.id, name: p.name, char: p.char, dice: [...dice], matchCount };
  });
  return { total, wildOnes, perPlayer };
}

function triggerChallenge(room, challenger, kind, now) {
  if (room.mode === "deck") {
    const last = room.lastPlay;
    if (!last) fail("Chưa có ai đánh bài để bắt.");
    const accused = room.players.find(p => p.id === last.playerId);
    const cards = last.cards ?? [];
    const isDevil = cards.length === 1 && cards[0].rank === "DEVIL";
    const allMatch = cards.every(c => c.rank === room.tableCard || c.rank === "JOKER");

    let outcome;
    let queue;
    if (isDevil) {
      outcome = "devil";
      const others = room.players.filter(p => active(p) && p.id !== last.playerId).map(p => p.id);
      queue = orderQueueClockwise(room, others, challenger.id);
      logEvent(room, `${challenger.name} lật bài của ${last.name}: LÁ ÁC QUỶ! Cả bàn phải bóp cò!`);
    } else if (allMatch) {
      outcome = "truth";
      queue = active(challenger) ? [challenger.id] : [];
      challenger.stats.truthCalls = (challenger.stats.truthCalls ?? 0) + 1;
      logEvent(room, `${challenger.name} hô NÓI DỐI sai! ${last.name} đánh thật.`);
    } else {
      outcome = "lie";
      queue = accused && active(accused) ? [accused.id] : [];
      challenger.stats.liesCaught = (challenger.stats.liesCaught ?? 0) + 1;
      logEvent(room, `${challenger.name} bắt bài thành công! ${last.name} đã nói dối!`);
    }

    challenger.lastActionText = "NÓI DỐI!";
    room.showdown = {
      kind: "deck",
      outcome,
      tableCard: room.tableCard,
      challengerId: challenger.id,
      challengerName: challenger.name,
      accusedId: last.playerId,
      accusedName: last.name,
      cards: cards.map(c => ({ id: c.id, rank: c.rank })),
      targets: [...queue]
    };
    room.penaltyQueue = queue;
  } else {
    const bid = room.currentBid;
    if (!bid) fail("Chưa có mức cược nào để bắt.");
    const bidder = room.players.find(p => p.id === bid.playerId);
    const { total, wildOnes, perPlayer } = countMatchingDice(room, bid.face);

    let outcome;
    let queue;
    if (kind === "spot") {
      if (room.variant !== "traditional") fail("Chỉ chế độ Truyền thống mới có hô Chính xác.");
      challenger.lastActionText = "CHÍNH XÁC!";
      if (total === bid.qty) {
        outcome = "spot_hit";
        const others = room.players.filter(p => active(p) && p.id !== challenger.id).map(p => p.id);
        queue = orderQueueClockwise(room, others, challenger.id);
        challenger.stats.liesCaught = (challenger.stats.liesCaught ?? 0) + 1;
        logEvent(room, `${challenger.name} hô CHÍNH XÁC (${total} viên)! Mọi người khác phải uống độc!`);
      } else {
        outcome = "spot_miss";
        queue = active(challenger) ? [challenger.id] : [];
        challenger.stats.truthCalls = (challenger.stats.truthCalls ?? 0) + 1;
        logEvent(room, `${challenger.name} đoán trật (thực tế ${total}, cược ${bid.qty})! Tự uống độc!`);
      }
    } else {
      challenger.lastActionText = "NÓI DỐI!";
      if (total < bid.qty) {
        outcome = "lie";
        queue = bidder && active(bidder) ? [bidder.id] : [];
        challenger.stats.liesCaught = (challenger.stats.liesCaught ?? 0) + 1;
        logEvent(room, `${challenger.name} bắt thóp ${bid.name}! Chỉ có ${total}/${bid.qty} mặt ${bid.face}.`);
      } else {
        outcome = "truth";
        queue = active(challenger) ? [challenger.id] : [];
        challenger.stats.truthCalls = (challenger.stats.truthCalls ?? 0) + 1;
        logEvent(room, `${challenger.name} bắt hụt! Trên bàn có tới ${total}/${bid.qty} mặt ${bid.face}.`);
      }
    }

    room.showdown = {
      kind: "dice",
      outcome,
      bid: { ...bid },
      actualCount: total,
      wildOnes,
      challengerId: challenger.id,
      challengerName: challenger.name,
      accusedId: bid.playerId,
      accusedName: bid.name,
      playersDice: perPlayer,
      targets: [...queue]
    };
    room.penaltyQueue = queue;
  }

  room.phase = "reveal";
  room.forcedLiar = false;
  delete room.turnId;
  for (const pl of room.players) {
    if (active(pl)) {
      pl.lookPitch = -4;
    }
  }
  room.phaseStartedAt = now;
  room.deadline = now + REVEAL_DURATION;
}

function advancePenaltyQueue(room, now, lastTargetId = null) {
  const living = room.players.filter(active);
  if (living.length <= 1) {
    finishGame(room, now);
    return;
  }
  const remaining = (room.penaltyQueue ?? []).filter(id => {
    const p = room.players.find(item => item.id === id);
    return p && active(p);
  });
  if (!remaining.length) {
    startRound(room, now, lastTargetId ?? room.showdown?.accusedId ?? living[0].id);
    return;
  }
  const nextId = remaining.shift();
  room.penaltyQueue = remaining;
  room.phase = "penalty";
  room.penaltyTargetId = nextId;
  room.penaltyStage = "aim";
  delete room.penaltyResult;
  room.phaseStartedAt = now;
  room.deadline = now + PENALTY_AIM_DURATION;
}

function executePenalty(room, target, now) {
  if (room.mode === "deck") {
    const hit = (target.shotsFired ?? 0) >= 5 || target.shotsFired === target.bulletChamber;
    target.shotsFired = (target.shotsFired ?? 0) + 1;
    if (hit) {
      target.alive = false;
      target.lastActionText = "BỊ LOẠI!";
      room.penaltyResult = { playerId: target.id, name: target.name, kind: "bang", shotsFired: target.shotsFired };
      logEvent(room, `ĐOÀNG! ${target.name} trúng viên đạn thật (${target.shotsFired}/6) và bị loại!`);
    } else {
      target.stats ??= {};
      target.stats.pullsSurvived = (target.stats.pullsSurvived ?? 0) + 1;
      target.lastActionText = `Sống (${target.shotsFired}/6)`;
      room.penaltyResult = { playerId: target.id, name: target.name, kind: "blank", shotsFired: target.shotsFired };
      logEvent(room, `TÁCH! ${target.name} thoát chết ở phát thứ ${target.shotsFired}/6.`);
    }
  } else {
    target.poisonDrunk = (target.poisonDrunk ?? 0) + 1;
    if (target.poisonDrunk >= 2) {
      target.alive = false;
      target.lastActionText = "TRÚNG ĐỘC!";
      room.penaltyResult = { playerId: target.id, name: target.name, kind: "fatal", poisonDrunk: target.poisonDrunk };
      logEvent(room, `${target.name} uống bình độc thứ 2 và ngã gục!`);
    } else {
      target.stats ??= {};
      target.stats.pullsSurvived = (target.stats.pullsSurvived ?? 0) + 1;
      target.lastActionText = "Độc (1/2)";
      room.penaltyResult = { playerId: target.id, name: target.name, kind: "poison", poisonDrunk: target.poisonDrunk };
      logEvent(room, `${target.name} uống 1 bình thuốc độc (còn 1 mạng).`);
    }
  }
  room.penaltyStage = "shot";
  room.phaseStartedAt = now;
  room.deadline = now + PENALTY_SHOT_DURATION;
}

function handleDeckPlay(room, p, cardIds, now) {
  if (room.forcedLiar) fail("Chỉ còn mình bạn giữ bài — bắt buộc hô NÓI DỐI!");
  if (!cardIds.length || cardIds.length > 3) fail("Chỉ được đánh từ 1 đến 3 lá bài.");
  const uniqueIds = new Set(cardIds);
  if (uniqueIds.size !== cardIds.length) fail("Lá bài chọn bị trùng.");

  const handMap = new Map((p.hand ?? []).map(c => [c.id, c]));
  const played = [];
  for (const id of cardIds) {
    const card = handMap.get(id);
    if (!card) fail("Lá bài không có trên tay bạn.");
    played.push(card);
  }
  if (played.some(c => c.rank === "DEVIL") && played.length > 1) {
    fail("Lá Ác Quỷ (DEVIL) chỉ được đánh lẻ 1 lá duy nhất.");
  }

  const prev = room.lastPlay;
  if (prev && prev.playerId !== p.id) {
    const prevOwner = room.players.find(x => x.id === prev.playerId);
    if (prevOwner && active(prevOwner) && (prevOwner.hand?.length ?? 0) === 0) {
      prevOwner.safeThisRound = true;
      prevOwner.lastActionText = "AN TOÀN";
    }
  }

  p.hand = (p.hand ?? []).filter(c => !uniqueIds.has(c.id));
  p.stats.plays = (p.stats.plays ?? 0) + 1;
  room.pileCount = (room.pileCount ?? 0) + played.length;
  room.lastPlay = {
    playerId: p.id,
    name: p.name,
    count: played.length,
    cards: played
  };
  p.lastActionText = `Úp ${played.length} lá ${room.tableCard}`;
  logEvent(room, `${p.name} úp ${played.length} lá ${room.tableCard}${p.hand.length === 0 ? " (hết bài!)" : ""}.`);

  const holders = room.players.filter(x => active(x) && (x.hand?.length ?? 0) > 0);
  if (holders.length === 1 && holders[0].id !== p.id) {
    startTurn(room, holders[0].id, now, true);
    return;
  }
  const next = nextClockwise(room, p.id, x => active(x) && (x.hand?.length ?? 0) > 0);
  if (!next) {
    // Defensive fallback if no other holder remains
    triggerChallenge(room, p, "liar", now);
    return;
  }
  startTurn(room, next.id, now, false);
}

function handleDiceBid(room, p, qty, face, now) {
  if (room.forcedLiar) fail("Đã chạm mức cược tối đa — bắt buộc hô NÓI DỐI!");
  const totalDice = room.players.filter(active).length * 5;
  if (!Number.isInteger(qty) || qty < 1 || qty > totalDice) fail(`Số lượng cược phải từ 1 đến ${totalDice}.`);
  if (!Number.isInteger(face) || face < 1 || face > 6) fail("Mặt xúc xắc không hợp lệ.");
  const cur = room.currentBid;
  if (cur && !(qty > cur.qty || (qty === cur.qty && face > cur.face))) {
    fail("Mức cược mới phải cao hơn mức cược hiện tại.");
  }
  p.stats.plays = (p.stats.plays ?? 0) + 1;
  room.currentBid = { playerId: p.id, name: p.name, qty, face };
  p.lastActionText = `Cược ${qty}×[${face}]`;
  logEvent(room, `${p.name} cược ${qty} viên mặt ${face}.`);

  const next = nextClockwise(room, p.id, active);
  if (!next) {
    finishGame(room, now);
    return;
  }
  const isMaxBid = qty === totalDice && face === 6;
  startTurn(room, next.id, now, isMaxBid);
}

function handleTurnTimeout(room, now) {
  const actor = room.players.find(p => p.id === room.turnId && active(p));
  if (!actor) {
    const fallback = room.players.find(active);
    if (!fallback) finishGame(room, now);
    else startTurn(room, fallback.id, now, false);
    return;
  }
  if (room.mode === "deck") {
    if (room.forcedLiar || !(actor.hand?.length)) {
      if (room.lastPlay) triggerChallenge(room, actor, "liar", now);
      else startRound(room, now, actor.id);
      return;
    }
    const nonDevil = actor.hand.find(c => c.rank !== "DEVIL") ?? actor.hand[0];
    handleDeckPlay(room, actor, [nonDevil.id], now);
  } else {
    if (room.currentBid) {
      triggerChallenge(room, actor, "liar", now);
    } else {
      handleDiceBid(room, actor, 1, 2, now);
    }
  }
}

function advance(room, now) {
  if (!room.deadline) return false;
  if (now < room.deadline) return false;

  if (room.phase === "deal") {
    const starter = room.players.find(p => p.id === room.turnId && active(p)) ?? room.players.find(active);
    if (!starter) finishGame(room, now);
    else startTurn(room, starter.id, now, false);
    return true;
  }
  if (room.phase === "turn") {
    handleTurnTimeout(room, now);
    return true;
  }
  if (room.phase === "reveal") {
    advancePenaltyQueue(room, now);
    return true;
  }
  if (room.phase === "penalty") {
    const target = room.players.find(p => p.id === room.penaltyTargetId && active(p));
    if (room.penaltyStage === "aim") {
      if (target) executePenalty(room, target, now);
      else advancePenaltyQueue(room, now);
      return true;
    }
    if (room.penaltyStage === "shot") {
      advancePenaltyQueue(room, now, room.penaltyTargetId);
      return true;
    }
  }
  return false;
}

function handleVoteAction(room, p, input, now) {
  const target = String(input.target ?? "");
  const isHost = room.host === p.id;

  if (room.phase === "lobby") {
    if (input.round == null || input.round < 1) fail("Yêu cầu không hợp lệ.");
    if (target.startsWith("cfg_")) {
      if (!isHost) fail("Chỉ chủ phòng được đổi chế độ chơi.");
      const key = target.slice(4);
      if (MODES[key]) {
        room.mode = MODES[key].mode;
        room.variant = MODES[key].variant;
        return;
      }
      if (key.startsWith("turn_")) {
        const sec = Number(key.slice(5));
        if (!VALID_TURNS.has(sec)) fail("Thời gian lượt không hợp lệ.");
        room.turnSeconds = sec;
        return;
      }
      fail("Cấu hình không hợp lệ.");
    }
    if (target.startsWith("char_")) {
      const charId = target.slice(5);
      if (!VALID_CHARS.has(charId)) fail("Nhân vật không hợp lệ.");
      const taken = room.players.some(other => present(other) && other.id !== p.id && other.char === charId);
      if (taken) fail("Nhân vật này đã có người chọn.");
      p.char = charId;
      return;
    }
    fail("Thao tác sảnh không hợp lệ.");
  }

  if (input.round !== room.round) fail("Ván đấu đã chuyển lượt.");

  if (room.phase === "turn") {
    if (!active(p) || p.id !== room.turnId) fail("Chưa đến lượt của bạn.");
    if (room.mode === "deck") {
      if (target === "liar") {
        triggerChallenge(room, p, "liar", now);
        return;
      }
      if (target.startsWith("play_")) {
        const cardIds = target.slice(5).split("_").filter(Boolean);
        handleDeckPlay(room, p, cardIds, now);
        return;
      }
      fail("Hành động bài không hợp lệ.");
    } else {
      if (target === "liar") {
        triggerChallenge(room, p, "liar", now);
        return;
      }
      if (target === "spot") {
        triggerChallenge(room, p, "spot", now);
        return;
      }
      if (target.startsWith("bid_")) {
        const parts = target.split("_");
        const qty = Number(parts[1]);
        const face = Number(parts[2]);
        handleDiceBid(room, p, qty, face, now);
        return;
      }
      fail("Hành động xúc xắc không hợp lệ.");
    }
  }

  if (room.phase === "penalty" && room.penaltyStage === "aim") {
    if (!active(p) || p.id !== room.penaltyTargetId) fail("Không phải lượt chịu phạt của bạn.");
    if ((room.mode === "deck" && target === "pull") || (room.mode === "dice" && target === "drink")) {
      executePenalty(room, p, now);
      return;
    }
  }

  fail("Không thể thực hiện thao tác lúc này.");
}

function handlePlayerExitMidMatch(room, p, now) {
  if (["lobby", "finished"].includes(room.phase)) return;
  const living = room.players.filter(active);
  if (living.length <= 1) {
    finishGame(room, now);
    return;
  }
  if (room.phase === "penalty") {
    room.penaltyQueue = (room.penaltyQueue ?? []).filter(id => id !== p.id);
    if (room.penaltyTargetId === p.id) {
      advancePenaltyQueue(room, now, p.id);
    }
    return;
  }
  if (room.phase === "turn" && room.turnId === p.id) {
    if (room.mode === "deck") {
      const holders = living.filter(x => (x.hand?.length ?? 0) > 0);
      if (!holders.length) {
        startRound(room, now, living[0].id);
      } else if (holders.length === 1 && room.lastPlay && room.lastPlay.playerId !== holders[0].id) {
        startTurn(room, holders[0].id, now, true);
      } else {
        const next = nextClockwise(room, p.id, x => active(x) && (x.hand?.length ?? 0) > 0) ?? holders[0];
        startTurn(room, next.id, now, false);
      }
    } else {
      const next = nextClockwise(room, p.id, active);
      if (next) startTurn(room, next.id, now, false);
    }
  }
}

function modify(room, p, input, now) {
  const isHost = room.host === p.id;
  switch (input.action) {
    case "start":
      if (!isHost || room.phase !== "lobby") fail("Chỉ chủ phòng có thể bắt đầu từ sảnh.");
      if (room.players.filter(present).length < MIN_PLAYERS) fail("Cần ít nhất 2 người chơi để bắt đầu.");
      begin(room, now);
      break;
    case "reset":
      if (!isHost || room.phase !== "finished") fail("Chỉ chủ phòng có thể mở ván mới sau khi kết thúc.");
      room.players = room.players.filter(present).map(({ id, token, name, char, lastChat }) => ({
        id,
        token,
        name,
        char: VALID_CHARS.has(char) ? char : "dog",
        alive: true,
        shotsFired: 0,
        poisonDrunk: 0,
        hand: [],
        dice: [],
        stats: { plays: 0, liesCaught: 0, truthCalls: 0, pullsSurvived: 0 },
        lastChat
      }));
      Object.assign(room, {
        phase: "lobby",
        deadline: null,
        phaseStartedAt: now,
        round: 0,
        events: [],
        messages: [],
        pileCount: 0,
        penaltyQueue: []
      });
      delete room.winner;
      delete room.winnerId;
      delete room.tableCard;
      delete room.lastPlay;
      delete room.currentBid;
      delete room.showdown;
      delete room.turnId;
      delete room.penaltyTargetId;
      delete room.penaltyStage;
      delete room.penaltyResult;
      room.forcedLiar = false;
      break;
    case "leave":
      if (room.phase !== "lobby" && room.phase !== "finished") {
        p.left = true;
        p.alive = false;
        logEvent(room, `${p.name} đã rời bàn.`);
        handlePlayerExitMidMatch(room, p, now);
      } else if (room.phase === "finished") {
        p.left = true;
      } else {
        room.players = room.players.filter(other => other !== p);
      }
      if (isHost) room.host = room.players.find(present)?.id ?? null;
      break;
    case "vote":
      handleVoteAction(room, p, input, now);
      break;
    case "night": {
      const m = /^look_(m?\d{1,3})_(m?\d{1,3})$/.exec(String(input.target ?? ""));
      if (!m) fail("Tọa độ góc nhìn không hợp lệ.");
      const parseDeg = tok => (tok.startsWith("m") ? -Number(tok.slice(1)) : Number(tok));
      p.lookYaw = Math.max(-65, Math.min(65, Math.round(parseDeg(m[1]))));
      p.lookPitch = Math.max(-45, Math.min(25, Math.round(parseDeg(m[2]))));
      break;
    }
    case "chat": {
      const message = clean(input.text, 180);
      if (!message) fail("Hãy nhập tin nhắn.");
      if ((p.lastChat ?? 0) + 700 > now) fail("Hãy chờ một chút rồi gửi tiếp.", 429);
      p.lastChat = now;
      room.messages = [...(room.messages ?? []).slice(-39), {
        id: crypto.randomUUID(),
        name: p.name,
        char: p.char,
        text: message
      }];
      break;
    }
    default:
      fail("Yêu cầu không hợp lệ.");
  }
}

function view(room, p, now) {
  const finished = room.phase === "finished";
  const living = room.players.filter(active);
  const totalDice = room.mode === "dice" ? living.length * 5 : 0;

  return {
    game: "liars",
    code: room.code,
    host: room.host,
    mode: room.mode,
    variant: room.variant,
    turnSeconds: room.turnSeconds,
    phase: room.phase,
    round: room.round,
    deadline: room.deadline,
    phaseStartedAt: room.phaseStartedAt,
    now,
    min: MIN_PLAYERS,
    max: MAX_PLAYERS,
    tableCard: room.mode === "deck" ? room.tableCard : undefined,
    pileCount: room.pileCount ?? 0,
    turnId: room.turnId,
    forcedLiar: !!room.forcedLiar,
    lastPlay: room.lastPlay ? {
      playerId: room.lastPlay.playerId,
      name: room.lastPlay.name,
      count: room.lastPlay.count
    } : undefined,
    currentBid: room.currentBid ? { ...room.currentBid } : undefined,
    totalDice,
    showdown: room.phase === "reveal" || room.phase === "penalty" ? room.showdown : undefined,
    penaltyTargetId: room.penaltyTargetId,
    penaltyStage: room.penaltyStage,
    penaltyResult: room.penaltyResult,
    penaltyQueue: room.penaltyQueue ?? [],
    winner: room.winner,
    winnerId: room.winnerId,
    events: room.events ?? [],
    messages: room.messages ?? [],
    players: room.players.filter(other => finished || room.phase !== "lobby" || present(other)).map(other => {
      const seatIndex = room.players.indexOf(other);
      return {
        id: other.id,
        name: other.name,
        char: other.char ?? "dog",
        seatIndex,
        alive: active(other),
        left: !!other.left,
        handCount: room.mode === "deck" ? (other.hand?.length ?? 0) : 0,
        diceCount: room.mode === "dice" && active(other) ? 5 : 0,
        shotsFired: other.shotsFired ?? 0,
        poisonDrunk: other.poisonDrunk ?? 0,
        safeThisRound: !!other.safeThisRound,
        lastActionText: other.lastActionText || undefined,
        lookYaw: Number.isFinite(other.lookYaw) ? other.lookYaw : 0,
        lookPitch: Number.isFinite(other.lookPitch) ? other.lookPitch : -4,
        stats: finished ? (other.stats ?? {}) : undefined
      };
    }),
    me: {
      id: p.id,
      char: p.char ?? "dog",
      alive: active(p),
      hand: room.mode === "deck" && active(p) ? (p.hand ?? []).map(c => ({ id: c.id, rank: c.rank })) : [],
      dice: room.mode === "dice" && active(p) ? [...(p.dice ?? [])] : [],
      shotsFired: p.shotsFired ?? 0,
      poisonDrunk: p.poisonDrunk ?? 0,
      safeThisRound: !!p.safeThisRound,
      canAct: room.phase === "turn" && active(p) && room.turnId === p.id,
      canChallenge: room.phase === "turn" && active(p) && room.turnId === p.id &&
        (room.mode === "deck" ? !!room.lastPlay : !!room.currentBid),
      canSpotOn: room.phase === "turn" && active(p) && room.turnId === p.id &&
        room.mode === "dice" && room.variant === "traditional" && !!room.currentBid,
      canPenaltyAct: room.phase === "penalty" && room.penaltyStage === "aim" &&
        active(p) && room.penaltyTargetId === p.id,
      won: finished ? room.winnerId === p.id : undefined
    }
  };
}

export function playerRoomView(room, p, now) {
  normalizeRoom(room);
  return view(room, p, now);
}

export function createRoom(code, owner, nickname, now, salt, proof, options) {
  const cfg = sanitizeConfig(options);
  const host = member(owner, nickname, options?.char);
  const record = {
    meta: { owner, salt, game: "liars" },
    presence: { lastSeen: now },
    core: {
      game: "liars",
      code,
      host: owner,
      proof,
      mode: cfg.mode,
      variant: cfg.variant,
      turnSeconds: cfg.turnSeconds,
      players: [host],
      phase: "lobby",
      round: 0,
      pileCount: 0,
      forcedLiar: false,
      penaltyQueue: [],
      events: [],
      messages: []
    },
    private: {}
  };
  publish(record, now);
  return serializable(record);
}

function normalizeRoom(room) {
  const cfg = sanitizeConfig({ mode: room.mode, variant: room.variant, turnSeconds: room.turnSeconds });
  room.game = "liars";
  room.mode = cfg.mode;
  room.variant = cfg.variant;
  room.turnSeconds = cfg.turnSeconds;
  room.players ??= [];
  for (const p of room.players) {
    p.hand ??= [];
    p.dice ??= [];
    p.shotsFired ??= 0;
    p.poisonDrunk ??= 0;
    p.stats ??= { plays: 0, liesCaught: 0, truthCalls: 0, pullsSurvived: 0 };
  }
  room.events ??= [];
  room.messages ??= [];
  room.penaltyQueue ??= [];
  room.pileCount ??= 0;
  room.deadline ??= null;
  room.winner ??= null;
}

function publish(record, now) {
  const room = record.core;
  normalizeRoom(room);
  const revision = (record.public?.revision ?? 0) + 1;
  for (const p of room.players.filter(present)) {
    const { me, players, ...shared } = view(room, p, now);
    record.private[p.id] ??= {};
    record.private[p.id].view = { ...me, revision };
    if (p.id === room.host) {
      record.public = { ...shared, revision, players };
    }
  }
}

export function nextRoom(record, now) {
  if (!record?.meta || !record.presence || record.presence.lastSeen + absentTime <= now) return null;
  const room = record.core;
  normalizeRoom(room);
  record.private ??= {};
  let changed = advance(room, now);
  let processed = false;

  for (const [uid, command] of Object.entries(record.commands ?? {})) {
    const receipt = { id: command.id, ok: true };
    const p = room.players.find(person => person.id === uid && present(person));
    try {
      if (command.sent < now - actionTime) fail("Yêu cầu đã hết hạn. Hãy thử lại.");
      if (command.action === "join") {
        if (room.blocked?.[uid]) fail("Bạn đã bị admin mời ra khỏi phòng.");
        if (command.proof !== room.proof) fail("Sai mật khẩu phòng.");
        if (!p) {
          if (room.phase !== "lobby") fail("Ván đã bắt đầu.");
          if (room.players.filter(present).length >= MAX_PLAYERS) fail("Phòng đã đầy (tối đa 4 người).");
          const guest = member(uid, command.name, freeCharacter(room));
          if (room.players.some(other => present(other) && other.name.toLowerCase() === guest.name.toLowerCase())) {
            fail("Biệt danh này đã có người dùng.");
          }
          room.players.push(guest);
        }
      } else {
        if (!p) fail("Phiên chơi đã kết thúc. Hãy vào lại bằng mã phòng.");
        if (command.action === "leave" && p.id === room.host) return null;
        if (command.action === "kick") {
          if (uid !== room.host) fail("Chỉ admin có thể kick người chơi.");
          const target = room.players.find(other => other.id === command.target && other.id !== uid && present(other));
          if (!target) fail("Người chơi đã rời phòng.");
          modify(room, target, { action: "leave" }, now);
          room.blocked ??= {};
          room.blocked[target.id] = true;
          record.private[target.id] = { kicked: true };
        } else {
          modify(room, p, command, now);
        }
        if (command.action === "leave") delete record.private[uid];
        advance(room, now);
      }
      changed = true;
    } catch (error) {
      if (!error.status) throw error;
      receipt.ok = false;
      receipt.error = error.message;
    }
    record.private[uid] ??= {};
    record.private[uid].receipt = receipt;
    processed = true;
  }

  if (!changed && !processed) return undefined;
  delete record.commands;
  if (changed) publish(record, now);
  return serializable(record);
}
