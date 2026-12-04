import { dealRoles, alive as active, factionOf, roleCard, roleName, revealedRole, appendIntel, seatColor, selectVillageSkills, restoreVillageSkills, villageLineup,
  nightPanel, recordNight, playNight } from "./roles.mjs?v=feign-10";
import { roomTimings } from "./timings.mjs?v=feign-10";

const MIN = 5;
const MAX = 16;

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const voteDuration = 30_000;
const preparationDuration = 30_000;
function randomIndex(count) {
  const limit = 4294967296 - 4294967296 % count;
  let value;
  do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value >= limit);
  return value % count;
}

function makeCode() {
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



function log(room, text) { room.events = [...room.events.slice(-11), text]; }

function setPhase(room, phase, now) {
  room.phase = phase;
  const seconds = roomTimings(room.timings)[phase];
  const duration = phase === "preparation" ? preparationDuration :
    phase === "vote" ? voteDuration : (seconds ?? 0) * 1000;
  room.deadline = duration ? now + duration : null;
  room.phaseStartedAt = now;
}

function checkWinner(room, now) {
  const alive = room.players.filter(active);
  if (alive.length && room.players.some(p => p.armed)) return false;
  const shadows = alive.filter(p => factionOf(p) === "dark").length;
  const light = alive.filter(p => factionOf(p) === "light").length;
  const threats = alive.filter(p => ["serial", "sorcerer"].includes(p.role));
  if (threats.length && alive.length > 1) return false;
  if (shadows && shadows < alive.length - shadows) return false;
  room.winner = !alive.length ? "Hòa" : threats.length ? "Trung Lập" : shadows ? "Kẻ Mạo Danh" :
    light ? "Dân Làng" : "Trung Lập";
  room.couriers = room.players.filter(p => p.haunterWon || (active(p) &&
    (["survivor", "thief"].includes(p.role) || (p.role === "courier" && p.seal)))).map(p => p.name);
  if (threats.length) room.couriers.push(...threats.map(p => p.name));
  setPhase(room, "finished", now);
  return true;
}

function begin(room, now) {
  room.players = room.players.filter(present);
  const deck = dealRoles(room.players.length, room.villageSkills);
  delete room.nightVisitTotals;
  delete room.lastVoteCounts;
  delete room.lastExile;
  room.matchLineup = {
    skills: deck.filter(p => p.faction === "light" && p.role !== "mad").map(p => p.role).sort(),
    mad: deck.filter(p => p.role === "mad").length,
    dark: deck.filter(p => p.faction === "dark").length,
    neutral: deck.filter(p => p.faction === "neutral").length,
    darkRoles: deck.filter(p => p.faction === "dark").map(p => p.role).sort(),
    neutralRoles: deck.filter(p => p.faction === "neutral").map(p => p.role).sort()
  };
  room.players.forEach((p, i) => Object.assign(p, deck[i], { alive: true, intel: [] }));
  Object.assign(room, { round: 1, morning: [], morningReports: {}, publicLog: [], privateLogs: {}, winner: null, couriers: [], actions: {}, kills: {}, votes: {},
    penalties: {}, concealed: {}, darkChat: [], events: [], messages: [] });
  log(room, "Đèn trong làng tắt dần. Đêm đầu tiên bắt đầu.");
  setPhase(room, "preparation", now);
}

function resolveNight(room, now) {
  const result = structuredClone(room);
  const effects = {};
  const previousIntel = new Map(room.players.map(p => [p.id, p.intel ?? []]));
  playNight(result, message => log(result, message), (id, effect) => {
    (effects[id] ??= []).push(effect);
  });
  const reports = {};
  for (const p of result.players) {
    const newIntel = (p.intel ?? []).filter(line => !(previousIntel.get(p.id) ?? []).includes(line));
    if (newIntel.length) reports[p.id] = newIntel;
  }
  room.pendingNight = {
    reports,
    visualLogs: result.visualLogs ?? {},
    publicNightLogs: result.publicNightLogs ?? [],
    players: Object.fromEntries(result.players.map(p => [p.id, p])),
    events: result.events, originalEvents: room.events, penalties: result.penalties, concealed: result.concealed, morning: result.morning
  };
  room.replayEffects = effects;
  setPhase(room, "replay", now);
}

function finishNight(room, now) {
  const result = room.pendingNight;
  if (result) {
    for (const player of room.players) {
      if (!player.left && result.players?.[player.id]) Object.assign(player, result.players[player.id]);
    }
    const replayLog = room.events.filter(event => !(result.originalEvents ?? []).includes(event));
    room.events = [...(result.events ?? []), ...replayLog].slice(-12);
    room.penalties = result.penalties ?? {};
    room.concealed = result.concealed ?? {};
    room.morning = result.morning ?? [];
    room.morningReports = result.reports ?? {};
    room.publicLog = [...(room.publicLog ?? []), ...(result.publicNightLogs ?? [])].slice(-18);
    room.privateLogs ??= {};
    for (const [uid, entries] of Object.entries(result.visualLogs ?? {})) {
      if (entries?.length) room.privateLogs[uid] = [...(room.privateLogs[uid] ?? []), ...entries].slice(-16);
    }
  }
  room.nightVisitTotals = {
    round: room.round,
    counts: Object.fromEntries(Object.entries(room.replayEffects ?? {}).flatMap(([id, events]) => {
      const count = events.filter(event => event.kind === "visitor").length;
      return count ? [[id, count]] : [];
    }))
  };
  delete room.pendingNight;
  delete room.replayEffects;
  if (!checkWinner(room, now)) setPhase(room, "discussion", now);
}

function countVotes(room, alive) {
  const counts = new Map(alive.map(p => [p.id, room.penalties[p.id] ?? 0]));
  counts.set("skip", 0);
  for (const p of alive) {
    const vote = room.votes[p.id];
    if (counts.has(vote)) counts.set(vote, counts.get(vote) + 1);
  }
  return counts;
}

function houseVoteCounts(counts) {
  return Object.fromEntries([...counts].filter(([id]) => id !== "skip"));
}

function resolveVote(room, now) {
  room.morning = [];
  delete room.lastExile;
  const alive = room.players.filter(active);
  const counts = countVotes(room, alive);
  room.lastVoteCounts = { round: room.round, houses: houseVoteCounts(counts), skip: counts.get("skip") ?? 0 };
  const majority = Math.floor(alive.length / 2) + 1;
  const playerVotes = [...counts].filter(([id]) => id !== "skip");
  const highest = playerVotes.length ? Math.max(...playerVotes.map(([, n]) => n)) : 0;
  const leaders = playerVotes.filter(([, n]) => n === highest);
  const target = highest >= majority && leaders.length === 1 ? alive.find(p => p.id === leaders[0][0]) : null;
  if (target) {
    target.alive = false;
    target.hiddenRole = !!room.concealed[target.id];
    if (target.role === "haunter") {
      target.haunterWon = true;
      target.armed = !!target.candle;
    }
    for (const p of alive) {
      if (active(p) && p.role === "courier" && p.prediction === target.id) {
        p.seal = true;
        p.intel = [...p.intel.slice(-7), `Ngày ${room.round}: dự đoán đúng ${target.name}.`];
      }
    }
    const seatIndex = room.players.indexOf(target);
    const roleKey = target.hiddenRole ? "cleaned" : (target.framedAs ?? target.role);
    const faction = target.hiddenRole ? "unknown" : (target.framedAs ? "dark" : factionOf(target));
    const roleText = revealedRole(target);
    room.lastExile = {
      round: room.round,
      target: target.id,
      name: target.name,
      seatIndex,
      color: seatColor(seatIndex)[1],
      role: roleText,
      roleKey,
      faction,
      votes: highest,
      majority
    };
    room.publicLog = [...(room.publicLog ?? []), {
      round: room.round,
      kind: "vote-exile",
      targetId: target.id,
      targetName: target.name,
      targetColor: seatColor(seatIndex)[1],
      roleKey,
      roleName: roleText,
      faction,
      votes: highest,
      majority
    }].slice(-18);
    log(room, `Ngày ${room.round}: ${target.name} bị trục xuất với ${highest}/${majority} phiếu · ${roleText}.`);
  } else {
    log(room, `Ngày ${room.round}: không ai đạt đủ ${majority} phiếu đa số — không có ai bị loại.`);
  }
  if (!checkWinner(room, now)) {
    room.round++;
    room.actions = {};
    room.kills = {};
    room.morning = [];
    room.votes = {};
    setPhase(room, "night", now);
  }
}

function advance(room, now) {
  if (!room.deadline) return false;
  const actors = room.players.filter(active);

  if (room.phase === "preparation" && now >= room.deadline) {
    log(room, "Đèn trong làng tắt dần. Đêm 1 bắt đầu.");
    setPhase(room, "night", now);
  } else if (room.phase === "night" && now >= room.deadline) {
    resolveNight(room, now);
  } else if (room.phase === "replay" && now >= room.deadline) {
    finishNight(room, now);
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
      room.morning = [];
      room.morningReports = {};
      delete room.matchLineup;
      delete room.lastExile;
      delete room.lastVoteCounts;
      delete room.nightVisitTotals;
      room.players = room.players.filter(present).map(({ id, token, name, lastChat }) => ({ id, token, name, lastChat, alive: true }));
      Object.assign(room, { phase: "lobby", deadline: null, round: 0, events: [], messages: [], publicLog: [], privateLogs: {}, actions: {}, kills: {}, votes: {}, penalties: {}, concealed: {}, darkChat: [], winner: null, couriers: [] });
      break;
    case "leave":
      if (inMatch) { p.left = true; p.alive = false; log(room, `${p.name} đã rời ván.`); }
      else if (room.phase === "finished") p.left = true;
      else room.players = room.players.filter(other => other !== p);
      if (host) room.host = room.players.find(present)?.id ?? null;
      if (inMatch && !["preparation", "replay"].includes(room.phase)) checkWinner(room, now);
      break;
    case "night":
      if (room.round !== input.round || !recordNight(room, p, input.target)) fail("Lựa chọn đêm không hợp lệ.");
      break;
    case "vote": {
      if (room.phase !== "vote" || room.round !== input.round || !active(p)) fail("Bạn chưa thể bỏ phiếu.");
      const target = room.players.find(other => other.id === input.target && active(other) && other !== p);
      if (input.target !== "skip" && !target) fail("Mục tiêu bỏ phiếu không hợp lệ.");
      room.votes[p.id] = input.target;
      break;
    }
    case "chat": {
      if (room.phase === "preparation") fail("Hãy đọc thẻ vai trong thời gian chuẩn bị.");
      if (room.phase === "replay") fail("Chờ công bố kết quả buổi sáng.");
      const privateChat = room.phase === "night";
      if ((input.target === "dark") !== privateChat || (privateChat && input.round !== room.round)) fail("Kênh trò chuyện đã đổi.");
      if (inMatch && (!active(p) || (privateChat && factionOf(p) !== "dark"))) fail("Bạn chưa thể trò chuyện.");
      const message = clean(input.text, 200);
      if (!message) fail("Hãy nhập tin nhắn.");
      if ((p.lastChat ?? 0) + 900 > now) fail("Hãy chờ một chút rồi gửi tiếp.", 429);
      p.lastChat = now;
      const channel = privateChat ? "darkChat" : "messages";
      room[channel] = [...room[channel].slice(-39), { id: crypto.randomUUID(), name: p.name, text: message }];
      break;
    }
    default: fail("Yêu cầu không hợp lệ.");
  }
}

function visibleVoteCounts(room) {
  if (room.phase === "vote") return houseVoteCounts(countVotes(room, room.players.filter(active)));
  const previous = room.lastVoteCounts;
  if ((room.phase === "night" && previous?.round === room.round - 1) ||
      (room.phase === "finished" && previous?.round === room.round)) return previous.houses;
}

function visibleSkipVotes(room) {
  if (room.phase === "vote") return countVotes(room, room.players.filter(active)).get("skip") ?? 0;
  const previous = room.lastVoteCounts;
  if ((room.phase === "night" && previous?.round === room.round - 1) ||
      (room.phase === "finished" && previous?.round === room.round)) return previous.skip ?? 0;
}

function visibleExile(room) {
  const exile = room.lastExile;
  if (!exile) return undefined;
  if ((room.phase === "night" && exile.round === room.round - 1) ||
      (room.phase === "finished" && exile.round === room.round)) return exile;
}

function playerWon(room, p) {
  if (room.phase !== "finished" || !p.role || room.winner === "Hòa") return false;
  if ((room.couriers ?? []).includes(p.name)) return true;
  const f = factionOf(p);
  return (room.winner === "Dân Làng" && f === "light") ||
    (room.winner === "Kẻ Mạo Danh" && f === "dark");
}

function view(room, p, now, voteCounts = visibleVoteCounts(room)) {
  const finished = room.phase === "finished";
  const dark = factionOf(p) === "dark";
  const secretChat = room.phase === "night" && active(p) && dark;
  const voteMajority = room.phase === "vote" ? Math.floor(room.players.filter(active).length / 2) + 1 : undefined;
  const ownFaction = p.role ? factionOf(p) : undefined;
  const ownRoleKey = p.role ? (p.alive === false && p.role === "mad" ? "mad" : (p.cover ?? p.role)) : undefined;
  return {
    code: room.code, host: room.host, phase: room.phase, round: room.round, deadline: room.deadline,
    phaseStartedAt: room.phaseStartedAt, voteCounts, skipVotes: visibleSkipVotes(room), voteMajority,
    lastExile: visibleExile(room),
    morning: room.phase === "discussion" || finished ? room.morning : [],
    voteEffects: room.phase === "vote" ? Object.keys(room.penalties).map(target => ({ kind: "provoker", target })) : [],
    lineup: room.phase !== "lobby" && room.matchLineup ? room.matchLineup : villageLineup(Math.max(MIN, room.players.filter(present).length), room.villageSkills),
    now, min: MIN, max: MAX, winner: room.winner, couriers: room.couriers,
    events: room.events, publicLog: room.publicLog ?? [], messages: room.messages,
    players: room.players.filter(other => finished || room.deadline || present(other)).map(other => {
      const seatIndex = room.players.indexOf(other);
      const revealed = finished || (room.deadline && !active(other));
      return {
        id: other.id, name: other.name, alive: active(other), seatIndex,
        role: revealed ? revealedRole(other) : undefined,
        roleKey: revealed ? (other.hiddenRole ? "cleaned" : (other.framedAs ?? other.role)) : undefined,
        revealedFaction: revealed ? (other.hiddenRole ? "unknown" : (other.framedAs ? "dark" : factionOf(other))) : undefined,
        trueRoleKey: finished ? other.role : undefined,
        trueRoleName: finished && other.role ? roleName(other.role) : undefined,
        trueFaction: finished && other.role ? factionOf(other) : undefined,
        coverRoleKey: finished ? other.cover : undefined,
        coverRoleName: finished && other.cover ? roleName(other.cover) : undefined,
        left: !!other.left,
        color: seatColor(seatIndex)[1],
        ally: dark && factionOf(other) === "dark" && other !== p
      };
    }),
    me: {
      id: p.id, alive: active(p), role: roleCard(p), roleKey: ownRoleKey, factionKey: ownFaction,
      won: finished ? playerWon(room, p) : undefined,
      intel: p.intel ?? [],
      privateLog: room.privateLogs?.[p.id] ?? [],
      canAct: active(p) && room.phase === "vote",
      selected: room.votes[p.id] ?? null,
      canChat: !room.deadline || (active(p) && !["preparation", "night", "replay"].includes(room.phase)) || secretChat,
      night: nightPanel(room, p),
      secretChat,
      replay: room.phase === "replay" ? room.replayEffects?.[p.id]?.map(event =>
        event.kind === "visitor" ? { wave: event.wave, kind: "visitor", target: p.id } : event) : undefined,
      nightVisitors: ["discussion", "vote", "finished"].includes(room.phase) && room.nightVisitTotals?.round === room.round
        ? room.nightVisitTotals.counts?.[p.id] ?? 0 : undefined,
      morningReport: ["discussion", "finished"].includes(room.phase) ? room.morningReports?.[p.id] : undefined,
      privateMessages: secretChat ? room.darkChat : []
    }
  };
}


export const absentTime = 60 * 60 * 1000;

const actionTime = 25_000;

export function createRoom(code, owner, nickname, now, salt, proof, timings, skills) {
  const host = member(owner, nickname);
  const record = {
    meta: { owner, salt }, presence: { lastSeen: now },
    core: { code, host: owner, proof, villageSkills: selectVillageSkills(skills), timings: roomTimings(timings, true), players: [host], phase: "lobby", round: 0 },
    private: {}
  };
  publish(record, now);
  return serializable(record);
}

export { makeCode, view as playerRoomView };

function serializable(record) {
  return JSON.parse(JSON.stringify(record));
}

function member(uid, nickname) {
  const name = clean(nickname, 22);
  if (!name) fail("Hãy nhập biệt danh.");
  return { id: uid, name, alive: true };
}

function normalizeRoom(room) {
  room.villageSkills = restoreVillageSkills(room.villageSkills);
  room.players ??= [];
  for (const p of room.players) p.intel ??= [];
  room.actions ??= {};
  room.kills ??= {};
  room.darkChat ??= [];
  room.penalties ??= {};
  room.concealed ??= {};
  for (const p of room.players) {
    const legacy = room.actions[p.id];
    if (typeof legacy !== "string") continue;
    if (p.role === "shade") {
      room.kills[p.id] ??= legacy;
      delete room.actions[p.id];
    } else {
      room.actions[p.id] = { target: legacy };
    }
  }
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
  const voteCounts = visibleVoteCounts(room);
  for (const p of room.players.filter(present)) {
    const { me, players, ...shared } = view(room, p, now, voteCounts);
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











