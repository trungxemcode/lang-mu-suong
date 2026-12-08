export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const absentTime = 60 * 60 * 1000;
const actionTime = 25_000;

export const STARTING_CASH_OPTIONS = [1500, 2000, 3000];
export const MAX_ROUNDS_OPTIONS = [25, 40, 0];
export const TURN_SECONDS_OPTIONS = [20, 30, 45];

const VALID_CASH = new Set(STARTING_CASH_OPTIONS);
const VALID_ROUNDS = new Set(MAX_ROUNDS_OPTIONS);
const VALID_TURNS = new Set(TURN_SECONDS_OPTIONS);

export const START_SALARY = 300;
export const ISLAND_BAIL = 200;
export const WORLD_TOUR_FEE = 50;

export const AVATARS = [
  { id: "0", name: "Tài Phiệt Xanh", accent: "#7cb518", symbol: "shark" },
  { id: "1", name: "Nữ Hoàng Đỏ", accent: "#e11d48", symbol: "crown" },
  { id: "2", name: "Ông Trùm Vàng", accent: "#eab308", symbol: "tophat" },
  { id: "3", name: "Sói Phố Wall", accent: "#0284c7", symbol: "oil" },
  { id: "4", name: "Vua Công Nghệ", accent: "#7c3aed", symbol: "visor" },
  { id: "5", name: "Trùm Dầu Mỏ", accent: "#ea580c", symbol: "tiara" }
];
const VALID_AVATARS = new Set(AVATARS.map(a => a.id));

export const COLOR_GROUPS = {
  G1: { id: "G1", name: "Tây Ban Nha", hex: "#b45309", tiles: [1, 2, 3] },
  G2: { id: "G2", name: "Á Đông", hex: "#0284c7", tiles: [5, 6, 7] },
  G3: { id: "G3", name: "Nước Ý", hex: "#65a30d", tiles: [9, 10, 11] },
  G4: { id: "G4", name: "Nước Đức", hex: "#ea580c", tiles: [13, 15] },
  G5: { id: "G5", name: "Khối Thịnh Vượng", hex: "#e11d48", tiles: [17, 19] },
  G6: { id: "G6", name: "Hoa Kỳ", hex: "#eab308", tiles: [21, 22, 23] },
  G7: { id: "G7", name: "Nước Pháp", hex: "#16a34a", tiles: [26, 27] },
  G8: { id: "G8", name: "Nhật Bản", hex: "#7c3aed", tiles: [29, 31] },
  RESORT: { id: "RESORT", name: "Khu Nghỉ Dưỡng", hex: "#06b6d4", tiles: [4, 14, 18, 25] }
};

export const BOARD_TILES = [
  // Side 0 (0..7: Start -> Lost Island)
  { idx: 0, side: 0, type: "start", name: "Xuất Phát", short: "START", color: "#65a30d" },
  { idx: 1, side: 0, type: "city", group: "G1", name: "Granada", short: "GRANADA", color: "#b45309", costs: [60, 40, 50, 70, 110], rents: [18, 45, 105, 210, 340] },
  { idx: 2, side: 0, type: "city", group: "G1", name: "Seville", short: "SEVILLE", color: "#b45309", costs: [70, 45, 55, 80, 120], rents: [22, 55, 120, 240, 380] },
  { idx: 3, side: 0, type: "city", group: "G1", name: "Madrid", short: "MADRID", color: "#b45309", costs: [85, 55, 65, 90, 135], rents: [26, 65, 145, 275, 435] },
  { idx: 4, side: 0, type: "resort", group: "RESORT", name: "Bali", short: "BALI", color: "#06b6d4", price: 200, rents: [50, 120, 260, 600] },
  { idx: 5, side: 0, type: "city", group: "G2", name: "Hong Kong", short: "HONG KONG", color: "#0284c7", costs: [105, 60, 80, 105, 160], rents: [32, 80, 175, 325, 520] },
  { idx: 6, side: 0, type: "city", group: "G2", name: "Beijing", short: "BEIJING", color: "#0284c7", costs: [115, 65, 85, 115, 175], rents: [36, 90, 195, 360, 570] },
  { idx: 7, side: 0, type: "city", group: "G2", name: "Shanghai", short: "SHANGHAI", color: "#0284c7", costs: [125, 70, 95, 125, 190], rents: [40, 100, 215, 400, 630] },

  // Side 1 (8..15: Lost Island -> World Championships)
  { idx: 8, side: 1, type: "island", name: "Đảo Hoang", short: "LOST ISLAND", color: "#0891b2" },
  { idx: 9, side: 1, type: "city", group: "G3", name: "Venice", short: "VENICE", color: "#65a30d", costs: [140, 80, 100, 135, 200], rents: [45, 110, 240, 440, 690] },
  { idx: 10, side: 1, type: "city", group: "G3", name: "Milan", short: "MILAN", color: "#65a30d", costs: [150, 85, 110, 145, 215], rents: [50, 120, 260, 475, 740] },
  { idx: 11, side: 1, type: "city", group: "G3", name: "Rome", short: "ROME", color: "#65a30d", costs: [160, 90, 115, 155, 230], rents: [55, 130, 285, 510, 800] },
  { idx: 12, side: 1, type: "chance", name: "Cơ Hội", short: "CHANCE", color: "#8b5cf6" },
  { idx: 13, side: 1, type: "city", group: "G4", name: "Hamburg", short: "HAMBURG", color: "#ea580c", costs: [180, 100, 125, 170, 250], rents: [62, 150, 320, 570, 890] },
  { idx: 14, side: 1, type: "resort", group: "RESORT", name: "Cyprus", short: "CYPRUS", color: "#06b6d4", price: 200, rents: [50, 120, 260, 600] },
  { idx: 15, side: 1, type: "city", group: "G4", name: "Berlin", short: "BERLIN", color: "#ea580c", costs: [195, 110, 135, 185, 270], rents: [70, 168, 355, 630, 975] },

  // Side 2 (16..23: World Championships -> World Tour)
  { idx: 16, side: 2, type: "championship", name: "Cúp Thế Giới", short: "WORLD CUP", color: "#eab308" },
  { idx: 17, side: 2, type: "city", group: "G5", name: "London", short: "LONDON", color: "#e11d48", costs: [215, 120, 150, 200, 295], rents: [78, 185, 395, 700, 1080] },
  { idx: 18, side: 2, type: "resort", group: "RESORT", name: "Dubai", short: "DUBAI", color: "#06b6d4", price: 200, rents: [50, 120, 260, 600] },
  { idx: 19, side: 2, type: "city", group: "G5", name: "Sydney", short: "SYDNEY", color: "#e11d48", costs: [235, 130, 165, 220, 325], rents: [88, 210, 440, 780, 1200] },
  { idx: 20, side: 2, type: "chance", name: "Cơ Hội", short: "CHANCE", color: "#8b5cf6" },
  { idx: 21, side: 2, type: "city", group: "G6", name: "Chicago", short: "CHICAGO", color: "#eab308", costs: [255, 140, 175, 235, 345], rents: [98, 230, 485, 855, 1300] },
  { idx: 22, side: 2, type: "city", group: "G6", name: "Las Vegas", short: "LAS VEGAS", color: "#eab308", costs: [270, 150, 185, 250, 365], rents: [106, 250, 520, 915, 1390] },
  { idx: 23, side: 2, type: "city", group: "G6", name: "New York", short: "NEW YORK", color: "#eab308", costs: [285, 160, 200, 265, 390], rents: [115, 272, 565, 990, 1510] },

  // Side 3 (24..31: World Tour -> Start)
  { idx: 24, side: 3, type: "world_tour", name: "Du Lịch Thế Giới", short: "WORLD TOUR", color: "#0284c7" },
  { idx: 25, side: 3, type: "resort", group: "RESORT", name: "Nice", short: "NICE", color: "#06b6d4", price: 200, rents: [50, 120, 260, 600] },
  { idx: 26, side: 3, type: "city", group: "G7", name: "Lyon", short: "LYON", color: "#16a34a", costs: [300, 170, 210, 280, 410], rents: [124, 292, 605, 1060, 1610] },
  { idx: 27, side: 3, type: "city", group: "G7", name: "Paris", short: "PARIS", color: "#16a34a", costs: [315, 180, 220, 295, 430], rents: [134, 315, 650, 1140, 1720] },
  { idx: 28, side: 3, type: "chance", name: "Cơ Hội", short: "CHANCE", color: "#8b5cf6" },
  { idx: 29, side: 3, type: "city", group: "G8", name: "Osaka", short: "OSAKA", color: "#7c3aed", costs: [335, 190, 235, 315, 460], rents: [148, 345, 710, 1240, 1870] },
  { idx: 30, side: 3, type: "tax", name: "Sở Thuế", short: "TAX", color: "#64748b" },
  { idx: 31, side: 3, type: "city", group: "G8", name: "Tokyo", short: "TOKYO", color: "#7c3aed", costs: [360, 205, 255, 345, 505], rents: [168, 395, 810, 1410, 2120] }
];

export const CHANCE_CARDS = [
  { id: "dividend", title: "Cổ tức bùng nổ", desc: "Nhận ngay $250K cổ tức từ quỹ đầu tư." },
  { id: "startup_boom", title: "Kỳ lân niêm yết", desc: "Thương vụ gọi vốn thành công, nhận $350K." },
  { id: "tax_refund", title: "Hoàn thuế doanh nghiệp", desc: "Kho bạc hoàn trả cho bạn $180K." },
  { id: "birthday", title: "Tiệc sinh nhật tỷ phú", desc: "Mỗi đối thủ tặng bạn $70K tiền mừng." },
  { id: "escape_card", title: "Trực thăng cứu hộ", desc: "Nhận 1 Thẻ Thoát Đảo Hoang miễn phí." },
  { id: "host_wc", title: "Đăng cai Cúp Thế Giới", desc: "Chọn 1 bất động sản của bạn để tăng hệ số thuê (nếu chưa có đất, nhận $150K)." },
  { id: "fly_start", title: "Chuyến bay về Xuất Phát", desc: "Bay thẳng về ô Xuất Phát và nhận $300K lương vòng." },
  { id: "go_world_tour", title: "Vé VIP Du Lịch Thế Giới", desc: "Di chuyển ngay tới Sân Bay Du Lịch Thế Giới cho lượt kế tiếp." },
  { id: "go_island", title: "Bão biển cuốn trôi", desc: "Bị đẩy thẳng tới Đảo Hoang và nghỉ tối đa 3 lượt." },
  { id: "earthquake", title: "Động đất đô thị", desc: "Giảm 1 cấp công trình của đối thủ (Khách Sạn miễn nhiễm)." },
  { id: "blackout", title: "Sự cố mất điện", desc: "Cắt điện thành phố đắt nhất của đối thủ trong 2 vòng (miễn 100% tiền thuê khi mất điện)." },
  { id: "go_tax", title: "Thanh tra thuế vụ", desc: "Di chuyển thẳng tới Sở Thuế và nộp 10% tổng tài sản." },
  { id: "audit_fine", title: "Phạt kiểm toán", desc: "Nộp phạt $160K cho ngân hàng." },
  { id: "luxury_party", title: "Chi phí du thuyền", desc: "Thanh toán $120K bảo dưỡng du thuyền." },
  { id: "renovation", title: "Tu sửa công trình", desc: "Trả $40K cho mỗi bất động sản bạn đang sở hữu (tối đa $280K)." },
  { id: "charity_cup", title: "Tài trợ giải đấu", desc: "Tăng thêm +1 hệ số cho Cúp Thế Giới đang diễn ra (hoặc nhận $150K)." }
];

const SIDE_PURCHASABLE = [0, 1, 2, 3].map(side =>
  BOARD_TILES.filter(t => t.side === side && (t.type === "city" || t.type === "resort")).map(t => t.idx)
);

const LEVEL_NAMES = ["Đất trống", "1 Nhà", "2 Nhà", "3 Nhà", "Khách Sạn"];

export function formatMoney(k) {
  const num = Math.round(Number(k) || 0);
  const neg = num < 0;
  const abs = Math.abs(num);
  if (abs >= 1000) {
    const millions = (abs / 1000).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
    return `${neg ? "-" : ""}$${millions}M`;
  }
  return `${neg ? "-" : ""}$${abs}K`;
}

export function formatCurbAmount(k) {
  const num = Math.round(Number(k) || 0);
  const abs = Math.abs(num);
  if (abs >= 1000) {
    const millions = (abs / 1000).toFixed(1).replace(/\.0$/, "").replace(".", ",");
    return `${num < 0 ? "-" : ""}${millions}M`;
  }
  return `${num}K`;
}

export function formatFullCash(k) {
  const num = Math.round((Number(k) || 0) * 1000);
  const neg = num < 0;
  const spaced = Math.abs(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${neg ? "-" : ""}${spaced}`;
}

export function cityInvested(tile, level = 0) {
  if (!tile) return 0;
  if (tile.type === "resort") return tile.price;
  if (tile.type !== "city") return 0;
  const maxIdx = Math.max(0, Math.min(4, Number(level) || 0));
  let sum = 0;
  for (let i = 0; i <= maxIdx; i++) sum += tile.costs[i];
  return sum;
}

export function upgradeCost(tile, fromLevel, toLevel) {
  if (!tile || tile.type !== "city") return 0;
  const start = Math.max(0, Math.min(4, Number(fromLevel) || 0));
  const end = Math.max(start, Math.min(4, Number(toLevel) || 0));
  let sum = 0;
  for (let i = start + 1; i <= end; i++) sum += tile.costs[i];
  return sum;
}

export function calcTakeoverCost(tile, level) {
  if (!tile || tile.type !== "city" || level >= 4) return 0;
  return cityInvested(tile, level) * 2;
}

export function calcSellValue(tile, level) {
  if (!tile || (tile.type !== "city" && tile.type !== "resort")) return 0;
  return Math.floor(cityInvested(tile, level) * 0.5);
}

export function hasColorMonopoly(room, playerId, groupId) {
  const group = COLOR_GROUPS[groupId];
  if (!group || !playerId || groupId === "RESORT") return false;
  return group.tiles.every(idx => room.board?.[idx]?.owner === playerId);
}

export function countOwnedResorts(room, playerId) {
  if (!playerId) return 0;
  return COLOR_GROUPS.RESORT.tiles.filter(idx => room.board?.[idx]?.owner === playerId).length;
}

export function countColorMonopolies(room, playerId) {
  if (!playerId) return 0;
  let count = 0;
  for (const [id, group] of Object.entries(COLOR_GROUPS)) {
    if (id === "RESORT") continue;
    if (group.tiles.every(idx => room.board?.[idx]?.owner === playerId)) count++;
  }
  return count;
}

export function hasLineMonopoly(room, playerId) {
  if (!playerId) return false;
  return SIDE_PURCHASABLE.some(indices => indices.every(idx => room.board?.[idx]?.owner === playerId));
}

export function calcTileRent(room, tileIdx) {
  const tile = BOARD_TILES[tileIdx];
  const cell = room.board?.[tileIdx];
  if (!tile || !cell || !cell.owner) return 0;
  if (room.blackoutTile === tileIdx && (room.blackoutRoundsLeft ?? 0) > 0) return 0;
  const wc = room.wcTile === tileIdx ? Math.max(1, room.wcMult || 1) : 1;
  if (tile.type === "city") {
    const base = tile.rents[Math.max(0, Math.min(4, cell.level || 0))];
    const mono = hasColorMonopoly(room, cell.owner, tile.group) ? 2 : 1;
    return base * mono * wc;
  }
  if (tile.type === "resort") {
    const owned = countOwnedResorts(room, cell.owner);
    const base = tile.rents[Math.max(0, Math.min(3, owned - 1))];
    return base * wc;
  }
  return 0;
}

export function calcNetWorth(room, player) {
  if (!player || player.bankrupt) return 0;
  let total = player.cash || 0;
  for (const cell of room.board ?? []) {
    if (cell.owner === player.id) {
      total += cityInvested(BOARD_TILES[cell.idx], cell.level);
    }
  }
  return total;
}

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
function activeAlive(p) { return !p.left && !p.bankrupt; }

function serializable(record) {
  return JSON.parse(JSON.stringify(record));
}

function emptyBoard() {
  return BOARD_TILES.map(t => ({ idx: t.idx, owner: "", level: 0 }));
}

function sanitizeConfig(options = {}) {
  const rawCash = Number(options?.startingCash);
  const startingCash = VALID_CASH.has(rawCash) ? rawCash : 2000;
  const rawRounds = Number(options?.maxRounds);
  const maxRounds = VALID_ROUNDS.has(rawRounds) ? rawRounds : 25;
  const rawTurn = Number(options?.turnSeconds);
  const turnSeconds = VALID_TURNS.has(rawTurn) ? rawTurn : 30;
  return { startingCash, maxRounds, turnSeconds };
}

function freeAvatar(room) {
  const used = new Set(room.players.filter(present).map(p => p.avatar));
  return AVATARS.find(a => !used.has(a.id))?.id ?? AVATARS[room.players.length % AVATARS.length].id;
}

function member(uid, nickname, avatarId, startingCash = 2000) {
  const name = clean(nickname, 22);
  if (!name) fail("Hãy nhập biệt danh.");
  return {
    id: uid,
    name,
    avatar: VALID_AVATARS.has(String(avatarId)) ? String(avatarId) : "0",
    cash: startingCash,
    tile: 0,
    islandTurns: 0,
    escapeCards: 0,
    worldTourReady: false,
    doublesStreak: 0,
    bankrupt: false,
    lastActionText: "",
    stats: { buys: 0, upgrades: 0, takeovers: 0, rentPaid: 0, rentCollected: 0 }
  };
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
  room.fxLog = [...(room.fxLog ?? []).slice(-9), entry];
  return entry;
}

function rollDicePair(room) {
  if (Array.isArray(room._testDice) && room._testDice.length > 0) {
    const next = room._testDice.shift();
    const d1 = Math.max(1, Math.min(6, Number(next?.[0] ?? 1)));
    const d2 = Math.max(1, Math.min(6, Number(next?.[1] ?? 1)));
    if (room._testDice.length === 0) delete room._testDice;
    return [d1, d2];
  }
  return [randomIndex(6) + 1, randomIndex(6) + 1];
}

function drawChance(room) {
  if (Array.isArray(room._testChance) && room._testChance.length > 0) {
    const forcedId = room._testChance.shift();
    if (room._testChance.length === 0) delete room._testChance;
    return CHANCE_CARDS.find(c => c.id === forcedId) ?? CHANCE_CARDS[0];
  }
  if (!Array.isArray(room.chanceDeck) || room.chanceDeck.length === 0) {
    room.chanceDeck = shuffle(CHANCE_CARDS.map(c => c.id));
  }
  const cardId = room.chanceDeck.shift();
  return CHANCE_CARDS.find(c => c.id === cardId) ?? CHANCE_CARDS[0];
}

function ownedIndices(room, playerId) {
  const list = [];
  for (const cell of room.board) {
    if (cell.owner === playerId) list.push(cell.idx);
  }
  return list;
}

function sumOwnedSellValues(room, playerId) {
  let sum = 0;
  for (const cell of room.board) {
    if (cell.owner === playerId) {
      sum += calcSellValue(BOARD_TILES[cell.idx], cell.level);
    }
  }
  return sum;
}

function buildClockwisePath(fromTile, steps) {
  const path = [];
  for (let i = 1; i <= steps; i++) {
    path.push((fromTile + i) % 32);
  }
  return path;
}

function finishGame(room, winner, reason, now) {
  room.phase = "finished";
  room.turnStage = "done";
  room.deadline = null;
  room.rolledDoubles = false;
  delete room.pendingDebt;
  delete room.turnId;

  const ranked = [...room.players]
    .filter(p => !p.left || p.bankrupt || p.id === winner?.id)
    .map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      bankrupt: !!p.bankrupt,
      cash: p.cash,
      netWorth: calcNetWorth(room, p),
      properties: ownedIndices(room, p.id).length,
      resorts: countOwnedResorts(room, p.id),
      monopolies: countColorMonopolies(room, p.id)
    }))
    .sort((a, b) => {
      if (winner && a.id === winner.id) return -1;
      if (winner && b.id === winner.id) return 1;
      if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
      return b.netWorth - a.netWorth;
    });

  const chosenWinner = winner ?? (ranked[0] ? room.players.find(p => p.id === ranked[0].id) : null);
  room.winner = chosenWinner ? chosenWinner.name : "";
  room.winnerId = chosenWinner ? chosenWinner.id : "";
  room.winReason = reason;
  room.summary = { reason, ranked };

  const reasonLabels = {
    triple_monopoly: "Triple Monopoly (3 nhóm màu)",
    line_monopoly: "Line Monopoly (Trọn 1 cạnh bàn)",
    resort_monopoly: "Resort Monopoly (4 khu nghỉ dưỡng)",
    bankruptcy: "Các đối thủ đã phá sản",
    max_rounds: "Tổng tài sản cao nhất khi hết vòng"
  };
  logEvent(room, `${room.winner || "Người chơi"} chiến thắng (${reasonLabels[reason] ?? reason})!`);
  pushFx(room, "victory", {
    actorId: room.winnerId,
    reason
  });
  room.phaseStartedAt = now;
}

function checkVictory(room, now) {
  if (room.phase !== "playing") return true;
  const alive = room.players.filter(activeAlive);
  if (alive.length <= 1) {
    finishGame(room, alive[0] ?? null, "bankruptcy", now);
    return true;
  }
  for (const pl of alive) {
    if (countColorMonopolies(room, pl.id) >= 3) {
      finishGame(room, pl, "triple_monopoly", now);
      return true;
    }
    if (hasLineMonopoly(room, pl.id)) {
      finishGame(room, pl, "line_monopoly", now);
      return true;
    }
    if (countOwnedResorts(room, pl.id) >= 4) {
      finishGame(room, pl, "resort_monopoly", now);
      return true;
    }
  }
  return false;
}

function startTurn(room, nextPlayer, now) {
  room.turnId = nextPlayer.id;
  room.rolledDoubles = false;
  nextPlayer.doublesStreak = 0;
  if (nextPlayer.worldTourReady && nextPlayer.cash < WORLD_TOUR_FEE) {
    nextPlayer.worldTourReady = false;
  }
  room.turnStage = (nextPlayer.worldTourReady && nextPlayer.islandTurns === 0)
    ? "world_tour"
    : "roll";
  room.phaseStartedAt = now;
  room.deadline = now + room.turnSeconds * 1000;
}

function advanceTurn(room, now) {
  if (checkVictory(room, now)) return;
  const alive = room.players.filter(activeAlive);
  const currentIdx = room.players.findIndex(p => p.id === room.turnId);
  let chosen = null;
  let wrapped = false;

  for (let offset = 1; offset <= room.players.length; offset++) {
    const idx = (Math.max(0, currentIdx) + offset) % room.players.length;
    if (currentIdx >= 0 && idx <= currentIdx) wrapped = true;
    const candidate = room.players[idx];
    if (activeAlive(candidate)) {
      chosen = candidate;
      break;
    }
  }
  if (!chosen) chosen = alive[0];

  if (wrapped) {
    const nextRound = Math.min(5000, (room.round || 1) + 1);
    if (room.maxRounds > 0 && nextRound > room.maxRounds) {
      const richest = [...alive].sort((a, b) => calcNetWorth(room, b) - calcNetWorth(room, a))[0] ?? alive[0];
      finishGame(room, richest, "max_rounds", now);
      return;
    }
    room.round = nextRound;
    if (room.blackoutTile >= 0 && (room.blackoutRoundsLeft ?? 0) > 0) {
      room.blackoutRoundsLeft -= 1;
      if (room.blackoutRoundsLeft <= 0) {
        room.blackoutTile = -1;
        room.blackoutRoundsLeft = 0;
      }
    }
  }
  startTurn(room, chosen, now);
}

function completeStep(room, p, now) {
  if (checkVictory(room, now)) return;
  if (!activeAlive(p) || p.islandTurns > 0) {
    room.rolledDoubles = false;
    p.doublesStreak = 0;
    advanceTurn(room, now);
    return;
  }
  if (room.rolledDoubles) {
    room.rolledDoubles = false;
    if (p.worldTourReady && p.cash < WORLD_TOUR_FEE) p.worldTourReady = false;
    room.turnStage = p.worldTourReady ? "world_tour" : "roll";
    room.phaseStartedAt = now;
    room.deadline = now + room.turnSeconds * 1000;
    logEvent(room, `${p.name} tung đôi nên được đi tiếp!`);
    return;
  }
  p.doublesStreak = 0;
  advanceTurn(room, now);
}

function declareBankruptcy(room, p, creditorId, now) {
  const liquidated = Math.max(0, p.cash) + sumOwnedSellValues(room, p.id);
  const creditor = creditorId ? room.players.find(other => other.id === creditorId && activeAlive(other)) : null;
  if (creditor && liquidated > 0) {
    creditor.cash += liquidated;
    creditor.stats.rentCollected += liquidated;
    pushFx(room, "cash_transfer", { fromId: p.id, toId: creditor.id, amount: liquidated });
  }
  for (const cell of room.board) {
    if (cell.owner === p.id) {
      cell.owner = "";
      cell.level = 0;
      if (room.wcTile === cell.idx) {
        room.wcTile = -1;
        room.wcMult = 1;
      }
      if (room.blackoutTile === cell.idx) {
        room.blackoutTile = -1;
        room.blackoutRoundsLeft = 0;
      }
    }
  }
  p.cash = 0;
  p.bankrupt = true;
  p.islandTurns = 0;
  p.worldTourReady = false;
  p.doublesStreak = 0;
  room.rolledDoubles = false;
  delete room.pendingDebt;

  p.lastActionText = "Phá sản!";
  logEvent(room, `${p.name} đã phá sản${creditor ? ` trước ${creditor.name}` : ""}!`);
  pushFx(room, "bankrupt", { actorId: p.id, toId: creditor?.id ?? "" });

  if (!checkVictory(room, now)) {
    advanceTurn(room, now);
  }
}

function enterTakeoverOrFinish(room, p, tileIdx, now) {
  const tile = BOARD_TILES[tileIdx];
  const cell = room.board[tileIdx];
  if (
    tile?.type === "city"
    && cell?.owner
    && cell.owner !== p.id
    && cell.level < 4
  ) {
    const cost = calcTakeoverCost(tile, cell.level);
    if (p.cash >= cost) {
      room.turnStage = "takeover";
      room.phaseStartedAt = now;
      room.deadline = now + room.turnSeconds * 1000;
      return;
    }
  }
  completeStep(room, p, now);
}

function chargeOrDebt(room, p, amount, creditorId, reason, tileIdx, now) {
  if (amount <= 0) {
    completeStep(room, p, now);
    return;
  }
  const creditor = creditorId ? room.players.find(other => other.id === creditorId && activeAlive(other)) : null;

  if (p.cash >= amount) {
    p.cash -= amount;
    if (creditor) {
      creditor.cash += amount;
      if (reason === "rent") {
        p.stats.rentPaid += amount;
        creditor.stats.rentCollected += amount;
      }
      pushFx(room, "cash_transfer", { fromId: p.id, toId: creditor.id, amount, reason });
    } else {
      pushFx(room, "cash_delta", { actorId: p.id, amount: -amount, reason });
    }
    if (reason === "rent") {
      enterTakeoverOrFinish(room, p, tileIdx, now);
    } else {
      completeStep(room, p, now);
    }
    return;
  }

  const maxLiquid = p.cash + sumOwnedSellValues(room, p.id);
  if (maxLiquid < amount) {
    declareBankruptcy(room, p, creditor?.id ?? "", now);
    return;
  }

  room.turnStage = "debt";
  room.pendingDebt = {
    amount,
    creditorId: creditor?.id ?? "",
    reason,
    tileIdx: Number.isInteger(tileIdx) ? tileIdx : -1
  };
  room.phaseStartedAt = now;
  room.deadline = now + room.turnSeconds * 1000;
  logEvent(room, `${p.name} thiếu tiền trả ${formatMoney(amount)}, cần bán tài sản!`);
}

function sendToLostIsland(room, p, reasonText) {
  p.tile = 8;
  p.islandTurns = 3;
  p.worldTourReady = false;
  p.doublesStreak = 0;
  room.rolledDoubles = false;
  p.lastActionText = "Ra Đảo Hoang!";
  logEvent(room, `${p.name} ${reasonText}`);
  pushFx(room, "island_trap", { actorId: p.id, tile: 8 });
}

function resolveChance(room, p, now) {
  const card = drawChance(room);
  p.lastActionText = `Cơ Hội: ${card.title}`;
  logEvent(room, `${p.name} bốc Cơ Hội — ${card.title}: ${card.desc}`);
  pushFx(room, "chance", { actorId: p.id, cardId: card.id, title: card.title, desc: card.desc });

  switch (card.id) {
    case "dividend":
      p.cash += 250;
      pushFx(room, "cash_delta", { actorId: p.id, amount: 250 });
      completeStep(room, p, now);
      return;
    case "startup_boom":
      p.cash += 350;
      pushFx(room, "cash_delta", { actorId: p.id, amount: 350 });
      completeStep(room, p, now);
      return;
    case "tax_refund":
      p.cash += 180;
      pushFx(room, "cash_delta", { actorId: p.id, amount: 180 });
      completeStep(room, p, now);
      return;
    case "birthday": {
      let gained = 0;
      for (const other of room.players) {
        if (other.id !== p.id && activeAlive(other)) {
          const gift = Math.min(70, Math.max(0, other.cash));
          if (gift > 0) {
            other.cash -= gift;
            p.cash += gift;
            gained += gift;
            pushFx(room, "cash_transfer", { fromId: other.id, toId: p.id, amount: gift });
          }
        }
      }
      if (gained > 0) logEvent(room, `${p.name} thu được ${formatMoney(gained)} tiền mừng.`);
      completeStep(room, p, now);
      return;
    }
    case "escape_card":
      p.escapeCards += 1;
      completeStep(room, p, now);
      return;
    case "host_wc":
      if (ownedIndices(room, p.id).length > 0) {
        room.turnStage = "world_championship";
        room.phaseStartedAt = now;
        room.deadline = now + room.turnSeconds * 1000;
      } else {
        p.cash += 150;
        pushFx(room, "cash_delta", { actorId: p.id, amount: 150 });
        completeStep(room, p, now);
      }
      return;
    case "fly_start": {
      const from = p.tile;
      const steps = from === 0 ? 32 : (32 - from);
      const path = buildClockwisePath(from, steps);
      p.tile = 0;
      p.cash += START_SALARY;
      pushFx(room, "pawn_move", { actorId: p.id, from, to: 0, path });
      pushFx(room, "salary", { actorId: p.id, amount: START_SALARY });
      completeStep(room, p, now);
      return;
    }
    case "go_world_tour": {
      const from = p.tile;
      p.tile = 24;
      p.worldTourReady = true;
      pushFx(room, "jet_fly", { actorId: p.id, from, to: 24 });
      pushFx(room, "world_tour_ready", { actorId: p.id });
      completeStep(room, p, now);
      return;
    }
    case "go_island":
      sendToLostIsland(room, p, "bị bão cuốn ra Đảo Hoang!");
      completeStep(room, p, now);
      return;
    case "earthquake": {
      const candidates = room.board
        .filter(c => c.owner && c.owner !== p.id && BOARD_TILES[c.idx].type === "city" && c.level >= 1 && c.level < 4)
        .sort((a, b) => cityInvested(BOARD_TILES[b.idx], b.level) - cityInvested(BOARD_TILES[a.idx], a.level));
      if (candidates.length > 0) {
        const hit = candidates[0];
        hit.level -= 1;
        const ownerName = room.players.find(x => x.id === hit.owner)?.name ?? "";
        logEvent(room, `Động đất đánh sập 1 cấp công trình tại ${BOARD_TILES[hit.idx].name} (${ownerName})!`);
        pushFx(room, "earthquake", { tile: hit.idx, targetId: hit.owner, level: hit.level });
      } else {
        logEvent(room, "Động đất nhẹ — các Khách Sạn đều vững vàng miễn nhiễm.");
      }
      completeStep(room, p, now);
      return;
    }
    case "blackout": {
      const prevTile = room.blackoutTile;
      const prevLeft = room.blackoutRoundsLeft;
      room.blackoutTile = -1;
      room.blackoutRoundsLeft = 0;
      const targets = room.board
        .filter(c => c.owner && c.owner !== p.id)
        .map(c => ({ cell: c, rent: calcTileRent(room, c.idx) }))
        .sort((a, b) => b.rent - a.rent);
      if (targets.length > 0) {
        const hit = targets[0].cell;
        room.blackoutTile = hit.idx;
        room.blackoutRoundsLeft = 2;
        const ownerName = room.players.find(x => x.id === hit.owner)?.name ?? "";
        logEvent(room, `Mất điện! ${BOARD_TILES[hit.idx].name} (${ownerName}) bị cắt điện miễn tiền thuê trong 2 vòng.`);
        pushFx(room, "blackout", { actorId: p.id, tile: hit.idx, targetId: hit.owner });
      } else {
        room.blackoutTile = prevTile ?? -1;
        room.blackoutRoundsLeft = prevLeft ?? 0;
        p.cash += 150;
        logEvent(room, `${p.name} nhận $150K trợ cấp năng lượng sạch.`);
        pushFx(room, "cash_delta", { actorId: p.id, amount: 150 });
      }
      completeStep(room, p, now);
      return;
    }
    case "go_tax": {
      const from = p.tile;
      p.tile = 30;
      pushFx(room, "pawn_move", { actorId: p.id, from, to: 30, path: [30] });
      resolveLanding(room, p, 30, now);
      return;
    }
    case "audit_fine":
      chargeOrDebt(room, p, 160, "", "chance_fee", -1, now);
      return;
    case "luxury_party":
      chargeOrDebt(room, p, 120, "", "chance_fee", -1, now);
      return;
    case "renovation": {
      const owned = ownedIndices(room, p.id).length;
      const fee = Math.min(280, owned * 40);
      if (fee > 0) chargeOrDebt(room, p, fee, "", "chance_fee", -1, now);
      else completeStep(room, p, now);
      return;
    }
    case "charity_cup":
      if (room.wcTile >= 0) {
        room.wcMult = Math.min(5, Math.max(2, (room.wcMult || 1) + 1));
        logEvent(room, `Cúp Thế Giới tại ${BOARD_TILES[room.wcTile].name} tăng lên x${room.wcMult}!`);
        pushFx(room, "wc_host", { actorId: p.id, tile: room.wcTile, mult: room.wcMult });
      } else {
        p.cash += 150;
        pushFx(room, "cash_delta", { actorId: p.id, amount: 150 });
      }
      completeStep(room, p, now);
      return;
  }
}

function resolveLanding(room, p, tileIdx, now) {
  const tile = BOARD_TILES[tileIdx];
  const cell = room.board[tileIdx];
  if (!tile) {
    completeStep(room, p, now);
    return;
  }

  switch (tile.type) {
    case "start":
      p.lastActionText = "Qua ô Xuất Phát";
      completeStep(room, p, now);
      return;
    case "island":
      sendToLostIsland(room, p, "mắc kẹt tại Đảo Hoang (tối đa 3 lượt)!");
      completeStep(room, p, now);
      return;
    case "championship":
      if (ownedIndices(room, p.id).length > 0) {
        p.lastActionText = "Tổ chức Cúp Thế Giới";
        room.turnStage = "world_championship";
        room.phaseStartedAt = now;
        room.deadline = now + room.turnSeconds * 1000;
      } else {
        p.lastActionText = "Chưa có đất để đăng cai Cúp";
        logEvent(room, `${p.name} ghé Cúp Thế Giới nhưng chưa sở hữu thành phố nào.`);
        completeStep(room, p, now);
      }
      return;
    case "world_tour":
      p.worldTourReady = true;
      p.lastActionText = "Sẵn sàng Du Lịch Thế Giới";
      logEvent(room, `${p.name} đặt vé Du Lịch Thế Giới — lượt sau có thể bay tới bất kỳ ô nào!`);
      pushFx(room, "world_tour_ready", { actorId: p.id });
      completeStep(room, p, now);
      return;
    case "tax": {
      const worth = calcNetWorth(room, p);
      const tax = Math.max(50, Math.min(600, Math.round((worth * 0.1) / 10) * 10));
      p.lastActionText = `Nộp thuế ${formatMoney(tax)}`;
      logEvent(room, `${p.name} vào Sở Thuế, phải nộp ${formatMoney(tax)} (10% tài sản).`);
      chargeOrDebt(room, p, tax, "", "tax", tileIdx, now);
      return;
    }
    case "chance":
      resolveChance(room, p, now);
      return;
    case "city":
    case "resort": {
      if (!cell.owner) {
        const basePrice = tile.type === "resort" ? tile.price : tile.costs[0];
        if (p.cash >= basePrice) {
          room.turnStage = "buy";
          room.phaseStartedAt = now;
          room.deadline = now + room.turnSeconds * 1000;
        } else {
          p.lastActionText = `Không đủ tiền mua ${tile.name}`;
          logEvent(room, `${p.name} ghé ${tile.name} nhưng không đủ ${formatMoney(basePrice)}.`);
          completeStep(room, p, now);
        }
        return;
      }

      if (cell.owner === p.id) {
        if (tile.type === "city" && cell.level < 4 && p.cash >= upgradeCost(tile, cell.level, cell.level + 1)) {
          room.turnStage = "upgrade";
          room.phaseStartedAt = now;
          room.deadline = now + room.turnSeconds * 1000;
        } else {
          p.lastActionText = `Ghé thăm ${tile.name}`;
          completeStep(room, p, now);
        }
        return;
      }

      const owner = room.players.find(other => other.id === cell.owner);
      if (room.blackoutTile === tileIdx && (room.blackoutRoundsLeft ?? 0) > 0) {
        room.blackoutTile = -1;
        room.blackoutRoundsLeft = 0;
        p.lastActionText = `Miễn thuê tại ${tile.name} (Mất điện)`;
        logEvent(room, `${tile.name} đang mất điện — ${p.name} được miễn tiền thuê và điện đã khôi phục!`);
        enterTakeoverOrFinish(room, p, tileIdx, now);
        return;
      }
      const rent = calcTileRent(room, tileIdx);
      p.lastActionText = `Trả thuê ${formatMoney(rent)} tại ${tile.name}`;
      logEvent(room, `${p.name} trả ${formatMoney(rent)} tiền thuê tại ${tile.name} cho ${owner?.name ?? "chủ đất"}.`);
      chargeOrDebt(room, p, rent, cell.owner, "rent", tileIdx, now);
      return;
    }
  }
}

function executeMovement(room, p, d1, d2, now) {
  const from = p.tile;
  const steps = d1 + d2;
  const to = (from + steps) % 32;
  const passedStart = from + steps >= 32;
  const path = buildClockwisePath(from, steps);

  p.tile = to;
  pushFx(room, "pawn_move", { actorId: p.id, from, to, path, steps });

  if (passedStart) {
    p.cash += START_SALARY;
    logEvent(room, `${p.name} đi qua Xuất Phát, nhận ${formatMoney(START_SALARY)}.`);
    pushFx(room, "salary", { actorId: p.id, amount: START_SALARY });
  }

  resolveLanding(room, p, to, now);
}

function handleRoll(room, p, now) {
  if (room.turnStage !== "roll") fail("Không phải lúc tung xúc xắc.");
  const [d1, d2] = rollDicePair(room);
  const isDoubles = d1 === d2;
  const seq = (room.fxSeq ?? 0) + 1;
  room.lastDice = { d1, d2, isDoubles, seq };
  pushFx(room, "dice_roll", { actorId: p.id, d1, d2, isDoubles });

  if (p.islandTurns > 0) {
    if (isDoubles) {
      p.islandTurns = 0;
      room.rolledDoubles = false;
      p.doublesStreak = 0;
      p.lastActionText = `Tung đôi ${d1}-${d2} thoát Đảo!`;
      logEvent(room, `${p.name} tung đôi ${d1}-${d2} và thoát khỏi Đảo Hoang!`);
      executeMovement(room, p, d1, d2, now);
      return;
    }
    p.islandTurns -= 1;
    if (p.islandTurns === 0) {
      p.lastActionText = `Hết hạn Đảo, đi ${d1 + d2} bước`;
      logEvent(room, `${p.name} tung ${d1}-${d2}, hết lượt giam và rời Đảo Hoang!`);
      executeMovement(room, p, d1, d2, now);
      return;
    }
    p.lastActionText = `Kẹt Đảo (còn ${p.islandTurns} lượt)`;
    logEvent(room, `${p.name} tung ${d1}-${d2}, vẫn kẹt trên Đảo Hoang (còn ${p.islandTurns} lượt).`);
    room.rolledDoubles = false;
    advanceTurn(room, now);
    return;
  }

  if (isDoubles) {
    p.doublesStreak = (p.doublesStreak || 0) + 1;
    if (p.doublesStreak >= 3) {
      room.rolledDoubles = false;
      p.doublesStreak = 0;
      logEvent(room, `${p.name} tung 3 lần đôi liên tiếp (${d1}-${d2})!`);
      sendToLostIsland(room, p, "bị đưa ra Đảo Hoang vì tung 3 lần đôi!");
      advanceTurn(room, now);
      return;
    }
    room.rolledDoubles = true;
    logEvent(room, `${p.name} tung đôi ${d1}-${d2} (${d1 + d2} bước)!`);
  } else {
    room.rolledDoubles = false;
    p.doublesStreak = 0;
    logEvent(room, `${p.name} tung ${d1}-${d2} (${d1 + d2} bước).`);
  }

  executeMovement(room, p, d1, d2, now);
}

function handleIslandPay(room, p, now) {
  if (room.turnStage !== "roll" || p.islandTurns <= 0) fail("Bạn không ở trên Đảo Hoang.");
  if (p.cash < ISLAND_BAIL) fail(`Cần ${formatMoney(ISLAND_BAIL)} để thuê tàu rời đảo.`);
  p.cash -= ISLAND_BAIL;
  p.islandTurns = 0;
  p.lastActionText = "Trả phí rời Đảo Hoang";
  logEvent(room, `${p.name} chi ${formatMoney(ISLAND_BAIL)} thuê tàu rời Đảo Hoang.`);
  pushFx(room, "cash_delta", { actorId: p.id, amount: -ISLAND_BAIL });
  handleRoll(room, p, now);
}

function handleIslandCard(room, p, now) {
  if (room.turnStage !== "roll" || p.islandTurns <= 0) fail("Bạn không ở trên Đảo Hoang.");
  if (p.escapeCards <= 0) fail("Bạn chưa có Thẻ Thoát Đảo Hoang.");
  p.escapeCards -= 1;
  p.islandTurns = 0;
  p.lastActionText = "Dùng Thẻ Thoát Đảo";
  logEvent(room, `${p.name} dùng Thẻ Thoát Đảo Hoang!`);
  handleRoll(room, p, now);
}

function handleWorldTourSelect(room, p, destIdx, now) {
  if (room.turnStage !== "world_tour") fail("Không ở bước chọn điểm Du Lịch Thế Giới.");
  if (!Number.isInteger(destIdx) || destIdx < 0 || destIdx >= 32 || destIdx === 24) {
    fail("Điểm đến Du Lịch Thế Giới không hợp lệ.");
  }
  if (p.cash < WORLD_TOUR_FEE) fail(`Cần ${formatMoney(WORLD_TOUR_FEE)} phí bay.`);
  p.cash -= WORLD_TOUR_FEE;
  p.worldTourReady = false;
  const from = p.tile;
  const passedStart = destIdx < 24;
  p.tile = destIdx;
  p.lastActionText = `Bay tới ${BOARD_TILES[destIdx].name}`;
  logEvent(room, `${p.name} chi ${formatMoney(WORLD_TOUR_FEE)} bay thẳng tới ${BOARD_TILES[destIdx].name}!`);
  pushFx(room, "cash_delta", { actorId: p.id, amount: -WORLD_TOUR_FEE });
  pushFx(room, "jet_fly", { actorId: p.id, from, to: destIdx });

  if (passedStart) {
    p.cash += START_SALARY;
    logEvent(room, `${p.name} bay qua Xuất Phát, nhận ${formatMoney(START_SALARY)}.`);
    pushFx(room, "salary", { actorId: p.id, amount: START_SALARY });
  }
  resolveLanding(room, p, destIdx, now);
}

function handleBuy(room, p, level, now) {
  if (room.turnStage !== "buy") fail("Không ở bước mua bất động sản.");
  const tileIdx = p.tile;
  const tile = BOARD_TILES[tileIdx];
  const cell = room.board[tileIdx];
  if (!tile || !cell || cell.owner) fail("Ô đất này đã có chủ.");
  if (tile.type === "resort") {
    if (level !== 0) fail("Khu nghỉ dưỡng không xây thêm nhà.");
    if (p.cash < tile.price) fail("Không đủ tiền mặt.");
    p.cash -= tile.price;
    cell.owner = p.id;
    cell.level = 0;
    p.stats.buys += 1;
    p.lastActionText = `Mua ${tile.name}`;
    logEvent(room, `${p.name} mua Khu Nghỉ Dưỡng ${tile.name} (${formatMoney(tile.price)})!`);
    pushFx(room, "buy_prop", { actorId: p.id, tile: tileIdx, level: 0, cost: tile.price });
    completeStep(room, p, now);
    return;
  }
  if (tile.type !== "city") fail("Ô này không thể mua.");
  if (!Number.isInteger(level) || level < 0 || level > 2) fail("Lần mua đầu chỉ xây tối đa 2 Nhà.");
  const cost = cityInvested(tile, level);
  if (p.cash < cost) fail("Không đủ tiền mặt.");
  p.cash -= cost;
  cell.owner = p.id;
  cell.level = level;
  p.stats.buys += 1;
  if (level > 0) p.stats.upgrades += 1;
  p.lastActionText = `Mua ${tile.name} (${LEVEL_NAMES[level]})`;
  logEvent(room, `${p.name} mua ${tile.name} (${LEVEL_NAMES[level]}) với giá ${formatMoney(cost)}.`);
  pushFx(room, "buy_prop", { actorId: p.id, tile: tileIdx, level, cost });
  completeStep(room, p, now);
}

function handleUpgrade(room, p, targetLevel, now) {
  if (room.turnStage !== "upgrade") fail("Không ở bước nâng cấp công trình.");
  const tileIdx = p.tile;
  const tile = BOARD_TILES[tileIdx];
  const cell = room.board[tileIdx];
  if (!tile || tile.type !== "city" || cell.owner !== p.id) fail("Bạn không sở hữu thành phố này.");
  const maxTarget = cell.level <= 1 ? 3 : 4;
  if (!Number.isInteger(targetLevel) || targetLevel <= cell.level || targetLevel > maxTarget) {
    fail("Cấp nâng cấp không hợp lệ.");
  }
  const cost = upgradeCost(tile, cell.level, targetLevel);
  if (p.cash < cost) fail("Không đủ tiền nâng cấp.");
  p.cash -= cost;
  cell.level = targetLevel;
  p.stats.upgrades += 1;
  p.lastActionText = `Nâng ${tile.name} lên ${LEVEL_NAMES[targetLevel]}`;
  logEvent(room, `${p.name} nâng cấp ${tile.name} lên ${LEVEL_NAMES[targetLevel]} (${formatMoney(cost)}).`);
  pushFx(room, "upgrade_prop", { actorId: p.id, tile: tileIdx, level: targetLevel, cost });
  completeStep(room, p, now);
}

function handleTakeover(room, p, now) {
  if (room.turnStage !== "takeover") fail("Không ở bước mua lại thành phố.");
  const tileIdx = p.tile;
  const tile = BOARD_TILES[tileIdx];
  const cell = room.board[tileIdx];
  if (!tile || tile.type !== "city" || !cell.owner || cell.owner === p.id) fail("Không thể mua lại ô này.");
  if (cell.level >= 4) fail("Khách Sạn được bảo vệ vĩnh viễn, không thể mua lại!");
  const cost = calcTakeoverCost(tile, cell.level);
  if (p.cash < cost) fail("Không đủ tiền mua lại.");
  const prevOwner = room.players.find(other => other.id === cell.owner);
  p.cash -= cost;
  if (prevOwner && activeAlive(prevOwner)) prevOwner.cash += cost;
  cell.owner = p.id;
  p.stats.takeovers += 1;
  p.lastActionText = `Thâu tóm ${tile.name}!`;
  logEvent(room, `${p.name} chi ${formatMoney(cost)} mua đứt ${tile.name} từ ${prevOwner?.name ?? "đối thủ"}!`);
  pushFx(room, "takeover", { actorId: p.id, fromId: prevOwner?.id ?? "", tile: tileIdx, cost });
  completeStep(room, p, now);
}

function handleWorldChampionship(room, p, tileIdx, now) {
  if (room.turnStage !== "world_championship") fail("Không ở bước chọn Cúp Thế Giới.");
  const cell = room.board[tileIdx];
  if (!cell || cell.owner !== p.id) fail("Hãy chọn 1 bất động sản thuộc sở hữu của bạn.");
  const nextMult = room.wcMult < 2 ? 2 : Math.min(5, room.wcMult + 1);
  room.wcTile = tileIdx;
  room.wcMult = nextMult;
  p.lastActionText = `Cúp Thế Giới tại ${BOARD_TILES[tileIdx].name}`;
  logEvent(room, `${p.name} đặt Cúp Thế Giới tại ${BOARD_TILES[tileIdx].name} (tiền thuê x${nextMult})!`);
  pushFx(room, "wc_host", { actorId: p.id, tile: tileIdx, mult: nextMult });
  completeStep(room, p, now);
}

function settlePendingDebt(room, p, now) {
  const debt = room.pendingDebt;
  if (!debt || p.cash < debt.amount) return false;
  const creditor = debt.creditorId
    ? room.players.find(other => other.id === debt.creditorId && activeAlive(other))
    : null;
  p.cash -= debt.amount;
  if (creditor) {
    creditor.cash += debt.amount;
    if (debt.reason === "rent") {
      p.stats.rentPaid += debt.amount;
      creditor.stats.rentCollected += debt.amount;
    }
    pushFx(room, "cash_transfer", { fromId: p.id, toId: creditor.id, amount: debt.amount, reason: debt.reason });
  } else {
    pushFx(room, "cash_delta", { actorId: p.id, amount: -debt.amount, reason: debt.reason });
  }
  delete room.pendingDebt;
  logEvent(room, `${p.name} đã thanh toán đủ khoản nợ ${formatMoney(debt.amount)}.`);
  if (debt.reason === "rent" && debt.tileIdx >= 0) {
    enterTakeoverOrFinish(room, p, debt.tileIdx, now);
  } else {
    completeStep(room, p, now);
  }
  return true;
}

function sellOneProperty(room, p, tileIdx) {
  const cell = room.board[tileIdx];
  if (!cell || cell.owner !== p.id) fail("Bạn không sở hữu bất động sản này.");
  const tile = BOARD_TILES[tileIdx];
  const value = calcSellValue(tile, cell.level);
  p.cash += value;
  cell.owner = "";
  cell.level = 0;
  if (room.wcTile === tileIdx) {
    room.wcTile = -1;
    room.wcMult = 1;
  }
  if (room.blackoutTile === tileIdx) {
    room.blackoutTile = -1;
    room.blackoutRoundsLeft = 0;
  }
  logEvent(room, `${p.name} bán ${tile.name} thu về ${formatMoney(value)}.`);
  pushFx(room, "sell_prop", { actorId: p.id, tile: tileIdx, amount: value });
}

function handleSellProperties(room, p, tileIndices, now) {
  if (room.turnStage !== "debt" || !room.pendingDebt) fail("Không ở bước bán tài sản trả nợ.");
  const unique = [...new Set(tileIndices)].filter(i => Number.isInteger(i) && i >= 0 && i < 32);
  if (unique.length === 0) fail("Hãy chọn ít nhất 1 bất động sản để bán.");
  for (const idx of unique) {
    if (!room.board[idx] || room.board[idx].owner !== p.id) fail("Bạn không sở hữu bất động sản này.");
  }
  for (const idx of unique) {
    sellOneProperty(room, p, idx);
  }
  settlePendingDebt(room, p, now);
}

function handleSurrender(room, p, now) {
  if (room.turnStage !== "debt" || !room.pendingDebt) fail("Chỉ có thể tuyên bố phá sản khi đang nợ.");
  declareBankruptcy(room, p, room.pendingDebt.creditorId, now);
}

function handleAutoSell(room, p, now) {
  if (room.turnStage !== "debt" || !room.pendingDebt) fail("Không ở bước bán tài sản trả nợ.");
  const owned = ownedIndices(room, p.id).sort((a, b) => {
    const ta = BOARD_TILES[a];
    const tb = BOARD_TILES[b];
    const ma = ta.group && ta.group !== "RESORT" && hasColorMonopoly(room, p.id, ta.group) ? 1 : 0;
    const mb = tb.group && tb.group !== "RESORT" && hasColorMonopoly(room, p.id, tb.group) ? 1 : 0;
    if (ma !== mb) return ma - mb;
    return calcSellValue(ta, room.board[a].level) - calcSellValue(tb, room.board[b].level);
  });
  for (const idx of owned) {
    if (p.cash >= room.pendingDebt.amount) break;
    sellOneProperty(room, p, idx);
  }
  if (!settlePendingDebt(room, p, now)) {
    declareBankruptcy(room, p, room.pendingDebt.creditorId, now);
  }
}

function handlePass(room, p, now) {
  if (room.turnStage === "world_tour") {
    p.worldTourReady = false;
    room.turnStage = "roll";
    room.phaseStartedAt = now;
    room.deadline = now + room.turnSeconds * 1000;
    return;
  }
  if (["buy", "upgrade", "takeover", "world_championship"].includes(room.turnStage)) {
    completeStep(room, p, now);
    return;
  }
  fail("Không thể bỏ qua bước này.");
}

function handleTurnTimeout(room, now) {
  const p = room.players.find(pl => pl.id === room.turnId && activeAlive(pl));
  if (!p) {
    advanceTurn(room, now);
    return;
  }
  logEvent(room, `${p.name} hết thời gian lượt — hệ thống tự xử lý.`);
  switch (room.turnStage) {
    case "world_tour":
      p.worldTourReady = false;
      room.turnStage = "roll";
      handleRoll(room, p, now);
      return;
    case "roll":
      handleRoll(room, p, now);
      return;
    case "buy":
    case "upgrade":
    case "takeover":
    case "world_championship":
      completeStep(room, p, now);
      return;
    case "debt":
      handleAutoSell(room, p, now);
      return;
    default:
      advanceTurn(room, now);
  }
}

function advance(room, now) {
  if (room.phase !== "playing" || !room.deadline || now < room.deadline) return false;
  handleTurnTimeout(room, now);
  return true;
}

function begin(room, now) {
  room.phase = "playing";
  room.round = 1;
  room.board = emptyBoard();
  room.wcTile = -1;
  room.wcMult = 1;
  room.blackoutTile = -1;
  room.blackoutRoundsLeft = 0;
  room.rolledDoubles = false;
  room.chanceDeck = shuffle(CHANCE_CARDS.map(c => c.id));
  room.events = [];
  room.fxLog = [];
  delete room.pendingDebt;
  delete room.lastDice;
  delete room.winner;
  delete room.winnerId;
  delete room.winReason;
  delete room.summary;

  for (const p of room.players) {
    p.cash = room.startingCash;
    p.tile = 0;
    p.islandTurns = 0;
    p.escapeCards = 0;
    p.worldTourReady = false;
    p.doublesStreak = 0;
    p.bankrupt = !!p.left;
    p.lastActionText = "Khởi hành";
    p.stats = { buys: 0, upgrades: 0, takeovers: 0, rentPaid: 0, rentCollected: 0 };
  }

  const starter = room.players.find(activeAlive);
  if (!starter) fail("Không đủ người chơi hợp lệ.");
  logEvent(room, `Trận Cờ Tỷ Phú bắt đầu! Vốn khởi điểm ${formatMoney(room.startingCash)}.`);
  pushFx(room, "match_start", { actorId: starter.id });
  startTurn(room, starter, now);
}

function handleVoteAction(room, p, input, now) {
  const target = String(input.target ?? "");
  const isHost = room.host === p.id;

  if (room.phase === "lobby") {
    if (input.round == null || input.round < 1) fail("Yêu cầu không hợp lệ.");
    if (target.startsWith("cfg_")) {
      if (!isHost) fail("Chỉ chủ phòng được đổi cài đặt.");
      if (target.startsWith("cfg_cash_")) {
        const cash = Number(target.slice("cfg_cash_".length));
        if (!VALID_CASH.has(cash)) fail("Vốn khởi điểm không hợp lệ.");
        room.startingCash = cash;
        for (const pl of room.players) pl.cash = cash;
        return;
      }
      if (target.startsWith("cfg_rounds_")) {
        const rounds = Number(target.slice("cfg_rounds_".length));
        if (!VALID_ROUNDS.has(rounds)) fail("Số vòng tối đa không hợp lệ.");
        room.maxRounds = rounds;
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

  if (room.phase !== "playing") fail("Ván đấu chưa diễn ra hoặc đã kết thúc.");
  if (input.round !== room.round) fail("Vòng đấu đã thay đổi.");
  if (room.turnId !== p.id || !activeAlive(p)) fail("Chưa đến lượt của bạn.");

  if (target === "roll") return handleRoll(room, p, now);
  if (target === "island_pay") return handleIslandPay(room, p, now);
  if (target === "island_card") return handleIslandCard(room, p, now);
  if (target === "tour_skip" || target === "pass") return handlePass(room, p, now);
  if (target === "takeover") return handleTakeover(room, p, now);
  if (target === "sell_auto") return handleAutoSell(room, p, now);
  if (target === "surrender") return handleSurrender(room, p, now);

  if (target.startsWith("tour_")) {
    const dest = Number(target.slice("tour_".length));
    return handleWorldTourSelect(room, p, dest, now);
  }
  if (target.startsWith("buy_")) {
    const level = Number(target.slice("buy_".length));
    return handleBuy(room, p, level, now);
  }
  if (target.startsWith("upgrade_")) {
    const level = Number(target.slice("upgrade_".length));
    return handleUpgrade(room, p, level, now);
  }
  if (target.startsWith("wc_")) {
    const tileIdx = Number(target.slice("wc_".length));
    return handleWorldChampionship(room, p, tileIdx, now);
  }
  if (target.startsWith("sell_")) {
    const indices = target.slice("sell_".length).split("_").map(Number);
    return handleSellProperties(room, p, indices, now);
  }

  fail("Thao tác không hợp lệ.");
}

function handlePlayerExitMidMatch(room, p, now) {
  if (room.phase !== "playing") return;
  p.bankrupt = true;
  for (const cell of room.board) {
    if (cell.owner === p.id) {
      cell.owner = "";
      cell.level = 0;
      if (room.wcTile === cell.idx) {
        room.wcTile = -1;
        room.wcMult = 1;
      }
      if (room.blackoutTile === cell.idx) {
        room.blackoutTile = -1;
        room.blackoutRoundsLeft = 0;
      }
    }
  }
  if (room.turnId === p.id) {
    delete room.pendingDebt;
    room.rolledDoubles = false;
    advanceTurn(room, now);
  } else {
    checkVictory(room, now);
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
        cash: room.startingCash,
        tile: 0,
        islandTurns: 0,
        escapeCards: 0,
        worldTourReady: false,
        doublesStreak: 0,
        bankrupt: false,
        lastActionText: "",
        stats: { buys: 0, upgrades: 0, takeovers: 0, rentPaid: 0, rentCollected: 0 },
        lastChat
      }));
      Object.assign(room, {
        phase: "lobby",
        deadline: null,
        phaseStartedAt: now,
        round: 0,
        turnStage: "roll",
        board: emptyBoard(),
        wcTile: -1,
        wcMult: 1,
        blackoutTile: -1,
        blackoutRoundsLeft: 0,
        rolledDoubles: false,
        events: [],
        messages: [],
        fxLog: [],
        fxSeq: 0
      });
      delete room.turnId;
      delete room.pendingDebt;
      delete room.lastDice;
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
  const isMyTurn = room.phase === "playing" && activeAlive(p) && room.turnId === p.id;
  const tile = BOARD_TILES[p.tile] ?? BOARD_TILES[0];
  const cell = room.board?.[p.tile] ?? { idx: 0, owner: "", level: 0 };

  let buyOptions = [];
  if (isMyTurn && room.turnStage === "buy" && !cell.owner) {
    if (tile.type === "resort") {
      if (p.cash >= tile.price) buyOptions = [{ level: 0, label: "Khu Nghỉ Dưỡng", cost: tile.price, rent: tile.rents[0] }];
    } else if (tile.type === "city") {
      for (let lvl = 0; lvl <= 2; lvl++) {
        const cost = cityInvested(tile, lvl);
        if (p.cash >= cost) {
          buyOptions.push({ level: lvl, label: LEVEL_NAMES[lvl], cost, rent: tile.rents[lvl] });
        }
      }
    }
  }

  let upgradeOptions = [];
  if (isMyTurn && room.turnStage === "upgrade" && tile.type === "city" && cell.owner === p.id) {
    const maxTarget = cell.level <= 1 ? 3 : 4;
    const monoMult = hasColorMonopoly(room, p.id, tile.group) ? 2 : 1;
    const wc = room.wcTile === tile.idx ? Math.max(1, room.wcMult || 1) : 1;
    for (let lvl = cell.level + 1; lvl <= maxTarget; lvl++) {
      const cost = upgradeCost(tile, cell.level, lvl);
      if (p.cash >= cost) {
        upgradeOptions.push({
          level: lvl,
          label: LEVEL_NAMES[lvl],
          cost,
          rent: tile.rents[lvl] * monoMult * wc
        });
      }
    }
  }

  let takeoverInfo = null;
  if (isMyTurn && room.turnStage === "takeover" && tile.type === "city" && cell.owner && cell.owner !== p.id && cell.level < 4) {
    const cost = calcTakeoverCost(tile, cell.level);
    const ownerName = room.players.find(other => other.id === cell.owner)?.name ?? "";
    takeoverInfo = { tileIdx: tile.idx, name: tile.name, level: cell.level, cost, ownerName };
  }

  return {
    game: "monopoly",
    code: room.code,
    host: room.host,
    startingCash: room.startingCash,
    maxRounds: room.maxRounds,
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
    rolledDoubles: !!room.rolledDoubles,
    wcTile: room.wcTile ?? -1,
    wcMult: room.wcMult ?? 1,
    blackoutTile: room.blackoutTile ?? -1,
    blackoutRoundsLeft: room.blackoutRoundsLeft ?? 0,
    lastDice: room.lastDice ?? undefined,
    pendingDebt: room.pendingDebt ?? undefined,
    board: room.board.map(c => ({ idx: c.idx, owner: c.owner || "", level: c.level || 0 })),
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
      avatar: other.avatar ?? "0",
      seatIndex: idx,
      left: !!other.left,
      bankrupt: !!other.bankrupt,
      cash: other.cash ?? 0,
      netWorth: calcNetWorth(room, other),
      tile: other.tile ?? 0,
      islandTurns: other.islandTurns ?? 0,
      escapeCards: other.escapeCards ?? 0,
      worldTourReady: !!other.worldTourReady,
      doublesStreak: other.doublesStreak ?? 0,
      resorts: countOwnedResorts(room, other.id),
      monopolies: countColorMonopolies(room, other.id),
      properties: ownedIndices(room, other.id).length,
      lastActionText: other.lastActionText || undefined,
      stats: finished ? (other.stats ?? {}) : undefined
    })),
    me: {
      id: p.id,
      avatar: p.avatar ?? "0",
      cash: p.cash ?? 0,
      netWorth: calcNetWorth(room, p),
      tile: p.tile ?? 0,
      islandTurns: p.islandTurns ?? 0,
      escapeCards: p.escapeCards ?? 0,
      worldTourReady: !!p.worldTourReady,
      bankrupt: !!p.bankrupt,
      canAct: isMyTurn,
      canRoll: isMyTurn && room.turnStage === "roll",
      canPayBail: isMyTurn && room.turnStage === "roll" && p.islandTurns > 0 && p.cash >= ISLAND_BAIL,
      canUseEscapeCard: isMyTurn && room.turnStage === "roll" && p.islandTurns > 0 && p.escapeCards > 0,
      canBuy: buyOptions.length > 0,
      buyOptions,
      canUpgrade: upgradeOptions.length > 0,
      upgradeOptions,
      canTakeover: !!takeoverInfo && p.cash >= takeoverInfo.cost,
      takeoverInfo: takeoverInfo ?? undefined,
      canSelectWc: isMyTurn && room.turnStage === "world_championship",
      canSelectWorldTour: isMyTurn && room.turnStage === "world_tour",
      mustResolveDebt: isMyTurn && room.turnStage === "debt",
      ownedTiles: ownedIndices(room, p.id),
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
  const host = member(owner, nickname, options?.avatar ?? "0", cfg.startingCash);
  const record = {
    meta: { owner, salt, game: "monopoly" },
    presence: { lastSeen: now },
    core: {
      game: "monopoly",
      code,
      host: owner,
      proof,
      startingCash: cfg.startingCash,
      maxRounds: cfg.maxRounds,
      turnSeconds: cfg.turnSeconds,
      players: [host],
      phase: "lobby",
      round: 0,
      turnStage: "roll",
      board: emptyBoard(),
      wcTile: -1,
      wcMult: 1,
      blackoutTile: -1,
      blackoutRoundsLeft: 0,
      rolledDoubles: false,
      events: [],
      messages: [],
      fxLog: [],
      fxSeq: 0
    },
    private: {}
  };
  if (Array.isArray(options?.diceQueue) && options.diceQueue.length > 0) {
    record.core._testDice = options.diceQueue.map(pair => [pair[0], pair[1]]);
  }
  publish(record, now);
  return serializable(record);
}

function normalizeRoom(room) {
  const cfg = sanitizeConfig({
    startingCash: room.startingCash,
    maxRounds: room.maxRounds,
    turnSeconds: room.turnSeconds
  });
  room.game = "monopoly";
  room.startingCash = cfg.startingCash;
  room.maxRounds = cfg.maxRounds;
  room.turnSeconds = cfg.turnSeconds;
  room.turnStage ??= "roll";
  room.wcTile = Number.isInteger(room.wcTile) ? room.wcTile : -1;
  room.wcMult = Number.isInteger(room.wcMult) ? room.wcMult : 1;
  room.blackoutTile = Number.isInteger(room.blackoutTile) ? room.blackoutTile : -1;
  room.blackoutRoundsLeft = Number.isInteger(room.blackoutRoundsLeft) ? room.blackoutRoundsLeft : 0;
  room.rolledDoubles = !!room.rolledDoubles;

  if (!Array.isArray(room.board) || room.board.length !== 32) {
    const existing = room.board ?? {};
    room.board = BOARD_TILES.map(t => ({
      idx: t.idx,
      owner: existing[t.idx]?.owner ?? "",
      level: existing[t.idx]?.level ?? 0
    }));
  } else {
    for (let i = 0; i < 32; i++) {
      room.board[i] ??= { idx: i, owner: "", level: 0 };
      room.board[i].idx = i;
      room.board[i].owner ??= "";
      room.board[i].level ??= 0;
    }
  }

  room.players ??= [];
  for (const p of room.players) {
    p.cash ??= room.startingCash;
    p.tile ??= 0;
    p.islandTurns ??= 0;
    p.escapeCards ??= 0;
    p.worldTourReady ??= false;
    p.doublesStreak ??= 0;
    p.bankrupt ??= false;
    p.stats ??= { buys: 0, upgrades: 0, takeovers: 0, rentPaid: 0, rentCollected: 0 };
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
          if (room.players.filter(present).length >= MAX_PLAYERS) fail("Phòng đã đầy (tối đa 6 người).");
          const guest = member(uid, command.name, freeAvatar(room), room.startingCash);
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
