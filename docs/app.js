import { villageSkills, defaultVillageSkills, roleName, roleCard, roleFactionOf } from "./roles.mjs?v=feign-11";
import { timingFields, roomTimings } from "./timings.mjs?v=feign-11";
import { roleIconSvg, hudIconSvg, beanSpriteSvg, houseSvg, villageScenerySvg } from "./feign-art.js?v=feign-11";
import { createNightEffects } from "./night-fx.js?v=feign-11";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=feign-11";

const $ = id => document.getElementById(id);
const effects = createNightEffects(
  $("house-grid"),
  $("svg-overlay"),
  $("screen-flash"),
  $("replay-stage"),
  $("night-cue"),
  $("effect-sound"),
  $("visitor-summary"),
  $("phase-banner")
);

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
let lastPlazaPhase = "";
let shownExileKey = "";
let exileTimer;
let exileFlipTimer;
let revealAnimKey = "";
let revealFlipTimer;
let endgameInspected = false;
let lastMessageCount = 0;
let unreadChat = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Initialize landing, HUD icons, card backs, and village scenery art.
if ($("brand-mark")) $("brand-mark").innerHTML = beanSpriteSvg("#ffce6d", { seatIndex: 7 });
if ($("demo-step-icon")) $("demo-step-icon").innerHTML = hudIconSvg("step");
if ($("stage-leave-icon")) $("stage-leave-icon").innerHTML = hudIconSvg("leave");
if ($("open-chat-icon")) $("open-chat-icon").innerHTML = hudIconSvg("chat");
if ($("reveal-card-back")) $("reveal-card-back").innerHTML = hudIconSvg("card-back");
if ($("exile-card-back")) $("exile-card-back").innerHTML = hudIconSvg("card-back");
if ($("cover-beans")) {
  $("cover-beans").innerHTML = ["#ef4444", "#3b82f6", "#22c55e", "#f97316", "#a855f7", "#ec4899"]
    .map((color, idx) => beanSpriteSvg(color, { seatIndex: idx }))
    .join("");
}
if ($("village-scenery")) $("village-scenery").innerHTML = villageScenerySvg();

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
  preparation: ["Chuẩn bị vào ván", "Đọc kỹ vai của bạn trước Đêm 1."],
  night: ["Đêm xuống", "Chọn mục tiêu trên bản đồ."],
  replay: ["Đêm đang khép lại", "Đang diễn hoạt sự kiện ban đêm…"],
  discussion: ["Trời sáng", "Xem nhật ký bên phải và thảo luận."],
  vote: ["Bỏ phiếu", "Chọn nhà nghi ngờ hoặc Bỏ qua."],
  finished: ["Kết thúc", ""]
};
const stepOrder = ["preparation", "night", "replay", "discussion", "vote"];
const phaseIcons = {
  preparation: "moon",
  night: "moon",
  replay: "hourglass",
  discussion: "sun",
  vote: "podium",
  finished: "crown"
};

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

function lotPosition(index, total) {
  const cx = 50;
  const cy = 50.5;
  const rx = total <= 8 ? 35 : total <= 12 ? 38.5 : 41.5;
  const ry = total <= 8 ? 31 : total <= 12 ? 34.5 : 37;
  const angle = 2 * Math.PI * index / Math.max(1, total) - Math.PI / 2;
  return {
    x: cx + rx * Math.cos(angle),
    y: cy + ry * Math.sin(angle)
  };
}

function plazaPosition(aliveIndex, aliveTotal) {
  const cx = 50;
  const cy = 51;
  if (aliveTotal <= 1) return { x: cx, y: cy };
  const innerLimit = aliveTotal > 10 ? 7 : aliveTotal;
  if (aliveIndex < innerLimit) {
    const rx = aliveTotal <= 6 ? 8.5 : 10.5;
    const ry = aliveTotal <= 6 ? 9.5 : 11.5;
    const angle = 2 * Math.PI * aliveIndex / innerLimit - Math.PI / 2;
    return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) };
  }
  const outerCount = aliveTotal - innerLimit;
  const outerIdx = aliveIndex - innerLimit;
  const angle = 2 * Math.PI * outerIdx / outerCount - Math.PI / 2 + 0.35;
  return { x: cx + 20 * Math.cos(angle), y: cy + 20.5 * Math.sin(angle) };
}

function applyMapPositions(players, phase) {
  const grid = $("house-grid");
  const count = players.length;
  const houseWidth = count <= 8
    ? "clamp(78px, 9.2vw, 114px)"
    : count <= 12
      ? "clamp(66px, 8vw, 100px)"
      : "clamp(56px, 6.4vw, 80px)";
  grid.style.setProperty("--house-w", houseWidth);
  const scenery = $("village-scenery");
  if (scenery) scenery.style.transform = "";

  for (const [index, tile] of [...grid.children].entries()) {
    const pos = lotPosition(index, count);
    tile.style.setProperty("--lot-x", pos.x + "%");
    tile.style.setProperty("--lot-y", pos.y + "%");
  }

  const plaza = $("plaza-actors");
  if (!plaza) return;
  const alivePlayers = players.filter(p => p.alive);
  const isDayStage = ["discussion", "vote"].includes(phase);
  const isNightStage = ["night", "replay"].includes(phase);
  for (const bean of plaza.children) {
    const id = bean.dataset.player;
    const playerIdx = players.findIndex(p => p.id === id);
    const aliveIdx = alivePlayers.findIndex(p => p.id === id);
    if (playerIdx < 0 || aliveIdx < 0) continue;
    const housePos = lotPosition(playerIdx, count);
    const dayPos = plazaPosition(aliveIdx, alivePlayers.length);
    if (isDayStage) {
      bean.style.setProperty("--bean-x", dayPos.x + "%");
      bean.style.setProperty("--bean-y", dayPos.y + "%");
      bean.classList.remove("is-hidden-inside");
    } else if (isNightStage) {
      bean.style.setProperty("--bean-x", housePos.x + "%");
      bean.style.setProperty("--bean-y", (housePos.y + 3) + "%");
      bean.classList.add("is-hidden-inside");
    } else {
      bean.style.setProperty("--bean-x", dayPos.x + "%");
      bean.style.setProperty("--bean-y", dayPos.y + "%");
      bean.classList.toggle("is-hidden-inside", phase === "preparation");
    }
  }
}

function drawVoteCounts(remaining) {
  if (!state) return;
  const showFinal = state.phase === "finished" ||
    (state.phase === "night" && state.deadline && state.deadline - state.phaseStartedAt - remaining < 5000);
  const totals = state.phase === "vote" || showFinal ? state.voteCounts : undefined;
  const skipTotal = state.phase === "vote" || showFinal ? (state.skipVotes ?? 0) : 0;

  update("voteCounts", { totals, skipTotal }, () => {
    const values = Object.values(totals ?? {});
    const maxVote = values.length ? Math.max(...values) : 0;
    for (const tile of $("house-grid").children) {
      const count = totals?.[tile.dataset.player];
      const badge = tile.querySelector(".house-votes");
      const pick = tile.querySelector(".choose-house");
      const label = "Chọn nhà " + tile.querySelector(".player-name-text").textContent;
      badge.hidden = !Number.isInteger(count);
      badge.textContent = badge.hidden ? "" : count;
      badge.dataset.hasVotes = String(Number.isInteger(count) && count > 0);
      tile.classList.toggle("is-voted-leader", Number.isInteger(count) && count > 0 && count === maxVote);
      pick.setAttribute("aria-label", badge.hidden ? label : `${label}, ${count} phiếu`);
    }
    const skipBadge = $("skip-count");
    if (skipBadge) {
      skipBadge.hidden = state.phase !== "vote";
      skipBadge.textContent = String(skipTotal);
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
  if (state.phase === "preparation") {
    $("reveal-timer").textContent = "Đêm 1 bắt đầu sau " + seconds + " giây";
    const total = Math.max(1, (state.deadline - (state.phaseStartedAt ?? state.now)));
    const pct = Math.max(0, Math.min(100, (remaining / total) * 100));
    if ($("reveal-progress-bar")) $("reveal-progress-bar").style.width = pct.toFixed(1) + "%";
  }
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
    $("house-pick-status").textContent = `Đã chọn nhà của ${picked?.name ?? "mục tiêu"} — hãy chọn vai dự đoán.`;
    paintHouseActions();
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
  const badgeRole = action?.id === "kill" ? "strike" : (state?.me?.roleKey || "doctor");
  for (const tile of $("house-grid").children) {
    const house = tile.querySelector(".choose-house");
    const id = tile.dataset.player;
    const pressed = action?.selected === id || pendingSorcererTarget === id;
    house.disabled = !action?.targets.has(id);
    house.setAttribute("aria-pressed", String(pressed));

    const wrap = tile.querySelector(".house-svg-wrap");
    let targetBadge = wrap?.querySelector(".night-target-badge");
    if (state?.phase === "night" && pressed && action?.id !== "vote") {
      if (!targetBadge) {
        targetBadge = document.createElement("div");
        targetBadge.className = "night-target-badge";
        wrap.append(targetBadge);
      }
      targetBadge.innerHTML = roleIconSvg(badgeRole);
    } else if (targetBadge) {
      targetBadge.remove();
    }
  }
  for (const mode of $("house-action-modes").querySelectorAll("button")) {
    mode.setAttribute("aria-pressed", String(mode.dataset.mode === houseActionMode));
  }
  const guesses = action?.guesses;
  const hasGuesses = Boolean(guesses?.length);
  $("role-guess").hidden = true;
  $("sorcerer-guess-grid").hidden = !hasGuesses;
  const skip = $("skip-house");
  skip.setAttribute("aria-pressed", String(action?.selected === "skip"));
  $("skip-label").textContent = action?.id === "vote" ? "Bỏ qua (Skip)" : "Không dùng";
  const selected = state.players.find(p => p.id === action?.selected);
  const pending = state.players.find(p => p.id === pendingSorcererTarget);
  $("house-pick-status").textContent = selected
    ? (action?.id === "vote" ? `Đã bỏ phiếu: ${selected.name} (chạm nhà khác để đổi)` : `Đã chọn: ${action.title} → ${selected.name}`)
    : action?.selected === "skip"
      ? (action?.id === "vote" ? "Đã chọn bỏ qua phiếu" : `${action.title} · Bỏ qua đêm nay`)
      : pending
        ? `Đã chọn ${pending.name} — hãy chọn biểu tượng vai dự đoán.`
        : action?.id === "vote"
          ? "Chạm vào nhà trên bản đồ để bỏ phiếu"
          : (action?.id === "kill" && action?.targets.size === 0)
            ? action.hint
            : "Chạm vào nhà có viền xanh để chọn";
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
    id: "kill", title: "Hạ sát (Imposter)",
    hint: night.canChooseKill === false ? "Đồng đội đã nhận lượt hạ sát duy nhất đêm nay. Hãy dùng kỹ năng riêng." : "Chạm vào nhà mục tiêu để thực hiện lượt hạ sát chung.",
    targets: targets(night.canChooseKill === false ? [] : eligible.filter(p => !p.ally)), selected: night.killSelected
  });
  if (canAct) actions.push({
    id: "vote", title: "Bỏ phiếu",
    hint: next.voteMajority ? `Chạm vào nhà để bỏ phiếu (cần ${next.voteMajority} phiếu đa số).` : "Chạm vào nhà để bỏ phiếu.",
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
    roleCue.hidden = true;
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
    teamHint.textContent = `Lượt hạ sát: ${night.strikeCount}/${night.strikeLimit} · ` +
      (night.canCombine ? "Bạn là Imposter cuối, có thể vừa giết vừa dùng kỹ năng." : "Mỗi đêm chỉ 1 Imposter đi hạ sát.");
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
  const guessGrid = $("sorcerer-guess-grid");
  update("guesses", night?.guesses ?? [], () => {
    guessMenu.replaceChildren(new Option("Chọn vai dự đoán", ""),
      ...(night?.guesses ?? []).map(option => new Option(option.name, option.id)));
    guessGrid.replaceChildren(...(night?.guesses ?? []).map(option => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "guess-icon-btn";
      btn.title = option.name;
      btn.dataset.guessId = option.id;
      btn.setAttribute("aria-label", "Đoán vai " + option.name);
      btn.innerHTML = roleIconSvg(option.id);
      btn.addEventListener("click", () => {
        roleGuess = option.id;
        guessMenu.value = option.id;
        syncGuessButtons();
        if (pendingSorcererTarget && houseActionMode === "skill") {
          const target = pendingSorcererTarget;
          pendingSorcererTarget = undefined;
          selectHouse(target);
        }
      });
      return btn;
    }));
  });
  roleGuess ??= night?.guessSelected ?? "";
  guessMenu.value = roleGuess;
  syncGuessButtons();
  paintHouseActions();
}

function syncGuessButtons() {
  for (const btn of $("sorcerer-guess-grid").children) {
    btn.setAttribute("aria-pressed", String(btn.dataset.guessId === roleGuess));
  }
}

$("role-guess").addEventListener("change", event => {
  roleGuess = event.target.value;
  syncGuessButtons();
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
  const panel = $("role-panel");
  card.hidden = !(preparing && role);
  panel.hidden = !role || preparing || next.phase === "lobby";
  if (!role) return;
  const [name, faction, mission, goal, key] = role;
  const roleKey = next.me.roleKey || "doctor";
  const myPlayer = next.players.find(p => p.id === next.me.id);
  $("role-title").textContent = name + " · " + faction;
  $("role-info").textContent = mission;
  $("role-win").textContent = goal ?? "";
  $("role-mini-icon").innerHTML = roleIconSvg(roleKey);
  if (preparing) {
    card.querySelector(".role-reveal").dataset.faction = key ?? "";
    $("reveal-bean").innerHTML = beanSpriteSvg(myPlayer?.color ?? "#ef4444", { seatIndex: myPlayer?.seatIndex ?? 0 });
    $("reveal-emblem").innerHTML = roleIconSvg(roleKey);
    $("reveal-role").textContent = name;
    $("reveal-faction").textContent = "Phe " + faction;
    $("reveal-mission").textContent = mission;
    $("reveal-win").textContent = goal ?? "";
    if ($("reveal-skip-demo")) $("reveal-skip-demo").hidden = !demo;

    const animKey = `${next.code}/${next.round}/${next.phaseStartedAt ?? ""}`;
    if (revealAnimKey !== animKey) {
      revealAnimKey = animKey;
      clearTimeout(revealFlipTimer);
      const flipCard = $("reveal-flip-card");
      const details = $("reveal-details");
      if (reducedMotion.matches) {
        flipCard?.classList.add("is-flipped");
        details?.classList.add("is-visible");
      } else {
        flipCard?.classList.remove("is-flipped");
        details?.classList.remove("is-visible");
        revealFlipTimer = setTimeout(() => {
          flipCard?.classList.add("is-flipped");
          details?.classList.add("is-visible");
        }, 380);
      }
    }
  } else {
    revealAnimKey = "";
    clearTimeout(revealFlipTimer);
  }
}

$("role-mini-btn")?.addEventListener("click", () => {
  if (!state?.me?.roleKey) return;
  openRoleDetail(state.me.roleKey, state.me.factionKey || "light", state.me.role);
});

function buildLineupEntries(lineup) {
  if (!lineup) return [];
  const entries = [];
  const skillCounts = new Map();
  for (const role of lineup.skills ?? []) skillCounts.set(role, (skillCounts.get(role) ?? 0) + 1);
  for (const [role, count] of skillCounts) {
    entries.push({ role, faction: "light", count, label: roleName(role) });
  }
  if (lineup.mad) {
    entries.push({ role: "mad", faction: "mad", count: lineup.mad, label: roleName("mad") });
  }
  if (lineup.darkRoles?.length) {
    for (const role of lineup.darkRoles) {
      entries.push({ role, faction: "dark", count: 1, label: roleName(role) });
    }
  } else if (lineup.dark) {
    entries.push({ role: "strike", faction: "dark", count: lineup.dark, label: "Kẻ Mạo Danh", generic: true });
  }
  if (lineup.neutralRoles?.length) {
    for (const role of lineup.neutralRoles) {
      entries.push({ role, faction: "neutral", count: 1, label: roleName(role) });
    }
  } else if (lineup.neutral) {
    entries.push({ role: "sorcerer", faction: "neutral", count: lineup.neutral, label: "Trung Lập", generic: true });
  }
  return entries;
}

function drawRoleStrip(next) {
  const entries = buildLineupEntries(next.lineup);
  const myKey = next.me.roleKey;
  const myFaction = next.me.factionKey;
  update("roleStrip", [entries, myKey, myFaction], () => {
    let highlighted = false;
    $("role-strip").replaceChildren(...entries.map(entry => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "role-strip-btn";
      if (entry.faction === "dark") btn.classList.add("is-dark-slot");
      if (entry.faction === "neutral") btn.classList.add("is-neutral-slot");
      const matchFaction = entry.faction === "mad" ? myFaction === "light" : entry.faction === myFaction;
      if (!highlighted && myKey && entry.role === myKey && (!myFaction || matchFaction)) {
        btn.classList.add("is-mine");
        highlighted = true;
      }
      btn.title = entry.label + (entry.count > 1 ? ` × ${entry.count}` : "");
      btn.innerHTML = roleIconSvg(entry.role);
      if (entry.count > 1) {
        const badge = document.createElement("span");
        badge.className = "role-strip-count";
        badge.textContent = String(entry.count);
        btn.append(badge);
      }
      btn.addEventListener("click", () => {
        if (entry.generic) {
          showRulesTab(entry.faction);
          rulesModal.showModal();
        } else {
          openRoleDetail(entry.role, entry.faction === "mad" ? "light" : entry.faction);
        }
      });
      li.append(btn);
      return li;
    }));
  });
}

function drawLobby(next) {
  const host = session.owner && next.host === next.me.id;
  $("lobby-code").textContent = next.code;
  $("lobby-player-count").textContent = `${next.players.length} / ${next.max}`;
  $("close-room").hidden = !host || !!demo;
  $("invite").hidden = !!demo;
  $("demo-bot-controls").hidden = !demo;
  $("lobby-skills-editor").hidden = !demo;
  if (demo) {
    $("demo-count-badge").textContent = String(next.players.length);
    $("demo-minus-bot").disabled = next.players.length <= next.min;
    $("demo-plus-bot").disabled = next.players.length >= next.max;
    for (const btn of document.querySelectorAll("[data-lobby-preset]")) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.lobbyPreset) === next.players.length));
    }
  }

  update("lobbyPlayers", [next.players, next.host, next.me.id, host], () => {
    $("lobby-players").replaceChildren(...next.players.map((p, idx) => {
      const li = document.createElement("li");
      li.className = "lobby-player-row" + (p.id === next.me.id ? " is-me" : "");
      const bean = document.createElement("span");
      bean.className = "lobby-bean-icon";
      bean.innerHTML = beanSpriteSvg(p.color, { seatIndex: p.seatIndex ?? idx });
      const name = document.createElement("span");
      name.className = "lobby-player-name";
      name.textContent = p.name + (p.id === next.me.id ? " (Bạn)" : "");
      li.append(bean, name);
      if (p.id === next.host) {
        const crown = document.createElement("span");
        crown.className = "lobby-crown";
        crown.title = "Chủ phòng";
        crown.innerHTML = hudIconSvg("crown");
        li.append(crown);
      }
      if (host && p.id !== next.me.id && (!demo || next.players.length > next.min)) {
        const kick = button("Kick", () => {
          if (demo || confirm("Mời " + p.name + " ra khỏi phòng?")) command("kick", { target: p.id });
        });
        kick.className = "kick danger";
        li.append(kick);
      }
      return li;
    }));
  });

  const entries = buildLineupEntries(next.lineup);
  update("lobbyRoles", [entries, next.players.length], () => {
    const groups = [
      { key: "light", title: "Phe Dân Làng", cls: "role-group-light", items: entries.filter(e => e.faction === "light" || e.faction === "mad") },
      { key: "dark", title: "Phe Kẻ Mạo Danh", cls: "role-group-dark", items: entries.filter(e => e.faction === "dark") },
      { key: "neutral", title: "Phe Trung Lập", cls: "role-group-neutral", items: entries.filter(e => e.faction === "neutral") }
    ].filter(g => g.items.length > 0);

    $("lobby-roles").replaceChildren(...groups.map(group => {
      const sec = document.createElement("div");
      const head = document.createElement("div");
      head.className = "role-group-head " + group.cls;
      const total = group.items.reduce((sum, item) => sum + item.count, 0);
      head.innerHTML = `<span>${group.title}</span><span>${total} người</span>`;
      const grid = document.createElement("div");
      grid.className = "role-card-grid";
      for (const entry of group.items) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "lobby-role-card faction-" + entry.faction;
        card.innerHTML = `${roleIconSvg(entry.role)}<span>${entry.label}</span>` +
          (entry.count > 1 ? `<span class="lobby-role-count">×${entry.count}</span>` : "");
        card.addEventListener("click", () => {
          if (entry.generic) {
            showRulesTab(entry.faction);
            rulesModal.showModal();
          } else {
            openRoleDetail(entry.role, entry.faction === "mad" ? "light" : entry.faction);
          }
        });
        grid.append(card);
      }
      sec.append(head, grid);
      return sec;
    }));
  });

  const effectiveSize = Math.max(next.min, next.players.length);
  $("lobby-settings-summary").innerHTML = `
    <div class="lobby-setting-item"><span>Quy mô ván</span><strong>${next.players.length} người (${next.min}–${next.max})</strong></div>
    <div class="lobby-setting-item"><span>Cấu trúc chia phe</span><strong>${next.lineup.skills.length} Dân thật · ${next.lineup.mad} Điên · ${next.lineup.dark} Imposter · ${next.lineup.neutral} Trung lập</strong></div>
    <div class="lobby-setting-item"><span>Điều kiện bỏ phiếu</span><strong>Quá nửa đa số (${Math.floor(effectiveSize / 2) + 1} phiếu)</strong></div>
  `;

  const hostAction = $("host-action");
  hostAction.hidden = !host;
  hostAction.disabled = busy || next.players.length < next.min;
  $("lobby-ready-hint").textContent = next.players.length < next.min
    ? `Cần thêm ${next.min - next.players.length} người nữa để bắt đầu.`
    : host ? "Sẵn sàng bắt đầu ván đấu với đội hình hiện tại." : "Đang chờ chủ phòng bấm Bắt đầu ván.";
}

function drawVisualLog(next) {
  const privateEntries = (next.me.privateLog ?? []).map(entry => ({ ...entry, scope: "private" }));
  const publicEntries = (next.publicLog ?? []).map(entry => ({ ...entry, scope: "public" }));
  const combined = [...publicEntries, ...privateEntries].sort((a, b) => (b.round ?? 0) - (a.round ?? 0));

  update("visualLog", combined, () => {
    const list = $("visual-log-list");
    if (!combined.length) {
      list.innerHTML = `<li class="visual-log-empty">Nhật ký biểu tượng sau mỗi đêm và phiên bỏ phiếu sẽ hiện tại đây.</li>`;
      return;
    }
    list.replaceChildren(...combined.map(entry => {
      const li = document.createElement("li");
      li.className = "vlog-row" + (entry.scope === "public" ? " is-public" : "");
      const chain = document.createElement("div");
      chain.className = "vlog-chain";

      const addBean = (color, seatIndex = 0) => {
        const span = document.createElement("span");
        span.className = "vlog-bean";
        span.innerHTML = beanSpriteSvg(color || "#94a3b8", { seatIndex });
        chain.append(span);
      };
      const addArrow = () => {
        const span = document.createElement("span");
        span.className = "vlog-arrow";
        span.innerHTML = hudIconSvg("arrow");
        chain.append(span);
      };
      const addIcon = (roleKey, faction = "") => {
        const span = document.createElement("span");
        span.className = "vlog-icon-box" + (faction ? " faction-" + faction : "");
        span.innerHTML = roleIconSvg(roleKey);
        chain.append(span);
      };

      const targetPlayer = next.players.find(p => p.id === entry.targetId);
      const actorPlayer = next.players.find(p => p.id === entry.actorId);

      if (entry.scope === "public") {
        addBean(entry.targetColor ?? targetPlayer?.color, targetPlayer?.seatIndex ?? 0);
        addArrow();
        addIcon(entry.kind === "heal" ? "heal" : entry.kind === "snitch" ? "snitch" : "strike");
        if (entry.roleKey && entry.kind !== "heal") {
          addArrow();
          addIcon(entry.roleKey, entry.faction);
        }
      } else {
        addBean(entry.actorColor ?? actorPlayer?.color, actorPlayer?.seatIndex ?? 0);
        addArrow();
        addIcon(entry.kind);
        if (entry.targetId && entry.targetId !== entry.actorId) {
          addBean(entry.targetColor ?? targetPlayer?.color, targetPlayer?.seatIndex ?? 0);
        }
        if (entry.cards?.length) {
          addArrow();
          for (const cardId of entry.cards) addIcon(cardId);
        }
        if (entry.extraTargets?.length) {
          addArrow();
          for (const extra of entry.extraTargets) {
            const extraPlayer = next.players.find(p => p.id === extra.id);
            addBean(extra.color ?? extraPlayer?.color, extraPlayer?.seatIndex ?? 0);
          }
        }
        const out = document.createElement("span");
        out.className = "vlog-outcome";
        const outKind = entry.outcome === "ok" ? "check" : entry.outcome === "fail" ? "cross" : "question";
        out.innerHTML = hudIconSvg(outKind);
        chain.append(out);
      }

      const cap = document.createElement("div");
      cap.className = "vlog-caption";
      const prefix = entry.scope === "public"
        ? (entry.kind === "vote-exile" ? `Ngày ${entry.round}` : `Đêm ${entry.round}`)
        : `Đêm ${entry.round}`;
      const text = entry.detail || (entry.targetName ? `${entry.targetName} · ${entry.roleName}` : "");
      cap.textContent = `${prefix}: ${text}`;
      li.append(chain, cap);
      return li;
    }));
  });
}

function drawExile(next) {
  const exile = next.lastExile;
  if (!exile) {
    $("exile-modal").hidden = true;
    return;
  }
  const exileKey = `${next.code}/${exile.round}/${exile.target}`;
  if (exileKey === shownExileKey) return;
  shownExileKey = exileKey;
  clearTimeout(exileTimer);
  clearTimeout(exileFlipTimer);
  $("exile-title").textContent = `Vai trò của ${exile.name} là…`;
  const iconWrap = $("exile-role-icon");
  iconWrap.dataset.faction = exile.faction ?? "light";
  iconWrap.innerHTML = roleIconSvg(exile.roleKey ?? "cleaned");
  $("exile-votes").textContent = `Bị trục xuất với ${exile.votes}/${exile.majority} phiếu đa số`;
  const ring = $("exile-stage-ring");
  const flipCard = $("exile-flip-card");

  if (reducedMotion.matches) {
    $("exile-bean").innerHTML = beanSpriteSvg(exile.color ?? "#94a3b8", { dead: true, seatIndex: exile.seatIndex ?? 0 });
    $("exile-role-name").textContent = exile.role;
    flipCard?.classList.add("is-flipped");
    ring?.classList.remove("is-sweeping");
  } else {
    $("exile-bean").innerHTML = beanSpriteSvg(exile.color ?? "#94a3b8", { dead: false, seatIndex: exile.seatIndex ?? 0 });
    $("exile-role-name").textContent = "Đang xác định…";
    flipCard?.classList.remove("is-flipped");
    ring?.classList.remove("is-sweeping");
    void ring?.offsetWidth;
    ring?.classList.add("is-sweeping");
    exileFlipTimer = setTimeout(() => {
      flipCard?.classList.add("is-flipped");
      $("exile-bean").innerHTML = beanSpriteSvg(exile.color ?? "#94a3b8", { dead: true, seatIndex: exile.seatIndex ?? 0 });
      $("exile-role-name").textContent = exile.role;
    }, 1080);
  }
  $("exile-modal").hidden = false;
  exileTimer = setTimeout(() => { $("exile-modal").hidden = true; }, 4800);
}

$("dismiss-exile")?.addEventListener("click", () => {
  clearTimeout(exileTimer);
  clearTimeout(exileFlipTimer);
  $("exile-modal").hidden = true;
});

function drawEndgame(next) {
  const modal = $("endgame-modal");
  const reopen = $("reopen-endgame");
  if (next.phase !== "finished") {
    endgameInspected = false;
    modal.hidden = true;
    reopen.hidden = true;
    return;
  }
  const host = session.owner && next.host === next.me.id;
  $("endgame-lobby").hidden = !host;
  reopen.hidden = !endgameInspected;
  modal.hidden = endgameInspected;

  update("endgame", [next.code, next.winner, next.players, next.me.won], () => {
    const banner = $("endgame-banner");
    const isDraw = next.winner === "Hòa";
    const outcome = isDraw ? "draw" : next.me.won ? "won" : "lost";
    banner.dataset.outcome = outcome;
    $("endgame-title").textContent = isDraw ? "VÁN ĐẤU HÒA!" : next.me.won ? "CHIẾN THẮNG!" : "THẤT BẠI!";
    $("endgame-subtitle").textContent = (isDraw ? "Không còn ai sống sót." : `Phe ${next.winner} giành chiến thắng!`) +
      (next.couriers?.length ? ` Cùng thắng: ${next.couriers.join(", ")}.` : "");

    const order = { light: 0, dark: 1, neutral: 2 };
    const sorted = [...next.players].sort((a, b) => (order[a.trueFaction] ?? 9) - (order[b.trueFaction] ?? 9));
    $("endgame-table").replaceChildren(...sorted.map(p => {
      const tr = document.createElement("tr");
      tr.dataset.faction = p.trueFaction ?? "light";
      const tdBean = document.createElement("td");
      tdBean.innerHTML = `<span class="endgame-bean">${beanSpriteSvg(p.color, { seatIndex: p.seatIndex ?? 0 })}</span>`;
      const tdName = document.createElement("td");
      tdName.textContent = p.name + (p.id === next.me.id ? " (Bạn)" : "");
      const tdRole = document.createElement("td");
      const roleWrap = document.createElement("div");
      roleWrap.className = "endgame-role-cell";
      roleWrap.innerHTML = `${roleIconSvg(p.trueRoleKey ?? p.roleKey ?? "cleaned")}<span>${p.trueRoleName ?? p.role ?? "Không rõ"}</span>`;
      tdRole.append(roleWrap);
      if (p.trueRoleKey === "mad" && p.coverRoleName) {
        const note = document.createElement("div");
        note.className = "endgame-cover-note";
        note.textContent = `Tưởng mình là ${p.coverRoleName}`;
        tdRole.append(note);
      }
      const tdStatus = document.createElement("td");
      tdStatus.textContent = p.left ? "Rời trận" : p.alive ? "Còn sống" : "Bị loại";
      tr.append(tdBean, tdName, tdRole, tdStatus);
      return tr;
    }));
  });
}

$("endgame-inspect")?.addEventListener("click", () => {
  endgameInspected = true;
  $("endgame-modal").hidden = true;
  $("reopen-endgame").hidden = false;
});
$("reopen-endgame")?.addEventListener("click", () => {
  endgameInspected = false;
  $("endgame-modal").hidden = false;
  $("reopen-endgame").hidden = true;
});
$("endgame-lobby")?.addEventListener("click", () => command("reset"));
$("endgame-leave")?.addEventListener("click", () => command("leave"));

// Visual log tabs and drawer toggle
function setLogTab(tab) {
  const isVisual = tab === "visual";
  $("log-tab-visual").setAttribute("aria-selected", String(isVisual));
  $("log-tab-text").setAttribute("aria-selected", String(!isVisual));
  $("visual-log-body").hidden = !isVisual;
  $("text-log-wrap").hidden = isVisual;
}
$("log-tab-visual")?.addEventListener("click", () => setLogTab("visual"));
$("log-tab-text")?.addEventListener("click", () => setLogTab("text"));
let userToggledLog = false;
function syncResponsiveLogDrawer() {
  const panel = $("visual-log-panel");
  const toggle = $("toggle-log-drawer");
  if (!panel || !toggle || userToggledLog) return;
  const mobile = window.innerWidth <= 820;
  panel.classList.toggle("is-collapsed", mobile);
  toggle.setAttribute("aria-expanded", String(!mobile));
  toggle.textContent = mobile ? "Mở log" : "Thu gọn";
}
$("toggle-log-drawer")?.addEventListener("click", () => {
  userToggledLog = true;
  const panel = $("visual-log-panel");
  const collapsed = panel.classList.toggle("is-collapsed");
  $("toggle-log-drawer").setAttribute("aria-expanded", String(!collapsed));
  $("toggle-log-drawer").textContent = collapsed ? "Mở log" : "Thu gọn";
  if (state) applyMapPositions(state.players, state.phase);
});
syncResponsiveLogDrawer();

const chatDock = $("chat-dock");
const chatPanel = $("chat-panel");
const chatList = $("messages");
const chatViewport = window.visualViewport;

function scrollChatToLatest() { chatList.scrollTop = chatList.scrollHeight; }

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
    unreadChat = 0;
    $("chat-unread").hidden = true;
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
  $("room").dataset.phase = next.phase;

  const isLobby = next.phase === "lobby";
  $("lobby-view").hidden = !isLobby;
  $("stage-view").hidden = isLobby;

  if (isLobby) {
    effects.clear();
    shownExileKey = "";
    lastPlazaPhase = "lobby";
    drawLobby(next);
  } else {
    $("round").textContent = next.round > 0 ? "VÒNG " + next.round : "";
    const [title, hint] = phases[next.phase];
    $("phase-title").textContent = title;
    $("phase-hint").textContent = next.winner
      ? (next.winner === "Hòa" ? "Ván đấu hòa." : "Phe " + next.winner + " thắng!")
      : !next.me.alive ? "Bạn đã bị loại và có thể theo dõi hết ván."
      : next.phase === "vote" && next.voteMajority ? `Chọn nhà để bỏ phiếu (cần ${next.voteMajority} phiếu).`
      : hint;
    $("phase-icon").innerHTML = hudIconSvg(phaseIcons[next.phase] ?? "sun");

    const stepper = $("phase-stepper");
    const currentStep = stepOrder.indexOf(next.phase);
    for (const li of stepper.children) {
      const idx = stepOrder.indexOf(li.dataset.step);
      li.dataset.state = next.phase === "finished" ? "done" : idx === currentStep ? "active" : idx >= 0 && idx < currentStep ? "done" : "";
    }

    const host = session.owner && next.host === next.me.id;
    $("stage-close-room").hidden = !host || !!demo;
    $("demo-step").hidden = !demo || !next.deadline;

    drawRoleStrip(next);

    update("roster", [next.players, next.host, next.me.id], () => {
      const grid = $("house-grid");
      const plaza = $("plaza-actors");
      delete lastRender.voteCounts;
      const count = next.players.length;
      grid.style.setProperty("--landscape-columns", Math.max(1, Math.ceil(count / 2)));

      grid.replaceChildren(...next.players.map((p, index) => {
        const li = document.createElement("li");
        li.className = p.alive ? "house-card" : "house-card out";
        li.dataset.player = p.id;
        li.dataset.color = p.color ?? "#f8fafc";
        li.classList.toggle("own-house", p.id === next.me.id);
        li.classList.toggle("ally-house", Boolean(p.ally));

        const layers = document.createElement("div");
        layers.className = "card-fx-layer";
        layers.setAttribute("aria-hidden", "true");

        const svgWrap = document.createElement("div");
        svgWrap.className = "house-svg-wrap";
        svgWrap.innerHTML = houseSvg();
        const doorAnchor = document.createElement("span");
        doorAnchor.className = "house-door-anchor";
        const votes = document.createElement("span");
        votes.className = "house-votes";
        votes.hidden = true;
        svgWrap.append(doorAnchor, votes);

        if (!p.alive) {
          const corpse = document.createElement("div");
          corpse.className = "house-corpse";
          corpse.innerHTML = beanSpriteSvg(p.color, { dead: true, seatIndex: p.seatIndex ?? index });
          svgWrap.append(corpse);
        }

        const text = document.createElement("div");
        text.className = "player-name";
        text.title = p.name;
        if (p.alive) {
          const dot = document.createElement("span");
          dot.className = "player-name-dot";
          dot.style.backgroundColor = p.color ?? "#f8fafc";
          text.append(dot);
        } else {
          const skull = document.createElement("span");
          skull.className = "player-name-skull";
          skull.innerHTML = hudIconSvg("skull");
          text.append(skull);
        }
        const nameText = document.createElement("span");
        nameText.className = "player-name-text";
        nameText.textContent = p.name;
        text.append(nameText);

        const badges = document.createElement("div");
        badges.className = "house-badges";
        const pill = (label, cls, faction) => {
          const span = document.createElement("span");
          span.className = "house-pill " + cls;
          if (faction) span.dataset.faction = faction;
          span.textContent = label;
          return span;
        };
        if (p.id === next.me.id) badges.append(pill("Bạn", "pill-self"));
        if (p.ally) badges.append(pill("Đồng đội", "pill-ally"));
        if (p.role) badges.append(pill(p.role, "pill-role", p.revealedFaction));

        const pickHouse = button("", () => selectHouse(p.id));
        pickHouse.className = "choose-house";
        pickHouse.setAttribute("aria-label", "Chọn nhà " + p.name);
        pickHouse.append(svgWrap, text);
        if (badges.childElementCount) pickHouse.append(badges);

        li.append(pickHouse, layers);
        return li;
      }));

      // Rebuild plaza bean sprites for alive players
      const aliveBeans = next.players.filter(p => p.alive).map((p, idx) => {
        const bean = document.createElement("div");
        bean.className = "plaza-bean";
        bean.dataset.player = p.id;
        bean.innerHTML = `<div class="plaza-bean-sprite">${beanSpriteSvg(p.color, { seatIndex: p.seatIndex ?? idx })}</div>` +
          `<span class="plaza-bean-name">${p.name}</span>`;
        return bean;
      });
      plaza.replaceChildren(...aliveBeans);
    });

    if (lastPlazaPhase !== next.phase) {
      const pill = $("phase-panel");
      if (pill) {
        pill.classList.remove("is-phase-flash");
        void pill.offsetWidth;
        pill.classList.add("is-phase-flash");
      }
      const enteringDay = next.phase === "discussion" && ["night", "replay"].includes(lastPlazaPhase);
      const enteringNight = next.phase === "night" && ["discussion", "vote", "preparation"].includes(lastPlazaPhase);
      if (enteringDay || enteringNight) {
        const plaza = $("plaza-actors");
        for (const bean of plaza.children) bean.classList.add("is-walking");
        setTimeout(() => {
          for (const bean of plaza.children) bean.classList.remove("is-walking");
        }, 950);
      }
      lastPlazaPhase = next.phase;
    }

    applyMapPositions(next.players, next.phase);

    const report = next.me.morningReport ?? [];
    update("morning-report", [next.round, report], () => {
      $("morning-report").hidden = !report.length || next.phase !== "discussion";
      $("morning-lines").replaceChildren(...report.map(item));
    });

    drawActions(next);
    clock();
    effects.update(next);
    drawRole(next);
    drawVisualLog(next);
    drawExile(next);
    drawEndgame(next);

    update("intel", next.me.intel, () => $("intel").replaceChildren(...(next.me.intel.length ? next.me.intel : ["Chưa có báo cáo riêng."]).slice().reverse().map(item)));
    update("events", next.events, () => $("events").replaceChildren(...(next.events.length ? next.events : ["Sự kiện trong ván sẽ hiện tại đây."]).slice().reverse().map(item)));
  }

  const channel = next.me.secretChat ? "dark" : "day";
  const changedChannel = chatChannel !== channel;
  if (changedChannel) $("chat-text").value = "";
  chatChannel = channel;
  $("chat-title").textContent = next.me.secretChat ? "Chat mật Imposter" : "Trò chuyện";
  const chatMessages = next.me.secretChat ? next.me.privateMessages ?? [] : next.messages;
  if (chatPanel.hidden && chatMessages.length > lastMessageCount) {
    unreadChat += chatMessages.length - lastMessageCount;
    $("chat-unread").textContent = String(unreadChat);
    $("chat-unread").hidden = false;
  }
  lastMessageCount = chatMessages.length;

  update("messages", [channel, chatMessages], () => {
    const atBottom = chatList.scrollHeight - chatList.clientHeight - chatList.scrollTop < 28;
    chatList.replaceChildren(...(chatMessages.length ? chatMessages.map(msg => {
      const li = item(" " + msg.text);
      const name = document.createElement("strong");
      name.textContent = msg.name + " · ";
      li.prepend(name);
      return li;
    }) : [item("Chưa có tin nhắn.")]));
    if (atBottom || changedChannel) scrollChatToLatest();
  });
  $("chat").hidden = !next.me.canChat;
  $("chat-hint").hidden = next.me.canChat;
  $("chat-hint").textContent = next.phase === "preparation"
    ? "Hãy dành thời gian này để đọc kỹ vai của bạn."
    : next.me.alive ? "Trò chuyện mở lại vào ban ngày." : "Người bị loại có thể theo dõi cuộc trò chuyện.";
}

function showLanding(note = "") {
  effects.clear();
  clearTimeout(exileTimer);
  clearTimeout(exileFlipTimer);
  clearTimeout(revealFlipTimer);
  revealAnimKey = "";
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
  shownExileKey = "";
  lastPlazaPhase = "";
  lastMessageCount = 0;
  unreadChat = 0;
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

// Demo Launcher (5-16 players)
const demoSlider = $("demo-count");
function syncDemoSlider(value) {
  const count = Math.max(5, Math.min(16, Number(value) || 12));
  if (demoSlider) demoSlider.value = String(count);
  if ($("demo-count-label")) $("demo-count-label").textContent = `${count} người (${count - 1} bot)`;
  for (const btn of document.querySelectorAll("[data-demo-preset]")) {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.demoPreset) === count));
  }
}
demoSlider?.addEventListener("input", () => syncDemoSlider(demoSlider.value));
for (const btn of document.querySelectorAll("[data-demo-preset]")) {
  btn.addEventListener("click", () => syncDemoSlider(btn.dataset.demoPreset));
}
syncDemoSlider(12);

// Demo Lobby Skill Selectors
const demoSkillSelects = $("demo-skill-selects");
if (demoSkillSelects) {
  defaultVillageSkills.forEach((preferred, index) => {
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Vai kỹ năng " + (index + 1));
    for (const role of villageSkills) select.add(new Option(roleName(role), role));
    select.value = preferred;
    select.addEventListener("change", () => {
      if (!demo) return;
      const selects = [...demoSkillSelects.querySelectorAll("select")];
      const chosen = selects.map(s => s.value);
      if (new Set(chosen).size < 4) {
        const missing = villageSkills.find(r => !chosen.includes(r));
        const dup = selects.find(s => s !== select && s.value === select.value);
        if (dup && missing) dup.value = missing;
      }
      try { demo.setSkills(selects.map(s => s.value)); } catch {}
    });
    demoSkillSelects.append(select);
  });
}
$("demo-preferred-role")?.addEventListener("change", event => {
  demo?.setPreferredRole(event.target.value);
});
$("demo-minus-bot")?.addEventListener("click", () => {
  if (!demo || !state) return;
  demo.setPlayerCount(state.players.length - 1);
});
$("demo-plus-bot")?.addEventListener("click", () => {
  if (!demo || !state) return;
  demo.setPlayerCount(state.players.length + 1);
});
for (const btn of document.querySelectorAll("[data-lobby-preset]")) {
  btn.addEventListener("click", () => {
    if (!demo) return;
    demo.setPlayerCount(Number(btn.dataset.lobbyPreset));
  });
}

async function openDemo(count = Number(demoSlider?.value || 12)) {
  if (busy || demo) return;
  busy = true;
  try {
    const { createDemo } = await import("./demo.mjs?v=feign-11");
    generation++;
    stopListening?.();
    stopListening = undefined;
    effects.clear();
    lastRender = {};
    session = { code: "DEMO", name: "Bạn", owner: true };
    demo = createDemo(draw, { playerCount: count, startInLobby: true, playerName: $("name")?.value.trim() || "Bạn" });
    const url = new URL(home);
    url.searchParams.set("demo", "1");
    history.replaceState(null, "", url);
    busy = false;
    demo.render();
  } catch {
    $("entry-error").textContent = "Không tải được ván chơi thử. Hãy mở lại trang.";
  } finally {
    busy = false;
  }
}

$("play-demo").addEventListener("click", () => openDemo());
$("demo-step").addEventListener("click", () => {
  if (!busy) demo?.step();
});
$("reveal-skip-demo")?.addEventListener("click", () => {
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

$("dismiss-morning")?.addEventListener("click", () => { $("morning-report").hidden = true; });
$("host-action")?.addEventListener("click", () => command(state.phase === "lobby" ? "start" : "reset"));

function handleLeaveClick() {
  if (!session?.owner && state?.deadline && !confirm("Rời ván đang diễn ra?")) return;
  command("leave");
}
function handleCloseClick() {
  if (session?.owner && confirm("Đóng phòng cho tất cả người chơi?")) command("close");
}
$("leave")?.addEventListener("click", handleLeaveClick);
$("stage-leave")?.addEventListener("click", handleLeaveClick);
$("close-room")?.addEventListener("click", handleCloseClick);
$("stage-close-room")?.addEventListener("click", handleCloseClick);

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
$("lobby-rules")?.addEventListener("click", () => rulesModal.showModal());
$("room-rules")?.addEventListener("click", () => rulesModal.showModal());
$("close-rules")?.addEventListener("click", () => rulesModal.close());
rulesModal?.addEventListener("click", event => {
  if (event.target === rulesModal) rulesModal.close();
});
for (const tab of rulesModal?.querySelectorAll("[data-rules-tab]") ?? []) {
  tab.addEventListener("click", () => showRulesTab(tab.dataset.rulesTab));
}

const roleDetailModal = $("role-detail-modal");
function openRoleDetail(role, faction, overrideCard) {
  const card = overrideCard || roleCard({ role, faction: faction || roleFactionOf(role) });
  if (!card || !roleDetailModal) return;
  const [name, factionLabel, mission, goal] = card;
  $("role-detail-icon").innerHTML = roleIconSvg(role);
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

window.addEventListener("resize", () => {
  syncResponsiveLogDrawer();
  if (state && state.phase !== "lobby") applyMapPositions(state.players, state.phase);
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
