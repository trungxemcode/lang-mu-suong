export const factions = {
  light: "Innocent (Dân Làng)",
  dark: "Imposter (Kẻ Mạo Danh)",
  neutral: "Neutral (Trung Lập)"
};

const roles = {
  village: ["Villager (Dân Làng)", "Ban đêm bạn ở nhà. Ban ngày hãy so sánh lời kể, tìm điểm mâu thuẫn và bỏ phiếu loại người bạn nghi thuộc phe Imposter."],
  doctor: ["Doctor (Bác Sĩ)", "Luôn thuộc phe Innocent. Mỗi đêm chọn một người khác để bảo vệ khỏi đòn hạ sát thường (không thể tự cứu). Nếu cứu thành công, dấu (+) xanh hiện lên và bạn nhận báo cáo sáng hôm sau. Tia sét của Sorcerer và đòn ám của Haunter xuyên qua bảo vệ."],
  mad: ["Insane (Người Điên)", "Luôn thuộc phe Innocent. Bạn được cấp thẻ của một vai Innocent khác và thấy mình di chuyển như vai đó, nhưng thực tế bạn vẫn ở nhà — hành động không có tác dụng thật, không để lại dấu chân và báo cáo bị trộn ngẫu nhiên."],
  police: ["Police (Cảnh Sát)", "Khóa cửa nhà mục tiêu trước khi các vai khác hành động. Người bị khóa mất kỹ năng và lượt hạ sát đêm đó. Bạn không được khóa cùng một người hai đêm liên tiếp. Không chặn được Serial Killer và kỹ năng tại chỗ (Sorcerer, Survivor). Hai Police khóa lẫn nhau sẽ cùng mất lượt."],
  lookout: ["Lookout (Người Quan Sát)", "Mỗi đêm canh trước một nhà để xem có bao nhiêu người thật sự ghé thăm, kèm tên và màu của họ vào sáng hôm sau. Bạn không thấy Serial Killer và không thấy Insane (vì Insane thực tế không rời nhà)."],
  investigator: ["Investigator (Điều Tra Viên)", "Mỗi đêm điều tra một nhà và nhận 2 vai có thể xảy ra (trong đó có vai thật). Nếu mục tiêu đã bị Blamer đổ tội, kết quả chứa vai Imposter giả thay cho vai thật. Tên vai không tự xác nhận phe của người đó."],
  trapper: ["Trapper (Thợ Bẫy)", "Mỗi đêm đặt bẫy trước cửa nhà một người sau khi khóa cửa đã xử lý. Vị khách đầu tiên đủ điều kiện sẽ mắc bẫy và mất hành động đêm đó. Serial Killer và Insane không kích hoạt bẫy thật."],
  tracker: ["Tracker (Người Theo Dõi)", "Mỗi đêm đổ sơn trước cửa một nhà để theo dấu chân. Sáng hôm sau bạn biết người đó đã đi tới nhà nào. Nếu mục tiêu là Insane hoặc Serial Killer, bạn sẽ không thấy dấu chân nào rời khỏi nhà."],
  snitch: ["Snitch (Kẻ Chỉ Điểm)", "Một lần mỗi ván, chọn một người vào ban đêm để công bố tên vai của họ với cả làng khi trời sáng. Nếu họ bị Blamer đổ tội, cả làng sẽ thấy vai giả. Nếu mục tiêu chết ngay trong đêm đó, lượt dùng được hoàn lại."],
  provoker: ["Provoker (Kẻ Khiêu Khích)", "Tối đa hai lần mỗi ván, chọn một người vào ban đêm để gây áp lực trước nhà. Ở phiên bỏ phiếu kế tiếp, người đó chịu sẵn 2 phiếu bất lợi. Nếu mục tiêu chết trong đêm đó, lượt dùng được hoàn lại."],
  cleaner: ["Cleaner (Người Dọn Dẹp)", "Mỗi đêm dọn dẹp tại nhà một người. Nếu người đó bị loại trong đêm đó hoặc phiên bỏ phiếu kế tiếp, vai công bố sẽ bị che thành Không rõ (Đã dọn sạch). Ưu tiên hơn dấu của Blamer."],
  blamer: ["Blamer (Kẻ Đổ Tội)", "Mỗi đêm chọn một người để gán cho họ một vai Imposter giả. Dấu này tồn tại đến hết ván và đánh lạc hướng Investigator, Snitch cũng như kết quả công bố khi bị loại."],
  survivor: ["Survivor (Người Sống Sót)", "Bạn có 3 lượt dựng khiên tự bảo vệ trong đêm. Khiên chặn đòn hạ sát thường, nhưng tia sét của Sorcerer và đòn ám của Haunter vẫn xuyên qua."],
  serial: ["Serial Killer (Sát Nhân Hàng Loạt)", "Mỗi đêm chọn một mục tiêu để hạ sát. Bạn vượt qua khóa cửa của Police, tránh bẫy của Trapper và không bị Lookout hay Tracker phát hiện. Doctor vẫn có thể cứu mục tiêu của bạn."],
  thief: ["Thief (Kẻ Trộm)", "Bạn có một lượt ám sát duy nhất và có thể để dành. Nếu đòn của bạn trực tiếp loại mục tiêu và bạn còn sống, bạn cướp luôn vai và phe của người đó. Gặp bảo vệ vẫn tính là đã dùng lượt; bị khóa cửa thì giữ lại lượt."],
  sorcerer: ["Sorcerer (Pháp Sư)", "Chọn một người và đoán đúng vai thật của họ để giáng sét loại mục tiêu, xuyên qua mọi bảo vệ. Nếu đoán sai, tia sét phản lại loại chính bạn ngay lập tức. Bạn có thể bỏ qua khi chưa chắc chắn."],
  haunter: ["Haunter (Hồn Ma)", "Mỗi đêm đặt hoặc đổi nến sang nhà một người. Nếu bị cả làng bỏ phiếu trục xuất vào ban ngày, bạn thắng ngay và đêm kế tiếp sẽ ám loại mục tiêu đang giữ nến (xuyên bảo vệ)."],
  shade: ["Imposter (Kẻ Mạo Danh)", "Chọn mục tiêu hạ sát ban đêm."],
  keeper: ["Guardian (Người Giữ Lửa)", "Chọn một người để bảo vệ khỏi đòn thường trong đêm."],
  courier: ["Courier (Người Đưa Tin)", "Chọn người mà bạn dự đoán sẽ bị bỏ phiếu loại vào ngày kế tiếp."],
  bell: ["Bellkeeper (Người Gác Chuông)", "Chọn một người để đánh dấu trong đêm."]
};

const neutralGoals = {
  survivor: "Bạn cùng thắng nếu còn sống khi ván đấu kết thúc.",
  serial: "Bạn thắng khi là người duy nhất còn sống.",
  thief: "Nếu vẫn giữ vai Thief và còn sống đến cuối trận, bạn cùng thắng. Nếu cướp được vai, bạn theo điều kiện thắng của vai và phe mới.",
  sorcerer: "Bạn thắng khi là người duy nhất còn sống.",
  haunter: "Bạn thắng nếu bị cả làng bỏ phiếu trục xuất vào ban ngày.",
  courier: "Bạn cùng thắng nếu từng dự đoán đúng người bị bỏ phiếu loại và còn sống đến cuối."
};

const dual = ["police", "lookout", "investigator", "tracker", "trapper", "provoker"];
const nativeDark = ["cleaner", "blamer"];
const clues = ["lookout", "investigator", "tracker"];
const neutrals = ["survivor", "serial", "thief", "sorcerer", "haunter"];
// Existing matches can finish with roles dealt before this roster change.
const retired = ["village"];
const legacyIds = ["shade", "keeper", "courier", "bell"];
const roleOptions = Object.keys(roles).filter(id => !legacyIds.includes(id) && !retired.includes(id));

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

export const villageSkills = ["doctor", ...dual, "snitch"];
export const defaultVillageSkills = ["doctor", "police", "lookout", "investigator"];

export function selectVillageSkills(skills = defaultVillageSkills) {
  if (!Array.isArray(skills) || skills.length !== 4 || new Set(skills).size !== 4 ||
      !skills.every(role => villageSkills.includes(role))) {
    throw new Error("Hãy chọn 4 vai kỹ năng khác nhau.");
  }
  return [...skills];
}

export function restoreVillageSkills(skills) {
  const allowed = Array.isArray(skills) ? skills.filter(role => villageSkills.includes(role)) : [];
  return [...new Set([...allowed, ...defaultVillageSkills])].slice(0, 4);
}

export function villageLineup(size, skills) {
  const pool = selectVillageSkills(skills);
  const orderedPool = [...pool, ...villageSkills.filter(role => !pool.includes(role))];
  const dark = size >= 15 ? 3 : size >= 7 ? 2 : 1;
  const neutral = size < 7 ? size - 5 : 2 - (size - dark) % 2;
  const pairs = (size - dark - neutral) / 2;
  return {
    skills: orderedPool.slice(0, pairs),
    mad: pairs, dark, neutral
  };
}

export function dealRoles(size, skills) {
  const lineup = villageLineup(size, skills);
  const usedReal = new Set(lineup.skills);
  const darkPool = [...nativeDark, ...dual.filter(role => !usedReal.has(role))];
  const covers = [...usedReal];
  const sleepwalkers = Array.from({ length: lineup.mad }, () => ({
    role: "mad", faction: "light", cover: pick(covers)
  }));
  return shuffle([
    ...shuffle(darkPool).slice(0, lineup.dark).map(role => ({ role, faction: "dark" })),
    ...shuffle(neutrals).slice(0, lineup.neutral).map(role => ({ role, faction: "neutral" })),
    ...lineup.skills.map(role => ({ role, faction: "light" })),
    ...sleepwalkers
  ]);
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
  const exposedMad = player.alive === false && player.role === "mad" && player.cover;
  const display = exposedMad ? "mad" : (player.cover ?? player.role);
  const title = exposedMad ? `Insane · ${roleName(player.cover)}` : roleName(display);
  const faction = factionOf(player);
  const description = roles[display]?.[1] ?? "";
  const extra = faction === "dark"
    ? " Ban đêm phe Imposter có chat mật và 1 lượt hạ sát chung mỗi đêm. Nếu còn từ 2 Imposter trở lên, mỗi người chọn đi hạ sát hoặc dùng kỹ năng riêng. Khi chỉ còn 1 Imposter, bạn có thể làm cả hai."
    : "";
  const goal = faction === "dark"
    ? "Phe Imposter thắng khi số người phe mình còn sống bằng hoặc vượt số người còn lại, sau khi các vai Neutral có thể hạ sát độc lập đã bị loại."
    : faction === "light"
      ? "Phe Innocent thắng khi còn ít nhất một người Innocent và đã loại hết Imposter cùng các vai Neutral có thể hạ sát độc lập."
      : neutralGoals[display];
  return [title, factions[faction], description + extra, goal, faction];
}

export function alive(p) { return p.alive && !p.left; }
const effectiveRole = p => p.cover ?? p.role;

export function canUseSkill(player, round) {
  if (!alive(player)) return false;
  const role = effectiveRole(player);
  if (!role || role === "village" || role === "shade") return false;
  if (role === "snitch" || role === "thief") return !player.uses;
  if (role === "provoker") return (player.uses ?? 0) < 2;
  if (role === "survivor") return (player.uses ?? 0) < 3;
  if (role === "haunter" && player.armed) return false;
  return true;
}

function committedStrikes(room) {
  const targets = new Map(room.players.filter(alive).map(p => [p.id, p]));
  return [...targets.values()].flatMap(actor => {
    const target = targets.get(room.kills[actor.id]);
    return target && factionOf(actor) === "dark" && factionOf(target) !== "dark"
      ? [{ actor, target, role: "strike" }] : [];
  }).slice(0, 1);
}

export function nightPanel(room, player) {
  if (room.phase !== "night") return undefined;
  const role = effectiveRole(player);
  const skill = canUseSkill(player, room.round);
  const kill = alive(player) && factionOf(player) === "dark";
  const darkLiving = kill ? room.players.filter(p => alive(p) && factionOf(p) === "dark").length : 0;
  const strikes = kill ? committedStrikes(room) : [];
  const strikeLimit = darkLiving > 0 ? 1 : 0;
  const targets = room.players.filter(target => alive(target) &&
    (role === "survivor" ? target === player : target !== player || role === "keeper") &&
    (role !== "police" || player.lastPoliceTarget !== target.id || player.lastPoliceRound !== room.round - 1));
  const guessable = role === "sorcerer" && room.players.some(p => retired.includes(p.role))
    ? [...roleOptions, ...retired] : roleOptions;
  return {
    skill, kill, role, targets: skill ? targets.map(p => p.id) : [],
    skillSelected: room.actions[player.id]?.target ?? null,
    guessSelected: room.actions[player.id]?.guess ?? null,
    killSelected: room.kills[player.id] ?? null,
    strikeLimit, strikeCount: strikes.length,
    canChooseKill: kill && (strikes.length < strikeLimit || strikes.some(strike => strike.actor === player)),
    canCombine: darkLiving === 1,
    guesses: role === "sorcerer" ? guessable.map(id => ({ id, name: roleName(id) })) : []
  };
}

export function recordNight(room, player, encoded) {
  if (room.phase !== "night" || !alive(player) || typeof encoded !== "string") return false;
  const panel = nightPanel(room, player);
  if (encoded.startsWith("kill-")) {
    const id = encoded.slice(5);
    const target = room.players.find(p => p.id === id && alive(p) && factionOf(p) !== "dark");
    if (!panel.kill || (id !== "skip" && (!target || !panel.canChooseKill))) return false;
    room.kills[player.id] = id;
    if (id !== "skip" && !panel.canCombine) delete room.actions[player.id];
    return true;
  }
  const match = /^(?:skill-)?(.+?)(?:--role-([a-z]+))?$/.exec(encoded);
  if (!match || !panel.skill) return false;
  const [, target, guess] = match;
  if (target !== "skip" && !panel.targets.includes(target)) return false;
  if (panel.guesses.length && target !== "skip" && !panel.guesses.some(option => option.id === guess)) return false;
  if ((!panel.guesses.length || target === "skip") && guess) return false;
  room.actions[player.id] = { target, guess };
  if (target !== "skip" && panel.kill && !panel.canCombine) delete room.kills[player.id];
  return true;
}

export function allNightChoices(room) {
  const living = room.players.filter(alive);
  const acting = living.filter(p => canUseSkill(p, room.round) || factionOf(p) === "dark");
  const shadows = living.filter(p => factionOf(p) === "dark");
  const strikes = committedStrikes(room);
  return acting.length > 0 && acting.every(p => {
    if (factionOf(p) !== "dark") return Boolean(room.actions[p.id]);
    if (shadows.length === 1) return room.kills[p.id] && (!canUseSkill(p, room.round) || room.actions[p.id]);
    const assignedKill = strikes.some(s => s.actor === p) || room.kills[p.id] === "skip";
    return Boolean(room.actions[p.id] || assignedKill);
  });
}

export function revealedRole(player) {
  if (player.hiddenRole) return "Không rõ (Đã dọn sạch)";
  if (player.framedAs) return roleName(player.framedAs);
  if (player.role === "mad" && player.cover) return `Insane · ${roleName(player.cover)}`;
  return roleName(player.role);
}

export function appendIntel(player, text) {
  player.intel = [...(player.intel ?? []).slice(-7), text];
}

function randomFindings(candidates, limit) {
  if (randomIndex(10) === 0) return [];
  return shuffle(candidates).slice(0, 1 + randomIndex(limit));
}

function reportFindings(room, action, visits, log, show) {
  const { actor, target, role } = action;
  const makeBelieve = actor.role === "mad";
  const visible = visits.filter(v => v.actor.role !== "serial");
  const living = room.players.filter(alive);
  let result;
  if (role === "lookout") {
    const visitors = makeBelieve ? randomFindings(living.filter(p => p !== target), 3)
      : [...new Set(visible.filter(v => v.target === target).map(v => v.actor))];
    show(actor, 3, "lookout", target, { count: visitors.length });
    const names = visitors.map(p => p.name + " (" + seatColor(room.players.indexOf(p))[0] + ")");
    result = names.length ? names.length + " lượt ghé: " + names.join(", ") : "Không thấy ai";
  } else if (role === "tracker") {
    const destinations = makeBelieve ? randomFindings(living.filter(p => p !== target), 2)
      : [...new Set(visible.filter(v => v.actor === target).map(v => v.target))];
    result = destinations.length ? destinations.map(p => p.name).join(", ") : "Không thấy dấu";
    for (const p of destinations) {
      show(actor, 3, "trail", p, { from: target.id });
    }
  } else if (role === "investigator") {
    const apparent = target.framedAs ?? target.role;
    const roles = makeBelieve ? shuffle(roleOptions).slice(0, 2)
      : shuffle([apparent, ...shuffle(roleOptions.filter(id => id !== apparent)).slice(0, 1)]);
    const cards = roles.map(roleName);
    result = cards.join(" hoặc ");
    show(actor, 3, "investigator", target, { cards });
  } else {
    result = makeBelieve ? roleName(pick(roleOptions)) : revealedRole(target);
    if (makeBelieve) {
      show(actor, 3, "snitch", target, { label: result });
    } else {
      room.snitches ??= [];
      room.snitches.push({ kind: "snitch", target: target.id, label: result });
      log(`Snitch công bố vai của ${target.name}: ${result}.`);
    }
  }
  appendIntel(actor, `Đêm ${room.round} · ${target.name}: ${result}.`);
}

export function playNight(room, log, effect = () => {}) {
  const players = new Map(room.players.filter(alive).map(p => [p.id, p]));
  const plannedStrikes = committedStrikes(room);
  const assigned = new Set(plannedStrikes.map(strike => strike.actor.id));
  const darkLiving = [...players.values()].filter(p => factionOf(p) === "dark").length;
  const actions = [...players.values()].flatMap(actor => {
    if (!canUseSkill(actor, room.round) || (darkLiving > 1 && assigned.has(actor.id))) return [];
    const choice = room.actions[actor.id];
    const target = players.get(choice?.target);
    return target ? [{ actor, target, role: effectiveRole(actor), guess: choice.guess }] : [];
  });
  const traps = new Map();
  const blocked = new Set();
  const visits = [];
  const visitorPairs = new Map();
  const reports = [];
  const provoked = [];
  room.snitches = [];
  const announcements = [];
  const deaths = new Map();
  const shields = new Map();
  const concealed = new Set();
  room.penalties = {};
  const real = a => a.actor.role !== "mad";
  const tell = (p, text) => appendIntel(p, `Đêm ${room.round}: ${text}`);
  const show = (p, wave, kind, target, extra) => effect(p.id, { wave, kind, target: target.id, ...extra });
  const eliminate = (target, source) => {
    if (!deaths.has(target.id)) deaths.set(target.id, { target, source });
  };
  const visit = (a, wave, kind = a.role) => {
    if (real(a)) visits.push(a);
    show(a.actor, wave, kind === "strike" ? "approach" : kind, a.target, { from: a.actor.id });
    if (real(a) && a.actor.role !== "serial" && a.actor !== a.target) {
      if (!visitorPairs.has(a.target.id)) visitorPairs.set(a.target.id, new Set());
      const seen = visitorPairs.get(a.target.id);
      if (!seen.has(a.actor.id)) {
        seen.add(a.actor.id);
        show(a.target, wave, "visitor", a.target);
      }
    }
  };
  const hitTrap = (a, wave) => {
    const guard = traps.get(a.target.id);
    if (!guard || guard.actor === a.actor || !real(a) || a.actor.role === "serial") return false;
    traps.delete(a.target.id);
    tell(a.actor, "Bạn dính bẫy và mất hành động.");
    show(a.actor, wave, "caught", a.actor);
    show(guard.actor, wave, "caught", a.target);
    return true;
  };
  const canMove = (a, wave) => {
    if (blocked.has(a.actor.id)) return false;
    visit(a, wave);
    return !hitTrap(a, wave);
  };
  const spend = a => { a.actor.uses = (a.actor.uses ?? 0) + 1; };
  const refund = a => { a.actor.uses = Math.max(0, (a.actor.uses ?? 1) - 1); };

  // 1. Resolve door locks before a blocked player can act or visit.
  function lockDoor(target) {
    if (blocked.has(target.id)) return;
    blocked.add(target.id);
    tell(target, "Cửa nhà bạn bị khóa. Bạn mất hành động đêm nay.");
    show(target, 0, "blocked", target);
  }
  let officers = actions.filter(a => a.role === "police" && real(a));
  while (officers.length) {
    const targeted = new Set(officers.map(a => a.target.id));
    const ready = officers.filter(a => !targeted.has(a.actor.id));
    if (!ready.length) {
      // Reciprocal locks cancel the officers' actions without creating visits.
      for (const a of officers) lockDoor(a.actor);
      break;
    }
    for (const a of ready) {
      a.actor.lastPoliceTarget = a.target.id;
      a.actor.lastPoliceRound = room.round;
      visit(a, 0);
      if (!["serial", "sorcerer", "survivor"].includes(a.target.role)) lockDoor(a.target);
    }
    officers = officers.filter(a => targeted.has(a.actor.id) && !blocked.has(a.actor.id));
  }

  // 2. Stationary effects are immune to the door lock.
  for (const a of actions.filter(a => ["survivor", "sorcerer"].includes(a.role))) {
    if (a.role === "survivor") {
      spend(a);
      shields.set(a.actor.id, [a.actor]);
      show(a.actor, 1, "survivor", a.actor);
    } else if (a.target.role === a.guess) {
      eliminate(a.target, a);
      show(a.actor, 1, "sorcerer", a.target);
    } else {
      a.actor.misses = (a.actor.misses ?? 0) + 1;
      tell(a.actor, `Đoán sai vai của ${a.target.name} — tia sét phản lại chính bạn.`);
      eliminate(a.actor, a);
      show(a.actor, 1, "sorcerer", a.actor);
    }
  }

  for (const a of actions.filter(a => a.role === "trapper" && real(a) && !blocked.has(a.actor.id))) {
    visit(a, 1);
    if (!traps.has(a.target.id)) traps.set(a.target.id, a);
  }

  // 3. Reserve surveillance reports until all visits have resolved.
  for (const a of actions.filter(a => ["lookout", "tracker"].includes(a.role))) {
    if (canMove(a, 1)) reports.push(a);
  }

  // 4. Main skills and the simulated actions of Insane (Mad).
  const later = new Set(["survivor", "sorcerer", "cleaner", "serial", "thief"]);
  for (const a of actions) {
    const { actor, target, role } = a;
    if (later.has(role) || ["lookout", "tracker"].includes(role) || (real(a) && ["police", "trapper"].includes(role))) continue;
    if (!canMove(a, role === "police" ? 0 : 2)) continue;
    if (["snitch", "provoker"].includes(role)) spend(a);
    if (!real(a)) {
      if (role === "police") {
        actor.lastPoliceTarget = target.id;
        actor.lastPoliceRound = room.round;
      }
      if (role === "investigator" || role === "snitch") reports.push(a);
      if (role === "doctor" && randomIndex(5) === 0) {
        tell(actor, `${target.name} được bảo vệ thành công.`);
        show(actor, 3, "heal", target);
      }
      continue;
    }
    if (role === "doctor" || role === "keeper") {
      shields.set(target.id, [...(shields.get(target.id) ?? []), actor]);
    }
    if (role === "blamer") {
      target.framedAs ??= pick([...nativeDark, ...dual]);
      for (const ally of players.values()) {
        if (ally !== actor && factionOf(ally) === "dark") show(ally, 2, "blamer", target);
      }
    }
    if (role === "provoker") {
      room.penalties[target.id] = 2;
      provoked.push(a);
      tell(target, "Có tiếng loa khiêu khích trước nhà bạn (+2 phiếu bất lợi vào ngày mai).");
      show(target, 2, "provoker", target);
    }
    if (role === "haunter") actor.candle = target.id;
    if (role === "courier") actor.prediction = target.id;
    if ([...clues, "snitch"].includes(role)) reports.push(a);
  }

  // 5. Concealment, shared Imposter strike, neutral attacks and transfers.
  for (const a of actions.filter(a => a.role === "cleaner")) {
    if (canMove(a, 3)) concealed.add(a.target.id);
  }
  const strikes = plannedStrikes.filter(strike => canMove(strike, 3));
  for (const a of actions.filter(a => ["serial", "thief"].includes(a.role) && !blocked.has(a.actor.id))) {
    if (a.role === "thief") spend(a);
    if (!canMove(a, 3)) continue;
    strikes.push(a);
  }
  for (const ghost of room.players.filter(p => p.armed)) {
    const target = players.get(ghost.candle);
    if (target) {
      eliminate(target, { actor: ghost, role: "haunter" });
      show(ghost, 3, "haunter", target, { from: ghost.id });
    }
    ghost.armed = false;
  }
  for (const a of strikes) {
    const protection = shields.get(a.target.id);
    if (protection) {
      show(a.actor, 3, "heal", a.target);
      show(a.target, 3, "heal", a.target);
      for (const protector of protection) {
        tell(protector, `${a.target.name} được bảo vệ thành công.`);
        if (protector !== a.target) show(protector, 3, "heal", a.target);
      }
    } else eliminate(a.target, a);
  }
  room.concealed = Object.fromEntries([...concealed].map(id => [id, true]));
  for (const a of provoked) {
    if (deaths.has(a.target.id)) {
      refund(a);
      delete room.penalties[a.target.id];
      tell(a.actor, `${a.target.name} đã bị loại trong đêm — lượt Khiêu Khích được hoàn lại.`);
    }
  }
  for (const a of reports) {
    if (a.role === "snitch" && real(a) && deaths.has(a.target.id)) {
      refund(a);
      tell(a.actor, `${a.target.name} đã bị loại trong đêm — lượt Chỉ Điểm được hoàn lại.`);
      continue;
    }
    reportFindings(room, a, visits, text => announcements.push(text), show);
  }
  room.morning = [];
  for (const { target, source } of deaths.values()) {
    target.alive = false;
    target.hiddenRole = concealed.has(target.id);
    show(target, 3, "strike", target);
    if (source.actor !== target) show(source.actor, 3, "strike-landed", target);
    room.morning.push({ kind: target.hiddenRole ? "cleaner" : "strike", target: target.id });
    log(`Đêm ${room.round}: ${target.name} bị loại · ${revealedRole(target)}.`);
  }
  for (const { target, source } of deaths.values()) {
    if (source.role !== "thief" || !alive(source.actor) || source.actor.role !== "thief") continue;
    Object.assign(source.actor, { role: target.role, faction: factionOf(target), uses: 0, misses: 0 });
    if (target.cover) source.actor.cover = target.cover;
    tell(source.actor, `Bạn đã cướp vai ${roleName(target.role)}.`);
    show(source.actor, 3, "transfer", source.actor, { from: target.id });
  }
  if (!deaths.size) log(`Đêm ${room.round}: tất cả người còn trong ván đều trở về bình an.`);
  for (const p of players.values()) {
    if (shields.has(p.id) && strikes.some(a => a.target === p) && !deaths.has(p.id)) {
      room.morning.push({ kind: "heal", target: p.id });
      log(`${p.name} sống sót nhờ được bảo vệ (+).`);
    }
  }
  room.morning.push(...room.snitches);
  for (const announcement of announcements) log(announcement);
}
