export const factions = { light: "Ánh Sáng", dark: "Bóng Tối", neutral: "Trung lập" };
const roles = {
  village: ["Dân Làng", "Tìm Bóng Tối qua thảo luận và bỏ phiếu."],
  doctor: ["Doctor", "Bảo vệ một người khác khỏi đòn thường trong đêm."],
  mad: ["Mad / Insane", "Thuộc Ánh Sáng và tin mình giữ một vai khác."],
  police: ["Police", "Chặn hành động đêm của một người. Không chọn lại cùng người hai đêm liên tiếp."],
  lookout: ["Lookout", "Canh một nhà để biết ai đã ghé trong đêm."],
  investigator: ["Investigator", "Xem danh sách các vai có thể có của một người."],
  trapper: ["Trapper", "Đặt bẫy để hủy hành động của người ghé nhà đầu tiên."],
  tracker: ["Tracker", "Theo dấu một người để biết họ đã đến nhà nào."],
  snitch: ["Snitch", "Công bố vai của một người cho cả làng. Dùng một lần mỗi ván."],
  provoker: ["Provoker", "Cộng hai phiếu bất lợi cho một người trong ngày tiếp theo. Dùng một lần mỗi ván."],
  cleaner: ["Cleaner", "Che vai của người được chọn nếu họ bị loại trong đêm này hoặc phiên bỏ phiếu kế tiếp."],
  blamer: ["Blamer", "Gán một vai Bóng Tối giả cho mục tiêu khi vai của họ bị điều tra hoặc công bố."],
  survivor: ["Survivor", "Bật khiên tự bảo vệ, tối đa ba lần. Cùng thắng nếu còn sống cuối ván."],
  serial: ["Serial Killer", "Có thể hạ một người mỗi hai đêm. Sống một mình để thắng."],
  thief: ["Thief", "Thử hạ một người đúng một lần. Nếu thành công, nhận vai và phe của người đó. Sống đến cuối nếu vẫn là Thief."],
  sorcerer: ["Sorcerer", "Đoán đúng vai sẽ hạ mục tiêu xuyên khiên. Đoán sai lần thứ hai sẽ tự bị loại."],
  haunter: ["Haunter", "Đặt nến tại một nhà. Thắng nếu tự bị bỏ phiếu loại và có thể ám mục tiêu đã đánh dấu vào đêm sau."],
  shade: ["Kẻ Dập Đèn", "Bỏ phiếu hạ sát cùng Bóng Tối mỗi đêm."],
  keeper: ["Người Giữ Lửa", "Chọn một người để bảo vệ trong đêm."],
  courier: ["Người Đưa Tin", "Dự đoán người bị bỏ phiếu loại và sống đến cuối để cùng thắng."],
  bell: ["Người Gác Chuông", "Đánh dấu một người để công bố phe nếu họ bị loại trong đêm."]
};
const dual = ["police", "lookout", "investigator", "trapper", "tracker", "provoker"];
const nativeDark = ["cleaner", "blamer"];
const clues = ["lookout", "investigator", "tracker"];
const neutrals = ["survivor", "serial", "thief", "sorcerer", "haunter"];
const legacyIds = ["shade", "keeper", "courier", "bell"];
const roleOptions = Object.keys(roles).filter(id => !legacyIds.includes(id));

function randomIndex(count) {
  const ceiling = 2 ** 32 - 2 ** 32 % count;
  let n;
  do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= ceiling);
  return n % count;
}

function pick(items) { return items[randomIndex(items.length)]; }

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function dealRoles(size) {
  const darkCount = size <= 7 ? 1 : size <= 11 ? 2 : 3;
  const nativeCount = randomIndex(darkCount + 1);
  const dark = [
    ...shuffle(nativeDark).slice(0, nativeCount),
    ...(nativeCount === 3 ? [pick(nativeDark)] : []),
    ...shuffle(dual).slice(0, darkCount - nativeCount)
  ];
  const neutral = size >= 8 ? [pick(neutrals)] : [];
  if (size >= 13 && neutral[0] !== "survivor") neutral.push("survivor");
  const lightCount = size - dark.length - neutral.length;
  const light = ["doctor", pick(clues)];
  const reserve = size >= 7 ? 1 : 0;
  const pool = [...dual, "snitch", ...(size >= 8 ? ["mad"] : [])].filter(role => !light.includes(role));
  light.push(...shuffle(pool).slice(0, lightCount - light.length - reserve));
  while (light.length < lightCount) light.push("village");
  return shuffle([
    ...dark.map(role => ({ role, faction: "dark" })),
    ...neutral.map(role => ({ role, faction: "neutral" })),
    ...light.map(role => ({ role, faction: "light" }))
  ]).map(card => card.role === "mad" ? { ...card, cover: pick(["doctor", ...dual, "snitch"]) } : card);
}

export function factionOf(player) {
  return player.faction ?? (["shade", "cleaner", "blamer"].includes(player.role) ? "dark" :
    [...neutrals, "courier"].includes(player.role) ? "neutral" : "light");
}

const colors = [
  ["Đỏ", "#b63e51"], ["Cam", "#a95025"], ["Vàng", "#986918"], ["Ô liu", "#677a32"],
  ["Lục", "#317a57"], ["Ngọc", "#268277"], ["Lam", "#276cc0"], ["Chàm", "#464fac"],
  ["Tím", "#8650a5"], ["Hồng", "#ab477e"], ["Nâu", "#8c5a42"], ["Xám", "#626d7f"],
  ["Xanh đậm", "#305a78"], ["Đỏ rượu", "#893956"], ["Xanh rêu", "#48693a"], ["Đồng", "#986538"]
];

export function seatColor(index) { return colors[index % colors.length]; }

export function roleName(role) { return roles[role]?.[0] ?? "Không rõ"; }
export function roleCard(player) {
  if (!player.role) return undefined;
  const display = player.cover ?? player.role;
  return [roleName(display), factions[factionOf(player)], roles[display]?.[1]];
}

export function alive(p) { return p.alive && !p.left; }
const effectiveRole = p => p.cover ?? p.role;
const singleUse = ["snitch", "provoker", "thief"];

export function canUseSkill(player, round) {
  if (!alive(player)) return false;
  const role = effectiveRole(player);
  if (!role || role === "village" || role === "shade") return false;
  if (singleUse.includes(role)) return !player.uses;
  if (role === "survivor") return (player.uses ?? 0) < 3;
  if (role === "serial") return !player.lastUse || round >= player.lastUse + 2;
  if (role === "haunter" && player.armed) return false;
  return true;
}

export function nightPanel(room, player) {
  if (room.phase !== "night") return undefined;
  const role = effectiveRole(player);
  const skill = canUseSkill(player, room.round);
  const kill = alive(player) && factionOf(player) === "dark";
  const targets = room.players.filter(target => alive(target) &&
    (role === "survivor" ? target === player : target !== player || role === "keeper") &&
    (role !== "police" || player.lastPoliceTarget !== target.id || player.lastPoliceRound !== room.round - 1));
  return {
    skill, kill, targets: skill ? targets.map(p => p.id) : [],
    skillSelected: room.actions[player.id]?.target ?? null,
    guessSelected: room.actions[player.id]?.guess ?? null,
    killSelected: room.kills[player.id] ?? null,
    guesses: role === "sorcerer" ? roleOptions.map(id => ({ id, name: roleName(id) })) : []
  };
}

export function recordNight(room, player, encoded) {
  if (room.phase !== "night" || !alive(player) || typeof encoded !== "string") return false;
  const panel = nightPanel(room, player);
  if (encoded.startsWith("kill-")) {
    const id = encoded.slice(5);
    const target = room.players.find(p => p.id === id && alive(p) && factionOf(p) !== "dark");
    if (!panel.kill || (id !== "skip" && !target)) return false;
    room.kills[player.id] = id;
    return true;
  }
  const match = /^(?:skill-)?(.+?)(?:--role-([a-z]+))?$/.exec(encoded);
  if (!match || !panel.skill) return false;
  const [, target, guess] = match;
  if (target !== "skip" && !panel.targets.includes(target)) return false;
  if (panel.guesses.length && target !== "skip" && !panel.guesses.some(option => option.id === guess)) return false;
  if ((!panel.guesses.length || target === "skip") && guess) return false;
  room.actions[player.id] = { target, guess };
  return true;
}

export function allNightChoices(room) {
  const living = room.players.filter(alive);
  const acting = living.filter(p => canUseSkill(p, room.round) || factionOf(p) === "dark");
  return acting.length > 0 && acting.every(p =>
    (!canUseSkill(p, room.round) || room.actions[p.id]) &&
    (factionOf(p) !== "dark" || room.kills[p.id]));
}

export function revealedRole(player) {
  return player.hiddenRole ? "Không rõ" : roleName(player.framedAs ?? player.role);
}

export function appendIntel(player, text) {
  player.intel = [...(player.intel ?? []).slice(-7), text];
}

function reportFindings(room, action, visits, log) {
  const { actor, target, role } = action;
  const makeBelieve = actor.role === "mad";
  const visible = visits.filter(v => v.actor.role !== "serial" && (v.actor.role !== "mad" || v.actor.cover === "doctor"));
  const nearby = room.players.filter(p => alive(p) && p !== actor);
  let result;
  if (role === "lookout") {
    const visitors = makeBelieve ? shuffle(nearby).slice(0, randomIndex(3))
      : [...new Set(visible.filter(v => v.target === target).map(v => v.actor))];
    const names = visitors.map(p => p.name + " (" + seatColor(room.players.indexOf(p))[0] + ")");
    result = names.length ? names.length + " lượt ghé: " + names.join(", ") : "Không thấy ai";
  } else if (role === "tracker") {
    const names = makeBelieve ? shuffle(nearby).slice(0, randomIndex(2)).map(p => p.name)
      : [...new Set(visible.filter(v => v.actor === target).map(v => v.target.name))];
    result = names.length ? names.join(", ") : "Không thấy dấu";
  } else if (role === "investigator") {
    const apparent = makeBelieve ? pick(roleOptions) : target.framedAs ?? target.role;
    result = shuffle([apparent, ...shuffle(roleOptions.filter(id => id !== apparent)).slice(0, 2)]).map(roleName).join(", ");
  } else {
    result = makeBelieve ? roleName(pick(roleOptions)) : revealedRole(target);
    if (!makeBelieve) log(`Snitch công bố vai của ${target.name}: ${result}.`);
  }
  appendIntel(actor, `Đêm ${room.round} · ${target.name}: ${result}.`);
}

function chooseStrike(room, players, blocked) {
  const votes = new Map();
  for (const actor of players.values()) {
    const target = players.get(room.kills[actor.id]);
    if (target && factionOf(actor) === "dark" && factionOf(target) !== "dark" && !blocked.has(actor.id)) {
      if (!votes.has(target.id)) votes.set(target.id, []);
      votes.get(target.id).push(actor);
    }
  }
  const ranked = [...votes].sort((a, b) => b[1].length - a[1].length);
  if (!ranked.length || ranked[0][1].length === ranked[1]?.[1].length) return undefined;
  return { actor: ranked[0][1][0], target: players.get(ranked[0][0]), role: "strike" };
}

export function playNight(room, log) {
  const players = new Map(room.players.filter(alive).map(p => [p.id, p]));
  const actions = [...players.values()].flatMap(actor => {
    if (!canUseSkill(actor, room.round)) return [];
    const choice = room.actions[actor.id];
    const target = players.get(choice?.target);
    if (!target) return [];
    return [{ actor, target, role: effectiveRole(actor), guess: choice.guess }];
  });
  const blocked = new Set();
  const blockable = p => !["serial", "sorcerer"].includes(p.role);
  const real = a => a.actor.role !== "mad";
  // Police resolve first and simultaneously, then traps resolve in seat order.
  for (const a of actions.filter(a => a.role === "police")) {
    a.actor.lastPoliceTarget = a.target.id;
    a.actor.lastPoliceRound = room.round;
    if (real(a) && blockable(a.target)) blocked.add(a.target.id);
  }
  let strike = chooseStrike(room, players, blocked);
  const moves = a => !["survivor", "sorcerer"].includes(a.role);
  const routes = [...actions, ...(strike ? [strike] : [])].filter(moves);
  // A trap only catches one visitor at its house. A blocked trap is skipped.
  for (const a of actions.filter(a => a.role === "trapper" && real(a))) {
    if (blocked.has(a.actor.id)) continue;
    const visitor = routes.find(v => v.target === a.target && v.actor !== a.actor &&
      moves(v) && blockable(v.actor) && !blocked.has(v.actor.id) && (real(v) || v.actor.cover === "doctor"));
    if (visitor) blocked.add(visitor.actor.id);
  }
  if (strike && blocked.has(strike.actor.id)) strike = undefined;
  const successful = actions.filter(a => !blocked.has(a.actor.id) || a.role === "police");
  const visits = [...successful, ...(strike ? [strike] : [])].filter(moves);
  const protectedIds = new Set();
  const concealed = new Set();
  room.penalties = {};
  const strikes = strike ? [strike] : [];
  const deaths = new Map();
  const eliminate = (target, source) => { if (!deaths.has(target.id)) deaths.set(target.id, { target, source }); };
  for (const a of successful) {
    const { actor, target, role } = a;
    if (singleUse.includes(role) || role === "survivor") actor.uses = (actor.uses ?? 0) + 1;
    if (!real(a)) continue;
    if (role === "doctor" || role === "keeper" || role === "survivor") protectedIds.add(target.id);
    if (role === "cleaner") concealed.add(target.id);
    if (role === "blamer") target.framedAs ??= pick([...nativeDark, ...dual]);
    if (role === "provoker") room.penalties[target.id] = 2;
    if (role === "haunter") actor.candle = target.id;
    if (role === "courier") actor.prediction = target.id;
    if (role === "serial") actor.lastUse = room.round;
    if (role === "serial" || role === "thief") strikes.push(a);
    if (role === "sorcerer") {
      if (target.role === a.guess) eliminate(target, a);
      else {
        actor.misses = (actor.misses ?? 0) + 1;
        appendIntel(actor, `Đêm ${room.round}: đoán sai (${actor.misses}/2).`);
        if (actor.misses === 2) eliminate(actor, a);
      }
    }
  }
  room.concealed = Object.fromEntries([...concealed].map(id => [id, true]));
  for (const a of successful.filter(a => [...clues, "snitch"].includes(a.role))) reportFindings(room, a, visits, log);
  for (const ghost of room.players.filter(p => p.armed)) {
    const target = players.get(ghost.candle);
    if (target) eliminate(target, { actor: ghost, role: "haunter" });
    ghost.armed = false;
  }
  for (const a of strikes) {
    if (!protectedIds.has(a.target.id)) eliminate(a.target, a);
    else log(`Đêm ${room.round}: ${a.target.name} được cứu (+).`);
  }
  for (const { target } of deaths.values()) {
    target.alive = false;
    target.hiddenRole = concealed.has(target.id);
    log(`Đêm ${room.round}: ${target.name} bị loại · ${revealedRole(target)}.`);
  }
  for (const { target, source } of deaths.values()) {
    if (source.role !== "thief" || !alive(source.actor) || source.actor.role !== "thief") continue;
    Object.assign(source.actor, { role: target.role, faction: factionOf(target), uses: 0, misses: 0 });
    if (target.cover) source.actor.cover = target.cover;
    appendIntel(source.actor, `Bạn đã nhận vai ${roleName(target.role)}.`);
  }
  if (!deaths.size) log(`Đêm ${room.round}: tất cả người còn trong ván đều trở về.`);
}


