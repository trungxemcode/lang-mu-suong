export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const absentTime = 60 * 60 * 1000;
const actionTime = 25_000;

export const TRACK_LEN = 52;
export const HOME_ENTRY_POS = 50;
export const HOME_POS = 56;

export const COLOR_ORDER = ["red", "green", "yellow", "blue"];

export const COLORS = {
  red: {
    id: "red",
    name: "Đỏ",
    hex: "#e11d48",
    light: "#fda4af",
    dark: "#9f1239",
    startIndex: 0
  },
  green: {
    id: "green",
    name: "Xanh Lá",
    hex: "#16a34a",
    light: "#86efac",
    dark: "#166534",
    startIndex: 13
  },
  yellow: {
    id: "yellow",
    name: "Vàng",
    hex: "#eab308",
    light: "#fde047",
    dark: "#a16207",
    startIndex: 26
  },
  blue: {
    id: "blue",
    name: "Xanh Dương",
    hex: "#0284c7",
    light: "#7dd3fc",
    dark: "#075985",
    startIndex: 39
  }
};

const VALID_COLORS = new Set(COLOR_ORDER);

// Vietnamese Cờ Cá Ngựa rules: no safe immunity on the 52-cell track; any horse on the path blocks jumping and is capturable on exact roll
export const SAFE_TRACK_INDICES = new Set();
export const STAR_TRACK_INDICES = new Set();

export const MODE_OPTIONS = ["classic", "quick"];
export const TURN_SECONDS_OPTIONS = [15, 25, 40];

const VALID_MODES = new Set(MODE_OPTIONS);
const VALID_TURNS = new Set(TURN_SECONDS_OPTIONS);

function randomIndex(count) {
  const limit = 4294967296 - (4294967296 % count);
  let value;
  do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value >= limit);
  return value % count;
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
function activeAlive(p) { return !p.left; }

function serializable(record) {
  return JSON.parse(JSON.stringify(record));
}

function sanitizeConfig(options = {}) {
  const mode = VALID_MODES.has(options?.mode) ? options.mode : "classic";
  const rawTurn = Number(options?.turnSeconds);
  const turnSeconds = VALID_TURNS.has(rawTurn) ? rawTurn : 25;
  return { mode, turnSeconds };
}

function initialTokens(mode) {
  return mode === "quick" ? [0, -1, -1, -1] : [-1, -1, -1, -1];
}

function defaultColorForJoin(room) {
  const used = new Set(room.players.filter(present).map(p => p.color));
  const presentCount = used.size;
  // For 2-player matches, place the 2nd player at the opposite corner if available
  if (presentCount === 1) {
    const first = [...used][0];
    const idx = COLOR_ORDER.indexOf(first);
    if (idx >= 0) {
      const opp = COLOR_ORDER[(idx + 2) % COLOR_ORDER.length];
      if (!used.has(opp)) return opp;
    }
  }
  return COLOR_ORDER.find(c => !used.has(c)) ?? COLOR_ORDER[room.players.length % COLOR_ORDER.length];
}

function member(uid, nickname, color, mode = "classic") {
  const name = clean(nickname, 22);
  if (!name) fail("Hãy nhập biệt danh.");
  const col = VALID_COLORS.has(color) ? color : "red";
  return {
    id: uid,
    name,
    color: col,
    tokens: initialTokens(mode),
    sixStreak: 0,
    lastActionText: "",
    stats: { rolls: 0, sixes: 0, captures: 0, captured: 0, homesReached: 0 }
  };
}

export function getGlobalTrackIndex(color, pos) {
  if (!VALID_COLORS.has(color) || !Number.isInteger(pos) || pos < 0 || pos > HOME_ENTRY_POS) {
    return -1;
  }
  return (COLORS[color].startIndex + pos) % TRACK_LEN;
}

export function calcPlayerProgress(player) {
  if (!player || !Array.isArray(player.tokens)) return 0;
  let total = 0;
  for (const pos of player.tokens) {
    if (Number.isInteger(pos) && pos >= 0) total += pos + 1;
  }
  return total;
}

export function inspectTokenMoves(room, player, die) {
  if (!player || !Number.isInteger(die) || die < 1 || die > 6) return [];
  const tokens = Array.isArray(player.tokens) ? player.tokens : [-1, -1, -1, -1];

  const trackOccupancy = new Map();
  for (const pl of room.players ?? []) {
    if (!activeAlive(pl)) continue;
    for (let ti = 0; ti < 4; ti++) {
      const pos = pl.tokens?.[ti];
      if (Number.isInteger(pos) && pos >= 0 && pos <= HOME_ENTRY_POS) {
        const gIdx = getGlobalTrackIndex(pl.color, pos);
        if (gIdx >= 0) {
          let list = trackOccupancy.get(gIdx);
          if (!list) {
            list = [];
            trackOccupancy.set(gIdx, list);
          }
          list.push({ playerId: pl.id, color: pl.color, tokenIdx: ti, pos });
        }
      }
    }
  }

  const ownHomeOccupied = new Set();
  for (let ti = 0; ti < 4; ti++) {
    const pos = tokens[ti];
    if (Number.isInteger(pos) && pos > HOME_ENTRY_POS && pos < HOME_POS) {
      ownHomeOccupied.add(pos);
    }
  }

  const results = [];
  for (let tokenIdx = 0; tokenIdx < 4; tokenIdx++) {
    const fromPos = Number.isInteger(tokens[tokenIdx]) ? tokens[tokenIdx] : -1;
    if (fromPos >= HOME_POS) {
      results.push({ tokenIdx, fromPos, legal: false, reason: "finished" });
      continue;
    }

    if (fromPos === -1) {
      if (die !== 6) {
        results.push({ tokenIdx, fromPos, legal: false, reason: "need_six" });
        continue;
      }
      const toPos = 0;
      const globalTrack = getGlobalTrackIndex(player.color, toPos);
      const occupants = trackOccupancy.get(globalTrack) ?? [];
      if (occupants.some(o => o.playerId === player.id)) {
        results.push({ tokenIdx, fromPos, toPos, globalTrack, legal: false, reason: "blocked_start_self", blockedAtPos: 0 });
        continue;
      }
      const captures = occupants
        .filter(o => o.playerId !== player.id)
        .map(o => ({ playerId: o.playerId, color: o.color, tokenIdx: o.tokenIdx }));
      results.push({
        tokenIdx,
        fromPos,
        toPos,
        globalTrack,
        legal: true,
        isDeploy: true,
        isHome: false,
        isSafe: false,
        captures
      });
      continue;
    }

    const toPos = fromPos + die;
    if (toPos > HOME_POS) {
      results.push({ tokenIdx, fromPos, toPos, legal: false, reason: "overshoot" });
      continue;
    }

    // No jumping over any token (own or opponent) on intermediate squares
    let blockedReason = "";
    let blockedAtPos = -1;
    for (let step = 1; step < die; step++) {
      const midPos = fromPos + step;
      if (midPos <= HOME_ENTRY_POS) {
        const midTrack = getGlobalTrackIndex(player.color, midPos);
        if ((trackOccupancy.get(midTrack)?.length ?? 0) > 0) {
          blockedReason = "blocked_path";
          blockedAtPos = midPos;
          break;
        }
      } else if (midPos < HOME_POS && ownHomeOccupied.has(midPos)) {
        blockedReason = "blocked_home";
        blockedAtPos = midPos;
        break;
      }
    }
    if (blockedReason) {
      results.push({ tokenIdx, fromPos, toPos, legal: false, reason: blockedReason, blockedAtPos });
      continue;
    }

    const isHome = toPos === HOME_POS;
    if (toPos <= HOME_ENTRY_POS) {
      const globalTrack = getGlobalTrackIndex(player.color, toPos);
      const occupants = trackOccupancy.get(globalTrack) ?? [];
      if (occupants.some(o => o.playerId === player.id)) {
        results.push({ tokenIdx, fromPos, toPos, globalTrack, legal: false, reason: "blocked_self", blockedAtPos: toPos });
        continue;
      }
      const captures = occupants
        .filter(o => o.playerId !== player.id)
        .map(o => ({ playerId: o.playerId, color: o.color, tokenIdx: o.tokenIdx }));
      results.push({
        tokenIdx,
        fromPos,
        toPos,
        globalTrack,
        legal: true,
        isDeploy: false,
        isHome: false,
        isSafe: false,
        captures
      });
    } else if (!isHome) {
      if (ownHomeOccupied.has(toPos)) {
        results.push({ tokenIdx, fromPos, toPos, globalTrack: -1, legal: false, reason: "blocked_home", blockedAtPos: toPos });
        continue;
      }
      results.push({
        tokenIdx,
        fromPos,
        toPos,
        globalTrack: -1,
        legal: true,
        isDeploy: false,
        isHome: false,
        isSafe: true,
        captures: []
      });
    } else {
      results.push({
        tokenIdx,
        fromPos,
        toPos,
        globalTrack: -1,
        legal: true,
        isDeploy: false,
        isHome: true,
        isSafe: true,
        captures: []
      });
    }
  }

  return results;
}

export function getLegalMoves(room, player, die) {
  return inspectTokenMoves(room, player, die).filter(m => m.legal);
}

function logEvent(room, text) {
  room.events = [...(room.events ?? []).slice(-17), text];
}

function pushFx(room, kind, payload = {}) {
  const seq = (room.fxSeq ?? 0) + 1;
  room.fxSeq = seq;
  const cleanPayload = {};
  for (const [k, v] of Object.entries(payload)) {
    if (v !== undefined && v !== null) cleanPayload[k] = v;
  }
  const entry = { seq, kind, ...cleanPayload };
  room.fxLog = [...(room.fxLog ?? []).slice(-11), entry];
  return entry;
}

function rollOneDie(room) {
  if (Array.isArray(room._testDice) && room._testDice.length > 0) {
    const raw = room._testDice.shift();
    const val = Math.max(1, Math.min(6, Number(raw) || 1));
    if (room._testDice.length === 0) delete room._testDice;
    return val;
  }
  return randomIndex(6) + 1;
}

function orderedActivePlayers(room) {
  return room.players
    .filter(activeAlive)
    .sort((a, b) => COLOR_ORDER.indexOf(a.color) - COLOR_ORDER.indexOf(b.color));
}

function startTurn(room, player, now) {
  room.turnId = player.id;
  room.turnStage = "roll";
  room.currentDie = 0;
  room.phaseStartedAt = now;
  room.deadline = now + room.turnSeconds * 1000;
}

function buildRankedSummary(room) {
  return [...room.players]
    .filter(p => !p.left || p.id === room.winnerId)
    .sort((a, b) => {
      if (a.id === room.winnerId) return -1;
      if (b.id === room.winnerId) return 1;
      const aHome = (a.tokens ?? []).filter(t => t === HOME_POS).length;
      const bHome = (b.tokens ?? []).filter(t => t === HOME_POS).length;
      if (bHome !== aHome) return bHome - aHome;
      const diff = calcPlayerProgress(b) - calcPlayerProgress(a);
      if (diff !== 0) return diff;
      return (b.stats?.captures ?? 0) - (a.stats?.captures ?? 0);
    })
    .map(p => ({
      id: p.id,
      name: p.name,
      color: p.color,
      left: !!p.left,
      homes: (p.tokens ?? []).filter(t => t === HOME_POS).length,
      progress: calcPlayerProgress(p),
      captures: p.stats?.captures ?? 0,
      sixes: p.stats?.sixes ?? 0
    }));
}

function finishMatch(room, winner, reason, now) {
  room.phase = "finished";
  room.winner = winner?.name ?? "Người chơi";
  room.winnerId = winner?.id ?? "";
  room.winReason = reason;
  room.deadline = null;
  room.phaseStartedAt = now;
  room.currentDie = 0;
  room.summary = {
    rounds: room.round,
    reason,
    ranked: buildRankedSummary(room)
  };
  logEvent(room, `CHIẾN THẮNG! ${room.winner} (${COLORS[winner?.color ?? "red"]?.name ?? ""}) vô địch bàn đấu!`);
  pushFx(room, "victory", {
    actorId: room.winnerId,
    color: winner?.color ?? "red",
    reason
  });
}

function advanceTurn(room, now) {
  const ordered = orderedActivePlayers(room);
  if (ordered.length <= 1) {
    if (ordered.length === 1) finishMatch(room, ordered[0], "forfeit", now);
    else {
      room.phase = "finished";
      room.deadline = null;
    }
    return;
  }

  const currentPlayer = room.players.find(pl => pl.id === room.turnId);
  const currentColorIdx = currentPlayer ? COLOR_ORDER.indexOf(currentPlayer.color) : -1;

  let next = null;
  for (let offset = 1; offset <= 4; offset++) {
    const targetColor = COLOR_ORDER[(currentColorIdx + offset + 4) % 4];
    const candidate = ordered.find(pl => pl.color === targetColor && pl.id !== room.turnId);
    if (candidate) {
      next = candidate;
      break;
    }
  }
  if (!next) next = ordered[0];

  if (next.id === ordered[0].id || COLOR_ORDER.indexOf(next.color) <= currentColorIdx) {
    room.round = Math.min(5000, (room.round || 1) + 1);
  }
  startTurn(room, next, now);
}

function handleRoll(room, p, now) {
  if (room.turnStage !== "roll") fail("Hãy chọn quân cờ để di chuyển trước.");
  const die = rollOneDie(room);
  p.stats.rolls += 1;
  if (die === 6) p.stats.sixes += 1;
  room.lastDie = { playerId: p.id, color: p.color, val: die };

  if (die === 6) {
    p.sixStreak = (p.sixStreak || 0) + 1;
    if (p.sixStreak >= 3) {
      p.sixStreak = 0;
      p.lastActionText = "3 lần 6 liên tiếp — Mất lượt!";
      logEvent(room, `${p.name} tung 6 ba lần liên tiếp nên bị mất lượt!`);
      pushFx(room, "triple_six", {
        actorId: p.id,
        color: p.color,
        die: 6
      });
      advanceTurn(room, now);
      return;
    }
  } else {
    p.sixStreak = 0;
  }

  const inspected = inspectTokenMoves(room, p, die);
  const legalMoves = inspected.filter(m => m.legal);
  pushFx(room, "roll", {
    actorId: p.id,
    color: p.color,
    die,
    sixStreak: p.sixStreak,
    legalCount: legalMoves.length
  });

  if (legalMoves.length === 0) {
    const blocked = inspected.some(m => m.reason?.startsWith("blocked_"));
    const overshoot = !blocked && inspected.some(m => m.reason === "overshoot");
    p.sixStreak = 0;
    p.lastActionText = blocked ? `Tung ${die} — Bị chặn đường!` : `Tung ${die} — Không có nước đi`;
    logEvent(
      room,
      blocked
        ? `${p.name} tung ${die} nhưng bị chặn đường, không thể nhảy qua quân phía trước.`
        : `${p.name} tung được ${die} nhưng không có quân đi hợp lệ.`
    );
    pushFx(room, "no_moves", {
      actorId: p.id,
      color: p.color,
      die,
      blocked,
      overshoot
    });
    advanceTurn(room, now);
    return;
  }

  room.currentDie = die;
  room.turnStage = "choose";
  room.phaseStartedAt = now;
  room.deadline = now + room.turnSeconds * 1000;
  p.lastActionText = `Tung được ${die}`;
  logEvent(room, `${p.name} tung được ${die}. Chọn 1 quân ngựa để đi.`);
}

function handleMoveToken(room, p, tokenIdx, now) {
  if (room.turnStage !== "choose") fail("Hãy tung xúc xắc trước.");
  if (!Number.isInteger(tokenIdx) || tokenIdx < 0 || tokenIdx > 3) fail("Quân cờ không hợp lệ.");

  const die = room.currentDie;
  const legalMoves = getLegalMoves(room, p, die);
  const move = legalMoves.find(m => m.tokenIdx === tokenIdx);
  if (!move) fail("Quân cờ này không thể di chuyển với số xúc xắc hiện tại.");

  p.tokens[tokenIdx] = move.toPos;

  const capturedList = [];
  for (const cap of move.captures) {
    const victim = room.players.find(other => other.id === cap.playerId);
    if (victim && Array.isArray(victim.tokens)) {
      victim.tokens[cap.tokenIdx] = -1;
      p.stats.captures += 1;
      victim.stats.captured += 1;
      capturedList.push({
        playerId: victim.id,
        name: victim.name,
        color: victim.color,
        tokenIdx: cap.tokenIdx
      });
    }
  }

  if (move.isHome) {
    p.stats.homesReached += 1;
  }

  const won = p.tokens.every(pos => pos === HOME_POS);
  let bonusReason = "";
  if (!won) {
    if (capturedList.length > 0) bonusReason = "capture";
    else if (move.isHome) bonusReason = "home";
    else if (die === 6) bonusReason = "six";
  }

  if (capturedList.length > 0 || move.isHome) {
    // Capture and Home bonus rolls start a fresh roll cycle rather than compounding into triple-6 penalty
    p.sixStreak = 0;
  }

  if (move.isDeploy && capturedList.length > 0) {
    const victimNames = capturedList.map(c => c.name).join(", ");
    p.lastActionText = `Xuất chuồng đá ${victimNames}! (+1 lượt)`;
    logEvent(room, `${p.name} tung 6 xuất chuồng và đá luôn quân của ${victimNames} về chuồng!`);
  } else if (move.isDeploy) {
    p.lastActionText = "Xuất chuồng!";
    logEvent(room, `${p.name} tung 6 và xuất chuồng Ngựa #${tokenIdx + 1}!`);
  } else if (capturedList.length > 0) {
    const victimNames = capturedList.map(c => c.name).join(", ");
    p.lastActionText = `Đá ${victimNames}! (+1 lượt)`;
    logEvent(room, `${p.name} đá quân của ${victimNames} về chuồng và được thưởng +1 lượt!`);
  } else if (move.isHome) {
    p.lastActionText = "Về đích! (+1 lượt)";
    logEvent(room, `${p.name} đưa Ngựa #${tokenIdx + 1} về đích an toàn!${won ? "" : " Thưởng +1 lượt!"}`);
  } else {
    p.lastActionText = `Đi ${die} bước`;
    logEvent(room, `${p.name} di chuyển Ngựa #${tokenIdx + 1} thêm ${die} bước.`);
  }

  pushFx(room, "move", {
    actorId: p.id,
    color: p.color,
    tokenIdx,
    die,
    fromPos: move.fromPos,
    toPos: move.toPos,
    trackIdx: move.globalTrack,
    isDeploy: move.isDeploy,
    isHome: move.isHome,
    isSafe: move.isSafe,
    captures: capturedList,
    bonusReason,
    won
  });

  if (won) {
    finishMatch(room, p, "all_home", now);
    return;
  }

  if (bonusReason) {
    startTurn(room, p, now);
    return;
  }

  p.sixStreak = 0;
  advanceTurn(room, now);
}

function handleTurnTimeout(room, now) {
  const p = room.players.find(pl => pl.id === room.turnId && activeAlive(pl));
  if (!p) {
    advanceTurn(room, now);
    return;
  }
  logEvent(room, `${p.name} hết thời gian lượt — hệ thống tự đi.`);
  if (room.turnStage === "roll") {
    handleRoll(room, p, now);
    return;
  }
  if (room.turnStage === "choose") {
    const legal = getLegalMoves(room, p, room.currentDie);
    if (legal.length === 0) {
      p.sixStreak = 0;
      advanceTurn(room, now);
      return;
    }
    const preferred =
      legal.find(m => m.captures.length > 0)
      ?? legal.find(m => m.isHome)
      ?? legal.find(m => m.isDeploy)
      ?? legal[0];
    handleMoveToken(room, p, preferred.tokenIdx, now);
    return;
  }
  advanceTurn(room, now);
}

function advance(room, now) {
  if (room.phase !== "playing" || !room.deadline || now < room.deadline) return false;
  handleTurnTimeout(room, now);
  return true;
}

function begin(room, now) {
  room.phase = "playing";
  room.round = 1;
  room.currentDie = 0;
  room.turnStage = "roll";
  room.events = [];
  room.fxLog = [];
  delete room.lastDie;
  delete room.winner;
  delete room.winnerId;
  delete room.winReason;
  delete room.summary;

  for (const p of room.players) {
    p.tokens = initialTokens(room.mode);
    p.sixStreak = 0;
    p.lastActionText = "Sẵn sàng";
    p.stats = { rolls: 0, sixes: 0, captures: 0, captured: 0, homesReached: 0 };
  }

  const ordered = orderedActivePlayers(room);
  const starter = ordered[0];
  if (!starter) fail("Không đủ người chơi hợp lệ.");
  logEvent(room, `Ván Cờ Cá Ngựa Quốc Tế bắt đầu (${room.mode === "quick" ? "Nhanh" : "Chuẩn"})!`);
  pushFx(room, "match_start", { actorId: starter.id, color: starter.color });
  startTurn(room, starter, now);
}

function handleVoteAction(room, p, input, now) {
  const target = String(input.target ?? "");
  const isHost = room.host === p.id;

  if (room.phase === "lobby") {
    if (input.round == null || input.round < 1) fail("Yêu cầu không hợp lệ.");
    if (target.startsWith("cfg_")) {
      if (!isHost) fail("Chỉ chủ phòng được đổi cài đặt.");
      if (target.startsWith("cfg_mode_")) {
        const mode = target.slice("cfg_mode_".length);
        if (!VALID_MODES.has(mode)) fail("Chế độ chơi không hợp lệ.");
        room.mode = mode;
        for (const pl of room.players) pl.tokens = initialTokens(mode);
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
    if (target.startsWith("color_")) {
      const color = target.slice("color_".length);
      if (!VALID_COLORS.has(color)) fail("Màu cờ không hợp lệ.");
      const taken = room.players.some(other => present(other) && other.id !== p.id && other.color === color);
      if (taken) fail("Màu cờ này đã có người chọn.");
      p.color = color;
      return;
    }
    fail("Thao tác sảnh không hợp lệ.");
  }

  if (room.phase !== "playing") fail("Ván đấu chưa diễn ra hoặc đã kết thúc.");
  if (input.round !== room.round) fail("Vòng đấu đã thay đổi.");
  if (room.turnId !== p.id || !activeAlive(p)) fail("Chưa đến lượt của bạn.");

  if (target === "roll") return handleRoll(room, p, now);
  if (target.startsWith("move_")) {
    const idx = Number(target.slice("move_".length));
    return handleMoveToken(room, p, idx, now);
  }

  fail("Thao tác không hợp lệ.");
}

function handlePlayerExitMidMatch(room, p, now) {
  if (room.phase !== "playing") return;
  p.tokens = [-1, -1, -1, -1];
  const alive = orderedActivePlayers(room);
  if (alive.length <= 1) {
    if (alive.length === 1) finishMatch(room, alive[0], "forfeit", now);
    else {
      room.phase = "finished";
      room.deadline = null;
    }
    return;
  }
  if (room.turnId === p.id) {
    advanceTurn(room, now);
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
      room.players = room.players.filter(present).map(({ id, name, color, lastChat }) => ({
        id,
        name,
        color: VALID_COLORS.has(color) ? color : "red",
        tokens: initialTokens(room.mode),
        sixStreak: 0,
        lastActionText: "",
        stats: { rolls: 0, sixes: 0, captures: 0, captured: 0, homesReached: 0 },
        lastChat
      }));
      Object.assign(room, {
        phase: "lobby",
        deadline: null,
        phaseStartedAt: now,
        round: 0,
        turnStage: "roll",
        currentDie: 0,
        events: [],
        messages: [],
        fxLog: [],
        fxSeq: 0
      });
      delete room.turnId;
      delete room.lastDie;
      delete room.winner;
      delete room.winnerId;
      delete room.winReason;
      delete room.summary;
      break;
    case "leave":
      if (room.phase === "playing") {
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
        color: p.color,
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
  const isMyTurn = room.phase === "playing" && activeAlive(p) && room.turnId === p.id;
  const inspected = (isMyTurn && room.turnStage === "choose" && room.currentDie > 0)
    ? inspectTokenMoves(room, p, room.currentDie)
    : [];
  const legalMoves = inspected.filter(m => m.legal);
  const blockedMoves = inspected
    .filter(m => !m.legal && m.reason?.startsWith("blocked_"))
    .map(m => ({ tokenIdx: m.tokenIdx, fromPos: m.fromPos, reason: m.reason }));

  return {
    game: "ludo",
    code: room.code,
    host: room.host,
    mode: room.mode,
    turnSeconds: room.turnSeconds,
    phase: room.phase,
    round: room.round,
    deadline: room.deadline,
    phaseStartedAt: room.phaseStartedAt,
    now,
    min: MIN_PLAYERS,
    max: MAX_PLAYERS,
    turnId: room.turnId ?? "",
    turnStage: room.turnStage ?? "roll",
    currentDie: room.currentDie ?? 0,
    lastDie: room.lastDie ?? undefined,
    recentFx: room.fxLog ?? [],
    summary: finished ? room.summary : undefined,
    winner: room.winner,
    winnerId: room.winnerId,
    winReason: room.winReason,
    events: room.events ?? [],
    messages: room.messages ?? [],
    players: room.players.filter(other => finished || room.phase !== "lobby" || present(other)).map((other, idx) => ({
      id: other.id,
      name: other.name,
      color: other.color ?? "red",
      seatIndex: idx,
      left: !!other.left,
      tokens: (other.tokens ?? [-1, -1, -1, -1]).slice(0, 4),
      homes: (other.tokens ?? []).filter(t => t === HOME_POS).length,
      progress: calcPlayerProgress(other),
      sixStreak: other.sixStreak ?? 0,
      lastActionText: other.lastActionText || undefined,
      stats: finished ? (other.stats ?? {}) : undefined
    })),
    me: {
      id: p.id,
      color: p.color ?? "red",
      tokens: (p.tokens ?? [-1, -1, -1, -1]).slice(0, 4),
      sixStreak: p.sixStreak ?? 0,
      canAct: isMyTurn,
      canRoll: isMyTurn && room.turnStage === "roll",
      canChoose: isMyTurn && room.turnStage === "choose",
      legalMoves,
      blockedMoves,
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
  const hostColor = VALID_COLORS.has(options?.color) ? options.color : "red";
  const host = member(owner, nickname, hostColor, cfg.mode);
  const record = {
    meta: { owner, salt, game: "ludo" },
    presence: { lastSeen: now },
    core: {
      game: "ludo",
      code,
      host: owner,
      proof,
      mode: cfg.mode,
      turnSeconds: cfg.turnSeconds,
      players: [host],
      phase: "lobby",
      round: 0,
      turnStage: "roll",
      currentDie: 0,
      events: [],
      messages: [],
      fxLog: [],
      fxSeq: 0
    },
    private: {}
  };
  if (Array.isArray(options?.diceQueue) && options.diceQueue.length > 0) {
    record.core._testDice = options.diceQueue.map(d => Number(d));
  }
  publish(record, now);
  return serializable(record);
}

function normalizeRoom(room) {
  const cfg = sanitizeConfig({
    mode: room.mode,
    turnSeconds: room.turnSeconds
  });
  room.game = "ludo";
  room.mode = cfg.mode;
  room.turnSeconds = cfg.turnSeconds;
  room.turnStage ??= "roll";
  room.currentDie = Number.isInteger(room.currentDie) ? room.currentDie : 0;

  room.players ??= [];
  for (const p of room.players) {
    if (!VALID_COLORS.has(p.color)) p.color = "red";
    if (!Array.isArray(p.tokens) || p.tokens.length !== 4) {
      const existing = p.tokens ?? {};
      p.tokens = [0, 1, 2, 3].map(i => Number.isInteger(existing[i]) ? existing[i] : -1);
    } else {
      for (let i = 0; i < 4; i++) {
        p.tokens[i] = Number.isInteger(p.tokens[i]) ? p.tokens[i] : -1;
      }
    }
    p.sixStreak = Number.isInteger(p.sixStreak) ? p.sixStreak : 0;
    p.stats ??= { rolls: 0, sixes: 0, captures: 0, captured: 0, homesReached: 0 };
  }
  room.events ??= [];
  room.messages ??= [];
  room.fxLog ??= [];
  room.fxSeq ??= 0;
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
          const guest = member(uid, command.name, defaultColorForJoin(room), room.mode);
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
