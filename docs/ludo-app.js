import {
  COLORS, COLOR_ORDER, HOME_POS
} from "./ludo-game.mjs?v=ludo-2";
import { createLudoDemo } from "./ludo-demo.mjs?v=ludo-2";
import { createLudoBoard3D } from "./ludo-board3d.js?v=ludo-2";
import { createLudoFx } from "./ludo-fx.js?v=ludo-2";
import { sfx } from "./ludo-sfx.js?v=ludo-2";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=ludo-2";

const $ = id => document.getElementById(id);
const params = new URL(location.href).searchParams;
const storeKey = "ludo-3d-session-v1";
const home = new URL("./ludo.html", location.href);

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
let introPlayed = false;
let autoMoveTimer = 0;
let lastAutoMoveKey = "";
const speechBubbles = new Map();
const speechEls = new Map();

const fx = createLudoFx({
  canvasEl: $("ludo-fx-canvas"),
  calloutEl: $("ludo-callout"),
  stageEl: $("stage-view")
});

const board3d = createLudoBoard3D($("ludo-webgl-canvas"), {
  onPawnClick: tokenIdx => handlePawnPick(tokenIdx),
  onPawnHover: tokenIdx => handlePawnHover(tokenIdx),
  onFrame: () => updateFloatingPins()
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

function hudIconSvg(name, size = 18) {
  const paths = {
    help: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 15a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm1.5-5.6c-.7.5-.9.9-.9 1.6h-1.8c0-1.3.5-2.1 1.4-2.7.7-.5 1.1-.9 1.1-1.5 0-.8-.7-1.4-1.6-1.4s-1.6.6-1.7 1.5H8.2c.1-1.9 1.6-3.2 3.6-3.2 2 0 3.4 1.2 3.4 2.9 0 1.2-.6 2-1.7 2.8z",
    gear: "M19.14 12.94a7.9 7.9 0 00.06-.94 7.9 7.9 0 00-.06-.94l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.6-.22l-2.39.96a7.2 7.2 0 00-1.62-.94l-.36-2.54a.48.48 0 00-.48-.42h-3.84a.48.48 0 00-.48.42l-.36 2.54c-.58.23-1.12.54-1.62.94l-2.39-.96a.5.5 0 00-.6.22L2.71 8.84a.5.5 0 00.12.64l2.03 1.58a7.9 7.9 0 00-.06.94 7.9 7.9 0 00.06.94l-2.03 1.58a.5.5 0 00-.12.64l1.92 3.32a.5.5 0 00.6.22l2.39-.96c.5.4 1.04.71 1.62.94l.36 2.54a.48.48 0 00.48.42h3.84a.48.48 0 00.48-.42l.36-2.54c.58-.23 1.12-.54 1.62-.94l2.39.96a.5.5 0 00.6-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z",
    chat: "M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H8l-4 3V6a2 2 0 012-2z",
    "sound-on": "M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 00-2.5-4.03v8.05A4.5 4.5 0 0016.5 12z",
    "sound-off": "M3 9v6h4l5 5V4L7 9H3zm13.4 3l2.6-2.6-1.4-1.4L15 10.6 12.4 8 11 9.4l2.6 2.6-2.6 2.6 1.4 1.4 2.6-2.6 2.6 2.6 1.4-1.4-2.6-2.6z",
    "zoom-in": "M11 4a7 7 0 105.29 11.58l3.56 3.56 1.42-1.42-3.56-3.56A7 7 0 0011 4zm-1 4h2v2h2v2h-2v2h-2v-2H8v-2h2V8z",
    "zoom-out": "M11 4a7 7 0 105.29 11.58l3.56 3.56 1.42-1.42-3.56-3.56A7 7 0 0011 4zm-3 6h6v2H8v-2z",
    "rot-left": "M7.5 8H4V4.5l1.4 1.4A7.5 7.5 0 114.6 14h2.1a5.5 5.5 0 101.2-6.1L9.5 9.5H7.5z",
    "rot-right": "M16.5 8H20V4.5l-1.4 1.4A7.5 7.5 0 1019.4 14h-2.1a5.5 5.5 0 11-1.2-6.1L14.5 9.5h2z",
    center: "M12 5a7 7 0 100 14 7 7 0 000-14zm0 2a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z",
    theme: "M12 3a6 6 0 009 9 9 9 0 11-9-9z",
    "auto-zoom": "M3 5h5v2H5v3H3V5zm13 0h5v5h-2V7h-3V5zM3 14h2v3h3v2H3v-5zm16 3v-3h2v5h-5v-2h3zm-7-9a4 4 0 110 8 4 4 0 010-8z"
  };
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${paths[name] ?? paths.center}"/></svg>`;
}

if ($("open-rules")) $("open-rules").innerHTML = hudIconSvg("help", 20);
if ($("stage-menu-btn")) $("stage-menu-btn").innerHTML = hudIconSvg("gear", 20);
if ($("chat-toggle-icon")) $("chat-toggle-icon").innerHTML = hudIconSvg("chat", 18);
if ($("cam-zoom-in")) $("cam-zoom-in").innerHTML = hudIconSvg("zoom-in", 16);
if ($("cam-zoom-out")) $("cam-zoom-out").innerHTML = hudIconSvg("zoom-out", 16);
if ($("cam-left")) $("cam-left").innerHTML = hudIconSvg("rot-left", 15);
if ($("cam-reset")) $("cam-reset").innerHTML = hudIconSvg("center", 15);
if ($("cam-right")) $("cam-right").innerHTML = hudIconSvg("rot-right", 15);
if ($("cam-theme")) $("cam-theme").innerHTML = hudIconSvg("theme", 15);
if ($("cam-auto-zoom")) $("cam-auto-zoom").innerHTML = hudIconSvg("auto-zoom", 15);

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

function setSpeech(playerId, text, durationMs = 2600) {
  if (!playerId || !text) return;
  speechBubbles.set(playerId, { text, until: Date.now() + durationMs });
}

function clearFloatingPins() {
  const layer = $("pins-3d-layer");
  if (layer) layer.innerHTML = "";
  speechEls.clear();
}

function updateFloatingPins() {
  const layer = $("pins-3d-layer");
  if (!layer || !state || state.phase === "lobby") return;
  const nowMs = Date.now();

  // Speech bubbles above player's lead or first active pawn
  const activeBubbles = new Set();
  for (const [pid, bubble] of speechBubbles.entries()) {
    if (bubble.until <= nowMs) {
      speechBubbles.delete(pid);
      continue;
    }
    const p = state.players.find(x => x.id === pid);
    if (!p || p.left) continue;
    let leadIdx = 0;
    let bestPos = -2;
    (p.tokens ?? []).forEach((pos, idx) => {
      if (pos < HOME_POS && pos > bestPos) {
        bestPos = pos;
        leadIdx = idx;
      }
    });
    const pt = board3d.projectPawn(pid, leadIdx, 66);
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

  // 3. Turn timer fuse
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
  clearTimeout(autoMoveTimer);
  introPlayed = false;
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
  lastAutoMoveKey = "";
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
    const identity = await client.enter(mode, code, name, password, options, undefined, { game: "ludo" });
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
  const mode = $("demo-mode")?.value ?? "classic";
  const count = Number($("demo-count")?.value || 4);
  const playerName = $("name")?.value.trim() || "Bạn";

  generation++;
  stopListening?.();
  stopListening = null;
  state = null;
  lastRender = {};
  lastFxSeq = 0;
  lastMsgCount = 0;
  introPlayed = false;
  lastAutoMoveKey = "";
  speechBubbles.clear();
  session = { code: "DEMO", owner: true, game: "ludo", name: playerName };
  demo = createLudoDemo(next => draw(next), {
    mode,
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
    switch (ev.kind) {
      case "roll": {
        sfx.diceRoll();
        if (ev.die === 6) sfx.diceSix();
        board3d.rollDice3D(ev.die, ev.color);
        setSpeech(ev.actorId, ev.die === 6 ? "Tung được 6!" : `Tung ${ev.die}!`, 2100);
        if (ev.die === 6) {
          fx.triggerCallout("TUNG ĐƯỢC 6!", `${playerName(next, ev.actorId)} được thưởng lượt!`, "gold");
        }
        break;
      }
      case "triple_six": {
        sfx.tripleSix();
        board3d.rollDice3D(6, ev.color);
        setSpeech(ev.actorId, "3 lần 6 rồi, mất lượt!", 2800);
        fx.triggerCallout("3 LẦN 6 LIÊN TIẾP!", `${playerName(next, ev.actorId)} bị mất lượt theo luật quốc tế`, "crimson");
        break;
      }
      case "no_moves": {
        sfx.noMove();
        if (ev.blocked) {
          setSpeech(ev.actorId, `⛔ Tung ${ev.die} — Bị chặn đường!`, 2300);
          fx.triggerCallout("⛔ BỊ CHẶN ĐƯỜNG!", `${playerName(next, ev.actorId)} không thể nhảy qua đầu quân phía trước`, "crimson");
        } else {
          setSpeech(ev.actorId, `Tung ${ev.die}, chưa đi được`, 1900);
        }
        break;
      }
      case "move": {
        const hasCapture = Array.isArray(ev.captures) && ev.captures.length > 0;
        board3d.clearPreviewPath();
        board3d.hopPawnPath(ev.actorId, ev.color, ev.tokenIdx, ev.fromPos, ev.toPos, {
          hasCapture,
          onStep: pos => {
            if (ev.isDeploy) sfx.deploy();
            else sfx.hop(pos);
          },
          onImpact: () => {
            const pt = board3d.projectPawn(ev.actorId, ev.tokenIdx, 36);
            if (hasCapture) {
              sfx.capture();
              fx.triggerShake();
              fx.spawnRing(pt.x, pt.y, "244, 63, 94", 120);
              fx.spawnSparks(pt.x, pt.y, "#fb7185", 26);
              fx.spawnPopup(pt.x, pt.y - 14, "⚔️ ĐÁ QUÂN! +1 LƯỢT", "#fda4af");
              fx.triggerCallout("ĐÁ QUÂN VỀ CHUỒNG!", `${playerName(next, ev.actorId)} được thưởng +1 lượt`, "crimson");
              for (const cap of ev.captures) {
                board3d.launchVictimHome(cap.playerId, cap.color, cap.tokenIdx);
              }
            } else if (ev.isHome) {
              sfx.homeReach();
              fx.spawnRing(pt.x, pt.y, "52, 211, 153", 125);
              fx.spawnSparks(pt.x, pt.y, "#fde047", 24);
              fx.spawnPopup(pt.x, pt.y - 16, ev.won ? "👑 VỀ ĐÍCH!" : "👑 VỀ ĐÍCH! +1 LƯỢT", "#6ee7b7");
              if (!ev.won) fx.triggerCallout("NGỰA VỀ ĐÍCH!", `${playerName(next, ev.actorId)} được thưởng +1 lượt`, "emerald");
            }
          }
        });
        break;
      }
      case "victory": {
        sfx.victory();
        fx.burstVictory();
        fx.triggerCallout("CHIẾN THẮNG TUYỆT ĐỐI!", `${playerName(next, ev.actorId)} vô địch bàn đấu!`, "gold");
        break;
      }
    }
  }
}

function handlePawnPick(tokenIdx) {
  if (!state || state.phase !== "playing" || !state.me?.canChoose) return;
  const move = (state.me.legalMoves ?? []).find(m => m.tokenIdx === tokenIdx);
  if (!move) return;
  board3d.clearPreviewPath();
  command("vote", { round: state.round, target: `move_${tokenIdx}` });
}

function handlePawnHover(tokenIdx) {
  if (!state || state.phase !== "playing" || !state.me?.canChoose || tokenIdx < 0) {
    board3d.clearPreviewPath();
    return;
  }
  const move = (state.me.legalMoves ?? []).find(m => m.tokenIdx === tokenIdx);
  if (move) board3d.setPreviewPath(state.me.color, move.fromPos, move.toPos);
  else board3d.clearPreviewPath();
}

function renderLobby(next) {
  const isHost = next.host === next.me.id;
  $("lobby-copy-code").textContent = demo ? "DEMO 3D" : `MÃ: ${next.code}`;
  $("lobby-copy-code").hidden = !!demo;
  $("lobby-copy-link").hidden = !!demo;

  const activePlayers = next.players.filter(p => !p.left);
  $("lobby-player-count").textContent = `${activePlayers.length}/${next.max}`;
  $("lobby-count-control").hidden = !demo;

  update("lobby-players", activePlayers.map(p => `${p.id}:${p.color}:${p.name}`).join("|"), () => {
    $("lobby-player-list").innerHTML = activePlayers.map(p => `
      <div class="lobby-player-row">
        <span class="lobby-color-dot" style="background:${COLORS[p.color]?.hex ?? "#e11d48"}"></span>
        <span class="lobby-player-name">${esc(p.name)}${p.id === next.me.id ? " (Bạn)" : ""}</span>
        ${p.id === next.host ? `<span class="host-tag">Chủ bàn</span>` : ""}
        ${isHost && !demo && p.id !== next.me.id ? `<button type="button" class="btn-ludo btn-crimson btn-sm" data-kick="${esc(p.id)}">Kick</button>` : ""}
      </div>
    `).join("");
  });

  if (demo) {
    document.querySelectorAll("[data-bots]").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.bots) === activePlayers.length);
    });
  }

  update("lobby-colors", activePlayers.map(p => `${p.id}:${p.color}:${p.name}`).join("|") + ":" + next.me.color, () => {
    const takenByOther = new Map(activePlayers.filter(p => p.id !== next.me.id).map(p => [p.color, p.name]));
    $("lobby-color-grid").innerHTML = COLOR_ORDER.map(colId => {
      const meta = COLORS[colId];
      const mine = next.me.color === colId;
      const otherName = takenByOther.get(colId);
      return `
        <button type="button" class="color-card${mine ? " is-mine" : ""}" data-color="${colId}" ${otherName ? "disabled" : ""}>
          <span class="color-swatch" style="background:${meta.hex}"></span>
          <span>${esc(meta.name)}${mine ? " ✓" : (otherName ? ` (${esc(otherName)})` : "")}</span>
        </button>
      `;
    }).join("");
  });

  document.querySelectorAll("[data-mode]").forEach(btn => {
    btn.classList.toggle("is-active", btn.dataset.mode === next.mode);
    btn.disabled = !isHost;
  });
  document.querySelectorAll("[data-turn]").forEach(btn => {
    btn.classList.toggle("is-active", Number(btn.dataset.turn) === next.turnSeconds);
    btn.disabled = !isHost;
  });

  const startBtn = $("start");
  startBtn.hidden = !isHost;
  startBtn.disabled = activePlayers.length < next.min;

  renderChatLog($("lobby-messages"), next.messages);
}

function renderChatLog(el, messages) {
  if (!el) return;
  const html = (messages ?? []).slice(-26).map(m => `
    <div class="chat-line"><strong style="color:${COLORS[m.color]?.light ?? "#fde68a"}">${esc(m.name)}:</strong><span>${esc(m.text)}</span></div>
  `).join("") || `<div class="chat-line" style="color:#94a3b8">Chưa có tin nhắn nào.</div>`;
  if (el.innerHTML !== html) {
    el.innerHTML = html;
    el.scrollTop = el.scrollHeight;
  }
}

function renderCornersHud(next) {
  const host = $("corners-hud");
  if (!host) return;
  const posClasses = { red: "pos-tl", green: "pos-tr", yellow: "pos-br", blue: "pos-bl" };
  const key = next.players.map(p => `${p.id}:${p.color}:${p.tokens.join(",")}:${p.sixStreak}:${p.left}:${p.id === next.turnId}`).join("|");
  update("corners-hud", key, () => {
    host.innerHTML = next.players.map(p => {
      const meta = COLORS[p.color] ?? COLORS.red;
      const isTurn = next.phase === "playing" && p.id === next.turnId && !p.left;
      const pips = (p.tokens ?? [-1, -1, -1, -1]).map(pos => {
        const cls = pos >= HOME_POS ? "is-home" : (pos >= 0 ? "is-out" : "");
        return `<span class="token-pip ${cls}"></span>`;
      }).join("");
      return `
        <article class="corner-banner ${posClasses[p.color] ?? "pos-tl"}${isTurn ? " is-turn" : ""}${p.left ? " is-left" : ""}">
          <div class="corner-emblem" style="background:${meta.hex}">${p.homes}/4</div>
          <div class="corner-info">
            <div class="corner-name">${esc(p.name)}${p.id === next.me.id ? " (Bạn)" : ""}</div>
            <div class="corner-sub">
              <span class="pip-strip">${pips}</span>
              ${p.sixStreak > 0 ? `<span class="six-badge">6×${p.sixStreak}</span>` : `<span>${esc(meta.name)}</span>`}
            </div>
            ${isTurn ? `<div class="corner-fuse-wrap"><div class="corner-fuse"></div></div>` : ""}
          </div>
        </article>
      `;
    }).join("");
  });
}

function renderActionDock(next) {
  const dock = $("action-dock");
  if (!dock) return;
  if (next.phase !== "playing") {
    dock.innerHTML = "";
    return;
  }

  const key = `${next.turnId}:${next.turnStage}:${next.currentDie}:${next.me.canRoll}:${next.me.canChoose}:${(next.me.legalMoves ?? []).map(m => `${m.tokenIdx}:${m.captures?.length ?? 0}:${m.isHome}`).join(",")}:${(next.me.blockedMoves ?? []).map(b => `${b.tokenIdx}:${b.reason}`).join(",")}`;
  update("action-dock", key, () => {
    if (next.me.canRoll) {
      dock.innerHTML = `
        <button id="btn-roll-dice" type="button" class="roll-btn" data-vote="roll">
          <span>🎲 TUNG XÚC XẮC</span>
        </button>
      `;
      return;
    }

    if (next.me.canChoose) {
      const die = next.currentDie;
      const moves = next.me.legalMoves ?? [];
      const blocked = next.me.blockedMoves ?? [];
      dock.innerHTML = `
        <div class="choose-bar">
          <span class="die-pill${die === 6 ? " is-six" : ""}">${die}</span>
          ${moves.map(m => {
            const caps = m.captures?.length ?? 0;
            const cls = caps > 0 ? " is-capture" : (m.isHome ? " is-home" : "");
            const tag = caps > 0 ? "⚔️ Đá quân!" : (m.isHome ? "👑 Về đích!" : (m.isDeploy ? "🚀 Xuất chuồng" : `Đi ${die} ô`));
            return `
              <button type="button" class="pawn-choice-btn${cls}" data-move-token="${m.tokenIdx}">
                <span>Ngựa #${m.tokenIdx + 1}</span>
                <span style="opacity:.85">· ${tag}</span>
              </button>
            `;
          }).join("")}
          ${blocked.map(b => `
            <button type="button" class="pawn-choice-btn is-blocked" disabled title="Bị chặn đường, không thể nhảy qua quân phía trước">
              <span>Ngựa #${b.tokenIdx + 1}</span>
              <span>· ⛔ Bị chặn</span>
            </button>
          `).join("")}
        </div>
      `;
      return;
    }

    const turnPl = next.players.find(p => p.id === next.turnId);
    const dieTxt = next.lastDie?.val ? ` (vừa tung ${next.lastDie.val})` : "";
    dock.innerHTML = `<div class="wait-pill">Đang chờ ${esc(turnPl?.name ?? "đối thủ")}${dieTxt}...</div>`;
  });

  // Optional smart auto-move when human only has 1 legal move
  clearTimeout(autoMoveTimer);
  const autoCheck = $("auto-single-move")?.checked ?? true;
  if (autoCheck && next.me.canChoose && (next.me.legalMoves?.length ?? 0) === 1) {
    const only = next.me.legalMoves[0];
    const autoKey = `${next.round}:${next.turnId}:${next.currentDie}:${only.tokenIdx}`;
    if (lastAutoMoveKey !== autoKey) {
      lastAutoMoveKey = autoKey;
      autoMoveTimer = setTimeout(() => {
        if (state?.me?.canChoose && state.me.legalMoves?.length === 1) {
          handlePawnPick(state.me.legalMoves[0].tokenIdx);
        }
      }, 680);
    }
  }
}

function renderStage(next) {
  board3d.start();
  fx.start();
  board3d.setState({
    players: next.players,
    turnId: next.turnId,
    legalMoves: next.me.legalMoves,
    phase: next.phase,
    myColor: next.me.color
  });
  if (!introPlayed) {
    introPlayed = true;
    board3d.playIntroSweep(next.me.color);
  }

  $("hud-round-pill").textContent = `Vòng ${next.round}`;
  const turnPl = next.players.find(p => p.id === next.turnId);
  $("phase-banner").textContent = next.phase === "finished"
    ? `Kết thúc — ${next.winner} thắng!`
    : (next.me.canRoll ? "Lượt bạn: Tung xúc xắc!" : (next.me.canChoose ? `Lượt bạn: Chọn ngựa đi ${next.currentDie} bước` : `Lượt của ${turnPl?.name ?? "..."}`));

  renderCornersHud(next);
  renderActionDock(next);

  $("stage-meta-line").textContent = demo ? "Chế độ Bot AI 3D" : `Phòng: ${next.code}`;
  $("demo-step").hidden = !demo || next.phase !== "playing";
  $("close-room").hidden = !!demo || next.host !== next.me.id;

  const msgs = next.messages ?? [];
  if (msgs.length > lastMsgCount && $("chat-popover")?.hidden) {
    $("chat-unread-dot").hidden = false;
  }
  lastMsgCount = msgs.length;
  renderChatLog($("messages"), msgs);

  processFxQueue(next);
  renderEndgame(next);
}

function renderEndgame(next) {
  const modal = $("endgame-modal");
  if (!modal) return;
  if (next.phase !== "finished") {
    modal.hidden = true;
    return;
  }
  modal.hidden = false;
  $("endgame-banner").textContent = next.me.won ? "BẠN ĐÃ CHIẾN THẮNG!" : "KẾT THÚC VÁN ĐẤU";
  $("endgame-subtitle").textContent = `${next.winner || "Kỳ thủ"} vô địch bàn cờ cá ngựa quốc tế!`;

  const ranked = next.summary?.ranked ?? [];
  $("endgame-list").innerHTML = `
    <div class="sb-row is-head"><span>#</span><span>KỲ THỦ</span><span>ĐÍCH</span><span>ĐÁ QUÂN</span></div>
    ${ranked.map((r, i) => `
      <div class="sb-row${r.id === next.winnerId ? " is-winner" : ""}">
        <span>${i + 1}</span>
        <span><strong style="color:${COLORS[r.color]?.light ?? "#fff"}">●</strong> ${esc(r.name)}</span>
        <span>${r.homes}/4</span>
        <span>⚔️ ${r.captures}</span>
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
    introPlayed = false;
    renderLobby(next);
  } else {
    $("lobby-view").hidden = true;
    $("stage-view").hidden = false;
    renderStage(next);
  }
}

// Event Wiring
$("play-demo")?.addEventListener("click", startDemo);

$("action-dock")?.addEventListener("click", e => {
  const voteBtn = e.target.closest("[data-vote]");
  if (voteBtn && state) {
    command("vote", { round: state.round, target: voteBtn.dataset.vote });
    return;
  }
  const moveBtn = e.target.closest("[data-move-token]");
  if (moveBtn && state) {
    handlePawnPick(Number(moveBtn.dataset.moveToken));
  }
});

$("action-dock")?.addEventListener("pointerover", e => {
  const moveBtn = e.target.closest("[data-move-token]");
  if (moveBtn) handlePawnHover(Number(moveBtn.dataset.moveToken));
});
$("action-dock")?.addEventListener("pointerout", e => {
  if (e.target.closest("[data-move-token]")) board3d.clearPreviewPath();
});

window.addEventListener("keydown", e => {
  if (!state || state.phase !== "playing") return;
  if (document.activeElement?.tagName === "INPUT") return;
  if (e.code === "Space" && state.me?.canRoll) {
    e.preventDefault();
    command("vote", { round: state.round, target: "roll" });
  } else if (state.me?.canChoose && ["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) {
    const idx = Number(e.code.slice(-1)) - 1;
    handlePawnPick(idx);
  }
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
$("lobby-color-grid")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-color]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: `color_${btn.dataset.color}` });
});
$("lobby-count-control")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-bots]");
  if (btn && demo) command("vote", { round: 1, target: `cfg_bots_${btn.dataset.bots}` });
});
$("lobby-mode-chips")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-mode]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: `cfg_mode_${btn.dataset.mode}` });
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

// Camera Controls
$("cam-zoom-in")?.addEventListener("click", () => board3d.zoomBy(-240));
$("cam-zoom-out")?.addEventListener("click", () => board3d.zoomBy(240));
$("cam-left")?.addEventListener("click", () => board3d.rotateBy(-Math.PI * 0.25));
$("cam-right")?.addEventListener("click", () => board3d.rotateBy(Math.PI * 0.25));
$("cam-reset")?.addEventListener("click", () => board3d.resetCamera(state?.me?.color ?? "blue"));
$("cam-theme")?.addEventListener("click", () => board3d.toggleTheme());
$("cam-auto-zoom")?.addEventListener("click", () => {
  const on = board3d.setAutoZoom(!board3d.getAutoZoom());
  $("cam-auto-zoom").classList.toggle("is-active", on);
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
        mode: $("create-mode")?.value ?? "classic",
        turnSeconds: Number($("create-turn")?.value ?? 25)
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
    if (err.redirectGame === "monopoly" && err.code) {
      location.href = "./monopoly.html?room=" + encodeURIComponent(err.code);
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
    if (err.redirectGame === "monopoly" && err.code) {
      keepSession(null);
      location.href = "./monopoly.html?room=" + encodeURIComponent(err.code);
      return;
    }
    if (err.closed) showLanding(err.message);
    else {
      $("entry-error").textContent = err.message;
      $("entry-error").hidden = false;
    }
  });
}

window.__ludoDebug = {
  step: () => demo?.step(),
  getState: () => state,
  board3d,
  fx
};
