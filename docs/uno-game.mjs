export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const absentTime = 60 * 60 * 1000;
const actionTime = 25_000;
const DEAL_DURATION = 2_000;
const START_COLOR_DURATION = 20_000;
const DRAWN_DECISION_DURATION = 16_000;
const CHALLENGE_DURATION = 18_000;
const CHALLENGE_RESULT_DURATION = 4_000;
const ROUND_END_DURATION = 10_000;

export const COLORS = ["R", "Y", "G", "B"];
export const COLOR_META = {
  R: { code: "R", name: "Đỏ", hex: "#e11d48", soft: "#fda4af" },
  Y: { code: "Y", name: "Vàng", hex: "#eab308", soft: "#fde047" },
  G: { code: "G", name: "Xanh lá", hex: "#16a34a", soft: "#86efac" },
  B: { code: "B", name: "Xanh dương", hex: "#2563eb", soft: "#93c5fd" }
};

export const TARGET_SCORES = [500, 200, 0];
const VALID_TARGETS = new Set(TARGET_SCORES);
const VALID_TURNS = new Set([20, 30, 45]);

export const AVATARS = [
  { id: "0", name: "Sói Đỏ", accent: "#e11d48", symbol: "wolf" },
  { id: "1", name: "Mèo Vàng", accent: "#eab308", symbol: "cat" },
  { id: "2", name: "Cú Xanh", accent: "#16a34a", symbol: "owl" },
  { id: "3", name: "Cá Mập", accent: "#2563eb", symbol: "shark" },
  { id: "4", name: "Cáo Tím", accent: "#9333ea", symbol: "fox" },
  { id: "5", name: "Hổ Cam", accent: "#ea580c", symbol: "tiger" },
  { id: "6", name: "Gấu Băng", accent: "#0891b2", symbol: "bear" },
  { id: "7", name: "Quạ Đen", accent: "#475569", symbol: "raven" },
  { id: "8", name: "Thỏ Ngọc", accent: "#db2777", symbol: "rabbit" },
  { id: "9", name: "Rồng Lục", accent: "#059669", symbol: "dragon" }
];
const VALID_AVATARS = new Set(AVATARS.map(a => a.id));

const VALUE_LABELS = {
  skip: "Cấm Lượt",
  reverse: "Đổi Chiều",
  draw2: "Rút +2",
  wild: "Đổi Màu",
  wild4: "Đổi Màu +4"
};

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

function serializable(record) {
  return JSON.parse(JSON.stringify(record));
}

function logEvent(room, text) {
  room.events = [...(room.events ?? []).slice(-15), text];
}

function emitFx(room, kind, actorId = null, color = null, value = null, extra = {}) {
  const seq = (room.eventSeq ?? 0) + 1;
  room.eventSeq = seq;
  room.lastEventType = { seq, kind, actorId, color, value, ...extra };
}

function cardLabel(card) {
  if (!card) return "";
  if (card.color === "W") return VALUE_LABELS[card.value] ?? card.value;
  const colorName = COLOR_META[card.color]?.name ?? card.color;
  const valName = VALUE_LABELS[card.value] ?? card.value;
  return `${valName} ${colorName}`;
}

function sanitizeConfig(options = {}) {
  const rawTarget = Number(options?.targetScore);
  const targetScore = VALID_TARGETS.has(rawTarget) ? rawTarget : 500;
  const rawTurn = Number(options?.turnSeconds);
  const turnSeconds = VALID_TURNS.has(rawTurn) ? rawTurn : 30;
  return { targetScore, turnSeconds };
}

function freeAvatar(room) {
  const used = new Set(room.players.filter(present).map(p => p.avatar));
  return AVATARS.find(a => !used.has(a.id))?.id ?? AVATARS[room.players.length % AVATARS.length].id;
}

function member(uid, nickname, avatarId) {
  const name = clean(nickname, 22);
  if (!name) fail("Hãy nhập biệt danh.");
  return {
    id: uid,
    name,
    avatar: VALID_AVATARS.has(String(avatarId)) ? String(avatarId) : "0",
    score: 0,
    roundWins: 0,
    hand: [],
    unoSafe: false,
    unoVulnerable: false,
    lastActionText: "",
    stats: { plays: 0, draws: 0, unoCatches: 0, challengesWon: 0 }
  };
}

export function buildDeck() {
  const cards = [];
  let seq = 0;
  for (const color of COLORS) {
    cards.push({ id: "c" + seq++, color, value: "0" });
    for (let n = 1; n <= 9; n++) {
      const val = String(n);
      cards.push({ id: "c" + seq++, color, value: val });
      cards.push({ id: "c" + seq++, color, value: val });
    }
    for (const action of ["skip", "reverse", "draw2"]) {
      cards.push({ id: "c" + seq++, color, value: action });
      cards.push({ id: "c" + seq++, color, value: action });
    }
  }
  for (let i = 0; i < 4; i++) {
    cards.push({ id: "c" + seq++, color: "W", value: "wild" });
  }
  for (let i = 0; i < 4; i++) {
    cards.push({ id: "c" + seq++, color: "W", value: "wild4" });
  }
  return cards;
}

export function cardPoints(card) {
  if (!card) return 0;
  if (card.color === "W") return 50;
  if (card.value === "skip" || card.value === "reverse" || card.value === "draw2") return 20;
  const num = Number(card.value);
  return Number.isFinite(num) ? num : 0;
}

export function hasColorCard(hand, color) {
  if (!color || !COLORS.includes(color)) return false;
  return (hand ?? []).some(c => c.color === color);
}

export function isCardPlayable(card, topCard, activeColor) {
  if (!card) return false;
  if (card.color === "W") return true;
  if (activeColor && card.color === activeColor) return true;
  if (topCard && card.value === topCard.value) return true;
  return false;
}

function topDiscard(room) {
  const pile = room.discardPile ?? [];
  return pile.length ? pile[pile.length - 1] : null;
}

function nextActive(room, fromId, step = 1) {
  const players = room.players;
  if (!players.length) return null;
  const startIdx = Math.max(0, players.findIndex(p => p.id === fromId));
  const dir = step >= 0 ? 1 : -1;
  for (let offset = 1; offset <= players.length; offset++) {
    const idx = (startIdx + dir * offset + players.length * 4) % players.length;
    const candidate = players[idx];
    if (present(candidate)) return candidate;
  }
  return null;
}

function drawCards(room, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if ((room.drawPile?.length ?? 0) === 0 && (room.discardPile?.length ?? 0) > 1) {
      const top = room.discardPile.pop();
      const recycled = shuffle(room.discardPile);
      room.discardPile = [top];
      room.drawPile = recycled;
      logEvent(room, "Xào lại chồng bài bỏ để rút tiếp.");
    }
    if (!room.drawPile?.length) break;
    drawn.push(room.drawPile.pop());
  }
  return drawn;
}

function clearUnoVulnerability(room, exceptId = null) {
  for (const pl of room.players) {
    if (pl.id !== exceptId) pl.unoVulnerable = false;
  }
}

function startTurn(room, playerId, now, stage = "play", drawnCardId = null) {
  room.phase = "turn";
  room.turnId = playerId;
  room.turnStage = stage;
  if (drawnCardId) room.drawnCardId = drawnCardId;
  else delete room.drawnCardId;
  room.phaseStartedAt = now;
  const duration = stage === "drawn"
    ? Math.max(15_000, Math.min(room.turnSeconds * 1000, DRAWN_DECISION_DURATION))
    : room.turnSeconds * 1000;
  room.deadline = now + duration;
}

function startRound(room, now) {
  const activePlayers = room.players.filter(present);
  if (activePlayers.length < MIN_PLAYERS) {
    finishGame(room, activePlayers[0] ?? null, now);
    return;
  }

  room.round = (room.round ?? 0) + 1;
  room.phase = "deal";
  room.phaseStartedAt = now;
  room.deadline = now + DEAL_DURATION;
  room.direction = 1;
  room.turnStage = "play";
  delete room.drawnCardId;
  delete room.pendingChallenge;
  delete room.challengeResult;
  delete room.roundSummary;

  if (!room.dealerId || !activePlayers.some(p => p.id === room.dealerId)) {
    room.dealerId = activePlayers[randomIndex(activePlayers.length)].id;
  } else {
    room.dealerId = nextActive(room, room.dealerId, 1)?.id ?? activePlayers[0].id;
  }
  const firstPlayer = nextActive(room, room.dealerId, 1) ?? activePlayers[0];
  room.turnId = firstPlayer.id;

  let deck = shuffle(buildDeck());
  for (const p of room.players) {
    p.unoSafe = false;
    p.unoVulnerable = false;
    p.lastActionText = "";
    p.hand = present(p) ? deck.splice(0, 7) : [];
  }

  // Flip first discard card; Wild Draw Four must be returned and reshuffled
  let opening = deck.pop();
  while (opening && opening.value === "wild4" && deck.length > 0) {
    deck.unshift(opening);
    deck = shuffle(deck);
    opening = deck.pop();
  }

  room.drawPile = deck;
  room.discardPile = opening ? [opening] : [];
  room.openingCard = opening ? { ...opening } : null;
  room.activeColor = opening && opening.color !== "W" ? opening.color : null;

  emitFx(room, "deal", firstPlayer.id, room.activeColor, opening?.value ?? null);
  logEvent(room, `Ván ${room.round}: Chia 7 lá. Lá mở đầu là ${cardLabel(opening)}.`);
}

function applyOpeningCard(room, now) {
  const activePlayers = room.players.filter(present);
  if (activePlayers.length < MIN_PLAYERS) {
    finishGame(room, activePlayers[0] ?? null, now);
    return;
  }
  const top = topDiscard(room);
  const firstPlayer = room.players.find(p => p.id === room.turnId && present(p))
    ?? nextActive(room, room.dealerId, 1)
    ?? activePlayers[0];

  if (!top) {
    room.activeColor = "R";
    startTurn(room, firstPlayer.id, now);
    return;
  }

  if (top.value === "wild") {
    room.activeColor = null;
    room.phase = "choose_start_color";
    room.turnId = firstPlayer.id;
    room.phaseStartedAt = now;
    room.deadline = now + START_COLOR_DURATION;
    logEvent(room, `Lá mở đầu là Đổi Màu — ${firstPlayer.name} chọn màu khởi đầu!`);
    return;
  }

  room.activeColor = top.color;
  if (top.value === "skip") {
    firstPlayer.lastActionText = "Mất lượt đầu";
    const next = nextActive(room, firstPlayer.id, 1) ?? firstPlayer;
    logEvent(room, `Lá mở đầu Cấm Lượt: ${firstPlayer.name} mất lượt đầu!`);
    emitFx(room, "skip", firstPlayer.id, top.color, "skip", { targetId: firstPlayer.id });
    startTurn(room, next.id, now);
    return;
  }
  if (top.value === "reverse") {
    room.direction = -1;
    const starter = nextActive(room, firstPlayer.id, -1) ?? firstPlayer;
    logEvent(room, `Lá mở đầu Đổi Chiều: Chiều đánh đảo ngược, ${starter.name} đi trước!`);
    emitFx(room, "reverse", starter.id, top.color, "reverse");
    startTurn(room, starter.id, now);
    return;
  }
  if (top.value === "draw2") {
    const cards = drawCards(room, 2);
    firstPlayer.hand.push(...cards);
    firstPlayer.lastActionText = "Rút +2";
    const next = nextActive(room, firstPlayer.id, 1) ?? firstPlayer;
    logEvent(room, `Lá mở đầu Rút +2: ${firstPlayer.name} rút 2 lá và mất lượt!`);
    emitFx(room, "draw2", firstPlayer.id, top.color, "draw2", { targetId: firstPlayer.id, count: 2 });
    startTurn(room, next.id, now);
    return;
  }

  startTurn(room, firstPlayer.id, now);
}

function finishGame(room, winner, now) {
  room.phase = "finished";
  room.deadline = null;
  room.phaseStartedAt = now;
  delete room.turnId;
  delete room.drawnCardId;
  delete room.pendingChallenge;
  delete room.challengeResult;
  const champ = winner ?? room.players.filter(present).sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0] ?? null;
  room.winner = champ ? champ.name : "Hòa";
  room.winnerId = champ ? champ.id : null;
  emitFx(room, "victory", champ?.id ?? null, room.activeColor, null);
  if (champ) logEvent(room, `${champ.name} vô địch trận đấu với ${champ.score ?? 0} điểm!`);
}

function finishRound(room, winner, now) {
  const activePlayers = room.players.filter(present);
  let roundPoints = 0;
  const breakdown = activePlayers.map(pl => {
    const pts = pl.id === winner.id ? 0 : (pl.hand ?? []).reduce((sum, c) => sum + cardPoints(c), 0);
    roundPoints += pts;
    return {
      id: pl.id,
      name: pl.name,
      avatar: pl.avatar,
      hand: (pl.hand ?? []).map(c => ({ id: c.id, color: c.color, value: c.value })),
      handPoints: pts,
      totalScore: pl.id === winner.id ? (pl.score ?? 0) + 0 : (pl.score ?? 0)
    };
  });

  winner.score = (winner.score ?? 0) + roundPoints;
  winner.roundWins = (winner.roundWins ?? 0) + 1;
  for (const row of breakdown) {
    if (row.id === winner.id) row.totalScore = winner.score;
  }
  breakdown.sort((a, b) => b.totalScore - a.totalScore);

  room.roundSummary = {
    round: room.round,
    winnerId: winner.id,
    winnerName: winner.name,
    pointsGained: roundPoints,
    targetScore: room.targetScore,
    breakdown
  };

  logEvent(room, `${winner.name} hết bài và thắng Ván ${room.round} (+${roundPoints} điểm)!`);

  if (room.targetScore === 0 || winner.score >= room.targetScore) {
    finishGame(room, winner, now);
    return;
  }

  room.phase = "round_end";
  room.phaseStartedAt = now;
  room.deadline = now + ROUND_END_DURATION;
  delete room.turnId;
  delete room.drawnCardId;
  delete room.pendingChallenge;
  delete room.challengeResult;
  emitFx(room, "round_win", winner.id, room.activeColor, null);
}

function begin(room, now) {
  room.players = room.players.filter(present);
  room.round = 0;
  room.events = [];
  room.messages = [];
  delete room.winner;
  delete room.winnerId;
  delete room.dealerId;
  delete room.lastEventType;
  room.eventSeq = 0;
  for (const p of room.players) {
    p.score = 0;
    p.roundWins = 0;
    p.hand = [];
    p.unoSafe = false;
    p.unoVulnerable = false;
    p.lastActionText = "";
    p.stats = { plays: 0, draws: 0, unoCatches: 0, challengesWon: 0 };
  }
  startRound(room, now);
}

function handleChooseStartColor(room, p, chosenColor, now) {
  if (room.phase !== "choose_start_color" || !present(p) || p.id !== room.turnId) {
    fail("Không thể chọn màu lúc này.");
  }
  if (!COLORS.includes(chosenColor)) fail("Màu không hợp lệ.");
  room.activeColor = chosenColor;
  p.lastActionText = `Chọn ${COLOR_META[chosenColor].name}`;
  logEvent(room, `${p.name} chọn màu khởi đầu là ${COLOR_META[chosenColor].name}.`);
  emitFx(room, "wild", p.id, chosenColor, "wild");
  startTurn(room, p.id, now);
}

function handlePlay(room, p, cardId, chosenColor, declaredUno, now) {
  if (room.phase !== "turn" || !present(p) || p.id !== room.turnId) {
    fail("Chưa đến lượt của bạn.");
  }
  if (room.turnStage === "drawn" && cardId !== room.drawnCardId) {
    fail("Sau khi rút, bạn chỉ được đánh lá vừa rút hoặc Qua lượt.");
  }
  const idx = (p.hand ?? []).findIndex(c => c.id === cardId);
  if (idx === -1) fail("Lá bài không có trên tay bạn.");
  const card = p.hand[idx];
  const top = topDiscard(room);
  if (!isCardPlayable(card, top, room.activeColor)) {
    fail("Lá bài không khớp màu hoặc số/ký hiệu với bài trên bàn.");
  }
  if (card.color === "W" && !COLORS.includes(chosenColor)) {
    fail("Hãy chọn màu mới cho lá Đổi Màu.");
  }

  // Next player took a turn action -> close prior UNO catch windows
  clearUnoVulnerability(room, p.id);

  const prevColor = room.activeColor;
  const hadMatchingColor = hasColorCard(p.hand, prevColor);
  const offenderHandSnapshot = p.hand.filter(c => c.id !== card.id).map(c => ({ id: c.id, color: c.color, value: c.value }));

  p.hand.splice(idx, 1);
  p.stats.plays = (p.stats.plays ?? 0) + 1;
  room.discardPile.push(card);
  room.turnStage = "play";
  delete room.drawnCardId;

  p.unoSafe = false;
  p.unoVulnerable = false;
  if (p.hand.length === 1) {
    if (declaredUno) {
      p.unoSafe = true;
      p.unoVulnerable = false;
    } else {
      p.unoVulnerable = true;
    }
  }

  const nextColor = card.color === "W" ? chosenColor : card.color;
  room.activeColor = nextColor;
  const colorLabel = COLOR_META[nextColor]?.name ?? "";

  if (p.hand.length === 0) {
    if (card.value === "draw2") {
      const victim = nextActive(room, p.id, room.direction);
      if (victim && victim.id !== p.id) victim.hand.push(...drawCards(room, 2));
      logEvent(room, `${p.name} đánh lá cuối Rút +2 (${victim?.name ?? ""} rút 2 lá)!`);
    } else if (card.value === "wild4") {
      const victim = nextActive(room, p.id, room.direction);
      if (victim && victim.id !== p.id) victim.hand.push(...drawCards(room, 4));
      logEvent(room, `${p.name} đánh lá cuối Đổi Màu +4 (${victim?.name ?? ""} rút 4 lá)!`);
    } else {
      logEvent(room, `${p.name} đánh ${cardLabel(card)} và về đích!`);
    }
    p.lastActionText = "HẾT BÀI!";
    finishRound(room, p, now);
    return;
  }

  const unoNote = p.unoSafe ? " · UNO!" : "";
  if (p.unoSafe) logEvent(room, `${p.name} hô UNO!`);

  const activePlayers = room.players.filter(present);

  if (card.value === "wild4") {
    const victim = nextActive(room, p.id, room.direction) ?? p;
    p.lastActionText = `Đổi ${colorLabel} +4${unoNote}`;
    logEvent(room, `${p.name} đánh Đổi Màu +4 → ${colorLabel}. ${victim.name} có quyền Thách đấu!`);
    emitFx(room, "challenge_start", p.id, nextColor, "wild4", {
      targetId: victim.id,
      card: { color: "W", value: "wild4" }
    });
    room.phase = "challenge";
    room.phaseStartedAt = now;
    room.deadline = now + CHALLENGE_DURATION;
    delete room.turnId;
    room.pendingChallenge = {
      offenderId: p.id,
      offenderName: p.name,
      victimId: victim.id,
      victimName: victim.name,
      prevColor,
      chosenColor: nextColor,
      wasIllegal: hadMatchingColor,
      offenderHand: offenderHandSnapshot
    };
    return;
  }

  if (card.value === "wild") {
    p.lastActionText = `Đổi màu ${colorLabel}${unoNote}`;
    logEvent(room, `${p.name} đánh Đổi Màu → ${colorLabel}.`);
    emitFx(room, "wild", p.id, nextColor, "wild", { card: { color: "W", value: "wild" } });
    const next = nextActive(room, p.id, room.direction) ?? p;
    startTurn(room, next.id, now);
    return;
  }

  if (card.value === "skip") {
    const skipped = nextActive(room, p.id, room.direction) ?? p;
    const next = nextActive(room, skipped.id, room.direction) ?? p;
    p.lastActionText = `Cấm lượt${unoNote}`;
    skipped.lastActionText = "Bị cấm lượt";
    logEvent(room, `${p.name} đánh Cấm Lượt ${colorLabel} — ${skipped.name} mất lượt!`);
    emitFx(room, "skip", p.id, nextColor, "skip", {
      targetId: skipped.id,
      card: { color: card.color, value: card.value }
    });
    startTurn(room, next.id, now);
    return;
  }

  if (card.value === "reverse") {
    room.direction = room.direction === 1 ? -1 : 1;
    p.lastActionText = `Đổi chiều${unoNote}`;
    emitFx(room, "reverse", p.id, nextColor, "reverse", {
      card: { color: card.color, value: card.value }
    });
    if (activePlayers.length === 2) {
      logEvent(room, `${p.name} đánh Đổi Chiều ${colorLabel} (2 người → đánh tiếp lượt!).`);
      startTurn(room, p.id, now);
    } else {
      const next = nextActive(room, p.id, room.direction) ?? p;
      logEvent(room, `${p.name} đánh Đổi Chiều ${colorLabel}!`);
      startTurn(room, next.id, now);
    }
    return;
  }

  if (card.value === "draw2") {
    const victim = nextActive(room, p.id, room.direction) ?? p;
    const drawn = drawCards(room, 2);
    victim.hand.push(...drawn);
    victim.unoSafe = false;
    victim.unoVulnerable = false;
    victim.lastActionText = "Rút +2";
    p.lastActionText = `Đánh +2${unoNote}`;
    const next = nextActive(room, victim.id, room.direction) ?? p;
    logEvent(room, `${p.name} đánh Rút +2 ${colorLabel} — ${victim.name} rút 2 lá và mất lượt!`);
    emitFx(room, "draw2", p.id, nextColor, "draw2", {
      targetId: victim.id,
      count: 2,
      card: { color: card.color, value: card.value }
    });
    startTurn(room, next.id, now);
    return;
  }

  p.lastActionText = `Đánh ${cardLabel(card)}${unoNote}`;
  logEvent(room, `${p.name} đánh ${cardLabel(card)}.`);
  emitFx(room, p.unoSafe ? "uno" : "play", p.id, nextColor, card.value, {
    card: { color: card.color, value: card.value }
  });
  const next = nextActive(room, p.id, room.direction) ?? p;
  startTurn(room, next.id, now);
}

function handleDraw(room, p, now) {
  if (room.phase !== "turn" || !present(p) || p.id !== room.turnId) {
    fail("Chưa đến lượt của bạn.");
  }
  if (room.turnStage === "drawn") fail("Bạn đã rút 1 lá trong lượt này rồi.");

  clearUnoVulnerability(room, null);
  const cards = drawCards(room, 1);
  p.stats.draws = (p.stats.draws ?? 0) + 1;
  p.unoSafe = false;
  p.unoVulnerable = false;

  if (!cards.length) {
    p.lastActionText = "Hết bài rút";
    logEvent(room, `Không còn bài để rút — ${p.name} qua lượt.`);
    const next = nextActive(room, p.id, room.direction) ?? p;
    startTurn(room, next.id, now);
    return;
  }

  const drawnCard = cards[0];
  p.hand.push(drawnCard);
  const top = topDiscard(room);
  emitFx(room, "draw", p.id, null, null, { targetId: p.id, count: 1 });

  if (isCardPlayable(drawnCard, top, room.activeColor)) {
    p.lastActionText = "Rút được bài hợp lệ";
    logEvent(room, `${p.name} rút 1 lá và đang cân nhắc đánh ngay.`);
    startTurn(room, p.id, now, "drawn", drawnCard.id);
  } else {
    p.lastActionText = "Rút 1 lá";
    logEvent(room, `${p.name} rút 1 lá và qua lượt.`);
    const next = nextActive(room, p.id, room.direction) ?? p;
    startTurn(room, next.id, now);
  }
}

function handlePass(room, p, now) {
  if (room.phase !== "turn" || !present(p) || p.id !== room.turnId) {
    fail("Chưa đến lượt của bạn.");
  }
  if (room.turnStage !== "drawn") fail("Bạn chỉ có thể qua lượt sau khi đã rút bài.");
  p.lastActionText = "Giữ bài · Qua lượt";
  logEvent(room, `${p.name} giữ lá vừa rút và qua lượt.`);
  const next = nextActive(room, p.id, room.direction) ?? p;
  startTurn(room, next.id, now);
}

function handleChallengeDecision(room, p, decision, now) {
  const pending = room.pendingChallenge;
  if (room.phase !== "challenge" || !pending || p.id !== pending.victimId) {
    fail("Không phải lượt quyết định thách đấu của bạn.");
  }
  clearUnoVulnerability(room, null);

  const victim = room.players.find(x => x.id === pending.victimId && present(x)) ?? p;
  const offender = room.players.find(x => x.id === pending.offenderId && present(x));

  if (decision === "accept") {
    victim.hand.push(...drawCards(room, 4));
    victim.unoSafe = false;
    victim.unoVulnerable = false;
    victim.lastActionText = "Nhận +4";
    logEvent(room, `${victim.name} chấp nhận rút 4 lá và mất lượt.`);
    emitFx(room, "draw4", victim.id, pending.chosenColor, "wild4", { targetId: victim.id, count: 4 });
    delete room.pendingChallenge;
    const next = nextActive(room, victim.id, room.direction) ?? victim;
    startTurn(room, next.id, now);
    return;
  }

  let nextTurnId;
  if (pending.wasIllegal) {
    if (offender) {
      offender.hand.push(...drawCards(room, 4));
      offender.unoSafe = false;
      offender.unoVulnerable = false;
      offender.lastActionText = "Bị phạt +4!";
    }
    victim.stats.challengesWon = (victim.stats.challengesWon ?? 0) + 1;
    victim.lastActionText = "Thách đấu thắng!";
    nextTurnId = victim.id;
    logEvent(room, `THÁCH ĐẤU THÀNH CÔNG! ${pending.offenderName} đánh láo +4 và phải rút 4 lá!`);
    emitFx(room, "challenge_guilty", offender?.id ?? pending.offenderId, pending.prevColor, "wild4", {
      targetId: offender?.id ?? pending.offenderId,
      count: 4
    });
  } else {
    victim.hand.push(...drawCards(room, 6));
    victim.unoSafe = false;
    victim.unoVulnerable = false;
    victim.lastActionText = "Thách thua (+6)!";
    nextTurnId = (nextActive(room, victim.id, room.direction) ?? victim).id;
    logEvent(room, `THÁCH ĐẤU THẤT BẠI! ${pending.offenderName} đánh hợp lệ — ${victim.name} rút 6 lá và mất lượt!`);
    emitFx(room, "challenge_innocent", victim.id, pending.chosenColor, "wild4", {
      targetId: victim.id,
      count: 6
    });
  }

  room.challengeResult = {
    offenderId: pending.offenderId,
    offenderName: pending.offenderName,
    victimId: pending.victimId,
    victimName: pending.victimName,
    prevColor: pending.prevColor,
    chosenColor: pending.chosenColor,
    wasIllegal: pending.wasIllegal,
    offenderHand: pending.offenderHand ?? [],
    nextTurnId
  };
  delete room.pendingChallenge;
  room.phase = "challenge_result";
  room.phaseStartedAt = now;
  room.deadline = now + CHALLENGE_RESULT_DURATION;
}

function handleUnoCall(room, p) {
  if (!["turn", "challenge"].includes(room.phase) || !present(p)) {
    fail("Không thể hô UNO lúc này.");
  }
  if ((p.hand?.length ?? 0) !== 1) fail("Chỉ hô UNO khi bạn còn đúng 1 lá bài.");
  if (p.unoSafe) fail("Bạn đã hô UNO rồi.");
  if (!p.unoVulnerable) fail("Đã hết thời gian hô UNO cho lượt này.");
  p.unoVulnerable = false;
  p.unoSafe = true;
  p.lastActionText = "UNO!";
  logEvent(room, `${p.name} hô UNO!`);
  emitFx(room, "uno", p.id, room.activeColor, null);
}

function handleCatchUno(room, p, targetUid = "") {
  if (!["turn", "challenge"].includes(room.phase) || !present(p)) {
    fail("Không thể bắt UNO lúc này.");
  }
  const target = targetUid
    ? room.players.find(x => x.id === targetUid && present(x))
    : room.players.find(x => x.id !== p.id && present(x) && x.unoVulnerable);

  if (!target || target.id === p.id) fail("Không có ai quên hô UNO để bắt.");
  if (!target.unoVulnerable || (target.hand?.length ?? 0) !== 1) {
    fail(`${target.name} không ở trạng thái quên hô UNO.`);
  }

  target.hand.push(...drawCards(room, 2));
  target.unoVulnerable = false;
  target.unoSafe = false;
  target.lastActionText = "Bị bắt +2!";
  p.stats.unoCatches = (p.stats.unoCatches ?? 0) + 1;
  p.lastActionText = "Bắt UNO!";
  logEvent(room, `${p.name} bắt quả tang ${target.name} quên hô UNO! (+2 lá)`);
  emitFx(room, "catch_uno", target.id, null, null, { targetId: target.id, count: 2 });
}

function handleTurnTimeout(room, now) {
  if (room.phase === "choose_start_color") {
    const actor = room.players.find(p => p.id === room.turnId && present(p)) ?? room.players.find(present);
    if (!actor) {
      finishGame(room, null, now);
      return;
    }
    const counts = { R: 0, Y: 0, G: 0, B: 0 };
    for (const c of actor.hand ?? []) {
      if (counts[c.color] !== undefined) counts[c.color]++;
    }
    const bestColor = COLORS.slice().sort((a, b) => counts[b] - counts[a])[0] ?? "R";
    handleChooseStartColor(room, actor, bestColor, now);
    return;
  }

  if (room.phase === "turn") {
    const actor = room.players.find(p => p.id === room.turnId && present(p));
    if (!actor) {
      const fallback = room.players.find(present);
      if (!fallback) finishGame(room, null, now);
      else startTurn(room, fallback.id, now);
      return;
    }
    if (room.turnStage === "drawn") {
      handlePass(room, actor, now);
      return;
    }
    clearUnoVulnerability(room, null);
    const cards = drawCards(room, 1);
    actor.hand.push(...cards);
    actor.stats.draws = (actor.stats.draws ?? 0) + 1;
    actor.unoSafe = false;
    actor.unoVulnerable = false;
    actor.lastActionText = "Hết giờ · Rút 1";
    logEvent(room, `${actor.name} hết giờ — tự rút 1 lá và qua lượt.`);
    emitFx(room, "draw", actor.id, null, null, { targetId: actor.id, count: 1 });
    const next = nextActive(room, actor.id, room.direction) ?? actor;
    startTurn(room, next.id, now);
    return;
  }

  if (room.phase === "challenge") {
    const pending = room.pendingChallenge;
    const victim = room.players.find(p => p.id === pending?.victimId && present(p));
    if (victim) {
      handleChallengeDecision(room, victim, "accept", now);
    } else {
      delete room.pendingChallenge;
      const next = room.players.find(present);
      if (!next) finishGame(room, null, now);
      else startTurn(room, next.id, now);
    }
  }
}

function advance(room, now) {
  if (!room.deadline || now < room.deadline) return false;

  if (room.phase === "deal") {
    applyOpeningCard(room, now);
    return true;
  }
  if (room.phase === "choose_start_color" || room.phase === "turn" || room.phase === "challenge") {
    handleTurnTimeout(room, now);
    return true;
  }
  if (room.phase === "challenge_result") {
    const nextId = room.challengeResult?.nextTurnId;
    const next = room.players.find(p => p.id === nextId && present(p)) ?? room.players.find(present);
    delete room.challengeResult;
    if (!next || room.players.filter(present).length < MIN_PLAYERS) {
      finishGame(room, next ?? null, now);
    } else {
      startTurn(room, next.id, now);
    }
    return true;
  }
  if (room.phase === "round_end") {
    startRound(room, now);
    return true;
  }
  return false;
}

function handleVoteAction(room, p, input, now) {
  const target = String(input.target ?? "");
  const isHost = room.host === p.id;

  if (room.phase === "lobby") {
    if (input.round == null || input.round < 1) fail("Yêu cầu không hợp lệ.");
    if (target.startsWith("cfg_")) {
      if (!isHost) fail("Chỉ chủ phòng được đổi cài đặt.");
      if (target.startsWith("cfg_target_")) {
        const score = Number(target.slice("cfg_target_".length));
        if (!VALID_TARGETS.has(score)) fail("Mốc điểm không hợp lệ.");
        room.targetScore = score;
        return;
      }
      if (target.startsWith("cfg_turn_")) {
        const sec = Number(target.slice("cfg_turn_".length));
        if (!VALID_TURNS.has(sec)) fail("Thời gian lượt không hợp lệ.");
        room.turnSeconds = sec;
        return;
      }
      fail("Cấu hình không hợp lệ.");
    }
    if (target.startsWith("avatar_")) {
      const avatarId = target.slice("avatar_".length);
      if (!VALID_AVATARS.has(avatarId)) fail("Nhân vật không hợp lệ.");
      const taken = room.players.some(other => present(other) && other.id !== p.id && other.avatar === avatarId);
      if (taken) fail("Nhân vật này đã có người chọn.");
      p.avatar = avatarId;
      return;
    }
    fail("Thao tác sảnh không hợp lệ.");
  }

  if (input.round !== room.round) fail("Ván đấu đã chuyển sang ván mới.");

  // Out-of-turn UNO calls & Catches
  if (target === "uno") {
    handleUnoCall(room, p);
    return;
  }
  if (target === "catch" || target.startsWith("catch_")) {
    const uid = target === "catch" ? "" : target.slice("catch_".length);
    handleCatchUno(room, p, uid);
    return;
  }

  if (room.phase === "choose_start_color") {
    if (target.startsWith("color_")) {
      handleChooseStartColor(room, p, target.slice("color_".length), now);
      return;
    }
    fail("Hãy chọn màu khởi đầu (Đỏ / Vàng / Xanh lá / Xanh dương).");
  }

  if (room.phase === "turn") {
    if (target === "draw") {
      handleDraw(room, p, now);
      return;
    }
    if (target === "pass") {
      handlePass(room, p, now);
      return;
    }
    if (target.startsWith("play_")) {
      const parts = target.slice("play_".length).split("_").filter(Boolean);
      let declaredUno = false;
      let chosenColor = null;
      if (parts.length > 1 && parts[parts.length - 1] === "uno") {
        declaredUno = true;
        parts.pop();
      }
      if (parts.length > 1 && COLORS.includes(parts[parts.length - 1])) {
        chosenColor = parts.pop();
      }
      const cardId = parts.join("_");
      handlePlay(room, p, cardId, chosenColor, declaredUno, now);
      return;
    }
    fail("Thao tác lượt đánh không hợp lệ.");
  }

  if (room.phase === "challenge") {
    if (target === "accept_wd4") {
      handleChallengeDecision(room, p, "accept", now);
      return;
    }
    if (target === "challenge_wd4") {
      handleChallengeDecision(room, p, "challenge", now);
      return;
    }
    fail("Thao tác thách đấu không hợp lệ.");
  }

  if (room.phase === "round_end" && target === "next_round") {
    if (!isHost) fail("Chỉ chủ phòng được chuyển ván ngay.");
    startRound(room, now);
    return;
  }

  fail("Không thể thực hiện thao tác lúc này.");
}

function handlePlayerExitMidMatch(room, p, now) {
  if (["lobby", "finished"].includes(room.phase)) return;
  if (p.hand?.length) {
    room.drawPile = shuffle([...(room.drawPile ?? []), ...p.hand]);
    p.hand = [];
  }
  const activePlayers = room.players.filter(present);
  if (activePlayers.length < MIN_PLAYERS) {
    finishGame(room, activePlayers[0] ?? null, now);
    return;
  }
  if (room.phase === "choose_start_color" && room.turnId === p.id) {
    const next = nextActive(room, p.id, 1) ?? activePlayers[0];
    room.turnId = next.id;
    return;
  }
  if (room.phase === "turn" && room.turnId === p.id) {
    const next = nextActive(room, p.id, room.direction) ?? activePlayers[0];
    startTurn(room, next.id, now);
    return;
  }
  if (room.phase === "challenge" && room.pendingChallenge) {
    if (room.pendingChallenge.victimId === p.id) {
      const next = nextActive(room, p.id, room.direction) ?? activePlayers[0];
      delete room.pendingChallenge;
      startTurn(room, next.id, now);
    } else if (room.pendingChallenge.offenderId === p.id) {
      const victim = room.players.find(x => x.id === room.pendingChallenge.victimId && present(x)) ?? activePlayers[0];
      delete room.pendingChallenge;
      startTurn(room, victim.id, now);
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
      if (!isHost || room.phase !== "finished") fail("Chỉ chủ phòng có thể mở trận mới sau khi kết thúc.");
      room.players = room.players.filter(present).map(({ id, name, avatar, lastChat }) => ({
        id,
        name,
        avatar: VALID_AVATARS.has(avatar) ? avatar : "0",
        score: 0,
        roundWins: 0,
        hand: [],
        unoSafe: false,
        unoVulnerable: false,
        lastActionText: "",
        stats: { plays: 0, draws: 0, unoCatches: 0, challengesWon: 0 },
        lastChat
      }));
      Object.assign(room, {
        phase: "lobby",
        deadline: null,
        phaseStartedAt: now,
        round: 0,
        direction: 1,
        turnStage: "play",
        events: [],
        messages: [],
        drawPile: [],
        discardPile: [],
        eventSeq: 0
      });
      delete room.winner;
      delete room.winnerId;
      delete room.dealerId;
      delete room.activeColor;
      delete room.openingCard;
      delete room.turnId;
      delete room.drawnCardId;
      delete room.pendingChallenge;
      delete room.challengeResult;
      delete room.roundSummary;
      delete room.lastEventType;
      break;
    case "leave":
      if (room.phase !== "lobby" && room.phase !== "finished") {
        p.left = true;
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
    case "chat": {
      const message = clean(input.text, 180);
      if (!message) fail("Hãy nhập tin nhắn.");
      if ((p.lastChat ?? 0) + 700 > now) fail("Hãy chờ một chút rồi gửi tiếp.", 429);
      p.lastChat = now;
      room.messages = [...(room.messages ?? []).slice(-39), {
        id: crypto.randomUUID(),
        name: p.name,
        avatar: p.avatar,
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
  const top = topDiscard(room);
  const myHand = room.phase === "lobby" ? [] : (p.hand ?? []).map(c => ({ id: c.id, color: c.color, value: c.value }));
  const isMyTurn = room.phase === "turn" && present(p) && room.turnId === p.id;
  let playableIds = [];
  if (isMyTurn) {
    if (room.turnStage === "drawn") {
      const drawn = myHand.find(c => c.id === room.drawnCardId);
      if (drawn && isCardPlayable(drawn, top, room.activeColor)) playableIds = [drawn.id];
    } else {
      playableIds = myHand.filter(c => isCardPlayable(c, top, room.activeColor)).map(c => c.id);
    }
  }

  return {
    game: "uno",
    code: room.code,
    host: room.host,
    targetScore: room.targetScore,
    turnSeconds: room.turnSeconds,
    phase: room.phase,
    round: room.round,
    deadline: room.deadline,
    phaseStartedAt: room.phaseStartedAt,
    now,
    min: MIN_PLAYERS,
    max: MAX_PLAYERS,
    direction: room.direction ?? 1,
    activeColor: room.activeColor ?? null,
    topCard: top ? { id: top.id, color: top.color, value: top.value } : null,
    recentDiscard: (room.discardPile ?? []).slice(-3).map(c => ({ id: c.id, color: c.color, value: c.value })),
    drawCount: room.drawPile?.length ?? 0,
    turnId: room.turnId,
    turnStage: room.turnStage ?? "play",
    lastEventType: room.lastEventType ?? null,
    challenge: room.phase === "challenge" && room.pendingChallenge ? {
      offenderId: room.pendingChallenge.offenderId,
      offenderName: room.pendingChallenge.offenderName,
      victimId: room.pendingChallenge.victimId,
      victimName: room.pendingChallenge.victimName,
      prevColor: room.pendingChallenge.prevColor,
      chosenColor: room.pendingChallenge.chosenColor
    } : undefined,
    challengeResult: room.phase === "challenge_result" ? room.challengeResult : undefined,
    roundSummary: room.phase === "round_end" || finished ? room.roundSummary : undefined,
    winner: room.winner,
    winnerId: room.winnerId,
    events: room.events ?? [],
    messages: room.messages ?? [],
    players: room.players.filter(other => finished || room.phase !== "lobby" || present(other)).map(other => {
      const seatIndex = room.players.indexOf(other);
      return {
        id: other.id,
        name: other.name,
        avatar: other.avatar ?? "0",
        seatIndex,
        left: !!other.left,
        score: other.score ?? 0,
        roundWins: other.roundWins ?? 0,
        handCount: other.hand?.length ?? 0,
        unoSafe: !!other.unoSafe,
        unoVulnerable: !!other.unoVulnerable,
        lastActionText: other.lastActionText || undefined,
        stats: finished ? (other.stats ?? {}) : undefined
      };
    }),
    me: {
      id: p.id,
      avatar: p.avatar ?? "0",
      score: p.score ?? 0,
      hand: myHand,
      playableIds,
      drawnCardId: isMyTurn && room.turnStage === "drawn" ? room.drawnCardId : undefined,
      unoSafe: !!p.unoSafe,
      unoVulnerable: !!p.unoVulnerable,
      canAct: isMyTurn,
      canDraw: isMyTurn && room.turnStage === "play",
      canPass: isMyTurn && room.turnStage === "drawn",
      canCallUno: ["turn", "challenge"].includes(room.phase) && present(p) && myHand.length === 1 && !!p.unoVulnerable,
      canPreArmUno: isMyTurn && myHand.length === 2,
      canChooseStartColor: room.phase === "choose_start_color" && present(p) && room.turnId === p.id,
      canChallengeDecision: room.phase === "challenge" && present(p) && room.pendingChallenge?.victimId === p.id,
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
  const host = member(owner, nickname, options?.avatar ?? "0");
  const record = {
    meta: { owner, salt, game: "uno" },
    presence: { lastSeen: now },
    core: {
      game: "uno",
      code,
      host: owner,
      proof,
      targetScore: cfg.targetScore,
      turnSeconds: cfg.turnSeconds,
      players: [host],
      phase: "lobby",
      round: 0,
      direction: 1,
      turnStage: "play",
      drawPile: [],
      discardPile: [],
      events: [],
      messages: [],
      eventSeq: 0
    },
    private: {}
  };
  publish(record, now);
  return serializable(record);
}

function normalizeRoom(room) {
  const cfg = sanitizeConfig({ targetScore: room.targetScore, turnSeconds: room.turnSeconds });
  room.game = "uno";
  room.targetScore = cfg.targetScore;
  room.turnSeconds = cfg.turnSeconds;
  room.direction = room.direction === -1 ? -1 : 1;
  room.turnStage = room.turnStage === "drawn" ? "drawn" : "play";
  room.players ??= [];
  for (const p of room.players) {
    p.hand ??= [];
    p.score ??= 0;
    p.roundWins ??= 0;
    p.stats ??= { plays: 0, draws: 0, unoCatches: 0, challengesWon: 0 };
  }
  room.drawPile ??= [];
  room.discardPile ??= [];
  room.events ??= [];
  room.messages ??= [];
  room.deadline ??= null;
  room.winner ??= null;
  room.eventSeq ??= 0;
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
          if (room.players.filter(present).length >= MAX_PLAYERS) fail("Phòng đã đầy (tối đa 10 người).");
          const guest = member(uid, command.name, freeAvatar(room));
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
