import {
  AVATARS, BOARD_TILES, COLOR_GROUPS, CHANCE_CARDS,
  formatMoney, formatFullCash, calcTakeoverCost, calcSellValue, calcTileRent,
  hasColorMonopoly, ISLAND_BAIL, WORLD_TOUR_FEE
} from "./monopoly-game.mjs?v=mono-2";
import { createMonopolyDemo } from "./monopoly-demo.mjs?v=mono-2";
import { createMonopolyBoard3D } from "./monopoly-board3d.js?v=mono-2";
import { createMonopolyFx } from "./monopoly-fx.js?v=mono-2";
import { sfx } from "./monopoly-sfx.js?v=mono-2";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=mono-2";

const $ = id => document.getElementById(id);
const params = new URL(location.href).searchParams;
const storeKey = "monopoly-3d-session-v1";
const home = new URL("./monopoly.html", location.href);

let session = readSession();
let state = null;
let stopListening = null;
let client = null;
let demo = null;
let busy = false;
let generation = 0;
let receivedAt = 0;
let lastRender = {};
let lastFxSeq = 0;
let lastMsgCount = 0;
let pendingAdminLink = "";
let inspectedTileIdx = -1;
let selectedSellTiles = new Set();
let powerCharge = 0;
let powerHolding = false;
let powerDir = 1;
let chanceToastTimer = 0;
const speechBubbles = new Map(); // playerId -> { text, until }

// Persistent 3D-projected DOM nodes (reused every frame with zero innerHTML thrashing)
let sbPinEl = null;
const speechEls = new Map();
const debtEls = new Map();

const fx = createMonopolyFx({
  canvasEl: $("monopoly-fx-canvas"),
  calloutEl: $("mono-callout"),
  stageEl: $("stage-view")
});

const board3d = createMonopolyBoard3D($("monopoly-webgl-canvas"), {
  onTileClick: idx => handleTileClick3D(idx),
  onFrame: nowMs => updateFloatingPins(nowMs)
});

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]
  ));
}

function update(key, value, render) {
  const hash = JSON.stringify(value);
  if (lastRender[key] !== hash) {
    lastRender[key] = hash;
    render();
  }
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

function avatarMeta(avatarId) {
  return AVATARS.find(a => a.id === String(avatarId)) ?? AVATARS[0];
}

function avatarPortraitSvg(avatarId, size = 46) {
  const av = avatarMeta(avatarId);
  const hat = {
    shark: `<path d="M10 17h20v4H10z" fill="#1e293b"/><path d="M12 12c2-6 14-6 16 0z" fill="#3f2e21"/>`,
    crown: `<path d="M11 14l3-7 6 4 6-4 3 7z" fill="#facc15" stroke="#92400e" stroke-width="1.2"/>`,
    tophat: `<rect x="11" y="13" width="18" height="3" rx="1" fill="#0f172a"/><rect x="14" y="5" width="12" height="9" rx="1.5" fill="#1e293b"/>`,
    oil: `<path d="M12 14l8-7 8 7z" fill="${av.accent}"/>`,
    visor: `<rect x="12" y="18" width="16" height="5" rx="2" fill="#22d3ee"/><path d="M12 13c2-5 14-5 16 0z" fill="#312e81"/>`,
    tiara: `<ellipse cx="20" cy="14" rx="13" ry="3" fill="#fef3c7"/><path d="M13 13c1-6 13-6 14 0z" fill="#f5deb3"/>`
  };
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">
    <path d="M6 40c2-11 8-15 14-15s12 4 14 15z" fill="${av.accent}"/>
    <path d="M16 25l4 7 4-7z" fill="#ffffff"/>
    <circle cx="20" cy="18" r="8" fill="#fbd5b5"/>
    <circle cx="17" cy="18" r="1.3" fill="#0f172a"/>
    <circle cx="23" cy="18" r="1.3" fill="#0f172a"/>
    ${hat[av.symbol] ?? hat.crown}
  </svg>`;
}

function cashBillsIconSvg() {
  return `<svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true" style="flex:none">
    <rect x="1" y="4" width="20" height="11" rx="2" fill="#4d7c0f"/>
    <rect x="3" y="1" width="20" height="11" rx="2" fill="#84cc16" stroke="#365314" stroke-width="1"/>
    <circle cx="13" cy="6.5" r="2.5" fill="#ecfccb"/>
  </svg>`;
}

function buildingTierSvg(level, accent = "#0284c7") {
  if (level === 0) {
    return `<svg viewBox="0 0 48 40" width="44" height="36" aria-hidden="true"><rect x="22" y="8" width="3" height="28" fill="#64748b"/><path d="M25 8l16 6-16 6z" fill="${accent}"/></svg>`;
  }
  if (level <= 3) {
    const count = level;
    const houses = Array.from({ length: count }, (_, i) => {
      const ox = (i - (count - 1) / 2) * 14 + 17;
      return `<rect x="${ox}" y="18" width="12" height="16" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/><path d="M${ox - 1} 18l7-8 7 8z" fill="${accent}"/>`;
    }).join("");
    return `<svg viewBox="0 0 48 40" width="44" height="36" aria-hidden="true">${houses}</svg>`;
  }
  return `<svg viewBox="0 0 48 40" width="44" height="36" aria-hidden="true">
    <rect x="13" y="8" width="22" height="28" rx="2" fill="#ffffff" stroke="#64748b" stroke-width="1.2"/>
    <rect x="16" y="12" width="16" height="4" fill="#38bdf8"/>
    <rect x="16" y="19" width="16" height="4" fill="#38bdf8"/>
    <rect x="15" y="4" width="18" height="6" rx="2" fill="${accent}"/>
  </svg>`;
}

function hudIconSvg(name, size = 20) {
  const paths = {
    help: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 15a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm1.5-5.6c-.7.5-.9.9-.9 1.6h-1.8c0-1.3.5-2.1 1.4-2.7.7-.5 1.1-.9 1.1-1.5 0-.8-.7-1.4-1.6-1.4s-1.6.6-1.7 1.5H8.2c.1-1.9 1.6-3.2 3.6-3.2 2 0 3.4 1.2 3.4 2.9 0 1.2-.6 2-1.7 2.8z",
    gear: "M19.14 12.94a7.9 7.9 0 00.06-.94 7.9 7.9 0 00-.06-.94l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.6-.22l-2.39.96a7.2 7.2 0 00-1.62-.94l-.36-2.54a.48.48 0 00-.48-.42h-3.84a.48.48 0 00-.48.42l-.36 2.54c-.58.23-1.12.54-1.62.94l-2.39-.96a.5.5 0 00-.6.22L2.71 8.84a.5.5 0 00.12.64l2.03 1.58a7.9 7.9 0 00-.06.94 7.9 7.9 0 00.06.94l-2.03 1.58a.5.5 0 00-.12.64l1.92 3.32a.5.5 0 00.6.22l2.39-.96c.5.4 1.04.71 1.62.94l.36 2.54a.48.48 0 00.48.42h3.84a.48.48 0 00.48-.42l.36-2.54c.58-.23 1.12-.54 1.62-.94l2.39.96a.5.5 0 00.6-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z",
    chat: "M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H8l-4 3V6a2 2 0 012-2z",
    "sound-on": "M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 00-2.5-4.03v8.05A4.5 4.5 0 0016.5 12z",
    "sound-off": "M3 9v6h4l5 5V4L7 9H3zm13.4 3l2.6-2.6-1.4-1.4L15 10.6 12.4 8 11 9.4l2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z",
    "rot-left": "M7.5 8H4V4.5l1.4 1.4A7.5 7.5 0 114.6 14h2.1a5.5 5.5 0 101.2-6.1L9.5 9.5H7.5z",
    "rot-right": "M16.5 8H20V4.5l-1.4 1.4A7.5 7.5 0 1019.4 14h-2.1a5.5 5.5 0 11-1.2-6.1L14.5 9.5h2z",
    center: "M12 5a7 7 0 100 14 7 7 0 000-14zm0 2a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z",
    sky: "M12 3a6 6 0 009 9 9 9 0 11-9-9z",
    eye: "M12 5C6.5 5 2 9.5 2 12s4.5 7 10 7 10-4.5 10-7-4.5-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8z"
  };
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${paths[name] ?? paths.center}"/></svg>`;
}

if ($("open-rules")) $("open-rules").innerHTML = hudIconSvg("help", 20);
if ($("stage-menu-btn")) $("stage-menu-btn").innerHTML = hudIconSvg("gear", 20);
if ($("chat-toggle-icon")) $("chat-toggle-icon").innerHTML = hudIconSvg("chat", 18);
if ($("cam-left")) $("cam-left").innerHTML = hudIconSvg("rot-left", 15);
if ($("cam-reset")) $("cam-reset").innerHTML = hudIconSvg("center", 15);
if ($("cam-right")) $("cam-right").innerHTML = hudIconSvg("rot-right", 15);
if ($("cam-sky")) $("cam-sky").innerHTML = hudIconSvg("sky", 15);
if ($("cam-follow")) $("cam-follow").innerHTML = hudIconSvg("eye", 15);

if ($("rules-chance-grid")) {
  $("rules-chance-grid").innerHTML = CHANCE_CARDS.map(c => `
    <div class="chance-rule-item">
      <strong>${esc(c.title)}</strong>
      <span>${esc(c.desc)}</span>
    </div>
  `).join("");
}

function showChanceCardToast(title, desc) {
  const el = $("chance-card-toast");
  if (!el) return;
  const wheelSlices = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899"]
    .map((col, i) => {
      const a0 = (i * Math.PI) / 4;
      const a1 = ((i + 1) * Math.PI) / 4;
      const x1 = (20 + 18 * Math.cos(a0)).toFixed(1);
      const y1 = (20 + 18 * Math.sin(a0)).toFixed(1);
      const x2 = (20 + 18 * Math.cos(a1)).toFixed(1);
      const y2 = (20 + 18 * Math.sin(a1)).toFixed(1);
      return `<path d="M20,20 L${x1},${y1} A18,18 0 0,1 ${x2},${y2} Z" fill="${col}"/>`;
    }).join("");
  el.innerHTML = `
    <svg viewBox="0 0 40 40" width="42" height="42" style="flex:none" aria-hidden="true">${wheelSlices}<circle cx="20" cy="20" r="5" fill="#ffffff"/></svg>
    <div class="chance-card-copy">
      <strong>${esc(title)}</strong>
      <span>${esc(desc)}</span>
    </div>
  `;
  el.hidden = false;
  el.classList.remove("is-active");
  void el.offsetWidth;
  el.classList.add("is-active");
  clearTimeout(chanceToastTimer);
  chanceToastTimer = setTimeout(() => {
    el.classList.remove("is-active");
    el.hidden = true;
  }, 3200);
}

function showSoundState() {
  const btn = $("sound-toggle");
  if (!btn) return;
  const muted = sfx.isMuted();
  btn.innerHTML = hudIconSvg(muted ? "sound-off" : "sound-on", 20);
  btn.title = muted ? "Bật âm thanh" : "Tắt âm thanh";
}
showSoundState();

$("sound-toggle")?.addEventListener("click", () => {
  sfx.toggleMute();
  showSoundState();
});

function inviteLink(code) {
  const url = new URL(home);
  url.searchParams.set("room", code);
  return url.href;
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    const toast = $("room-error");
    toast.textContent = okMsg;
    toast.style.background = "rgba(6, 95, 70, 0.94)";
    toast.style.borderColor = "#6ee7b7";
    toast.hidden = false;
    setTimeout(() => {
      if (toast.textContent === okMsg) {
        toast.hidden = true;
        toast.style.background = "";
        toast.style.borderColor = "";
      }
    }, 2200);
  } catch {}
}

function showAdminStatus() {
  const admin = client?.admin === true;
  const createBtn = $("entry")?.querySelector("button[value=create]");
  if (createBtn) createBtn.hidden = !admin;
  if ($("room-options")) $("room-options").hidden = !admin;
  if ($("admin-signin")) $("admin-signin").hidden = false;
  if ($("admin-status")) $("admin-status").hidden = !admin;
  if ($("admin-toggle")) $("admin-toggle").hidden = admin;
  if (admin && $("admin-form")) $("admin-form").hidden = true;
}

function setSpeech(playerId, text, durationMs = 3200) {
  if (!playerId || !text) return;
  speechBubbles.set(playerId, { text, until: Date.now() + durationMs });
}

function clearFloatingPins() {
  const layer = $("pins-3d-layer");
  if (layer) layer.innerHTML = "";
  sbPinEl = null;
  speechEls.clear();
  debtEls.clear();
}

function updateFloatingPins() {
  const layer = $("pins-3d-layer");
  if (!layer || !state || state.phase === "lobby") return;

  if (powerHolding) {
    powerCharge += powerDir * 2.4;
    if (powerCharge >= 100) { powerCharge = 100; powerDir = -1; }
    if (powerCharge <= 0) { powerCharge = 0; powerDir = 1; }
    const fill = document.querySelector(".power-gauge-fill");
    if (fill) fill.style.width = `${powerCharge.toFixed(0)}%`;
  }

  const nowMs = Date.now();

  // 1. 3D Scoreboard digital timer + rolled sum square (persistent node)
  const sbPt = board3d.projectScoreboard();
  if (!sbPinEl) {
    sbPinEl = document.createElement("div");
    sbPinEl.className = "sb-clock-pin";
    sbPinEl.innerHTML = `<div class="sb-clock-screen"></div><div class="sb-dice-sum" hidden></div>`;
    layer.appendChild(sbPinEl);
  }
  if (sbPt.visible) {
    let clockTxt = "--:--";
    if (state.deadline) {
      const leftSec = Math.max(0, Math.ceil((state.deadline - (state.now + (nowMs - receivedAt))) / 1000));
      const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
      const ss = String(leftSec % 60).padStart(2, "0");
      clockTxt = `${mm}:${ss}`;
    }
    const screenEl = sbPinEl.firstElementChild;
    const sumEl = sbPinEl.lastElementChild;
    if (screenEl.textContent !== clockTxt) screenEl.textContent = clockTxt;
    const diceSum = state.lastDice ? String(state.lastDice.d1 + state.lastDice.d2) : "";
    if (diceSum) {
      if (sumEl.textContent !== diceSum) sumEl.textContent = diceSum;
      sumEl.hidden = false;
    } else {
      sumEl.hidden = true;
    }
    sbPinEl.hidden = false;
    sbPinEl.style.transform = `translate3d(${sbPt.x.toFixed(1)}px, ${sbPt.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  } else {
    sbPinEl.hidden = true;
  }

  // 2. Speech bubbles above 3D pawns (persistent nodes by playerId)
  const activeBubbles = new Set();
  for (const [pid, bubble] of speechBubbles.entries()) {
    if (bubble.until <= nowMs) {
      speechBubbles.delete(pid);
      continue;
    }
    const p = state.players.find(x => x.id === pid);
    if (!p || p.left || p.bankrupt) continue;
    const pt = board3d.projectPawn(pid, 78);
    if (!pt.visible) continue;
    activeBubbles.add(pid);
    let el = speechEls.get(pid);
    if (!el) {
      el = document.createElement("div");
      el.className = "speech-bubble-pin";
      speechEls.set(pid, el);
      layer.appendChild(el);
    }
    if (el.textContent !== bubble.text) el.textContent = bubble.text;
    el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
  for (const [pid, el] of speechEls.entries()) {
    if (!activeBubbles.has(pid)) {
      el.remove();
      speechEls.delete(pid);
    }
  }

  // 3. Interactive Debt Price Checkboxes directly over owned 3D tiles (persistent nodes by tileIdx)
  const activeDebt = new Set();
  if (state.phase === "playing" && state.me.mustResolveDebt) {
    for (const idx of state.me.ownedTiles ?? []) {
      const cell = state.board[idx];
      const refund = calcSellValue(BOARD_TILES[idx], cell.level);
      const pt = board3d.projectTile(idx, 48);
      if (!pt.visible) continue;
      activeDebt.add(idx);
      const checked = selectedSellTiles.has(idx);
      let btn = debtEls.get(idx);
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "debt-pin-btn";
        btn.dataset.debtTile = String(idx);
        btn.innerHTML = `<span class="debt-check-box"></span><span></span>`;
        debtEls.set(idx, btn);
        layer.appendChild(btn);
      }
      btn.classList.toggle("is-checked", checked);
      const checkBox = btn.firstElementChild;
      const amtSpan = btn.lastElementChild;
      const mark = checked ? "✓" : "";
      const txt = formatFullCash(refund);
      if (checkBox.textContent !== mark) checkBox.textContent = mark;
      if (amtSpan.textContent !== txt) amtSpan.textContent = txt;
      btn.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }
  for (const [idx, btn] of debtEls.entries()) {
    if (!activeDebt.has(idx)) {
      btn.remove();
      debtEls.delete(idx);
    }
  }

  // 4. Update active player's embedded cash-plate timer fuse
  if (state.deadline && state.phaseStartedAt) {
    const fuseEl = document.querySelector(".corner-fuse");
    if (fuseEl) {
      const left = Math.max(0, state.deadline - (state.now + (nowMs - receivedAt)));
      const total = Math.max(1000, state.deadline - state.phaseStartedAt);
      const pct = Math.max(0, Math.min(100, (left / total) * 100));
      fuseEl.style.width = `${pct.toFixed(1)}%`;
    }
  }
}

function showLanding(note = "") {
  generation++;
  stopListening?.();
  stopListening = null;
  fx.stop();
  board3d.stop();
  clearFloatingPins();
  clearTimeout(chanceToastTimer);
  if ($("chance-card-toast")) $("chance-card-toast").hidden = true;
  if (demo) {
    demo.stop();
    demo = null;
    session = readSession();
  } else {
    keepSession(null);
  }
  state = null;
  lastRender = {};
  lastFxSeq = 0;
  lastMsgCount = 0;
  inspectedTileIdx = -1;
  selectedSellTiles.clear();
  speechBubbles.clear();
  $("connection").hidden = true;
  $("room-error").hidden = true;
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

async function command(action, data = {}) {
  if (busy || !session) return false;
  busy = true;
  const notice = $("room-error");
  notice.hidden = true;
  notice.style.background = "";
  notice.style.borderColor = "";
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
    notice.textContent = err.message || "Không thể thực hiện thao tác.";
    notice.hidden = false;
    return false;
  } finally {
    busy = false;
  }
}

async function openRoom(mode, code, name, password = "", options) {
  busy = true;
  const epoch = ++generation;
  try {
    client ??= await connect();
    showAdminStatus();
    const identity = await client.enter(mode, code, name, password, options, undefined, { game: "monopoly" });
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
      stopListening = null;
    }
  } finally {
    busy = false;
  }
}

function startDemo() {
  if (busy || demo) return;
  const startingCash = Number($("demo-cash")?.value ?? 2000);
  const count = Number($("demo-count")?.value || 4);
  const playerName = $("name")?.value.trim() || "Bạn";

  generation++;
  stopListening?.();
  stopListening = null;
  state = null;
  lastRender = {};
  lastFxSeq = 0;
  lastMsgCount = 0;
  inspectedTileIdx = -1;
  selectedSellTiles.clear();
  speechBubbles.clear();
  session = { code: "DEMO", owner: true, game: "monopoly", name: playerName };
  demo = createMonopolyDemo(next => draw(next), {
    startingCash,
    playerCount: count,
    playerName
  });
  demo.render();
}

function playerName(next, id) {
  return next.players.find(p => p.id === id)?.name ?? "";
}

function processFxQueue(next) {
  const list = (next.recentFx ?? []).filter(ev => ev.seq > lastFxSeq);
  if (list.length === 0) return;
  lastFxSeq = list[list.length - 1].seq;

  for (const ev of list) {
    const actorPt = ev.actorId ? board3d.projectPawn(ev.actorId, 48) : { x: window.innerWidth * 0.5, y: window.innerHeight * 0.45 };
    switch (ev.kind) {
      case "dice_roll":
        sfx.diceRoll();
        board3d.rollDice3D(ev.d1, ev.d2);
        setSpeech(ev.actorId, `Tung ${ev.d1} + ${ev.d2} = ${ev.d1 + ev.d2}!`, 2400);
        if (ev.isDoubles) {
          fx.triggerCallout(`TUNG ĐÔI ${ev.d1}-${ev.d2}!`, `${playerName(next, ev.actorId)} được đi thêm lượt`, "gold");
        }
        break;
      case "pawn_move":
        board3d.hopPawnPath(ev.actorId, ev.path, { onStep: () => sfx.hop() });
        break;
      case "jet_fly":
        sfx.jet();
        board3d.hopPawnPath(ev.actorId, [ev.to], { flight: true, fromTile: ev.from });
        board3d.focusTile(ev.to, 1400);
        fx.triggerCallout("DU LỊCH THẾ GIỚI!", `${playerName(next, ev.actorId)} bay tới ${BOARD_TILES[ev.to]?.name ?? ""}`, "gold");
        break;
      case "salary":
        sfx.salary();
        fx.spawnCashPopup(actorPt.x, actorPt.y, `+${formatFullCash(ev.amount)}`, "#16a34a");
        break;
      case "buy_prop":
      case "upgrade_prop": {
        if (ev.level === 4) sfx.hotel();
        else sfx.buy();
        board3d.triggerBuildPulse(ev.tile);
        const tp = board3d.projectTile(ev.tile, 36);
        fx.spawnRing(tp.x, tp.y, "2, 132, 199", 90);
        setSpeech(ev.actorId, ev.level === 4 ? `Xây Khách Sạn ${BOARD_TILES[ev.tile]?.short}!` : `Mua ${BOARD_TILES[ev.tile]?.short}!`, 2600);
        if (ev.level === 4) {
          fx.triggerCallout("XÂY KHÁCH SẠN!", `${BOARD_TILES[ev.tile]?.name} được bảo vệ vĩnh viễn`, "emerald");
        }
        break;
      }
      case "takeover": {
        sfx.takeover();
        board3d.triggerBuildPulse(ev.tile);
        setSpeech(ev.actorId, `Thâu tóm ${BOARD_TILES[ev.tile]?.short}!`, 3000);
        fx.triggerCallout("THÂU TÓM THÀNH CÔNG!", `${playerName(next, ev.actorId)} mua đứt ${BOARD_TILES[ev.tile]?.name}!`, "crimson");
        break;
      }
      case "wc_host": {
        sfx.hotel();
        board3d.focusTile(ev.tile, 1500);
        fx.triggerCallout(`CÚP THẾ GIỚI ×${ev.mult}!`, `${BOARD_TILES[ev.tile]?.name} tăng tiền thuê`, "gold");
        break;
      }
      case "cash_transfer": {
        sfx.rent();
        const fromPt = board3d.projectPawn(ev.fromId, 42);
        const toPt = board3d.projectPawn(ev.toId, 42);
        fx.spawnCoinStream(fromPt, toPt, 12);
        fx.spawnCashPopup(fromPt.x, fromPt.y, `-${formatFullCash(ev.amount)}`, "#be123c");
        fx.spawnCashPopup(toPt.x, toPt.y - 16, `+${formatFullCash(ev.amount)}`, "#15803d");
        break;
      }
      case "cash_delta": {
        const pt = board3d.projectPawn(ev.actorId, 44);
        const pos = ev.amount >= 0;
        if (pos) sfx.salary();
        fx.spawnCashPopup(pt.x, pt.y, `${pos ? "+" : ""}${formatFullCash(ev.amount)}`, pos ? "#15803d" : "#be123c");
        break;
      }
      case "chance":
        showChanceCardToast(ev.title, ev.desc);
        break;
      case "blackout": {
        sfx.earthquake();
        const tp = board3d.projectTile(ev.tile, 36);
        fx.spawnRing(tp.x, tp.y, "250, 204, 21", 110);
        fx.triggerCallout("MẤT ĐIỆN!", `${BOARD_TILES[ev.tile]?.name} miễn tiền thuê trong 2 vòng`, "gold");
        break;
      }
      case "island_trap":
        sfx.island();
        board3d.hopPawnPath(ev.actorId, [8], { flight: true, fromTile: next.players.find(p => p.id === ev.actorId)?.tile ?? 0 });
        setSpeech(ev.actorId, "Toang rồi, ra Đảo Hoang!", 3000);
        fx.triggerCallout("RA ĐẢO HOANG!", `${playerName(next, ev.actorId)} bị kẹt tối đa 3 lượt`, "crimson");
        break;
      case "earthquake":
        sfx.earthquake();
        board3d.focusTile(ev.tile, 1400);
        fx.triggerCallout("ĐỘNG ĐẤT!", `${BOARD_TILES[ev.tile]?.name} sập 1 cấp công trình`, "crimson");
        break;
      case "bankrupt":
        sfx.bankrupt();
        fx.triggerCallout("PHÁ SẢN!", `${playerName(next, ev.actorId)} đã rời cuộc chơi`, "crimson");
        break;
      case "victory":
        sfx.victory();
        fx.burstVictory();
        break;
    }
  }
}

function getSelectableTiles(next) {
  if (!next?.me?.canAct) return [];
  if (next.turnStage === "world_championship") return next.me.ownedTiles ?? [];
  if (next.turnStage === "debt") return next.me.ownedTiles ?? [];
  if (next.turnStage === "world_tour") return BOARD_TILES.filter(t => t.idx !== 24).map(t => t.idx);
  return [];
}

function handleTileClick3D(idx) {
  if (!state || state.phase !== "playing") return;
  if (state.me.canAct) {
    if (state.turnStage === "world_championship" && state.me.ownedTiles.includes(idx)) {
      command("vote", { round: state.round, target: `wc_${idx}` });
      return;
    }
    if (state.turnStage === "world_tour" && idx !== 24) {
      command("vote", { round: state.round, target: `tour_${idx}` });
      return;
    }
    if (state.turnStage === "debt" && state.me.ownedTiles.includes(idx)) {
      toggleDebtTile(idx);
      return;
    }
  }
  inspectedTileIdx = inspectedTileIdx === idx ? -1 : idx;
  board3d.setSelectedTile(inspectedTileIdx);
  renderInspector(state);
}

function toggleDebtTile(idx) {
  if (selectedSellTiles.has(idx)) selectedSellTiles.delete(idx);
  else selectedSellTiles.add(idx);
  if (state) renderCenterLawnDock(state);
}

function renderInspector(next) {
  const panel = $("tile-inspector");
  if (!panel) return;
  if (inspectedTileIdx < 0 || inspectedTileIdx >= 32) {
    panel.hidden = true;
    return;
  }
  const tile = BOARD_TILES[inspectedTileIdx];
  const cell = next.board[inspectedTileIdx];
  const owner = cell?.owner ? next.players.find(p => p.id === cell.owner) : null;
  const av = owner ? avatarMeta(owner.avatar) : null;

  panel.hidden = false;
  $("inspector-head").style.setProperty("--tile-color", tile.color);
  $("inspector-title").textContent = tile.name;

  const rows = [];
  if (tile.type === "city") {
    const currentRent = owner ? calcTileRent(next, tile.idx) : tile.rents[0];
    const mono = owner && hasColorMonopoly(next, owner.id, tile.group);
    rows.push(`<div class="inspector-row"><span>Nhóm màu</span><strong>${esc(COLOR_GROUPS[tile.group]?.name ?? tile.group)}</strong></div>`);
    rows.push(`<div class="inspector-row"><span>Chủ sở hữu</span><strong style="color:${av?.accent ?? "#0f172a"}">${owner ? esc(owner.name) : "Chưa có chủ"}</strong></div>`);
    rows.push(`<div class="inspector-row is-highlight"><span>Tiền thuê</span><strong>${formatFullCash(currentRent)}${mono ? " (×2 Bộ)" : ""}${next.wcTile === tile.idx ? ` (×${next.wcMult} Cúp)` : ""}</strong></div>`);
    rows.push(`<div class="inspector-row"><span>Giá đất trống</span><strong>${formatFullCash(tile.costs[0])}</strong></div>`);
    rows.push(`<div class="inspector-row"><span>1 / 2 / 3 Nhà</span><strong>${tile.rents.slice(1, 4).map(formatMoney).join(" / ")}</strong></div>`);
    rows.push(`<div class="inspector-row"><span>Khách Sạn</span><strong>${formatFullCash(tile.rents[4])}</strong></div>`);
    if (owner) {
      if (cell.level >= 4) {
        rows.push(`<div class="inspector-row"><span>Bảo vệ</span><strong>Khách Sạn (Miễn thâu tóm)</strong></div>`);
      } else {
        rows.push(`<div class="inspector-row"><span>Giá thâu tóm</span><strong>${formatFullCash(calcTakeoverCost(tile, cell.level))}</strong></div>`);
      }
      if (owner.id === next.me.id) {
        rows.push(`<div class="inspector-row"><span>Giá bán (50%)</span><strong>${formatFullCash(calcSellValue(tile, cell.level))}</strong></div>`);
      }
    }
  } else if (tile.type === "resort") {
    const currentRent = owner ? calcTileRent(next, tile.idx) : tile.rents[0];
    rows.push(`<div class="inspector-row"><span>Loại ô</span><strong>Khu Nghỉ Dưỡng</strong></div>`);
    rows.push(`<div class="inspector-row"><span>Chủ sở hữu</span><strong style="color:${av?.accent ?? "#0f172a"}">${owner ? esc(owner.name) : "Chưa có chủ"}</strong></div>`);
    rows.push(`<div class="inspector-row is-highlight"><span>Tiền thuê</span><strong>${formatFullCash(currentRent)}</strong></div>`);
    rows.push(`<div class="inspector-row"><span>Giá mua</span><strong>${formatFullCash(tile.price)}</strong></div>`);
    rows.push(`<div class="inspector-row"><span>1→4 Resort</span><strong>${tile.rents.map(formatMoney).join(" / ")}</strong></div>`);
  } else {
    const notes = {
      start: "Đi qua hoặc dừng lại nhận ngay 300 000 lương vòng.",
      island: "Mắc kẹt tối đa 3 lượt. Tung đôi, trả 200 000 hoặc dùng Thẻ Thoát Đảo.",
      championship: "Chọn 1 bất động sản của bạn để nhân tiền thuê từ ×2 đến ×5.",
      world_tour: "Lượt sau trả 50 000 bay tới bất kỳ ô nào trên bàn cờ.",
      chance: "Bốc ngẫu nhiên 1 thẻ Cơ Hội.",
      tax: "Nộp 10% tổng tài sản cho ngân hàng."
    };
    rows.push(`<p style="margin:0;color:#334155">${notes[tile.type] ?? ""}</p>`);
  }
  $("inspector-body").innerHTML = rows.join("");
}

function renderCornersHud(next) {
  const players = next.players ?? [];
  const myIdx = Math.max(0, players.findIndex(p => p.id === next.me.id));
  // Place local player at Bottom-Right (pos-br), others clockwise: pos-bl, pos-tl, pos-tr (plus pos-ml, pos-mr for 5-6p)
  const slotOrder = players.length <= 4
    ? ["pos-br", "pos-bl", "pos-tl", "pos-tr"]
    : ["pos-br", "pos-bl", "pos-ml", "pos-tl", "pos-tr", "pos-mr"];

  const ordered = players.map((_, i) => players[(myIdx + i) % players.length]);

  update("cornersHud", { ordered, turnId: next.turnId, round: next.round, meId: next.me.id }, () => {
    $("corners-hud").innerHTML = ordered.map((pl, idx) => {
      const posCls = slotOrder[idx] ?? "pos-tr";
      const av = avatarMeta(pl.avatar);
      const isTurn = next.phase === "playing" && pl.id === next.turnId && !pl.bankrupt;
      const isBot = pl.id.startsWith("bot-");
      const subBits = [];
      if (pl.islandTurns > 0) subBits.push(`Đảo (${pl.islandTurns})`);
      if (pl.worldTourReady) subBits.push("Vé bay");
      if (pl.monopolies > 0) subBits.push(`${pl.monopolies}/3 Bộ`);
      if (pl.resorts > 0) subBits.push(`${pl.resorts}/4 Resort`);

      return `
        <article class="corner-banner ${posCls}${isTurn ? " is-turn" : ""}" style="--p-accent:${av.accent}">
          <div class="corner-avatar-box">
            ${avatarPortraitSvg(pl.avatar, 54)}
            ${pl.bankrupt ? `<span class="stamp-tag">PHÁ SẢN</span>` : (isBot ? `<span class="stamp-tag is-bot">BOT</span>` : "")}
          </div>
          <div class="corner-info-col">
            <div class="corner-name-bar">${esc(pl.name)}${pl.id === next.me.id ? " ★" : ""}</div>
            <div class="corner-cash-plate">
              <span>${formatFullCash(pl.cash)}</span>
              ${subBits.length ? `<span class="corner-sub-pill">${esc(subBits.join(" · "))}</span>` : cashBillsIconSvg()}
              ${isTurn ? `<div class="corner-fuse" style="width:100%"></div>` : ""}
            </div>
          </div>
        </article>
      `;
    }).join("");
  });
}

function renderCenterLawnDock(next) {
  const dock = $("center-lawn-dock");
  if (!dock) return;
  if (next.phase !== "playing" || !next.me.canAct) {
    dock.innerHTML = "";
    return;
  }

  const me = next.me;
  if (next.turnStage === "roll") {
    dock.innerHTML = `
      ${me.islandTurns > 0 ? `<div class="lawn-prompt-pill">Đang kẹt trên Đảo Hoang (còn ${me.islandTurns} lượt)</div>` : ""}
      <button id="btn-roll-dice" type="button" class="bt-pill-btn bt-roll-btn">TUNG XÚC XẮC</button>
      <div class="power-gauge-wrap" aria-hidden="true"><div class="power-gauge-fill"></div></div>
      ${me.islandTurns > 0 ? `
        <div class="lawn-btn-row">
          ${me.canPayBail ? `<button type="button" class="bt-pill-btn is-gold" data-vote="island_pay">TRẢ ${formatFullCash(ISLAND_BAIL)}</button>` : ""}
          ${me.canUseEscapeCard ? `<button type="button" class="bt-pill-btn" data-vote="island_card">DÙNG THẺ THOÁT (${me.escapeCards})</button>` : ""}
        </div>
      ` : ""}
    `;
    return;
  }

  if (next.turnStage === "world_championship") {
    dock.innerHTML = `
      <div class="lawn-prompt-pill">Bấm chọn 1 thành phố của bạn trên bàn cờ để đặt Cúp Thế Giới!</div>
      <div class="lawn-btn-row">
        ${me.ownedTiles.slice(0, 4).map(idx => `
          <button type="button" class="bt-pill-btn is-gold" data-vote="wc_${idx}">${esc(BOARD_TILES[idx].short)}</button>
        `).join("")}
        <button type="button" class="bt-pill-btn is-slate" data-vote="pass">BỎ QUA</button>
      </div>
    `;
    return;
  }

  if (next.turnStage === "world_tour") {
    dock.innerHTML = `
      <div class="lawn-prompt-pill">Bấm chọn bất kỳ ô nào trên bàn cờ để bay tới (Phí ${formatFullCash(WORLD_TOUR_FEE)})</div>
      <button type="button" class="bt-pill-btn is-slate" data-vote="tour_skip">KHÔNG BAY · TUNG XÚC XẮC</button>
    `;
    return;
  }

  if (next.turnStage === "debt" && next.pendingDebt) {
    // Prune stale tile selections
    const ownedSet = new Set(me.ownedTiles ?? []);
    for (const id of [...selectedSellTiles]) {
      if (!ownedSet.has(id)) selectedSellTiles.delete(id);
    }
    let selectedGain = 0;
    for (const idx of selectedSellTiles) {
      selectedGain += calcSellValue(BOARD_TILES[idx], next.board[idx].level);
    }
    const need = next.pendingDebt.amount;
    const afterCash = me.cash + selectedGain - need;
    const sellCmd = selectedSellTiles.size > 0 ? `sell_${[...selectedSellTiles].sort((a, b) => a - b).join("_")}` : "";

    dock.innerHTML = `
      <div class="lawn-debt-panel">
        <h3>Chọn thành phố để bán</h3>
        <div class="lawn-debt-line">Số tiền cần: <strong>${formatFullCash(need)}</strong></div>
        <div class="lawn-debt-line">Số tiền sau trả nợ: <strong style="color:${afterCash >= 0 ? "#15803d" : "#be123c"}">${formatFullCash(afterCash)}</strong></div>
        <div class="lawn-btn-row">
          <button type="button" class="bt-pill-btn is-crimson" data-vote="surrender">PHÁ SẢN</button>
          <button type="button" class="bt-pill-btn" data-vote="sell_auto">BÁN TỰ ĐỘNG</button>
          <button type="button" class="bt-pill-btn is-gold" ${sellCmd ? `data-vote="${sellCmd}"` : "disabled"}>BÁN ĐÃ CHỌN</button>
        </div>
      </div>
    `;
    return;
  }

  dock.innerHTML = "";
}

function renderActionModal(next) {
  const modal = $("action-modal");
  const card = $("action-modal-card");
  if (!modal || !card) return;

  if (next.phase !== "playing" || !next.me.canAct || !["buy", "upgrade", "takeover"].includes(next.turnStage)) {
    modal.hidden = true;
    return;
  }

  modal.hidden = false;
  const me = next.me;
  const tile = BOARD_TILES[me.tile] ?? BOARD_TILES[0];
  const myAv = avatarMeta(me.avatar);

  if (next.turnStage === "buy") {
    card.innerHTML = `
      <header class="bt-modal-head"><h2>MUA BẤT ĐỘNG SẢN · ${esc(tile.name)}</h2></header>
      <div class="bt-modal-body">
        <div class="tier-cards-grid">
          ${me.buyOptions.map(opt => `
            <button type="button" class="bt-tier-card" data-vote="buy_${opt.level}">
              ${buildingTierSvg(opt.level, myAv.accent)}
              <strong>${esc(opt.label)}</strong>
              <span>${formatFullCash(opt.cost)}</span>
              <small>Thuê: ${formatFullCash(opt.rent)}</small>
            </button>
          `).join("")}
        </div>
        <div class="bt-modal-foot">
          <button type="button" class="bt-pill-btn is-slate" data-vote="pass">BỎ QUA</button>
        </div>
      </div>
    `;
    return;
  }

  if (next.turnStage === "upgrade") {
    card.innerHTML = `
      <header class="bt-modal-head"><h2>NÂNG CẤP · ${esc(tile.name)}</h2></header>
      <div class="bt-modal-body">
        <div class="tier-cards-grid">
          ${me.upgradeOptions.map(opt => `
            <button type="button" class="bt-tier-card" data-vote="upgrade_${opt.level}">
              ${buildingTierSvg(opt.level, myAv.accent)}
              <strong>Lên ${esc(opt.label)}</strong>
              <span>+${formatFullCash(opt.cost)}</span>
              <small>Thuê mới: ${formatFullCash(opt.rent)}</small>
            </button>
          `).join("")}
        </div>
        <div class="bt-modal-foot">
          <button type="button" class="bt-pill-btn is-slate" data-vote="pass">GIỮ NGUYÊN</button>
        </div>
      </div>
    `;
    return;
  }

  if (next.turnStage === "takeover" && me.takeoverInfo) {
    const tk = me.takeoverInfo;
    card.innerHTML = `
      <header class="bt-modal-head"><h2>THÂU TÓM THÀNH PHỐ · ${esc(tk.name)}</h2></header>
      <div class="bt-modal-body" style="text-align:center">
        <p style="margin:0;font-weight:700;color:#334155">Mua đứt thành phố của <strong>${esc(tk.ownerName)}</strong> với giá 2× vốn đã đầu tư?</p>
        <div style="font-family:var(--font-display);font-size:1.55rem;font-weight:900;color:#be123c">${formatFullCash(tk.cost)}</div>
        <div class="bt-modal-foot">
          <button type="button" class="bt-pill-btn is-crimson" data-vote="takeover">MUA ĐỨT</button>
          <button type="button" class="bt-pill-btn is-slate" data-vote="pass">BỎ QUA</button>
        </div>
      </div>
    `;
  }
}

function renderLobby(next) {
  const isHost = next.host === next.me.id;
  $("lobby-copy-code").textContent = demo ? "Bàn Bot AI" : `Mã phòng: ${next.code}`;
  $("lobby-copy-code").disabled = !!demo;
  $("lobby-copy-link").hidden = !!demo;
  $("lobby-player-count").textContent = `${next.players.length}/${next.max}`;

  update("lobbyPlayers", { players: next.players, host: next.host, me: next.me.id }, () => {
    $("lobby-player-list").innerHTML = next.players.map(pl => `
      <div class="lobby-player-row">
        ${avatarPortraitSvg(pl.avatar, 32)}
        <span class="lobby-player-name">${esc(pl.name)}${pl.id === next.me.id ? " (Bạn)" : ""}</span>
        ${pl.id === next.host ? `<span class="host-tag">Chủ bàn</span>` : ""}
        ${isHost && pl.id !== next.me.id ? `<button type="button" class="kick-btn" data-kick="${esc(pl.id)}">Mời ra</button>` : ""}
      </div>
    `).join("");
  });

  if ($("lobby-count-control")) {
    $("lobby-count-control").hidden = !demo;
    if (demo) {
      $("lobby-count-control").querySelectorAll("[data-bots]").forEach(btn => {
        btn.classList.toggle("is-active", Number(btn.dataset.bots) === next.players.length);
      });
    }
  }

  update("lobbyAvatars", { myAvatar: next.me.avatar, taken: next.players.map(p => [p.id, p.avatar]) }, () => {
    const takenByOthers = new Set(next.players.filter(p => p.id !== next.me.id).map(p => p.avatar));
    $("lobby-avatar-grid").innerHTML = AVATARS.map(av => {
      const mine = next.me.avatar === av.id;
      const taken = takenByOthers.has(av.id);
      return `
        <button type="button" class="avatar-tile${mine ? " is-mine" : ""}${taken ? " is-taken" : ""}" data-avatar="${av.id}" ${taken ? "disabled" : ""}>
          ${avatarPortraitSvg(av.id, 30)}
          <span>${esc(av.name)}</span>
        </button>
      `;
    }).join("");
  });

  $("lobby-cash-chips").querySelectorAll("[data-cash]").forEach(btn => {
    btn.classList.toggle("is-active", Number(btn.dataset.cash) === next.startingCash);
    btn.disabled = !isHost;
  });
  $("lobby-rounds-chips").querySelectorAll("[data-rounds]").forEach(btn => {
    btn.classList.toggle("is-active", Number(btn.dataset.rounds) === next.maxRounds);
    btn.disabled = !isHost;
  });
  $("lobby-turn-chips").querySelectorAll("[data-turn]").forEach(btn => {
    btn.classList.toggle("is-active", Number(btn.dataset.turn) === next.turnSeconds);
    btn.disabled = !isHost;
  });

  const startBtn = $("start");
  startBtn.disabled = !isHost || next.players.length < next.min;
  startBtn.textContent = isHost
    ? (next.players.length < next.min ? `Cần tối thiểu ${next.min} người` : "Bắt đầu ván 3D")
    : "Chờ chủ bàn bắt đầu...";

  update("lobbyMessages", next.messages, () => {
    const log = $("lobby-messages");
    log.innerHTML = (next.messages ?? []).map(m =>
      `<div class="chat-msg"><strong>${esc(m.name)}:</strong> ${esc(m.text)}</div>`
    ).join("");
    log.scrollTop = log.scrollHeight;
  });
}

function renderStage(next) {
  board3d.start();
  fx.start();

  const selectable = getSelectableTiles(next);
  board3d.setState({
    board: next.board,
    players: next.players,
    wcTile: next.wcTile,
    wcMult: next.wcMult,
    blackoutTile: next.blackoutTile,
    blackoutRoundsLeft: next.blackoutRoundsLeft,
    selectable,
    selected: inspectedTileIdx,
    turnId: next.turnId
  });
  processFxQueue(next);

  const roundLabel = next.maxRounds > 0 ? `Vòng ${next.round}/${next.maxRounds}` : `Vòng ${next.round}`;
  $("hud-round-pill").textContent = roundLabel;

  const turnPlayer = next.players.find(p => p.id === next.turnId);
  const stageText = {
    roll: "Tung xúc xắc",
    buy: "Mua bất động sản",
    upgrade: "Nâng cấp",
    takeover: "Thâu tóm",
    world_championship: "Đặt Cúp Thế Giới",
    world_tour: "Du Lịch Thế Giới",
    debt: "Bán đất trả nợ",
    done: "Kết thúc"
  }[next.turnStage] ?? "";
  $("phase-banner").textContent = next.phase === "finished"
    ? `${next.winner} chiến thắng!`
    : `${turnPlayer ? (turnPlayer.id === next.me.id ? "Lượt bạn" : `Lượt ${turnPlayer.name}`) : ""} · ${stageText}`;

  $("demo-step").hidden = !demo;
  $("close-room").hidden = !!demo || next.host !== next.me.id;
  $("stage-meta-line").textContent = demo
    ? `Bot AI · Vốn ${formatFullCash(next.startingCash)}`
    : `Phòng ${next.code} · Vốn ${formatFullCash(next.startingCash)}`;

  renderCornersHud(next);
  renderInspector(next);
  renderCenterLawnDock(next);
  renderActionModal(next);

  update("messages", next.messages, () => {
    const list = next.messages ?? [];
    const el = $("messages");
    el.innerHTML = list.map(m =>
      `<div class="chat-msg"><strong>${esc(m.name)}:</strong> ${esc(m.text)}</div>`
    ).join("");
    el.scrollTop = el.scrollHeight;
    if (list.length > lastMsgCount) {
      const latest = list[list.length - 1];
      const sender = next.players.find(p => p.name === latest?.name);
      if (sender) setSpeech(sender.id, latest.text, 3500);
      if ($("chat-popover").hidden) $("chat-unread-dot").hidden = false;
    }
    lastMsgCount = list.length;
  });

  renderEndgame(next);
}

function renderEndgame(next) {
  const modal = $("endgame-modal");
  if (next.phase !== "finished") {
    modal.hidden = true;
    return;
  }
  modal.hidden = false;
  const iWon = next.winnerId === next.me.id;
  const banner = $("endgame-banner");
  banner.textContent = iWon ? "CHIẾN THẮNG!" : "KẾT THÚC VÁN ĐẤU";
  banner.classList.toggle("is-win", iWon);

  const reasonTitles = {
    triple_monopoly: "Triple Monopoly (3 bộ màu)",
    line_monopoly: "Line Monopoly (Trọn 1 cạnh bàn)",
    resort_monopoly: "Resort Monopoly (4 khu nghỉ dưỡng)",
    bankruptcy: "Các đối thủ đã phá sản",
    max_rounds: "Tổng tài sản cao nhất khi hết vòng"
  };
  $("endgame-subtitle").textContent = `${next.winner || "Người chơi"} thắng — ${reasonTitles[next.winReason] ?? ""}`;

  const ranked = next.summary?.ranked ?? [];
  $("endgame-list").innerHTML = `
    <div class="bt-sb-row is-head"><span>#</span><span>NGƯỜI CHƠI</span><span class="bt-sb-worth">TỔNG TÀI SẢN</span></div>
    ${ranked.map((r, i) => `
      <div class="bt-sb-row${r.id === next.winnerId ? " is-winner" : ""}">
        <span>${i + 1}</span>
        <span>${esc(r.name)}${r.bankrupt ? " (Phá sản)" : ""}</span>
        <span class="bt-sb-worth">${formatFullCash(r.netWorth)}</span>
      </div>
    `).join("")}
  `;

  $("endgame-lobby-btn").hidden = next.host !== next.me.id;
}

function draw(next) {
  state = next;
  receivedAt = Date.now();
  $("landing").hidden = true;
  $("room").hidden = false;

  if (next.phase === "lobby") {
    $("lobby-view").hidden = false;
    $("stage-view").hidden = true;
    board3d.stop();
    fx.stop();
    clearFloatingPins();
    renderLobby(next);
  } else {
    $("lobby-view").hidden = true;
    $("stage-view").hidden = false;
    renderStage(next);
  }
}

// Event Wiring
$("play-demo")?.addEventListener("click", startDemo);
$("inspector-close")?.addEventListener("click", () => {
  inspectedTileIdx = -1;
  board3d.setSelectedTile(-1);
  if (state) renderInspector(state);
});

$("pins-3d-layer")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-debt-tile]");
  if (btn) toggleDebtTile(Number(btn.dataset.debtTile));
});

// Roll button hold-to-charge or single click
$("center-lawn-dock")?.addEventListener("pointerdown", e => {
  if (e.target.closest("#btn-roll-dice")) {
    powerHolding = true;
    powerCharge = 15;
    powerDir = 1;
  }
});
window.addEventListener("pointerup", () => {
  if (!powerHolding) return;
  powerHolding = false;
  if (state?.me?.canRoll) {
    command("vote", { round: state.round, target: "roll" });
  }
});

$("center-lawn-dock")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-vote]");
  if (btn && state) command("vote", { round: state.round, target: btn.dataset.vote });
});

$("action-modal")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-vote]");
  if (btn && state) command("vote", { round: state.round, target: btn.dataset.vote });
});

$("lobby-copy-code")?.addEventListener("click", () => {
  if (state?.code && !demo) copyText(state.code, `Đã sao chép mã phòng ${state.code}`);
});
$("lobby-copy-link")?.addEventListener("click", () => {
  if (state?.code && !demo) copyText(inviteLink(state.code), "Đã sao chép link mời!");
});
$("stage-copy-link")?.addEventListener("click", () => {
  if (state?.code && !demo) copyText(inviteLink(state.code), "Đã sao chép link mời!");
});

$("lobby-player-list")?.addEventListener("click", e => {
  const kickBtn = e.target.closest("[data-kick]");
  if (kickBtn) command("kick", { target: kickBtn.dataset.kick });
});
$("lobby-avatar-grid")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-avatar]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: `avatar_${btn.dataset.avatar}` });
});
$("lobby-count-control")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-bots]");
  if (btn && demo) command("vote", { round: 1, target: `cfg_bots_${btn.dataset.bots}` });
});
$("lobby-cash-chips")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-cash]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: `cfg_cash_${btn.dataset.cash}` });
});
$("lobby-rounds-chips")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-rounds]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: `cfg_rounds_${btn.dataset.rounds}` });
});
$("lobby-turn-chips")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-turn]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: `cfg_turn_${btn.dataset.turn}` });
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
$("demo-step")?.addEventListener("click", () => demo?.step());
$("endgame-leave")?.addEventListener("click", () => command("leave"));
$("endgame-lobby-btn")?.addEventListener("click", () => command("reset"));

$("lobby-chat-form")?.addEventListener("submit", async e => {
  e.preventDefault();
  const input = $("lobby-chat-input");
  const text = input.value.trim();
  if (text && await command("chat", { text })) input.value = "";
});

$("chat")?.addEventListener("submit", async e => {
  e.preventDefault();
  const input = $("chat-text");
  const text = input.value.trim();
  if (text && await command("chat", { text })) input.value = "";
});

$("taunt-strip")?.addEventListener("click", e => {
  const chip = e.target.closest("[data-taunt]");
  if (chip) command("chat", { text: chip.dataset.taunt });
});

$("toggle-chat-btn")?.addEventListener("click", () => {
  const pop = $("chat-popover");
  pop.hidden = !pop.hidden;
  $("stage-menu-popover").hidden = true;
  if (!pop.hidden) $("chat-unread-dot").hidden = true;
});

$("stage-menu-btn")?.addEventListener("click", () => {
  const pop = $("stage-menu-popover");
  pop.hidden = !pop.hidden;
  $("chat-popover").hidden = true;
});

$("open-rules")?.addEventListener("click", () => { $("rules-modal").hidden = false; });
$("close-rules")?.addEventListener("click", () => { $("rules-modal").hidden = true; });
$("rules-modal")?.addEventListener("click", e => {
  if (e.target === $("rules-modal")) $("rules-modal").hidden = true;
});

// Camera Buttons
$("cam-left")?.addEventListener("click", () => board3d.rotateBy(-Math.PI * 0.25));
$("cam-right")?.addEventListener("click", () => board3d.rotateBy(Math.PI * 0.25));
$("cam-reset")?.addEventListener("click", () => board3d.resetCamera());
$("cam-sky")?.addEventListener("click", () => board3d.toggleSkyTheme());
$("cam-follow")?.addEventListener("click", () => {
  const on = board3d.setAutoFollow(!board3d.getAutoFollow());
  $("cam-follow").classList.toggle("is-active", on);
});

// Entry form (Create / Join)
$("entry")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (busy) return;
  const notice = $("entry-error");
  notice.hidden = true;
  const mode = e.submitter?.value === "create" ? "create" : "join";
  const name = $("name").value.trim();
  const code = $("code").value.trim().toUpperCase();
  const password = $("password").value;

  try {
    let options;
    if (mode === "create") {
      options = {
        startingCash: Number($("create-cash")?.value ?? 2000),
        maxRounds: Number($("create-rounds")?.value ?? 25),
        turnSeconds: Number($("create-turn")?.value ?? 30)
      };
    }
    await openRoom(mode, code, name, password, options);
    notice.hidden = true;
  } catch (err) {
    if (err.redirectGame === "feign" && err.code) {
      location.href = "./index.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "liars" && err.code) {
      location.href = "./liars.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.redirectGame === "uno" && err.code) {
      location.href = "./uno.html?room=" + encodeURIComponent(err.code);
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

// Admin Email-Link Login
$("admin-toggle")?.addEventListener("click", () => {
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
  }
});

window.addEventListener("resize", () => {
  board3d.resize();
  fx.resize();
});

// Auto-launch ?demo=1 or ?room=
const solo = params.get("demo") === "1";
if (!solo) prepare();
const invite = solo ? undefined : params.get("room")?.toUpperCase();
if (invite) $("code").value = invite;
if (session?.name) $("name").value = session.name;

if (solo) {
  startDemo();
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
    if (err.redirectGame === "feign" && err.code) {
      keepSession(null);
      location.href = "./index.html?room=" + encodeURIComponent(err.code);
      return;
    }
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

window.__monopolyDebug = {
  step: () => demo?.step(),
  getState: () => state,
  board3d,
  fx
};
