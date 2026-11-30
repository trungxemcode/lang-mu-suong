const MIN = 5;
const MAX = 16;

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const durations = { night: 40_000, discussion: 60_000, vote: 30_000 };
const roles = {
  village: ["Dân Làng", "Làng", "Tìm ra những Kẻ Dập Đèn qua thảo luận và bỏ phiếu."],
  shade: ["Kẻ Dập Đèn", "Bóng Tối", "Mỗi đêm chọn người để loại. Nếu đồng đội chọn khác nhau, đêm đó thất bại."],
  keeper: ["Người Giữ Lửa", "Làng", "Bảo vệ một người mỗi đêm. Bạn có thể chọn chính mình."],
  tracker: ["Người Nghe Sương", "Làng", "Theo dõi một người để biết họ có hành động trong đêm hay không."],
  courier: ["Người Đưa Tin", "Độc lập", "Dự đoán ai bị loại khi bỏ phiếu. Dự đoán đúng ít nhất một lần và sống tới cuối để cùng thắng."],
  bell: ["Người Gác Chuông", "Làng", "Mỗi đêm đánh dấu một người. Nếu họ bị loại trong đêm, danh tính phe của họ sẽ được công bố."]
};

function randomIndex(count) {
  const limit = 4294967296 - 4294967296 % count;
  let value;
  do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value >= limit);
  return value % count;
}

function makeCode() {
  return Array.from({ length: 6 }, () => alphabet[randomIndex(alphabet.length)]).join("");
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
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
function active(p) { return p.alive && !p.left; }
function ability(p) { return p.role !== "village"; }

function log(room, text) { room.events = [...room.events.slice(-11), text]; }

function setPhase(room, phase, now) {
  room.phase = phase;
  room.deadline = durations[phase] ? now + durations[phase] : null;
}

function checkWinner(room, now) {
  const alive = room.players.filter(active);
  const shadows = alive.filter(p => p.role === "shade").length;
  if (shadows && shadows < alive.length - shadows) return false;
  room.winner = !alive.length ? "Hòa" : shadows ? "Bóng Tối" : "Làng";
  room.couriers = alive.filter(p => p.role === "courier" && p.seal).map(p => p.name);
  setPhase(room, "finished", now);
  return true;
}

function begin(room, now) {
  room.players = room.players.filter(present);
  const deck = ["shade", "keeper", "tracker"];
  if (room.players.length >= 7) deck.push("shade", "bell");
  if (room.players.length >= 8) deck.push("courier");
  if (room.players.length >= 11) deck.push("shade");
  while (deck.length < room.players.length) deck.push("village");
  shuffle(deck);
  room.players.forEach((p, i) => Object.assign(p, { role: deck[i], alive: true, intel: [], seal: false }));
  Object.assign(room, { round: 1, winner: null, couriers: [], actions: {}, votes: {}, events: [], messages: [] });
  log(room, "Đèn trong làng tắt dần. Đêm đầu tiên bắt đầu.");
  setPhase(room, "night", now);
}

function resolveNight(room, now) {
  const actors = room.players.filter(active);
  const selected = role => actors.filter(p => p.role === role && room.actions[p.id]);
  const targetOf = p => actors.find(target => target.id === room.actions[p.id]);
  const choices = new Set(selected("shade").map(p => targetOf(p)?.id).filter(Boolean));
  const target = choices.size === 1 ? actors.find(p => choices.has(p.id)) : null;
  const protectedPlayer = target && selected("keeper").some(p => targetOf(p) === target);
  for (const watcher of selected("tracker")) {
    const watched = targetOf(watcher);
    if (watched) watcher.intel = [...watcher.intel.slice(-7), `Đêm ${room.round}: ${watched.name} ${room.actions[watched.id] && targetOf(watched) ? "đã sử dụng năng lực" : "không sử dụng năng lực"}.`];
  }
  if (target && !protectedPlayer) {
    target.alive = false;
    const revealed = selected("bell").some(p => targetOf(p) === target);
    log(room, `Đêm ${room.round}: ${target.name} bị loại.${revealed ? " Chuông vang. Phe của họ là " + roles[target.role][1] + "." : ""}`);
  } else {
    log(room, `Đêm ${room.round}: tất cả đều trở về.`);
  }
  if (!checkWinner(room, now)) setPhase(room, "discussion", now);
}

function resolveVote(room, now) {
  const alive = room.players.filter(active);
  const counts = new Map(alive.map(p => [p.id, 0]));
  counts.set("skip", 0);
  for (const p of alive) {
    const vote = room.votes[p.id];
    if (counts.has(vote)) counts.set(vote, counts.get(vote) + 1);
  }
  const highest = Math.max(...counts.values());
  const leaders = [...counts].filter(([, n]) => n === highest);
  const target = highest && leaders.length === 1 ? alive.find(p => p.id === leaders[0][0]) : null;
  if (target) {
    target.alive = false;
    for (const p of alive) {
      if (active(p) && p.role === "courier" && room.actions[p.id] === target.id) {
        p.seal = true;
        p.intel = [...p.intel.slice(-7), `Ngày ${room.round}: dự đoán đúng ${target.name}.`];
      }
    }
    log(room, `Ngày ${room.round}: ${target.name} bị loại với ${highest} phiếu.`);
  } else {
    log(room, `Ngày ${room.round}: không có ai bị loại.`);
  }
  if (!checkWinner(room, now)) {
    room.round++;
    room.actions = {};
    room.votes = {};
    setPhase(room, "night", now);
  }
}

function advance(room, now) {
  if (!room.deadline) return false;
  const actors = room.players.filter(active);
  const nightActors = actors.filter(ability);
  if (room.phase === "night" && (now >= room.deadline ||
      (nightActors.length > 0 && nightActors.every(p => room.actions[p.id])))) {
    resolveNight(room, now);
  } else if (room.phase === "discussion" && now >= room.deadline) {
    setPhase(room, "vote", now);
  } else if (room.phase === "vote" && (now >= room.deadline || actors.every(p => room.votes[p.id]))) {
    resolveVote(room, now);
  } else {
    return false;
  }
  return true;
}

function modify(room, p, input, now) {
  const inMatch = !!room.deadline;
  const host = room.host === p.id;
  switch (input.action) {
    case "start":
      if (!host || room.phase !== "lobby") fail("Chỉ chủ phòng có thể bắt đầu từ phòng chờ.");
      if (room.players.filter(present).length < MIN) fail("Cần ít nhất 5 người để bắt đầu.");
      begin(room, now);
      break;
    case "reset":
      if (!host || room.phase !== "finished") fail("Chỉ chủ phòng có thể mở ván mới sau khi kết thúc.");
      room.players = room.players.filter(present).map(({ id, token, name, lastChat }) => ({ id, token, name, lastChat, alive: true }));
      Object.assign(room, { phase: "lobby", deadline: null, round: 0, events: [], messages: [], actions: {}, votes: {}, winner: null, couriers: [] });
      break;
    case "leave":
      if (inMatch) { p.left = true; p.alive = false; log(room, `${p.name} đã rời ván.`); }
      else if (room.phase === "finished") p.left = true;
      else room.players = room.players.filter(other => other !== p);
      if (host) room.host = room.players.find(present)?.id ?? null;
      if (inMatch) checkWinner(room, now);
      break;
    case "night":
    case "vote": {
      const night = input.action === "night";
      if (room.phase !== input.action || room.round !== input.round || !active(p) || (night && !ability(p))) {
        fail("Pha này đã kết thúc hoặc bạn chưa thể hành động.");
      }
      const target = room.players.find(other => other.id === input.target && active(other));
      if (input.target !== "skip" && (!target || (target === p && (!night || p.role !== "keeper")) ||
          (night && p.role === "shade" && target.role === "shade"))) fail("Người này không phải mục tiêu hợp lệ.");
      const actions = night ? room.actions : room.votes;
      actions[p.id] = input.target;
      break;
    }
    case "chat": {
      if (inMatch && (!active(p) || room.phase === "night")) fail("Bạn có thể trò chuyện vào ban ngày nếu còn trong ván.");
      const message = clean(input.text, 200);
      if (!message) fail("Hãy nhập tin nhắn.");
      if ((p.lastChat ?? 0) + 900 > now) fail("Hãy chờ một chút rồi gửi tiếp.", 429);
      p.lastChat = now;
      room.messages = [...room.messages.slice(-39), { id: crypto.randomUUID(), name: p.name, text: message }];
      break;
    }
    default: fail("Yêu cầu không hợp lệ.");
  }
}

function view(room, p, now) {
  const finished = room.phase === "finished";
  const phaseActions = room.phase === "night" ? room.actions : room.votes;
  return {
    code: room.code, host: room.host, phase: room.phase, round: room.round, deadline: room.deadline,
    now, min: MIN, max: MAX, winner: room.winner, couriers: room.couriers,
    events: room.events, messages: room.messages,
    players: room.players.filter(other => finished || room.deadline || present(other)).map(other => ({
      id: other.id, name: other.name, alive: active(other),
      role: finished ? roles[other.role]?.[0] : undefined, left: !!other.left,
      ally: p.role === "shade" && other.role === "shade" && other !== p
    })),
    me: {
      id: p.id, alive: active(p), role: roles[p.role], intel: p.intel ?? [],
      canAct: active(p) && (room.phase === "vote" || (room.phase === "night" && ability(p))),
      selected: phaseActions[p.id] ?? null,
      canChat: !room.deadline || (active(p) && room.phase !== "night"),
      selfTarget: p.role === "keeper" && room.phase === "night"
    }
  };
}


export const absentTime = 60 * 60 * 1000;

const actionTime = 25_000;

export function createRoom(code, owner, nickname, now, salt, proof) {
  const host = member(owner, nickname);
  const record = {
    meta: { owner, salt }, presence: { lastSeen: now },
    core: { code, host: owner, proof, players: [host], phase: "lobby", round: 0 },
    private: {}
  };
  publish(record, now);
  return serializable(record);
}

export { makeCode };

function serializable(record) {
  return JSON.parse(JSON.stringify(record));
}

function member(uid, nickname) {
  const name = clean(nickname, 22);
  if (!name) fail("Hãy nhập biệt danh.");
  return { id: uid, name, alive: true };
}

function normalizeRoom(room) {
  room.players ??= [];
  for (const p of room.players) p.intel ??= [];
  room.actions ??= {};
  room.votes ??= {};
  room.events ??= [];
  room.messages ??= [];
  room.couriers ??= [];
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
    record.private[p.id].view = {
      ...me, revision,
      allies: players.filter(other => other.ally).map(other => other.id)
    };
    if (p.id === room.host) {
      record.public = { ...shared, revision, players: players.map(({ ally, ...other }) => other) };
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
          if (room.players.filter(present).length >= MAX) fail("Phòng đã đầy.");
          const guest = member(uid, command.name);
          if (room.players.some(other => present(other) && other.name.toLowerCase() === guest.name.toLowerCase())) fail("Biệt danh này đã có người dùng.");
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
  if (changed) {

    publish(record, now);
  }
  return serializable(record);
}




