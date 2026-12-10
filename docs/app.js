import {
  villageSkills, defaultVillageSkills, allRoleIds, roleFactionOf,
  roleName, roleCard, seatColor
} from "./roles.mjs?v=feign-13";
import { timingFields, roomTimings } from "./timings.mjs?v=feign-13";
import {
  roleIconSvg, hudIconSvg, beanSpriteSvg, miniBeanSvg,
  houseSvg, springCatapultSvg, villageScenerySvg, worldPathsSvg
} from "./feign-art.js?v=feign-13";
import { createNightEffects } from "./night-fx.js?v=feign-13";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=uno-1";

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
let shownExileKey = "";
let exileTimer;
let exileCompressTimer;
let exileLaunchTimer;
let exileRevealTimer;
let exileShakeTimer;
let revealAnimKey = "";
let revealAutoClosedKey = "";
let myLocalColorIndex;
let demoSelectedSkills = [...defaultVillageSkills];
let demoLastStartError = "";
let endgameInspected = false;
let lastBeanPhase = "";
let beanCommuteTimers = [];
let cameraFocusTarget = null;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Render static scenery and circle button icons on startup
if ($("landing-scenery")) $("landing-scenery").innerHTML = villageScenerySvg("landing");
if ($("lobby-scenery")) $("lobby-scenery").innerHTML = villageScenerySvg("lobby");
if ($("stage-scenery")) $("stage-scenery").innerHTML = villageScenerySvg("stage");
if ($("stage-menu-btn")) $("stage-menu-btn").innerHTML = hudIconSvg("gear");
if ($("toggle-log-btn")) $("toggle-log-btn").innerHTML = hudIconSvg("chevron-down");
if ($("landing-beans")) {
  $("landing-beans").innerHTML = [0, 1, 2, 3, 4, 5]
    .map(i => miniBeanSvg(seatColor(i)[1]))
    .join("");
}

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

function update(key, value, render) {
  const hash = JSON.stringify(value);
  if (lastRender[key] !== hash) {
    lastRender[key] = hash;
    render();
  }
}

function resolveColor(player) {
  if (!player) return "#94a3b8";
  if (state && player.id === state.me.id && Number.isInteger(myLocalColorIndex)) {
    return seatColor(myLocalColorIndex)[1];
  }
  return player.color ?? seatColor(player.seatIndex ?? 0)[1];
}

const phaseMeta = {
  lobby: ["Sảnh chờ", ""],
  preparation: ["Nhận vai", "Đọc vai trò của bạn"],
  night: ["Ban đêm", "Chọn mục tiêu trên bản đồ"],
  replay: ["Khép lại đêm", "Đang diễn hoạt sự kiện…"],
  discussion: ["Thảo luận", "Xem nhật ký và trao đổi"],
  vote: ["Bỏ phiếu", "Chọn nhà nghi ngờ hoặc Bỏ qua"],
  finished: ["Kết thúc", "Tổng kết ván đấu"]
};

const phaseIcons = {
  preparation: "sun",
  night: "moon",
  replay: "hourglass",
  discussion: "podium",
  vote: "podium",
  finished: "podium"
};

const skillPrompts = {
  doctor: "Bác Sĩ · Chọn 1 nhà để bảo vệ",
  police: "Cảnh Sát · Chọn 1 nhà để khóa cửa",
  lookout: "Người Quan Sát · Chọn 1 nhà để canh",
  investigator: "Điều Tra Viên · Chọn 1 nhà để soi vai",
  tracker: "Người Theo Dõi · Chọn 1 nhà để theo dấu",
  trapper: "Thợ Bẫy · Chọn 1 nhà để đặt bẫy",
  snitch: "Kẻ Chỉ Điểm · Chọn 1 người để công bố",
  provoker: "Kẻ Khiêu Khích · Chọn 1 người (+2 phiếu)",
  cleaner: "Người Dọn Dẹp · Chọn 1 nhà để dọn danh tính",
  blamer: "Kẻ Đổ Tội · Chọn 1 người để gán tội",
  survivor: "Người Sống Sót · Bấm vào nhà mình để dựng khiên",
  serial: "Sát Nhân Hàng Loạt · Chọn mục tiêu hạ sát",
  thief: "Kẻ Trộm · Chọn mục tiêu cướp vai",
  sorcerer: "Pháp Sư · Chọn nhà rồi chọn vai dự đoán",
  haunter: "Hồn Ma · Chọn 1 nhà để đặt nến",
  keeper: "Người Giữ Lửa · Chọn 1 người để bảo vệ",
  courier: "Người Đưa Tin · Dự đoán người bị trục xuất"
};

// Locked 16:9 World Stage scaler + Smooth Camera Director + 1600x900 ring coordinates
function fitWorldStage() {
  const stage = $("world-stage");
  if (!stage) return;
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const scale = vw <= 720
    ? Math.min(vw / 1380, Math.max(0.28, (vh - 210) / 840))
    : Math.min(vw / 1600, vh / 900);
  stage.style.setProperty("--world-scale", scale.toFixed(4));
}

fitWorldStage();

function setCamera(mode, opts = {}) {
  const cam = $("world-camera");
  if (!cam) return;
  if (reducedMotion.matches) {
    cam.style.setProperty("--cam-scale", "1");
    cam.style.setProperty("--cam-x", "0px");
    cam.style.setProperty("--cam-y", "0px");
    cam.style.setProperty("--cam-dur", "0s");
    return;
  }
  const presets = {
    reveal: { scale: 1.16, x: 0, y: 12, dur: "0.75s" },
    night: { scale: 1.0, x: 0, y: 0, dur: "0.85s" },
    replay: { scale: 1.03, x: 0, y: 0, dur: "0.8s" },
    day: { scale: 1.02, x: 0, y: 0, dur: "0.85s" },
    exile: { scale: 1.56, x: 0, y: -14, dur: "0.7s" }
  };
  const cfg = presets[mode] ?? presets.night;
  const scale = opts.scale ?? cfg.scale;
  const x = opts.x ?? cfg.x;
  const y = opts.y ?? cfg.y;
  const dur = opts.dur ?? cfg.dur;
  cam.style.setProperty("--cam-scale", String(scale));
  cam.style.setProperty("--cam-x", `${x.toFixed(1)}px`);
  cam.style.setProperty("--cam-y", `${y.toFixed(1)}px`);
  cam.style.setProperty("--cam-dur", dur);
}

function syncPhaseCamera(next) {
  if (!next) return;
  if (!$("exile-plaza-fx").hidden) return;
  if (next.phase === "preparation" && !$("role-reveal").hidden) {
    setCamera("reveal");
  } else if (next.phase === "night") {
    if (cameraFocusTarget) {
      const { houses } = ringCoordinates16x9(next.players);
      const h = houses.find(item => item.id === cameraFocusTarget);
      if (h) {
        const dx = Math.max(-45, Math.min(45, (800 - h.hx) * 0.07));
        const dy = Math.max(-28, Math.min(28, (465 - h.hy) * 0.07));
        setCamera("night", { scale: 1.04, x: dx, y: dy, dur: "0.55s" });
        return;
      }
    }
    setCamera("night");
  } else if (next.phase === "replay") {
    setCamera("replay");
  } else {
    setCamera("day");
  }
}

function clearCommuteTimers() {
  for (const t of beanCommuteTimers) clearTimeout(t);
  beanCommuteTimers = [];
}

function ringCoordinates16x9(players, exiledId = "") {
  const total = Math.max(1, players.length);
  const rx = total <= 8 ? 495 : total <= 12 ? 555 : 605;
  const ry = total <= 8 ? 270 : total <= 12 ? 305 : 330;
  const houseW = total <= 8 ? 132 : total <= 12 ? 120 : 108;

  const houses = players.map((p, index) => {
    const angle = (2 * Math.PI * index) / total - Math.PI / 2;
    const hx = 800 + Math.cos(angle) * rx;
    const hy = 465 + Math.sin(angle) * ry;
    const mirrored = hx > 820;
    const doorX = mirrored ? hx - houseW * 0.22 : hx + houseW * 0.22;
    const doorY = hy + houseW * 0.20;
    return {
      id: p.id,
      hx,
      hy,
      houseW,
      mirrored,
      doorX,
      doorY,
      z: Math.round(50 + Math.sin(angle) * 20)
    };
  });

  const alivePlayers = players.filter(p => p.alive && p.id !== exiledId);
  const aliveCount = alivePlayers.length;
  const beans = alivePlayers.map((p, idx) => {
    const inner = aliveCount > 9 ? 9 : aliveCount;
    let bx = 800;
    let by = 465;
    if (idx < inner) {
      const a = (2 * Math.PI * idx) / Math.max(1, inner) - Math.PI / 2;
      const brx = aliveCount <= 6 ? 105 : 148;
      const bry = aliveCount <= 6 ? 70 : 96;
      bx = 800 + Math.cos(a) * brx;
      by = 465 + Math.sin(a) * bry;
    } else {
      const oIdx = idx - inner;
      const oTotal = aliveCount - inner;
      const a = (2 * Math.PI * oIdx) / Math.max(1, oTotal) - Math.PI / 2 + 0.35;
      bx = 800 + Math.cos(a) * 245;
      by = 465 + Math.sin(a) * 158;
    }
    return { id: p.id, bx, by, facing: bx > 805 ? "left" : "right" };
  });

  return { houses, beans };
}

function applyStagePositions(next, options = {}) {
  const grid = $("house-grid");
  if (!grid || !next) return;
  const exileOpen = Boolean(next.lastExile && !$("exile-plaza-fx").hidden);
  const exiledId = exileOpen && options.hideExiledInRing ? next.lastExile.target : "";
  const { houses, beans } = ringCoordinates16x9(next.players, exiledId);
  grid.style.setProperty("--ring-count", String(next.players.length));

  for (const h of houses) {
    const tile = grid.querySelector(`.house-tile[data-player="${CSS.escape(h.id)}"]`);
    if (tile) {
      tile.style.setProperty("--hx", `${h.hx.toFixed(1)}px`);
      tile.style.setProperty("--hy", `${h.hy.toFixed(1)}px`);
      tile.style.setProperty("--house-w", `${h.houseW}px`);
      tile.style.setProperty("--z", String(h.z));
      tile.classList.toggle("is-mirrored", h.mirrored);
    }
  }

  const prevPhase = lastBeanPhase;
  const nextPhase = next.phase;
  const isNightLike = ["night", "replay"].includes(nextPhase);
  const isDayLike = ["preparation", "discussion", "vote", "finished"].includes(nextPhase);
  const wasDayLike = ["preparation", "discussion", "vote"].includes(prevPhase);
  const wasNightLike = ["night", "replay"].includes(prevPhase);

  const enteringNight = wasDayLike && nextPhase === "night" && !reducedMotion.matches;
  const enteringDay = wasNightLike && isDayLike && !reducedMotion.matches;

  if (prevPhase !== nextPhase) {
    clearCommuteTimers();
    lastBeanPhase = nextPhase;
  }

  const setBeanCoord = (node, x, y, facing, instant = false) => {
    if (instant) {
      node.style.transition = "none";
    }
    node.style.setProperty("--bx", `${x.toFixed(1)}px`);
    node.style.setProperty("--by", `${y.toFixed(1)}px`);
    node.classList.toggle("is-facing-left", facing === "left");
    if (instant) {
      void node.offsetWidth;
      node.style.transition = "";
    }
  };

  for (const node of grid.querySelectorAll(".plaza-bean-seat")) {
    const pid = node.dataset.beanFor;
    const b = beans.find(item => item.id === pid);
    const h = houses.find(item => item.id === pid);
    if (!b || !h) {
      node.hidden = true;
      continue;
    }
    node.hidden = false;
    const tile = grid.querySelector(`.house-tile[data-player="${CSS.escape(pid)}"]`);

    if (enteringNight) {
      // Dusk: walk from plaza to door -> open door -> step inside
      setBeanCoord(node, b.bx, b.by, h.doorX < b.bx ? "left" : "right", true);
      node.classList.remove("is-inside-house");
      node.classList.add("is-walking");
      requestAnimationFrame(() => {
        setBeanCoord(node, h.doorX, h.doorY, h.doorX < b.bx ? "left" : "right", false);
      });
      beanCommuteTimers.push(setTimeout(() => tile?.classList.add("door-open"), 600));
      beanCommuteTimers.push(setTimeout(() => {
        node.classList.add("is-inside-house");
        node.classList.remove("is-walking");
      }, 920));
      beanCommuteTimers.push(setTimeout(() => tile?.classList.remove("door-open"), 1260));
    } else if (enteringDay) {
      // Dawn: open door -> emerge from doorway -> walk into center dirt plaza
      setBeanCoord(node, h.doorX, h.doorY, b.bx < h.doorX ? "left" : "right", true);
      node.classList.add("is-inside-house");
      tile?.classList.add("door-open");
      requestAnimationFrame(() => {
        node.classList.remove("is-inside-house");
        node.classList.add("is-walking");
        setBeanCoord(node, b.bx, b.by, b.bx < h.doorX ? "left" : "right", false);
      });
      beanCommuteTimers.push(setTimeout(() => tile?.classList.remove("door-open"), 560));
      beanCommuteTimers.push(setTimeout(() => {
        node.classList.remove("is-walking");
        node.classList.toggle("is-facing-left", b.facing === "left");
      }, 1020));
    } else if (prevPhase !== nextPhase || options.forceSnap) {
      if (isNightLike) {
        setBeanCoord(node, h.doorX, h.doorY, b.facing, true);
        node.classList.add("is-inside-house");
        node.classList.remove("is-walking");
      } else {
        setBeanCoord(node, b.bx, b.by, b.facing, true);
        node.classList.remove("is-inside-house", "is-walking");
      }
    }
  }
}

// ===== 1. SCREEN 1: 1-TO-1 FEIGN 4-COLUMN LOBBY =====
function countLineupSlots(lineup) {
  if (!lineup) return [];
  const list = [];
  const counts = new Map();
  for (const r of lineup.skills ?? []) counts.set(r, (counts.get(r) ?? 0) + 1);
  for (const [role, count] of counts) {
    list.push({ role, faction: "innocent", label: roleName(role), count });
  }
  if (lineup.mad) {
    list.push({ role: "mad", faction: "innocent", label: roleName("mad"), count: lineup.mad, isMad: true });
  }
  if (lineup.darkRoles?.length) {
    const dc = new Map();
    for (const r of lineup.darkRoles) dc.set(r, (dc.get(r) ?? 0) + 1);
    for (const [role, count] of dc) {
      list.push({ role, faction: "imposter", label: roleName(role), count });
    }
  } else if (lineup.dark) {
    list.push({ role: "strike", faction: "imposter", label: "Kẻ Phản Bội", count: lineup.dark });
  }
  if (lineup.neutralRoles?.length) {
    const nc = new Map();
    for (const r of lineup.neutralRoles) nc.set(r, (nc.get(r) ?? 0) + 1);
    for (const [role, count] of nc) {
      list.push({ role, faction: "neutral", label: roleName(role), count });
    }
  } else if (lineup.neutral) {
    list.push({ role: "sorcerer", faction: "neutral", label: "Trung Lập", count: lineup.neutral });
  }
  return list;
}

function drawLobby(next) {
  const host = session?.owner && next.host === next.me.id;
  $("lobby-player-count").textContent = `${next.players.length}/${next.max}`;
  $("lobby-copy-code").textContent = demo ? "DEMO" : `Mã: ${next.code}`;
  $("lobby-copy-code").hidden = !!demo;

  // Show 5-16 player count stepper in Demo lobby
  const countControl = $("lobby-count-control");
  if (countControl) {
    countControl.hidden = !demo;
    if (demo) {
      $("lobby-target-players").textContent = String(next.players.length);
      $("lobby-dec-players").disabled = next.players.length <= next.min;
      $("lobby-inc-players").disabled = next.players.length >= next.max;
      for (const btn of $("lobby-count-presets").querySelectorAll("[data-preset]")) {
        btn.classList.toggle("is-active", Number(btn.dataset.preset) === next.players.length);
      }
    }
  }

  // Column 1: Players
  update("lobbyPlayers", [next.players, next.host, next.me.id, myLocalColorIndex], () => {
    $("lobby-player-list").replaceChildren(...next.players.map(p => {
      const row = document.createElement("div");
      row.className = "lobby-player-row" + (p.id === next.me.id ? " is-me" : "");

      const bean = document.createElement("span");
      bean.innerHTML = miniBeanSvg(resolveColor(p));

      const name = document.createElement("span");
      name.className = "lobby-player-name";
      name.textContent = p.name;

      row.append(bean, name);
      if (p.id === next.host) {
        const star = document.createElement("span");
        star.className = "lobby-host-star";
        star.title = "Chủ phòng";
        star.innerHTML = hudIconSvg("star");
        row.append(star);
      }
      if (p.id === next.me.id) {
        const you = document.createElement("span");
        you.className = "lobby-me-badge";
        you.textContent = "Bạn";
        row.append(you);
      } else if (host && (!demo || next.players.length > next.min)) {
        const kick = document.createElement("button");
        kick.type = "button";
        kick.className = "stepper-btn";
        kick.title = "Mời ra khỏi phòng";
        kick.textContent = "×";
        kick.addEventListener("click", () => {
          if (demo || confirm(`Mời ${p.name} ra khỏi phòng?`)) command("kick", { target: p.id });
        });
        row.append(kick);
      }
      return row;
    }));
  });

  // Column 2: ALL ROLES grid
  const activeSet = new Set([
    ...(next.lineup?.skills ?? []),
    ...(next.lineup?.mad ? ["mad"] : []),
    ...(next.lineup?.darkRoles ?? ["cleaner", "blamer"]),
    ...(next.lineup?.neutralRoles ?? ["survivor", "serial", "thief", "sorcerer", "haunter"])
  ]);

  update("lobbyAllRoles", [allRoleIds, [...activeSet], !!demo], () => {
    $("lobby-all-roles").replaceChildren(...allRoleIds.map(roleId => {
      const rawFaction = roleFactionOf(roleId);
      const faction = rawFaction === "dark" ? "imposter" : rawFaction === "neutral" ? "neutral" : "innocent";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `all-role-btn faction-${faction}` + (activeSet.has(roleId) ? " is-active" : "");
      btn.title = roleName(roleId);
      btn.innerHTML = `${roleIconSvg(roleId)}<span>${roleName(roleId)}</span>`;
      btn.addEventListener("click", () => {
        if (demo && villageSkills.includes(roleId)) {
          toggleDemoSkill(roleId);
        } else {
          openRoleDetail(roleId, rawFaction);
        }
      });
      return btn;
    }));
  });

  $("lobby-auto-btn").disabled = !demo;
  $("lobby-auto-btn").title = demo ? "Khôi phục bộ vai trò mặc định" : "Chế độ tự động chia phe";

  // Column 3: SELECTED ROLES grouped by Innocents / Imposters / Neutrals
  const slots = countLineupSlots(next.lineup);
  update("lobbySelectedRoles", [slots], () => {
    const groups = [
      { key: "innocent", title: "Phe Dân Làng", items: slots.filter(s => s.faction === "innocent") },
      { key: "imposter", title: "Kẻ Phản Bội", items: slots.filter(s => s.faction === "imposter") },
      { key: "neutral", title: "Trung Lập", items: slots.filter(s => s.faction === "neutral") }
    ].filter(g => g.items.length > 0);

    $("lobby-selected-roles").replaceChildren(...groups.map(group => {
      const wrap = document.createElement("div");
      const h = document.createElement("h3");
      h.className = `role-group-title faction-${group.key}`;
      h.textContent = group.title;
      const icons = document.createElement("div");
      icons.className = "role-group-icons";
      for (const slot of group.items) {
        const holder = document.createElement("div");
        holder.className = "selected-role-wrap";
        const badge = document.createElement("button");
        badge.type = "button";
        badge.className = "selected-role-badge";
        badge.innerHTML = `${roleIconSvg(slot.role)}<span class="selected-role-count">x${slot.count}</span>`;
        badge.addEventListener("click", () => {
          const fk = group.key === "imposter" ? "dark" : group.key === "neutral" ? "neutral" : "light";
          openRoleDetail(slot.role, fk);
        });
        const label = document.createElement("span");
        label.className = "selected-role-name";
        label.textContent = slot.label;
        holder.append(badge, label);
        icons.append(holder);
      }
      wrap.append(h, icons);
      return wrap;
    }));
  });

  // Column 4: Settings Meta & 4x4 Colors Swatches
  const majority = Math.floor(Math.max(next.min, next.players.length) / 2) + 1;
  $("lobby-settings-meta").innerHTML = `
    <div><span>Số người</span><strong>${next.players.length} (${next.min}–${next.max})</strong></div>
    <div><span>Đa số phiếu</span><strong>${majority} phiếu</strong></div>
    <div><span>Chia phe</span><strong>${next.lineup?.skills?.length ?? 0} Làng · ${next.lineup?.mad ?? 0} Điên · ${next.lineup?.dark ?? 0} Sát</strong></div>
  `;

  const takenHexes = new Set(next.players.filter(p => p.id !== next.me.id).map(p => resolveColor(p).toLowerCase()));
  const mePlayer = next.players.find(p => p.id === next.me.id);
  const myHex = resolveColor(mePlayer).toLowerCase();

  update("lobbyColors", [myHex, [...takenHexes]], () => {
    const grid = $("lobby-color-grid");
    grid.replaceChildren(...Array.from({ length: 16 }, (_, idx) => {
      const [label, hex] = seatColor(idx);
      const taken = takenHexes.has(hex.toLowerCase());
      const mine = myHex === hex.toLowerCase();
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "color-swatch" + (mine ? " is-mine" : "") + (taken ? " is-taken" : "");
      sw.style.backgroundColor = hex;
      sw.title = taken ? `${label} (đã có người chọn)` : `Chọn màu ${label}`;
      sw.disabled = taken;
      sw.addEventListener("click", () => {
        if (taken) return;
        myLocalColorIndex = idx;
        lastRender = {};
        draw(state);
      });
      return sw;
    }));
  });

  // Lobby Chat sync
  const lobbyMsgs = next.messages ?? [];
  update("lobbyMessages", lobbyMsgs, () => {
    const log = $("lobby-messages");
    const lines = lobbyMsgs.length
      ? lobbyMsgs.map(m => {
          const p = document.createElement("div");
          p.innerHTML = `<strong></strong><span></span>`;
          p.firstChild.textContent = `${m.name}: `;
          p.lastChild.textContent = m.text;
          return p;
        })
      : next.players.map(p => {
          const line = document.createElement("div");
          line.textContent = `${p.name} đã vào sảnh.`;
          return line;
        });
    log.replaceChildren(...lines);
    log.scrollTop = log.scrollHeight;
  });

  const startBtn = $("start");
  startBtn.hidden = !host;
  startBtn.disabled = (!demo && busy) || next.players.length < next.min;
}

function toggleDemoSkill(roleId) {
  if (!demo || !state) return;
  const current = [...(state.lineup?.skills ?? demoSelectedSkills)];
  if (current.includes(roleId)) {
    const replacement = villageSkills.find(r => !current.includes(r));
    if (replacement) {
      const nextSkills = current.filter(r => r !== roleId).concat(replacement);
      demoSelectedSkills = nextSkills.slice(0, 4);
      try { demo.setSkills(demoSelectedSkills); } catch {}
    }
  } else {
    const nextSkills = [roleId, ...current.slice(0, 3)];
    demoSelectedSkills = nextSkills;
    try { demo.setSkills(demoSelectedSkills); } catch {}
  }
}

$("lobby-auto-btn")?.addEventListener("click", () => {
  if (!demo) return;
  demoSelectedSkills = [...defaultVillageSkills];
  try { demo.setSkills(demoSelectedSkills); } catch {}
});
$("lobby-dec-players")?.addEventListener("click", () => {
  if (demo && state) demo.setPlayerCount(state.players.length - 1);
});
$("lobby-inc-players")?.addEventListener("click", () => {
  if (demo && state) demo.setPlayerCount(state.players.length + 1);
});
for (const btn of document.querySelectorAll("#lobby-count-presets [data-preset]")) {
  btn.addEventListener("click", () => {
    if (demo) demo.setPlayerCount(Number(btn.dataset.preset));
  });
}

$("lobby-chat-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const input = $("lobby-chat-input");
  const text = input.value.trim();
  if (text && await command("chat", { text })) input.value = "";
});

$("lobby-copy-code")?.addEventListener("click", async () => {
  if (!state) return;
  const url = new URL(home);
  url.searchParams.set("room", state.code);
  try {
    await navigator.clipboard.writeText(url.href);
    $("lobby-copy-code").textContent = "Đã chép link!";
    setTimeout(() => { if (state) $("lobby-copy-code").textContent = `Mã: ${state.code}`; }, 1500);
  } catch {
    window.prompt("Sao chép đường dẫn mời", url.href);
  }
});

// ===== 2. SCREEN 2: ROLE REVEAL OVER SUNLIT VILLAGE =====
function drawRoleReveal(next) {
  const overlay = $("role-reveal");
  const role = next.me.role;
  const shouldShow = next.phase === "preparation" && Boolean(role) && revealAutoClosedKey !== `${next.code}/${next.round}`;
  overlay.hidden = !shouldShow;
  if (!role) return;

  const [name, factionLabel, mission, , factionKey] = role;
  const roleKey = next.me.roleKey || "doctor";
  const mePlayer = next.players.find(p => p.id === next.me.id);
  const myPill = $("my-role-pill");
  if (myPill) {
    myPill.hidden = next.phase === "lobby";
    myPill.textContent = `${name} (${factionLabel})`;
  }

  if (!shouldShow) return;

  const key = `${next.code}/${next.round}`;
  if (revealAnimKey === key) return;
  revealAnimKey = key;

  const visualFaction = factionKey === "dark" ? "imposter" : factionKey === "neutral" ? "neutral" : "innocent";
  $("reveal-role-content").innerHTML = `
    <div class="reveal-bean-wrap">${beanSpriteSvg(resolveColor(mePlayer), { seatIndex: mePlayer?.seatIndex ?? 0 })}</div>
    <div class="reveal-role-badge-row">
      ${roleIconSvg(roleKey)}
      <span class="reveal-role-name faction-${visualFaction}"></span>
    </div>
    <p class="reveal-mission"></p>
  `;
  $("reveal-role-content").querySelector(".reveal-role-name").textContent = name;
  $("reveal-role-content").querySelector(".reveal-mission").textContent = mission;
}

$("close-reveal")?.addEventListener("click", () => {
  if (!state) return;
  revealAutoClosedKey = `${state.code}/${state.round}`;
  $("role-reveal").hidden = true;
  syncPhaseCamera(state);
});

// ===== 3. INDIVIDUAL ROLE STRIP (1 SQUARE TILE PER SLOT) =====
function buildIndividualRoleStrip(lineup) {
  if (!lineup) return [];
  const tiles = [];
  for (const r of lineup.skills ?? []) {
    tiles.push({ role: r, faction: "light", label: roleName(r) });
  }
  for (let i = 0; i < (lineup.mad ?? 0); i++) {
    tiles.push({ role: "mad", faction: "mad", label: roleName("mad") });
  }
  if (lineup.darkRoles?.length) {
    for (const r of lineup.darkRoles) {
      tiles.push({ role: r, faction: "dark", label: roleName(r) });
    }
  } else {
    for (let i = 0; i < (lineup.dark ?? 0); i++) {
      tiles.push({ role: "strike", faction: "dark", label: "Kẻ Phản Bội", generic: true });
    }
  }
  if (lineup.neutralRoles?.length) {
    for (const r of lineup.neutralRoles) {
      tiles.push({ role: r, faction: "neutral", label: roleName(r) });
    }
  } else {
    for (let i = 0; i < (lineup.neutral ?? 0); i++) {
      tiles.push({ role: "sorcerer", faction: "neutral", label: "Trung Lập", generic: true });
    }
  }
  return tiles;
}

function drawRoleStrip(next) {
  const tiles = buildIndividualRoleStrip(next.lineup);
  const myKey = next.me.roleKey;
  const myFaction = next.me.factionKey;

  update("roleStrip", [tiles, myKey, myFaction], () => {
    let highlighted = false;
    $("role-strip").replaceChildren(...tiles.map(slot => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "role-strip-tile";
      btn.title = slot.label;
      btn.innerHTML = roleIconSvg(slot.role);

      const factionMatches = slot.faction === "mad" ? myFaction === "light" : slot.faction === myFaction;
      if (!highlighted && myKey && slot.role === myKey && (!myFaction || factionMatches)) {
        btn.classList.add("is-mine");
        highlighted = true;
      }

      btn.addEventListener("click", () => {
        if (slot.generic) $("rules-modal").hidden = false;
        else openRoleDetail(slot.role, slot.faction === "mad" ? "light" : slot.faction);
      });
      return btn;
    }));
  });
}

// ===== 4. VILLAGE HOUSES, NIGHT TARGETING & VOTING =====
function buildActionsModel(next) {
  const { night, canAct, selected } = next.me;
  const eligible = next.players.filter(p => p.alive && p.id !== next.me.id);
  const idSet = list => new Set(list.map(p => p.id));
  const actions = [];

  if (night?.skill) {
    actions.push({
      id: "skill",
      title: "Kỹ năng",
      hint: skillPrompts[night.role] ?? "Chọn 1 nhà trên bản đồ",
      targets: new Set(night.targets ?? []),
      selected: night.skillSelected,
      guesses: night.guesses
    });
  }
  if (night?.kill) {
    actions.push({
      id: "kill",
      title: "Hạ sát",
      hint: night.canChooseKill === false
        ? "Đồng đội đã nhận lượt hạ sát đêm nay"
        : "Chọn 1 nhà để hạ sát",
      targets: idSet(night.canChooseKill === false ? [] : eligible.filter(p => !p.ally)),
      selected: night.killSelected
    });
  }
  if (canAct) {
    actions.push({
      id: "vote",
      title: "Bỏ phiếu",
      hint: next.voteMajority ? `Cần ${next.voteMajority} phiếu để trục xuất` : "Chọn 1 nhà hoặc Bỏ qua",
      targets: idSet(eligible),
      selected
    });
  }
  return actions;
}

function selectHouse(target) {
  const action = houseActions.find(entry => entry.id === houseActionMode);
  if (!action || (target !== "skip" && !action.targets.has(target))) return;

  if (action.id === "vote") {
    return command("vote", { target, round: state.round });
  }

  if (action.id === "skill" && target !== "skip" && action.guesses?.length && !roleGuess) {
    pendingSorcererTarget = target;
    const p = state.players.find(item => item.id === target);
    $("night-target-hint").textContent = `Đã chọn ${p?.name ?? "mục tiêu"} — hãy chọn vai dự đoán bên dưới`;
    $("night-target-hint").hidden = false;
    paintStageActions();
    return;
  }

  pendingSorcererTarget = undefined;
  if (action.id !== "vote" && target !== "skip") {
    cameraFocusTarget = target;
    syncPhaseCamera(state);
  }
  const guess = action.id === "skill" && target !== "skip" && action.guesses?.length
    ? "--role-" + roleGuess
    : "";
  return command("night", { target: `${action.id}-${target}${guess}`, round: state.round });
}

function paintStageActions() {
  if (!state) return;
  const action = houseActions.find(entry => entry.id === houseActionMode);
  const badgeRole = action?.id === "kill" ? "strike" : (state.me.roleKey || "doctor");

  for (const tile of $("house-grid").querySelectorAll(".house-tile")) {
    const id = tile.dataset.player;
    const selectable = Boolean(action?.targets.has(id));
    const targeted = action?.selected === id || pendingSorcererTarget === id;
    tile.classList.toggle("is-actionable", selectable);
    tile.classList.toggle("is-target", state.phase === "night" && targeted);
    tile.classList.toggle("is-voted", state.phase === "vote" && targeted);

    const wrap = tile.querySelector(".house-svg-wrap");
    let badge = wrap?.querySelector(".roof-role-badge");
    if (state.phase === "night" && targeted) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "roof-role-badge";
        wrap.append(badge);
      }
      badge.innerHTML = roleIconSvg(badgeRole);
    } else if (badge) {
      badge.remove();
    }
  }

  const hintEl = $("night-target-hint");
  if (!action) {
    hintEl.hidden = true;
  } else {
    const chosenPlayer = state.players.find(p => p.id === action.selected);
    if (action.id === "vote") {
      hintEl.textContent = chosenPlayer
        ? `Đang bỏ phiếu: ${chosenPlayer.name}`
        : action.selected === "skip"
          ? "Bạn đã chọn Bỏ qua"
          : action.hint;
    } else if (pendingSorcererTarget) {
      const p = state.players.find(item => item.id === pendingSorcererTarget);
      hintEl.textContent = `Đã chọn ${p?.name ?? ""} — bấm chọn vai dự đoán`;
    } else if (chosenPlayer) {
      hintEl.textContent = `${action.title} → ${chosenPlayer.name}`;
    } else if (action.selected === "skip") {
      hintEl.textContent = "Đã bỏ qua hành động đêm nay";
    } else {
      hintEl.textContent = action.hint;
    }
    hintEl.hidden = false;
  }

  // Render bottom-center actions (Skip in Vote / Mode toggle & Skip in Night / Sorcerer Guess Icons)
  const box = $("house-actions");
  box.replaceChildren();

  if (houseActions.length > 1) {
    for (const mode of houseActions) {
      const mBtn = document.createElement("button");
      mBtn.type = "button";
      mBtn.className = "btn-feign btn-sm " + (mode.id === houseActionMode ? "btn-purple" : "btn-gray");
      mBtn.textContent = mode.title;
      mBtn.addEventListener("click", () => {
        houseActionMode = mode.id;
        paintStageActions();
      });
      box.append(mBtn);
    }
  }

  if (action?.guesses?.length) {
    for (const opt of action.guesses) {
      const gBtn = document.createElement("button");
      gBtn.type = "button";
      gBtn.className = "role-strip-tile" + (roleGuess === opt.id ? " is-mine" : "");
      gBtn.title = `Đoán vai: ${opt.name}`;
      gBtn.innerHTML = roleIconSvg(opt.id);
      gBtn.addEventListener("click", () => {
        roleGuess = opt.id;
        if (pendingSorcererTarget) {
          const target = pendingSorcererTarget;
          pendingSorcererTarget = undefined;
          selectHouse(target);
        } else {
          paintStageActions();
        }
      });
      box.append(gBtn);
    }
  }

  if (action) {
    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.id = action.id === "vote" ? "skip-vote-btn" : "skip-night-btn";
    skipBtn.className = "feign-skip-btn" + (action.selected === "skip" ? " is-active" : "");
    skipBtn.textContent = "Bỏ qua";

    if (action.id === "vote") {
      const badge = document.createElement("span");
      badge.id = "skip-count";
      badge.className = "skip-count-badge";
      badge.textContent = String(state.skipVotes ?? 0);
      skipBtn.append(badge);
    }
    skipBtn.addEventListener("click", () => selectHouse("skip"));
    box.append(skipBtn);
  }
}

function drawVoteCounts(remaining) {
  if (!state) return;
  const showFinal = state.phase === "finished" ||
    (state.phase === "night" && state.deadline && state.deadline - state.phaseStartedAt - remaining < 4500);
  const totals = state.phase === "vote" || showFinal ? state.voteCounts : undefined;
  const skipTotal = state.phase === "vote" || showFinal ? (state.skipVotes ?? 0) : 0;

  update("voteCounts", { totals, skipTotal }, () => {
    for (const tile of $("house-grid").querySelectorAll(".house-tile")) {
      const count = totals?.[tile.dataset.player];
      const roofNum = tile.querySelector(".roof-vote-num");
      if (!roofNum) continue;
      const visible = Number.isInteger(count) && state.phase === "vote";
      roofNum.hidden = !visible;
      if (visible) {
        roofNum.textContent = String(count);
        roofNum.classList.toggle("has-votes", count > 0);
      }
    }
    const skipBadge = $("skip-count");
    if (skipBadge) skipBadge.textContent = String(skipTotal);
  });
}

function clock() {
  if (!state) return;
  const remaining = state.deadline ? state.deadline - state.now - (performance.now() - receivedAt) : 0;
  drawVoteCounts(remaining);
  const clockEl = $("clock");
  if (!state.deadline) {
    clockEl.textContent = "";
    clockEl.classList.remove("is-urgent");
    return;
  }
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  // Bare seconds just like Feign (or M:SS if >= 60)
  clockEl.textContent = seconds >= 60
    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
    : String(seconds);
  clockEl.classList.toggle("is-urgent", seconds > 0 && seconds <= 5);

  if (state.phase === "preparation" && $("reveal-countdown")) {
    $("reveal-countdown").textContent = String(seconds);
  }
}

// ===== 5. OLIVE VISUAL LOG PANEL =====
function drawVisualLog(next) {
  const privateEntries = (next.me.privateLog ?? []).map(e => ({ ...e, scope: "private" }));
  const publicEntries = (next.publicLog ?? []).map(e => ({ ...e, scope: "public" }));
  const combined = [...publicEntries, ...privateEntries].sort((a, b) => (b.round ?? 0) - (a.round ?? 0));

  update("visualLog", [combined, myLocalColorIndex], () => {
    const list = $("visual-log-list");
    if (!combined.length) {
      list.innerHTML = `<div class="vlog-row"><span class="vlog-empty">Chưa có nhật ký.</span></div>`;
      return;
    }

    list.replaceChildren(...combined.map(entry => {
      const row = document.createElement("div");
      row.className = "vlog-row";

      const left = document.createElement("div");
      left.className = "vlog-left";

      const right = document.createElement("div");
      right.className = "vlog-right";

      const targetPlayer = next.players.find(p => p.id === entry.targetId);
      const actorPlayer = next.players.find(p => p.id === entry.actorId);
      const addIcon = roleKey => {
        const span = document.createElement("span");
        span.className = "vlog-icon";
        span.innerHTML = roleKey === "skull" || roleKey === "check" || roleKey === "cross" || roleKey === "question"
          ? hudIconSvg(roleKey)
          : roleIconSvg(roleKey);
        return span;
      };
      const addArrow = () => {
        const s = document.createElement("span");
        s.className = "vlog-arrow";
        s.textContent = "→";
        return s;
      };
      const addBean = (player, fallbackColor, dead = false) => {
        const s = document.createElement("span");
        s.innerHTML = miniBeanSvg(player ? resolveColor(player) : (fallbackColor ?? "#94a3b8"), { dead });
        return s;
      };

      if (entry.scope === "public") {
        // Feign public log: [Bean] -> [Skull | Catapult]  |  [RoleIcon] [RoleName]
        left.append(addBean(targetPlayer, entry.targetColor, entry.kind !== "heal"));
        left.append(addArrow());
        const eventKey = entry.kind === "vote-exile" ? "catapult" : entry.kind === "heal" ? "doctor" : entry.kind === "snitch" ? "snitch" : "skull";
        left.append(addIcon(eventKey));

        if (entry.roleKey && entry.kind !== "heal") {
          const div = document.createElement("span");
          div.className = "vlog-divider";
          right.append(div, addIcon(entry.roleKey));
          const lbl = document.createElement("span");
          lbl.className = "vlog-role-name";
          lbl.textContent = entry.roleName || "";
          right.append(lbl);
        }
      } else {
        // Feign private log: [ActorBean] -> [SkillIcon] [TargetBean] | [✓ / ✗ / ? / Clues]
        left.append(addBean(actorPlayer, entry.actorColor));
        left.append(addArrow());
        left.append(addIcon(entry.kind));
        if (entry.targetId && entry.targetId !== entry.actorId) {
          left.append(addBean(targetPlayer, entry.targetColor));
        }

        const div = document.createElement("span");
        div.className = "vlog-divider";
        right.append(div);

        if (entry.cards?.length) {
          for (const cid of entry.cards) right.append(addIcon(cid));
        }
        if (entry.extraTargets?.length) {
          for (const extra of entry.extraTargets) {
            const ep = next.players.find(p => p.id === extra.id);
            right.append(addBean(ep, extra.color));
          }
        }
        const outKey = entry.outcome === "ok" ? "check" : entry.outcome === "fail" ? "cross" : "question";
        right.append(addIcon(outKey));
      }

      row.append(left, right);
      return row;
    }));
  });

  // Keep Vietnamese text fallback drawer populated
  update("textLogs", [next.me.intel, next.events], () => {
    $("personal-log").replaceChildren(
      ...(next.me.intel?.length ? next.me.intel : ["Chưa có báo cáo riêng."]).slice().reverse().map(txt => {
        const p = document.createElement("div");
        p.textContent = "• " + txt;
        return p;
      })
    );
    $("public-log").replaceChildren(
      ...(next.events?.length ? next.events : ["Sự kiện công khai."]).slice().reverse().map(txt => {
        const p = document.createElement("div");
        p.textContent = "• " + txt;
        return p;
      })
    );
  });
}

$("toggle-log-btn")?.addEventListener("click", () => {
  const panel = $("visual-log-panel");
  const collapsed = panel.classList.toggle("is-collapsed");
  $("toggle-log-btn").setAttribute("aria-expanded", String(!collapsed));
});

// ===== 6. CENTER-PLAZA SPRING-CATAPULT EXILE SEQUENCE (16:9 CAMERA ZOOM + SHAKE) =====
function drawExileSequence(next) {
  const exile = next.lastExile;
  const fx = $("exile-plaza-fx");
  const card = $("exile-reveal-card");
  if (!exile) {
    fx.hidden = true;
    card.hidden = true;
    return;
  }

  const key = `${next.code}/${exile.round}/${exile.target}`;
  if (key === shownExileKey) return;
  shownExileKey = key;

  clearTimeout(exileCompressTimer);
  clearTimeout(exileLaunchTimer);
  clearTimeout(exileRevealTimer);
  clearTimeout(exileShakeTimer);
  clearTimeout(exileTimer);

  const stage = $("exile-catapult-stage");
  const rider = $("exile-bean-rider");
  const worldStage = $("world-stage");
  stage.classList.remove("is-compressing", "is-launching");
  worldStage?.classList.remove("is-cam-shake");
  card.hidden = true;
  fx.hidden = false;

  const targetPlayer = next.players.find(p => p.id === exile.target);
  const color = targetPlayer ? resolveColor(targetPlayer) : (exile.color ?? "#ef4444");
  $("exile-catapult-prop").innerHTML = springCatapultSvg();
  rider.innerHTML = beanSpriteSvg(color, { seatIndex: exile.seatIndex ?? 0 });

  const revealBody = () => {
    const fk = exile.faction === "dark" ? "imposter" : exile.faction === "neutral" ? "neutral" : "innocent";
    $("exile-reveal-title").textContent = `Vai trò của ${exile.name} là`;
    $("exile-reveal-body").innerHTML = `
      ${beanSpriteSvg(color, { dead: true, seatIndex: exile.seatIndex ?? 0 })}
      <div class="reveal-role-badge-row">
        ${roleIconSvg(exile.roleKey ?? "cleaned")}
        <span class="reveal-role-name faction-${fk}"></span>
      </div>
    `;
    $("exile-reveal-body").querySelector(".reveal-role-name").textContent = exile.role;
    card.hidden = false;
  };

  setCamera("exile");

  const beanSeat = $("house-grid")?.querySelector(`.plaza-bean-seat[data-bean-for="${CSS.escape(exile.target)}"]`);

  if (reducedMotion.matches) {
    rider.hidden = true;
    if (beanSeat) beanSeat.hidden = true;
    revealBody();
  } else {
    // 1. Walk exiled bean onto center spring pad
    if (beanSeat) {
      rider.hidden = true;
      beanSeat.hidden = false;
      beanSeat.classList.remove("is-inside-house");
      beanSeat.classList.add("is-walking");
      requestAnimationFrame(() => {
        beanSeat.style.setProperty("--bx", "800px");
        beanSeat.style.setProperty("--by", "465px");
      });
    } else {
      rider.hidden = false;
    }

    // 2. Step onto catapult & compress spring
    exileCompressTimer = setTimeout(() => {
      if (beanSeat) {
        beanSeat.classList.remove("is-walking");
        beanSeat.hidden = true;
      }
      rider.hidden = false;
      stage.classList.add("is-compressing");
    }, 640);

    // 3. Spring recoils violently + camera shake + catapult launch + boing sound
    exileLaunchTimer = setTimeout(() => {
      stage.classList.remove("is-compressing");
      stage.classList.add("is-launching");
      worldStage?.classList.add("is-cam-shake");
      effects.playSound?.("boing");
      exileShakeTimer = setTimeout(() => worldStage?.classList.remove("is-cam-shake"), 320);
    }, 1020);

    // 4. Display razor-sharp white "Vai trò của X là" card over plaza
    exileRevealTimer = setTimeout(revealBody, 1780);
  }

  // 5. Restore camera back to village phase after reveal
  exileTimer = setTimeout(() => {
    fx.hidden = true;
    card.hidden = true;
    if (state) {
      syncPhaseCamera(state);
      applyStagePositions(state, { forceSnap: true });
    }
  }, 5200);
}

// ===== 7. SCREEN 7: END-GAME SUMMARY BOARD WITH GOLDEN CROWNS =====
function drawEndgame(next) {
  const modal = $("endgame-modal");
  if (next.phase !== "finished") {
    endgameInspected = false;
    modal.hidden = true;
    return;
  }

  const host = session?.owner && next.host === next.me.id;
  $("endgame-lobby-btn").hidden = !host;
  modal.hidden = endgameInspected;

  update("endgame", [next.code, next.winner, next.players, next.me.won, myLocalColorIndex], () => {
    const banner = $("endgame-banner");
    const isDraw = next.winner === "Hòa";
    const won = !isDraw && Boolean(next.me.won);
    banner.className = "endgame-banner " + (won ? "is-win" : "is-lost");
    banner.textContent = isDraw ? "HÒA" : won ? "THẮNG" : "THUA";
    $("endgame-subtitle").textContent = isDraw
      ? "Không còn người sống sót."
      : `Phe ${next.winner} giành chiến thắng!`;

    const order = { light: 0, dark: 1, neutral: 2 };
    const sorted = [...next.players].sort((a, b) => (order[a.trueFaction] ?? 9) - (order[b.trueFaction] ?? 9));

    $("endgame-list").replaceChildren(...sorted.map(p => {
      const fClass = p.trueFaction === "dark" ? "imposter" : p.trueFaction === "neutral" ? "neutral" : "innocent";
      const didWin = !isDraw && (
        (next.winner === "Dân Làng" && p.trueFaction === "light") ||
        (next.winner === "Kẻ Mạo Danh" && p.trueFaction === "dark") ||
        Boolean(p.won) ||
        (p.id === next.me.id && won)
      );

      const row = document.createElement("div");
      row.className = `endgame-row faction-${fClass}`;

      const bean = document.createElement("span");
      bean.innerHTML = miniBeanSvg(resolveColor(p), { winnerCrown: didWin });

      const name = document.createElement("span");
      name.className = "endgame-player-name";
      name.textContent = p.name + (p.id === next.me.id ? " (Bạn)" : "");

      const icon = document.createElement("span");
      icon.className = "endgame-role-icon";
      icon.innerHTML = roleIconSvg(p.trueRoleKey ?? p.roleKey ?? "cleaned");

      const rLabel = document.createElement("span");
      rLabel.className = `endgame-role-label faction-${fClass}`;
      rLabel.textContent = (p.trueRoleName ?? p.role ?? "Không rõ") +
        (p.trueRoleKey === "mad" && p.coverRoleName ? ` (tưởng ${p.coverRoleName})` : "");

      row.append(bean, name, icon, rLabel);
      return row;
    }));
  });
}

$("endgame-lobby-btn")?.addEventListener("click", () => command("reset"));
$("endgame-leave")?.addEventListener("click", () => command("leave"));

// ===== MAIN RENDER LOOP =====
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
    clearCommuteTimers();
    lastBeanPhase = "";
    cameraFocusTarget = null;
    shownExileKey = "";
    revealAnimKey = "";
    revealAutoClosedKey = "";
    setCamera("night");
    drawLobby(next);
    return;
  }

  fitWorldStage();

  const host = session?.owner && next.host === next.me.id;
  const [pTitle] = phaseMeta[next.phase] ?? ["", ""];
  $("phase-icon").innerHTML = hudIconSvg(phaseIcons[next.phase] ?? "sun");
  $("phase-tag").textContent = next.round > 0 ? `${pTitle} · Vòng ${next.round}` : pTitle;
  $("stage-meta-line").textContent = `Phòng ${demo ? "DEMO" : next.code} · Vòng ${next.round} · ${next.players.length} người`;
  $("close-room").hidden = !host || !!demo;
  $("demo-step").hidden = !demo || !next.deadline;

  drawRoleStrip(next);

  update("roster", [next.players, next.host, next.me.id, myLocalColorIndex], () => {
    const grid = $("house-grid");
    delete lastRender.voteCounts;
    const nodes = [];

    next.players.forEach((p, idx) => {
      const color = resolveColor(p);
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "house-tile" + (p.alive ? "" : " is-dead");
      tile.dataset.player = p.id;
      tile.addEventListener("click", () => selectHouse(p.id));

      const fxLayer = document.createElement("div");
      fxLayer.className = "card-fx-layer";

      const svgWrap = document.createElement("div");
      svgWrap.className = "house-svg-wrap";
      svgWrap.innerHTML = houseSvg(p.seatIndex ?? idx);

      const doorAnchor = document.createElement("span");
      doorAnchor.className = "house-door-anchor";

      const roofNum = document.createElement("span");
      roofNum.className = "roof-vote-num";
      roofNum.hidden = true;

      svgWrap.append(doorAnchor, roofNum);

      if (!p.alive) {
        const corpse = document.createElement("div");
        corpse.className = "house-dead-bean";
        corpse.innerHTML = beanSpriteSvg(color, { dead: true, seatIndex: p.seatIndex ?? idx });
        svgWrap.append(corpse);
      }

      const nameWrap = document.createElement("div");
      nameWrap.className = "player-name" + (p.id === next.me.id ? " is-me" : "") + (p.alive ? "" : " is-dead");
      if (p.id === next.host) {
        const star = document.createElement("span");
        star.className = "name-star";
        star.innerHTML = hudIconSvg("star");
        nameWrap.append(star);
      }
      if (p.alive) {
        const dot = document.createElement("span");
        dot.className = "name-dot";
        dot.style.backgroundColor = color;
        nameWrap.append(dot);
      } else {
        const skull = document.createElement("span");
        skull.className = "name-skull";
        skull.innerHTML = hudIconSvg("skull");
        nameWrap.append(skull);
      }
      const txt = document.createElement("span");
      txt.textContent = p.name;
      nameWrap.append(txt);

      tile.append(svgWrap, nameWrap, fxLayer);

      if (p.ally || p.role) {
        const tag = document.createElement("div");
        tag.className = "house-tag-note";
        tag.textContent = [p.ally ? "Đồng đội" : "", p.role || ""].filter(Boolean).join(" · ");
        tile.append(tag);
      }

      nodes.push(tile);

      if (p.alive) {
        const seat = document.createElement("div");
        seat.className = "plaza-bean-seat";
        seat.dataset.beanFor = p.id;
        seat.style.setProperty("--idle-delay", `${((idx * 0.37) % 2.2).toFixed(2)}s`);
        seat.style.setProperty("--blink-delay", `${((idx * 0.71) % 4.1).toFixed(2)}s`);
        seat.innerHTML = beanSpriteSvg(color, { seatIndex: p.seatIndex ?? idx });
        nodes.push(seat);
      }
    });

    grid.replaceChildren(...nodes);
    const pathsEl = $("world-paths");
    if (pathsEl) {
      const { houses } = ringCoordinates16x9(next.players);
      pathsEl.innerHTML = worldPathsSvg(houses);
    }
  });

  applyStagePositions(next);

  houseActions = buildActionsModel(next);
  update("actionPhase", [next.code, next.phase, next.round], () => {
    houseActionMode = undefined;
    roleGuess = undefined;
    pendingSorcererTarget = undefined;
    cameraFocusTarget = null;
  });
  if (!houseActions.some(a => a.id === houseActionMode)) {
    houseActionMode = houseActions[0]?.id;
  }
  paintStageActions();

  clock();
  effects.update(next);
  drawRoleReveal(next);
  syncPhaseCamera(next);
  drawVisualLog(next);
  drawExileSequence(next);
  drawEndgame(next);

  // Stage chat feed
  const channel = next.me.secretChat ? "dark" : "day";
  const changedChannel = chatChannel !== channel;
  if (changedChannel) $("chat-text").value = "";
  chatChannel = channel;

  const msgs = next.me.secretChat ? (next.me.privateMessages ?? []) : (next.messages ?? []);
  update("messages", [channel, msgs], () => {
    const box = $("messages");
    box.replaceChildren(...(msgs.length
      ? msgs.map(m => {
          const p = document.createElement("p");
          p.innerHTML = `<strong></strong><span></span>`;
          p.firstChild.textContent = `${m.name}: `;
          p.lastChild.textContent = m.text;
          return p;
        })
      : [(() => { const p = document.createElement("p"); p.textContent = "Trò chuyện của làng…"; return p; })()]
    ));
    box.scrollTop = box.scrollHeight;
  });

  $("chat").hidden = !next.me.canChat;
  $("chat-hint").hidden = next.me.canChat;
  $("chat-hint").textContent = next.me.alive
    ? "Trò chuyện mở lại vào ban ngày."
    : "Bạn đã bị loại và có thể theo dõi.";
}

// ===== TOP-RIGHT GEAR MENU, MODALS & DEMO LAUNCH =====
$("stage-menu-btn")?.addEventListener("click", event => {
  event.stopPropagation();
  const pop = $("stage-menu-popover");
  pop.hidden = !pop.hidden;
});
document.addEventListener("click", event => {
  const pop = $("stage-menu-popover");
  if (pop && !pop.hidden && !$("hud-top-right").contains(event.target)) {
    pop.hidden = true;
  }
});

$("open-rules")?.addEventListener("click", () => { $("rules-modal").hidden = false; });
$("close-rules")?.addEventListener("click", () => { $("rules-modal").hidden = true; });
$("rules-modal")?.addEventListener("click", e => { if (e.target === $("rules-modal")) $("rules-modal").hidden = true; });

function openRoleDetail(role, faction) {
  const card = roleCard({ role, faction: faction || roleFactionOf(role) });
  if (!card) return;
  const [name, fLabel, mission, goal] = card;
  $("role-detail-content").innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;">
      <div style="width:48px;height:48px;">${roleIconSvg(role)}</div>
      <div>
        <strong style="font-size:18px;"></strong>
        <div style="font-size:12px;color:#64748b;">Phe ${fLabel}</div>
      </div>
    </div>
    <p style="margin:6px 0 0;"></p>
    <p style="margin:0;font-weight:700;color:#2ca83b;"></p>
  `;
  $("role-detail-content").querySelector("strong").textContent = name;
  const ps = $("role-detail-content").querySelectorAll("p");
  ps[0].textContent = mission;
  ps[1].textContent = goal || "";
  $("role-detail-modal").hidden = false;
}

$("close-role-detail")?.addEventListener("click", () => { $("role-detail-modal").hidden = true; });
$("role-detail-modal")?.addEventListener("click", e => { if (e.target === $("role-detail-modal")) $("role-detail-modal").hidden = true; });

function showLanding(note = "") {
  effects.clear();
  clearCommuteTimers();
  clearTimeout(exileTimer);
  clearTimeout(exileCompressTimer);
  clearTimeout(exileLaunchTimer);
  clearTimeout(exileRevealTimer);
  clearTimeout(exileShakeTimer);
  lastBeanPhase = "";
  cameraFocusTarget = null;
  revealAnimKey = "";
  revealAutoClosedKey = "";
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
  $("chat-text").value = "";
  $("room-error").hidden = true;
  $("connection").hidden = true;
  $("room").hidden = true;
  $("landing").hidden = false;
  if (note) {
    $("entry-error").textContent = note;
    $("entry-error").hidden = false;
  } else {
    $("entry-error").hidden = true;
  }
  history.replaceState(null, "", home);
}

async function openDemo(count = Number($("demo-count")?.value || 12)) {
  if (busy || demo) return;
  busy = true;
  try {
    const { createDemo } = await import("./demo.mjs?v=feign-13");
    generation++;
    stopListening?.();
    stopListening = undefined;
    effects.clear();
    lastRender = {};
    session = { code: "DEMO", name: "Bạn", owner: true };
    demo = createDemo(draw, {
      playerCount: count,
      startInLobby: true,
      playerName: $("name")?.value.trim() || "Bạn"
    });
    const url = new URL(home);
    url.searchParams.set("demo", "1");
    history.replaceState(null, "", url);
    busy = false;
    demo.render();
  } catch (err) {
    $("entry-error").textContent = "Không tải được chế độ chơi thử.";
    $("entry-error").hidden = false;
  } finally {
    busy = false;
    if (state?.phase === "lobby" && $("start")) {
      $("start").disabled = state.players.length < state.min;
    }
  }
}

$("play-demo")?.addEventListener("click", () => openDemo());
$("demo-step")?.addEventListener("click", () => {
  if (!busy && demo) {
    $("stage-menu-popover").hidden = true;
    demo.step();
  }
});

// Build landing timings & village skill checkboxes
for (const [phase, options] of Object.entries(timingFields)) {
  const field = document.createElement("div");
  const input = document.createElement("input");
  input.id = "timing-" + phase;
  input.type = "number";
  input.min = options.min;
  input.max = options.max;
  input.step = options.step;
  input.value = options.default;
  input.disabled = true;
  const label = document.createElement("label");
  label.htmlFor = input.id;
  label.textContent = options.label + " (giây)";
  field.append(label, input);
  $("timing-fields")?.append(field);
}

for (const [idx, pref] of defaultVillageSkills.entries()) {
  const label = document.createElement("label");
  label.textContent = "Vai " + (idx + 1);
  const select = document.createElement("select");
  select.name = "village-skill";
  for (const r of villageSkills) select.add(new Option(roleName(r), r));
  select.value = pref;
  label.append(select);
  $("village-skills")?.append(label);
}

function readRoomTimings() {
  return roomTimings(Object.fromEntries(Object.keys(timingFields).map(phase => {
    const input = $("timing-" + phase);
    return [phase, !input || input.value === "" ? undefined : input.valueAsNumber];
  })), true);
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
      state: next => { if (generation === epoch) draw(next); },
      connection: message => {
        if (generation === epoch) {
          $("connection").textContent = message;
          $("connection").hidden = !message;
        }
      },
      closed: note => { if (generation === epoch) showLanding(note); }
    });
    if (generation !== epoch) {
      stopListening?.();
      stopListening = undefined;
    }
  } finally {
    busy = false;
    if (state?.phase === "lobby" && $("start")) {
      $("start").disabled = state.players.length < state.min;
    }
  }
}

async function command(action, data = {}) {
  if (busy || !session) return false;
  busy = true;
  const notice = $("room-error");
  notice.hidden = true;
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
  } catch (err) {
    notice.textContent = err.message || "Kết nối bị gián đoạn.";
    notice.hidden = false;
    return false;
  } finally {
    busy = false;
    if (state?.phase === "lobby" && $("start")) {
      $("start").disabled = state.players.length < state.min;
    }
  }
}

$("entry")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const code = $("code").value.trim().toUpperCase();
  const name = $("name").value.trim();
  const mode = event.submitter?.value ?? "join";
  const password = $("password").value;
  const notice = $("entry-error");
  if (mode === "join" && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    notice.textContent = "Nhập mã phòng gồm 6 ký tự.";
    notice.hidden = false;
    $("code").focus();
    return;
  }
  notice.textContent = "Đang kết nối…";
  notice.hidden = false;
  try {
    const timings = mode === "create" ? readRoomTimings() : undefined;
    const skills = mode === "create" ? Array.from(document.querySelectorAll("[name=village-skill]"), el => el.value) : undefined;
    await openRoom(mode, code, name, password, timings, skills);
    notice.hidden = true;
  } catch (err) {
    if (err.redirectGame === "liars" && err.code) {
      location.href = "./liars.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "uno" && err.code) {
      location.href = "./uno.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "monopoly" && err.code) {
      location.href = "./monopoly.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "ludo" && err.code) {
      location.href = "./ludo.html?room=" + encodeURIComponent(err.code);
      return;
    }
    notice.textContent = err.message || "Kết nối bị gián đoạn.";
    notice.hidden = false;
  }
});

$("start")?.addEventListener("click", () => command("start"));
$("lobby-leave")?.addEventListener("click", () => command("leave"));
$("leave")?.addEventListener("click", () => {
  if (!session?.owner && state?.deadline && !confirm("Rời ván đang diễn ra?")) return;
  command("leave");
});
$("close-room")?.addEventListener("click", () => {
  if (session?.owner && confirm("Đóng phòng cho tất cả người chơi?")) command("close");
});

$("chat")?.addEventListener("submit", async event => {
  event.preventDefault();
  const input = $("chat-text");
  const sent = input.value.trim();
  if (sent && await command("chat", {
    text: sent,
    ...(state?.me?.secretChat ? { target: "dark", round: state.round } : {})
  }) && input.value.trim() === sent) {
    input.value = "";
  }
});

let pendingAdminLink = "";
$("admin-signin")?.addEventListener("click", () => {
  $("admin-form").hidden = !$("admin-form").hidden;
  if (!$("admin-form").hidden) $("admin-email").focus();
});

async function finishAdminLogin(link, email = "") {
  try {
    client = await connect(link, email);
    showAdminStatus();
    $("entry-error").textContent = "Đã đăng nhập admin.";
    $("entry-error").hidden = false;
    pendingAdminLink = "";
    history.replaceState(null, "", home.href);
  } catch (err) {
    $("entry-error").textContent = err.message || "Không đăng nhập được admin.";
    $("entry-error").hidden = false;
    if (err.needsEmail || err.code === "auth/invalid-email") {
      pendingAdminLink = link;
      $("admin-form").hidden = false;
      $("admin-email").focus();
    }
  }
}

$("admin-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const email = $("admin-email").value.trim();
  try {
    if (pendingAdminLink) await finishAdminLogin(pendingAdminLink, email);
    else {
      await sendAdminLink(email, home.href);
      $("entry-error").textContent = "Kiểm tra hộp thư và mở link đăng nhập trên trình duyệt này.";
      $("entry-error").hidden = false;
      $("admin-form").hidden = true;
    }
  } catch (err) {
    $("entry-error").textContent = err.message || "Không gửi được link đăng nhập.";
    $("entry-error").hidden = false;
  } finally {
    busy = false;
    if (state?.phase === "lobby" && $("start")) {
      $("start").disabled = state.players.length < state.min;
    }
  }
});

window.addEventListener("resize", () => {
  fitWorldStage();
  if (state && state.phase !== "lobby") applyStagePositions(state, { forceSnap: true });
});
document.addEventListener("visibilitychange", clock);
setInterval(clock, 450);

// Auto-launch ?demo=1 or ?room=
const solo = params.get("demo") === "1";
if (!solo) prepare();
const invite = solo ? undefined : params.get("room")?.toUpperCase();
if (invite) $("code").value = invite;
if (session?.name) $("name").value = session.name;
if (solo) {
  openDemo();
} else if (params.has("oobCode") || params.has("apiKey")) {
  isAdminLink(location.href).then(valid => {
    if (valid) return finishAdminLogin(location.href);
  }).catch(err => {
    $("entry-error").textContent = err.message;
    $("entry-error").hidden = false;
  });
} else if (!session?.code) {
  connect().then(connected => { if (!client) client = connected; showAdminStatus(); }).catch(() => {});
} else if (!invite || invite === session.code) {
  $("entry-error").textContent = "Đang kết nối lại với phòng…";
  $("entry-error").hidden = false;
  openRoom("resume", session.code, session.name).then(() => {
    $("entry-error").hidden = true;
  }).catch(err => {
    if (err.redirectGame === "liars" && err.code) {
      keepSession(null);
      location.href = "./liars.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "uno" && err.code) {
      keepSession(null);
      location.href = "./uno.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "monopoly" && err.code) {
      keepSession(null);
      location.href = "./monopoly.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "ludo" && err.code) {
      keepSession(null);
      location.href = "./ludo.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.closed) showLanding(err.message);
    else {
      $("entry-error").textContent = err.message;
      $("entry-error").hidden = false;
    }
  });
}

// Clean test & demo step helper exposed safely on window for automated Playwright verification
window.__feignDebug = {
  step: () => demo?.step(),
  getState: () => state
};
