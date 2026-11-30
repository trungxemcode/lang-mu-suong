const MIN = 5;
const MAX = 12;

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const durations = { night: 40_000, discussion: 60_000, vote: 30_000 };
const roles = {
  village: ["D�n L�ng", "L�ng", "T�m ra nh?ng K? D?p D�n qua th?o lu?n v� b? phi?u."],
  shade: ["K? D?p D�n", "B�ng T?i", "M?i d�m ch?n ngu?i d? lo?i. N?u d?ng d?i ch?n kh�c nhau, d�m d� th?t b?i."],
  keeper: ["Ngu?i Gi? L?a", "L�ng", "B?o v? m?t ngu?i m?i d�m. B?n c� th? ch?n ch�nh m�nh."],
  tracker: ["Ngu?i Nghe Suong", "L�ng", "Theo doi m?t ngu?i d? bi?t h? c� h�nh d?ng trong d�m hay kh�ng."],
  courier: ["Ngu?i Dua Tin", "D?c l?p", "D? do�n ai b? lo?i khi b? phi?u. D? do�n d�ng �t nh?t m?t l?n v� s?ng t?i cu?i d? c�ng th?ng."],
  bell: ["Ngu?i G�c Chu�ng", "L�ng", "M?i d�m d�nh d?u m?t ngu?i. N?u h? b? lo?i trong d�m, danh t�nh phe c?a h? s? du?c c�ng b?."]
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
  room.winner = !alive.length ? "H�a" : shadows ? "B�ng T?i" : "L�ng";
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
  log(room, "D�n trong l�ng t?t d?n. D�m d?u ti�n b?t d?u.");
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
    if (watched) watcher.intel = [...watcher.intel.slice(-7), `D�m ${room.round}: ${watched.name} ${room.actions[watched.id] && targetOf(watched) ? "da s? d?ng nang l?c" : "kh�ng s? d?ng nang l?c"}.`];
  }
  if (target && !protectedPlayer) {
    target.alive = false;
    const revealed = selected("bell").some(p => targetOf(p) === target);
    log(room, `D�m ${room.round}: ${target.name} b? lo?i.${revealed ? " Chu�ng vang. Phe c?a h? l� " + roles[target.role][1] + "." : ""}`);
  } else {
    log(room, `D�m ${room.round}: t?t c? d?u tr? v?.`);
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
        p.intel = [...p.intel.slice(-7), `Ng�y ${room.round}: d? do�n d�ng ${target.name}.`];
      }
    }
    log(room, `Ng�y ${room.round}: ${target.name} b? lo?i v?i ${highest} phi?u.`);
  } else {
    log(room, `Ng�y ${room.round}: kh�ng c� ai b? lo?i.`);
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
      if (!host || room.phase !== "lobby") fail("Ch? ch? ph�ng c� th? b?t d?u t? ph�ng ch?.");
      if (room.players.filter(present).length < MIN) fail("C?n �t nh?t 5 ngu?i d? b?t d?u.");
      begin(room, now);
      break;
    case "reset":
      if (!host || room.phase !== "finished") fail("Ch? ch? ph�ng c� th? m? v�n m?i sau khi k?t th�c.");
      room.players = room.players.filter(present).map(({ id, token, name, lastChat }) => ({ id, token, name, lastChat, alive: true }));
      Object.assign(room, { phase: "lobby", deadline: null, round: 0, events: [], messages: [], actions: {}, votes: {}, winner: null, couriers: [] });
      break;
    case "leave":
      if (inMatch) { p.left = true; p.alive = false; log(room, `${p.name} da r?i v�n.`); }
      else if (room.phase === "finished") p.left = true;
      else room.players = room.players.filter(other => other !== p);
      if (host) room.host = room.players.find(present)?.id ?? null;
      if (inMatch) checkWinner(room, now);
      break;
    case "night":
    case "vote": {
      const night = input.action === "night";
      if (room.phase !== input.action || room.round !== input.round || !active(p) || (night && !ability(p))) {
        fail("Pha n�y da k?t th�c ho?c b?n chua th? h�nh d?ng.");
      }
      const target = room.players.find(other => other.id === input.target && active(other));
      if (input.target !== "skip" && (!target || (target === p && (!night || p.role !== "keeper")) ||
          (night && p.role === "shade" && target.role === "shade"))) fail("Ngu?i n�y kh�ng ph?i m?c ti�u h?p l?.");
      const actions = night ? room.actions : room.votes;
      actions[p.id] = input.target;
      break;
    }
    case "chat": {
      if (inMatch && (!active(p) || room.phase === "night")) fail("B?n c� th? tr� chuy?n v�o ban ng�y n?u c�n trong v�n.");
      const message = clean(input.text, 200);
      if (!message) fail("Hay nh?p tin nh?n.");
      if ((p.lastChat ?? 0) + 900 > now) fail("Hay ch? m?t ch�t r?i g?i ti?p.", 429);
      p.lastChat = now;
      room.messages = [...room.messages.slice(-39), { id: crypto.randomUUID(), name: p.name, text: message }];
      break;
    }
    default: fail("Y�u c?u kh�ng h?p l?.");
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
      role: finished ? roles[other.role]?.[0] : undefined,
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


const idleTime = 2 * 60 * 60 * 1000;
const finishedTime = 5 * 60 * 1000;
const actionTime = 25_000;

export function createRoom(code, owner, nickname, now) {
  const host = member(owner, nickname);
  const record = {
    meta: { owner, expires: now + idleTime },
    core: { code, host: owner, players: [host], phase: "lobby", round: 0 },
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
  if (!name) fail("Hay nh?p bi?t danh.");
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
  if (!record?.meta || record.meta.expires <= now) return null;
  const room = record.core;
  normalizeRoom(room);
  record.private ??= {};
  let changed = advance(room, now);
  let processed = false;
  for (const [uid, command] of Object.entries(record.commands ?? {})) {
    const receipt = { id: command.id, ok: true };
    const p = room.players.find(person => person.id === uid && present(person));
    try {
      if (command.sent < now - actionTime) fail("Y�u c?u da h?t h?n. Hay th? l?i.");
      if (command.action === "join") {
        if (!p) {
          if (room.phase !== "lobby") fail("V�n da b?t d?u.");
          if (room.players.filter(present).length >= MAX) fail("Ph�ng da d?y.");
          const guest = member(uid, command.name);
          if (room.players.some(other => present(other) && other.name.toLowerCase() === guest.name.toLowerCase())) fail("Bi?t danh n�y da c� ngu?i d�ng.");
          room.players.push(guest);
        }
      } else {
        if (!p) fail("Phi�n choi da k?t th�c. Hay v�o l?i b?ng ma ph�ng.");
        if (command.action === "leave" && p.id === room.host) return null;
        modify(room, p, command, now);
        if (command.action === "leave") delete record.private[uid];
        advance(room, now);
      }
      record.meta.expires = now + (room.phase === "finished" ? finishedTime : idleTime);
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
    if (room.phase === "finished" && record.public?.phase !== "finished") record.meta.expires = now + finishedTime;
    publish(record, now);
  }
  return serializable(record);
}
