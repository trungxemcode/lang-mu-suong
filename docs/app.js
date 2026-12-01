import { villageSkills, defaultVillageSkills, roleName, roleCard } from "./roles.mjs?v=feign-9";
import { timingFields, roomTimings } from "./timings.mjs?v=feign-9";
import { createNightEffects } from "./night-fx.js?v=feign-9";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=feign-9";
const $ = id => document.getElementById(id);
const effects = createNightEffects($("house-grid"), $("svg-overlay"), $("screen-flash"), $("replay-stage"), $("night-cue"), $("effect-sound"), $("visitor-summary"), $("phase-banner"));
const params = new URL(location.href).searchParams;
const storeKey = "lang-mu-suong-session-v2";
const home = new URL("./", location.href);
let session = readSession();
let state;
let stopListening;
let client;
let demo;
let busy = false;
let generation = 0;
let receivedAt;
let lastRender = {};
let chatChannel;
let houseActions = [];
let houseActionMode;
let roleGuess;
let pendingSorcererTarget;

function readSession() {
  try { return JSON.parse(localStorage.getItem(storeKey)); } catch { return null; }
}

function keepSession(value) {
  session = value;
  try {
    if (value) localStorage.setItem(storeKey, JSON.stringify(value));
    else localStorage.removeItem(storeKey);
  } catch {}
}

function button(label, action, pressed) {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = label;
  if (typeof pressed === "boolean") node.setAttribute("aria-pressed", pressed);
  node.addEventListener("click", action);
  return node;
}

function item(text) {
  const li = document.createElement("li");
  li.textContent = text;
  return li;
}

function update(key, value, render) {
  const hash = JSON.stringify(value);
  if (lastRender[key] !== hash) {
    lastRender[key] = hash;
    render();
  }
}

const phases = {
  lobby: ["Phòng chờ", "Gửi mã hoặc lời mời cho bạn bè. Chủ phòng có thể bắt đầu khi đủ 5 người."],
  preparation: ["Chuẩn bị vào ván", "Đọc kỹ thẻ vai của bạn. Hết giờ chuẩn bị, game sẽ vào Đêm 1."],
  night: ["Đêm xuống", "Các vai có năng lực sẽ chọn mục tiêu bí mật trên bản đồ."],
  replay: ["Đêm đang khép lại", "Lựa chọn đã khóa. Đang diễn hoạt các sự kiện ban đêm…"],
  discussion: ["Trời sáng", "Đọc nhật ký, báo cáo riêng và trao đổi manh mối trước khi bỏ phiếu."],
  vote: ["Bỏ phiếu", "Chọn người bạn nghi ngờ hoặc bỏ qua. Cần đạt đa số phiếu để trục xuất."],
  finished: ["Kết thúc", ""]
};
const stepOrder = ["preparation", "night", "replay", "discussion", "vote"];
const skillPrompts = {
  doctor: "Bác Sĩ · Chọn 1 người để bảo vệ đêm nay",
  police: "Cảnh Sát · Chọn 1 nhà để khóa cửa từ đầu đêm",
  lookout: "Người Quan Sát · Chọn 1 nhà để theo dõi lượt ghé",
  investigator: "Điều Tra Viên · Chọn 1 nhà để soi 2 vai có thể",
  tracker: "Người Theo Dõi · Chọn 1 nhà để lần dấu chân",
  trapper: "Thợ Bẫy · Chọn 1 nhà để đặt bẫy trước cửa",
  snitch: "Kẻ Chỉ Điểm · Chọn 1 người để công bố vai (1 lần/ván)",
  provoker: "Kẻ Khiêu Khích · Chọn 1 người để gán +2 phiếu ngày mai (2 lần/ván)",
  cleaner: "Người Dọn Dẹp · Chọn 1 nhà để dọn sạch danh tính",
  blamer: "Kẻ Đổ Tội · Chọn 1 người để gán vai Kẻ Mạo Danh giả",
  survivor: "Người Sống Sót · Bấm vào nhà mình để dựng khiên (tối đa 3 lần)",
  serial: "Sát Nhân Hàng Loạt · Chọn 1 mục tiêu để hạ sát đêm nay",
  thief: "Kẻ Trộm · Chọn 1 mục tiêu để hạ sát và cướp vai (1 lần/ván)",
  sorcerer: "Pháp Sư · Chọn 1 nhà và đoán đúng vai để giáng sét",
  haunter: "Hồn Ma · Chọn 1 nhà để đặt hoặc chuyển nến",
  keeper: "Người Giữ Lửa · Chọn 1 người để bảo vệ",
  courier: "Người Đưa Tin · Dự đoán người bị trục xuất"
};

function drawVoteCounts(remaining) {
  const showFinal = state.phase === "finished" ||
    (state.phase === "night" && state.deadline - state.phaseStartedAt - remaining < 5000);
  const totals = state.phase === "vote" || showFinal ? state.voteCounts : undefined;
  update("voteCounts", totals, () => {
    for (const tile of $("house-grid").children) {
      const count = totals?.[tile.dataset.player];
      const badge = tile.querySelector(".house-votes");
      const pick = tile.querySelector(".choose-house");
      const label = "Chọn nhà " + tile.querySelector(".player-name").title;
      badge.hidden = !Number.isInteger(count);
      badge.textContent = badge.hidden ? "" : count;
      pick.setAttribute("aria-label", badge.hidden ? label : `${label}, ${count} phiếu`);
    }
  });
}

function clock() {
  if (!state) return;
  const remaining = state.deadline ? state.deadline - state.now - (performance.now() - receivedAt) : 0;
  drawVoteCounts(remaining);
  if (!state.deadline) { $("clock").textContent = ""; return; }
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  $("clock").textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  if (state.phase === "preparation") $("reveal-timer").textContent = "Đêm 1 bắt đầu sau " + seconds + " giây";
}

function selectHouse(target) {
  const action = houseActions.find(entry => entry.id === houseActionMode);
  if (!action || (target !== "skip" && !action.targets.has(target))) return;
  if (action.id === "vote") {
    return command("vote", { target, round: state.round });
  }
  if (action.id === "skill" && target !== "skip" && action.guesses?.length && !roleGuess) {
    pendingSorcererTarget = target;
    const picked = state.players.find(p => p.id === target);
    $("house-pick-status").textContent = `Đã chọn nhà của ${picked?.name ?? "mục tiêu"} — hãy chọn vai dự đoán ở danh sách bên cạnh.`;
    $("role-guess").focus();
    return;
  }
  pendingSorcererTarget = undefined;
  const guess = action.id === "skill" && target !== "skip" && action.guesses?.length
    ? "--role-" + roleGuess : "";
  return command("night", { target: action.id + "-" + target + guess, round: state.round });
}

function paintHouseActions() {
  const action = houseActions.find(entry => entry.id === houseActionMode);
  for (const house of $("house-grid").querySelectorAll(".choose-house")) {
    const id = house.closest("[data-player]").dataset.player;
    house.disabled = !action?.targets.has(id);
    house.setAttribute("aria-pressed", String(action?.selected === id || pendingSorcererTarget === id));
  }
  for (const mode of $("house-action-modes").querySelectorAll("button")) {
    mode.setAttribute("aria-pressed", String(mode.dataset.mode === houseActionMode));
  }
  const guesses = action?.guesses;
  $("role-guess").hidden = !guesses?.length;
  const skip = $("skip-house");
  skip.setAttribute("aria-pressed", String(action?.selected === "skip"));
  const selected = state.players.find(p => p.id === action?.selected);
  const pending = state.players.find(p => p.id === pendingSorcererTarget);
  $("house-pick-status").textContent = selected
    ? `Đã chọn: ${action.title} → ${selected.name} (chạm nhà khác để đổi trước khi hết giờ)`
    : action?.selected === "skip"
      ? `${action.title} · Đã chọn bỏ qua`
      : pending
        ? `Đã chọn nhà của ${pending.name} — hãy chọn vai dự đoán.`
        : action?.hint ?? "";
}

function drawActions(next) {
  const { night, canAct, selected } = next.me;
  const eligible = next.players.filter(p => p.alive && p.id !== next.me.id);
  const targets = players => new Set(players.map(p => p.id));
  const actions = [];
  if (night?.skill) actions.push({
    id: "skill", title: "Kỹ năng riêng", hint: skillPrompts[night.role] ?? "Chạm vào nhà trên bản đồ để dùng kỹ năng.",
    targets: new Set(night.targets ?? []), selected: night.skillSelected, guesses: night.guesses
  });
  if (night?.kill) actions.push({
    id: "kill", title: "Hạ sát (Kẻ Mạo Danh)",
    hint: night.canChooseKill === false ? "Đồng đội đã nhận lượt hạ sát duy nhất đêm nay. Hãy dùng kỹ năng riêng." : "Chạm vào nhà mục tiêu để thực hiện lượt hạ sát chung.",
    targets: targets(night.canChooseKill === false ? [] : eligible.filter(p => !p.ally)), selected: night.killSelected
  });
  if (canAct) actions.push({
    id: "vote", title: "Bỏ phiếu",
    hint: next.voteMajority ? `Chạm vào nhà để bỏ phiếu (cần đủ ${next.voteMajority} phiếu đa số).` : "Chạm vào nhà để bỏ phiếu.",
    targets: targets(eligible), selected
  });
  houseActions = actions;
  update("actionPhase", [next.code, next.phase, next.round], () => {
    houseActionMode = undefined;
    roleGuess = undefined;
    pendingSorcererTarget = undefined;
  });
  if (!actions.some(action => action.id === houseActionMode)) houseActionMode = actions[0]?.id;
  $("house-actions").hidden = actions.length === 0;
  const roleCue = $("action-role-cue");
  if (canAct) {
    roleCue.textContent = `Biểu quyết trục xuất · Cần ${next.voteMajority ?? "?"} phiếu đa số`;
    roleCue.hidden = false;
  } else if (night?.skill && night.role) {
    roleCue.textContent = skillPrompts[night.role] ?? "Chọn kỹ năng ban đêm";
    roleCue.hidden = false;
  } else if (night?.kill) {
    roleCue.textContent = "Phe Kẻ Mạo Danh · Chọn hành động ban đêm";
    roleCue.hidden = false;
  } else {
    roleCue.hidden = true;
  }
  const teamHint = $("dark-action-status");
  teamHint.hidden = !night?.kill || !night.strikeLimit;
  if (!teamHint.hidden) {
    teamHint.textContent = `Lượt hạ sát chung: ${night.strikeCount}/${night.strikeLimit} · ` +
      (night.canCombine ? "Bạn là Kẻ Mạo Danh cuối, có thể vừa hạ sát vừa dùng kỹ năng." : "Mỗi đêm chỉ 1 Kẻ Mạo Danh đi hạ sát, người còn lại dùng kỹ năng riêng.");
  }
  update("actionModes", actions.map(action => action.id), () => {
    $("house-action-modes").replaceChildren(...(actions.length > 1 ? actions.map(action => {
      const mode = button(action.title, () => {
        houseActionMode = action.id;
        paintHouseActions();
      });
      mode.dataset.mode = action.id;
      return mode;
    }) : []));
  });
  const guessMenu = $("role-guess");
  update("guesses", night?.guesses ?? [], () => {
    guessMenu.replaceChildren(new Option("Chọn vai dự đoán", ""),
      ...(night?.guesses ?? []).map(option => new Option(option.name, option.id)));
  });
  roleGuess ??= night?.guessSelected ?? "";
  guessMenu.value = roleGuess;
  paintHouseActions();
}

$("role-guess").addEventListener("change", event => {
  roleGuess = event.target.value;
  if (roleGuess && pendingSorcererTarget && houseActionMode === "skill") {
    const target = pendingSorcererTarget;
    pendingSorcererTarget = undefined;
    selectHouse(target);
  }
});
$("skip-house").addEventListener("click", () => selectHouse("skip"));

function drawRole(next) {
  const role = next.me.role;
  const preparing = next.phase === "preparation";
  const card = $("role-reveal");
  const entering = preparing && role && card.hidden;
  card.hidden = !(preparing && role);
  $("role-panel").hidden = !role || preparing;
  if (!role) return;
  const [name, faction, mission, goal, key] = role;
  $("role-title").textContent = name + " · " + faction;
  $("role-info").textContent = mission;
  $("role-win").textContent = goal ?? "";
  if (preparing) {
    card.dataset.faction = key ?? "";
    $("reveal-emblem").textContent = { light: "☀", dark: "☾", neutral: "◈" }[key] ?? "✦";
    $("reveal-role").textContent = name;
    $("reveal-faction").textContent = "Phe " + faction;
    $("reveal-mission").textContent = mission;
    $("reveal-win").textContent = goal ?? "";
    if (entering) card.scrollIntoView({ block: "nearest" });
  }
}

const chatDock = $("chat-dock");
const chatPanel = $("chat-panel");
const chatList = $("messages");
const chatViewport = window.visualViewport;

function scrollChatToLatest() {
  chatList.scrollTop = chatList.scrollHeight;
}

function fitChatToViewport() {
  if (chatPanel.hidden || !chatViewport) return;
  const bottom = document.documentElement.clientHeight - chatViewport.height - chatViewport.offsetTop;
  chatDock.style.setProperty("--chat-bottom", Math.max(0, bottom) + "px");
  chatDock.style.setProperty("--chat-viewport-height", chatViewport.height + "px");
}

function setChatOpen(open, focus = true) {
  const opener = $("open-chat");
  if (!open && chatPanel.contains(document.activeElement)) document.activeElement.blur();
  chatPanel.hidden = !open;
  opener.setAttribute("aria-expanded", String(open));
  opener.hidden = open;
  if (open) {
    fitChatToViewport();
    scrollChatToLatest();
    if (focus) $("close-chat").focus({ preventScroll: true });
  } else {
    chatDock.style.removeProperty("--chat-bottom");
    chatDock.style.removeProperty("--chat-viewport-height");
    if (focus) opener.focus({ preventScroll: true });
  }
}

function setChatLarge(large) {
  const atBottom = chatList.scrollHeight - chatList.clientHeight - chatList.scrollTop < 28;
  chatPanel.classList.toggle("chat-large", large);
  $("resize-chat").textContent = large ? "Thu nhỏ" : "Phóng to";
  if (atBottom) scrollChatToLatest();
}

$("open-chat").addEventListener("click", () => setChatOpen(true));
$("close-chat").addEventListener("click", () => setChatOpen(false));
$("resize-chat").addEventListener("click", () => setChatLarge(!chatPanel.classList.contains("chat-large")));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !chatPanel.hidden) setChatOpen(false);
});
chatViewport?.addEventListener("resize", fitChatToViewport);
chatViewport?.addEventListener("scroll", fitChatToViewport);

function draw(next) {
  state = next;
  receivedAt = performance.now();
  $("landing").hidden = true;
  $("room").hidden = false;
  $("room-code").textContent = next.code;
  $("round").textContent = next.round > 0 ? "VÒNG " + next.round : "CHỜ NGƯỜI CHƠI";
  const [title, hint] = phases[next.phase];
  $("phase-title").textContent = title;
  $("phase-hint").textContent = next.winner ?
    (next.winner === "Hòa" ? "Ván đấu hòa." : "Phe " + next.winner + " thắng!") +
      (next.couriers.length ? " Cùng thắng: " + next.couriers.join(", ") + "." : "") :
    next.deadline && !next.me.alive ? "Bạn đã bị loại và có thể theo dõi phần còn lại." :
    next.phase === "vote" && next.voteMajority ? `Chọn người bạn nghi ngờ hoặc bỏ qua. Cần ${next.voteMajority} phiếu đa số để trục xuất.` : hint;
  const stepper = $("phase-stepper");
  const currentStep = stepOrder.indexOf(next.phase);
  stepper.hidden = next.phase === "lobby";
  for (const li of stepper.children) {
    const idx = stepOrder.indexOf(li.dataset.step);
    li.dataset.state = next.phase === "finished" ? "done" : idx === currentStep ? "active" : idx >= 0 && idx < currentStep ? "done" : "";
  }
  const host = session.owner && next.host === next.me.id;
  $("close-room").hidden = !host || !!demo;
  $("invite").hidden = !!demo;
  $("demo-step").hidden = !demo || !next.deadline;
  const lobby = next.phase === "lobby";
  const hostAction = $("host-action");
  hostAction.hidden = !(host && (lobby || next.phase === "finished"));
  hostAction.disabled = busy || (lobby && next.players.length < next.min);
  hostAction.textContent = lobby ? "Bắt đầu ván" : "Mở ván mới";
  $("roster-title").textContent = "Người chơi · " + next.players.filter(p => !p.left).length + "/" + next.max;
  const lineup = next.lineup;
  update("lineup", lineup, () => {
    if (!lineup) return;
    const chip = (text, cls, onClick) => {
      const li = document.createElement("li");
      if (cls) li.className = cls;
      const btn = button(text, onClick);
      btn.className = "lineup-chip";
      btn.title = "Bấm để xem chức năng vai trò";
      li.append(btn);
      return li;
    };
    const skills = new Map();
    for (const role of lineup.skills ?? []) skills.set(role, (skills.get(role) ?? 0) + 1);
    const darkItems = lineup.darkRoles?.length
      ? lineup.darkRoles.map(role => chip("Kẻ Mạo Danh: " + roleName(role), "lineup-dark", () => openRoleDetail(role, "dark")))
      : [chip("Kẻ Mạo Danh × " + lineup.dark, "lineup-dark", () => { showRulesTab("dark"); rulesModal.showModal(); })];
    const neutralItems = lineup.neutralRoles?.length
      ? lineup.neutralRoles.map(role => chip("Trung Lập: " + roleName(role), "lineup-neutral", () => openRoleDetail(role, "neutral")))
      : (lineup.neutral ? [chip("Trung Lập × " + lineup.neutral, "lineup-neutral", () => { showRulesTab("neutral"); rulesModal.showModal(); })] : []);
    $("lineup").replaceChildren(
      ...[...skills].map(([role, count]) => chip(roleName(role) + (count > 1 ? " × " + count : ""), "lineup-light", () => openRoleDetail(role, "light"))),
      chip("Người Điên × " + lineup.mad, "lineup-mad", () => openRoleDetail("mad", "light")),
      ...darkItems,
      ...neutralItems
    );
  });
  update("roster", [next.players, next.host, next.me.id, host], () => {
    const grid = $("house-grid");
    delete lastRender.voteCounts;
    grid.style.setProperty("--landscape-columns", Math.max(1, Math.ceil(next.players.length / 2)));
    grid.replaceChildren(...next.players.map((p, index) => {
      const li = document.createElement("li");
      li.className = p.alive ? "house-card" : "house-card out";
      li.dataset.player = p.id;
      li.classList.toggle("own-house", p.id === next.me.id);
      li.classList.toggle("ally-house", Boolean(p.ally));
      const angle = 2 * Math.PI * index / next.players.length - Math.PI / 2;
      li.style.setProperty("--lot-x", (50 + 40 * Math.cos(angle)) + "%");
      li.style.setProperty("--lot-y", (50 + 39 * Math.sin(angle)) + "%");
      li.dataset.color = p.color ?? "#fcce88";
      const layers = document.createElement("div");
      layers.className = "card-fx-layer";
      layers.setAttribute("aria-hidden", "true");
      const house = document.createElement("span");
      house.className = "house-visual";
      house.setAttribute("aria-hidden", "true");
      const door = document.createElement("span");
      door.className = "house-door";
      const votes = document.createElement("span");
      votes.className = "house-votes";
      votes.hidden = true;
      house.append(door, votes);
      const avatar = document.createElement("span");
      avatar.className = "avatar";
      if (p.color) avatar.style.backgroundColor = p.color;
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = Array.from(p.name)[0].toUpperCase();
      const text = document.createElement("div");
      text.className = "player-name";
      text.title = p.name;
      text.textContent = p.name;
      const meta = [p.id === next.me.id && "Bạn", p.id === next.host && "Chủ phòng",
        !p.alive && "Đã loại", p.role, p.ally && !p.role && "Đồng đội"].filter(Boolean);
      if (meta.length) {
        const small = document.createElement("small");
        small.textContent = meta.join(" · ");
        text.append(small);
      }
      const badges = document.createElement("div");
      badges.className = "house-badges";
      const pill = (label, cls) => {
        const span = document.createElement("span");
        span.className = "house-pill " + cls;
        span.textContent = label;
        span.title = label;
        return span;
      };
      if (p.id === next.me.id) badges.append(pill("Bạn", "pill-self"));
      if (p.ally) badges.append(pill("Đồng đội", "pill-ally"));
      if (!p.alive) badges.append(pill("Đã loại", "pill-dead"));
      if (p.role) badges.append(pill(p.role, "pill-role"));
      const pickHouse = button("", () => selectHouse(p.id));
      pickHouse.className = "choose-house";
      pickHouse.setAttribute("aria-label", "Chọn nhà " + p.name);
      house.style.setProperty("--seat-color", p.id === next.me.id ? "#fff" : p.color ?? "#fcce88");
      pickHouse.append(house, text);
      if (badges.childElementCount) pickHouse.append(badges);
      li.append(avatar, pickHouse, layers);
      if (host && !demo && p.id !== next.me.id && !p.left) {
        const kick = button("Kick", () => {
          if (confirm("Mời " + p.name + " ra khỏi phòng?")) command("kick", { target: p.id });
        });
        kick.className = "kick danger";
        kick.setAttribute("aria-label", "Kick " + p.name);
        li.append(kick);
      }
      return li;
    }));
  });
  const report = next.me.morningReport ?? [];
  update("morning-report", [next.round, report], () => {
    $("morning-report").hidden = !report.length;
    $("morning-lines").replaceChildren(...report.map(item));
  });
  drawActions(next);
  clock();
  effects.update(next);
  drawRole(next);
  update("intel", next.me.intel, () => $("intel").replaceChildren(...next.me.intel.map(item)));
  update("events", next.events, () => $("events").replaceChildren(...(next.events.length ? next.events : ["Sự kiện trong ván sẽ hiện tại đây."]).slice().reverse().map(item)));
  const channel = next.me.secretChat ? "dark" : "day";
  const changedChannel = chatChannel !== channel;
  if (changedChannel) $("chat-text").value = "";
  chatChannel = channel;
  $("chat-title").textContent = next.me.secretChat ? "Chat mật Kẻ Mạo Danh" : "Trò chuyện";
  const chatMessages = next.me.secretChat ? next.me.privateMessages ?? [] : next.messages;
  update("messages", [channel, chatMessages], () => {
    const atBottom = chatList.scrollHeight - chatList.clientHeight - chatList.scrollTop < 28;
    chatList.replaceChildren(...(chatMessages.length ? chatMessages.map(msg => {
      const li = item(" " + msg.text);
      const name = document.createElement("strong");
      name.textContent = msg.name + " ·";
      li.prepend(name);
      return li;
    }) : [item("Chưa có tin nhắn.")]));
    if (atBottom || changedChannel) scrollChatToLatest();
  });
  $("chat").hidden = !next.me.canChat;
  $("chat-hint").hidden = next.me.canChat;
  $("chat-hint").textContent = next.phase === "preparation" ? "Hãy dành thời gian này để đọc kỹ vai của bạn." : next.me.alive ? "Trò chuyện mở lại vào ban ngày." : "Người bị loại có thể theo dõi cuộc trò chuyện.";
}


function showLanding(note = "") {
  effects.clear();
  generation++;
  stopListening?.();
  stopListening = undefined;
  if (demo) {
    demo.stop();
    demo = undefined;
    session = readSession();
  } else {
    keepSession(null);
  }
  state = undefined;
  lastRender = {};
  setChatOpen(false, false);
  setChatLarge(false);
  $("chat-text").value = "";
  $("room-error").textContent = "";
  $("connection").textContent = "";
  $("room").hidden = true;
  $("landing").hidden = false;
  $("entry-error").textContent = note;
  history.replaceState(null, "", home);
}

async function openDemo() {
  if (busy || demo) return;
  busy = true;
  try {
    const { createDemo } = await import("./demo.mjs?v=feign-9");
    generation++;
    stopListening?.();
    stopListening = undefined;
    effects.clear();
    lastRender = {};
    session = { code: "DEMO", name: "Bạn", owner: true };
    demo = createDemo(draw);
    const url = new URL(home);
    url.searchParams.set("demo", "1");
    history.replaceState(null, "", url);
    demo.render();
  } catch {
    $("entry-error").textContent = "Không tải được ván chơi thử. Hãy mở lại trang.";
  } finally {
    busy = false;
  }
}

$("play-demo").addEventListener("click", openDemo);
$("demo-step").addEventListener("click", () => {
  if (!busy) demo?.step();
});

for (const [phase, options] of Object.entries(timingFields)) {
  const field = document.createElement("div");
  const input = document.createElement("input");
  input.id = "timing-" + phase;
  input.type = "number";
  input.inputMode = options.step === 1 ? "numeric" : "decimal";
  input.min = options.min;
  input.max = options.max;
  input.step = options.step;
  input.value = options.default;
  input.disabled = true;
  const label = document.createElement("label");
  label.htmlFor = input.id;
  label.textContent = options.label + " (giây)";
  const hint = document.createElement("small");
  hint.id = input.id + "-range";
  hint.textContent = options.min + "–" + options.max + " giây";
  input.setAttribute("aria-describedby", hint.id);
  field.append(label, input, hint);
  $("timing-fields")?.append(field);
}

function readRoomTimings() {
  return roomTimings(Object.fromEntries(Object.keys(timingFields).map(phase => {
    const input = $("timing-" + phase);
    return [phase, !input || input.value === "" ? undefined : input.valueAsNumber];
  })), true);
}

for (const [index, preferred] of defaultVillageSkills.entries()) {
  const label = document.createElement("label");
  label.textContent = "Vai kỹ năng " + (index + 1);
  const select = document.createElement("select");
  select.name = "village-skill";
  for (const role of villageSkills) select.add(new Option(roleName(role), role));
  select.value = preferred;
  label.append(select);
  $("village-skills").append(label);
}

function showAdminStatus() {
  const admin = client?.admin === true;
  $("admin-signin").hidden = admin;
  $("admin-status").hidden = !admin;
  const settings = $("room-timings");
  if (settings) {
    settings.hidden = !admin;
    for (const phase of Object.keys(timingFields)) $("timing-" + phase).disabled = !admin;
  }
  if (admin) $("admin-form").hidden = true;
  $("entry").querySelector("button[value=create]").hidden = !admin;
}
async function openRoom(mode, code, name, password = "", timings, skills) {
  busy = true;
  const epoch = ++generation;
  try {
    client ??= await connect();
    showAdminStatus();
    const identity = await client.enter(mode, code, name, password, timings, skills);
    $("password").value = "";
    if (generation !== epoch) return;
    const current = { ...identity, name };
    keepSession(current);
    const url = new URL(home);
    url.searchParams.set("room", current.code);
    history.replaceState(null, "", url);
    stopListening?.();
    stopListening = await client.listen(current, {
      state: next => {
        if (generation !== epoch) return;
        draw(next);
      },
      connection: message => {
        if (generation === epoch) $("connection").textContent = message;
      },
      closed: note => {
        if (generation === epoch) showLanding(note);
      }
    });
    if (generation !== epoch) {
      stopListening?.();
      stopListening = undefined;
    }
  } finally {
    busy = false;
    if (state) $("host-action").disabled = state.phase === "lobby" && state.players.length < state.min;
  }
}

async function command(action, data = {}) {
  if (busy || !session) return false;
  busy = true;
  const notice = $("room-error");
  notice.textContent = "";
  try {
    if (demo) {
      if (action === "leave") showLanding();
      else demo.send(action, data);
    } else if (action === "leave" || action === "close") {
      if (action === "close") await client.close(session);
      else await client.leave(session);
      showLanding();
    } else {
      await client.send(session.code, action, data);
    }
    return true;
  } catch (error) {
    notice.textContent = error.message || "Kết nối bị gián đoạn.";
    return false;
  } finally {
    busy = false;
    if (state) $("host-action").disabled = state.phase === "lobby" && state.players.length < state.min;
  }
}

$("entry").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const code = $("code").value.trim().toUpperCase();
  const name = $("name").value.trim();
  const mode = event.submitter?.value ?? "join";
  const password = $("password").value;
  const notice = $("entry-error");
  if (mode === "join" && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    notice.textContent = "Nhập mã phòng gồm 6 ký tự.";
    $("code").focus();
    return;
  }
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  buttons.forEach(b => { b.disabled = true; });
  notice.textContent = "Đang kết nối…";
  try {
    const timings = mode === "create" ? readRoomTimings() : undefined;
    const skills = mode === "create" ? Array.from(document.querySelectorAll("[name=village-skill]"), el => el.value) : undefined;
    await openRoom(mode, code, name, password, timings, skills);
    notice.textContent = "";
  } catch (error) {
    notice.textContent = error.message || "Kết nối bị gián đoạn.";
  } finally {
    buttons.forEach(b => { b.disabled = false; });
  }
});

$("dismiss-morning").addEventListener("click", () => { $("morning-report").hidden = true; });
$("host-action").addEventListener("click", () => command(state.phase === "lobby" ? "start" : "reset"));
$("leave").addEventListener("click", () => {

  if (!session.owner && state.deadline && !confirm("Rời ván đang diễn ra?")) return;
  command("leave");
});
$("close-room").addEventListener("click", () => {
  if (session.owner && confirm("Đóng phòng cho tất cả người chơi?")) command("close");
});
let pendingAdminLink = "";
$("admin-signin").addEventListener("click", () => {
  $("admin-form").hidden = !$("admin-form").hidden;
  if (!$("admin-form").hidden) $("admin-email").focus();
});

async function finishAdminLogin(link, email = "") {
  try {
    client = await connect(link, email);
    showAdminStatus();
    $("entry-error").textContent = "Đã đăng nhập admin.";
    pendingAdminLink = "";
    history.replaceState(null, "", home.href);
  } catch (error) {
    $("entry-error").textContent = error.message || "Không đăng nhập được admin.";
    if (error.needsEmail || error.code === "auth/invalid-email") {
      pendingAdminLink = link;
      $("admin-form").hidden = false;
      $("admin-email-submit").textContent = "Xác nhận email";
      $("admin-email").focus();
    }
  }
}

$("admin-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  $("admin-email-submit").disabled = true;
  const email = $("admin-email").value.trim();
  try {
    if (pendingAdminLink) await finishAdminLogin(pendingAdminLink, email);
    else {
      await sendAdminLink(email, home.href);
      $("entry-error").textContent = "Kiểm tra hộp thư và mở link đăng nhập trên trình duyệt này.";
      $("admin-form").hidden = true;
    }
  } catch (error) {
    $("entry-error").textContent = error.message || "Không gửi được link đăng nhập.";
  } finally {
    $("admin-email-submit").disabled = false;
    busy = false;
  }
});
$("invite").addEventListener("click", async () => {
  const url = new URL(home);
  url.searchParams.set("room", state.code);
  try {
    await navigator.clipboard.writeText(url.href);
    $("invite").textContent = "Đã sao chép";
    setTimeout(() => { $("invite").textContent = "Sao chép lời mời"; }, 1600);
  } catch {
    window.prompt("Sao chép đường dẫn mời", url.href);
  }
});
$("chat").addEventListener("submit", async event => {
  event.preventDefault();
  const input = $("chat-text");
  const sent = input.value.trim();
  if (sent && await command("chat", { text: sent, ...(state.me.secretChat ? { target: "dark", round: state.round } : {}) }) && input.value.trim() === sent) input.value = "";
});
const rulesModal = $("rules-modal");
function showRulesTab(name) {
  for (const tab of rulesModal.querySelectorAll("[data-rules-tab]")) {
    tab.setAttribute("aria-selected", String(tab.dataset.rulesTab === name));
  }
  for (const panel of rulesModal.querySelectorAll("[data-rules-panel]")) {
    panel.hidden = panel.dataset.rulesPanel !== name;
  }
}
$("open-rules")?.addEventListener("click", () => rulesModal.showModal());
$("room-rules")?.addEventListener("click", () => rulesModal.showModal());
$("close-rules")?.addEventListener("click", () => rulesModal.close());
rulesModal?.addEventListener("click", event => {
  if (event.target === rulesModal) rulesModal.close();
});
for (const tab of rulesModal?.querySelectorAll("[data-rules-tab]") ?? []) {
  tab.addEventListener("click", () => showRulesTab(tab.dataset.rulesTab));
}
const roleDetailModal = $("role-detail-modal");
function openRoleDetail(role, faction) {
  const card = roleCard({ role, faction });
  if (!card || !roleDetailModal) return;
  const [name, factionLabel, mission, goal] = card;
  $("role-detail-title").textContent = name;
  $("role-detail-faction").textContent = "Phe " + factionLabel;
  $("role-detail-mission").textContent = mission;
  $("role-detail-win").textContent = goal ?? "";
  roleDetailModal.dataset.faction = faction;
  roleDetailModal.showModal();
}
$("close-role-detail")?.addEventListener("click", () => roleDetailModal.close());
roleDetailModal?.addEventListener("click", event => {
  if (event.target === roleDetailModal) roleDetailModal.close();
});

document.addEventListener("visibilitychange", clock);
setInterval(clock, 500);

const solo = params.get("demo") === "1";
if (!solo) prepare();
const invite = solo ? undefined : params.get("room")?.toUpperCase();
if (invite) {
  $("code").value = invite;
  $("entry").querySelector("button[value=join]").classList.add("primary");
  $("entry").querySelector("button[value=create]").classList.remove("primary");
}
if (session?.name) $("name").value = session.name;
if (solo) {
  openDemo();
} else if (params.has("oobCode") || params.has("apiKey")) {
  isAdminLink(location.href).then(valid => {
    if (valid) return finishAdminLogin(location.href);
  }).catch(error => { $("entry-error").textContent = error.message; });
} else if (!session?.code) {
  connect().then(connected => { if (!client) client = connected; showAdminStatus(); }).catch(() => {});
}
if (!solo && !params.has("oobCode") && !params.has("apiKey") && session?.code && (!invite || invite === session.code)) {
  $("entry-error").textContent = "Đang kết nối lại với phòng…";
  openRoom("resume", session.code, session.name).then(() => {
    $("entry-error").textContent = "";
  }).catch(error => {
    if (error.closed) showLanding(error.message);
    else $("entry-error").textContent = error.message;
  });
}






