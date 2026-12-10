import { CHARACTERS, MODES } from "./liars-game.mjs?v=liars-2";
import { createLiarsDemo } from "./liars-demo.mjs?v=liars-2";
import {
  characterPortraitHtml, cardSvg, flippableCardHtml, chamberPipsHtml,
  revolverStageSvg, deathOddsText, diceCupSvg, dieSvg, poisonVialSvg, hudIconSvg
} from "./liars-art.js?v=liars-4";
import { createLiarsFx } from "./liars-fx.js?v=liars-4";
import { createLiarsStage3D } from "./liars-stage3d.js?v=liars-1";
import { sfx } from "./liars-sfx.js?v=liars-2";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=uno-1";

const $ = id => document.getElementById(id);
const params = new URL(location.href).searchParams;
const storeKey = "liars-bar-session-v1";
const home = new URL("./liars.html", location.href);

const MODE_DESCRIPTIONS = {
  deck_classic: "20 lá (6A, 6K, 6Q, 2 Joker) · Súng 6 ổ",
  deck_devil: "Thêm 1 Lá Ác Quỷ: bị bắt là cả bàn bóp cò!",
  dice_basic: "5 xúc xắc · 2 bình độc · Đếm đúng mặt cược",
  dice_trad: "Mặt 1 làm Wildcard + Có hô Chính xác!"
};

const RANK_TEXT = { A: "Át (A)", K: "Già (K)", Q: "Đầm (Q)" };

const fx = createLiarsFx({
  canvasEl: $("tavern-fx-canvas"),
  cameraEl: $("scene-camera"),
  flightLayerEl: $("fx-flight-layer"),
  stampEl: $("shout-stamp"),
  vignetteEl: $("tension-vignette")
});

const seatDom = {
  left: $("seat-left"),
  top: $("seat-top"),
  right: $("seat-right")
};

const stage3d = createLiarsStage3D({
  canvasEl: $("liars-3d-canvas"),
  onFrame: ({ seats, stareSlot }) => {
    $("stage-view")?.classList.toggle("is-staring-mode", !!stareSlot);
    for (const s of seats) {
      const el = seatDom[s.slot];
      if (!el || el.hidden) continue;
      el.style.setProperty("--sx", `${s.x.toFixed(1)}px`);
      el.style.setProperty("--sy", `${s.y.toFixed(1)}px`);
      el.classList.toggle("is-offscreen", !s.visible);
      el.classList.toggle("is-eye-contact", !!s.eyeContact);
      el.classList.toggle("is-staring", !!s.staring);
    }
  },
  onStareChange: info => {
    const pill = $("eye-contact-pill");
    if (!pill || !stage3d.isWebGL) return;
    if (info) {
      pill.classList.add("is-active");
      pill.innerHTML = `${hudIconSvg("eye", 14)}<span>Nhìn mắt: ${esc(info.name)}${info.staring ? " (Đang ghim)" : ""}</span>`;
    } else {
      pill.classList.remove("is-active");
      pill.innerHTML = `${hudIconSvg("eye", 14)}<span>Kéo / Bấm nhân vật để nhìn mắt</span>`;
    }
  }
});

let session = readSession();
let state = null;
let stopListening = null;
let client = null;
let demo = null;
let busy = false;
let generation = 0;
let receivedAt = 0;
let selectedCardIds = new Set();
let bidQty = 1;
let bidFace = 2;
let lastRender = {};
let lastPhaseKey = "";
let lastPileCount = 0;
let lastPlayKey = "";
let lastShowdownKey = "";
let lastEndSoundKey = "";
let lastMsgCount = 0;
let pendingAdminLink = "";
let penaltyTimers = [];
let heartbeatInterval = 0;

function clearPenaltyFx() {
  for (const t of penaltyTimers) clearTimeout(t);
  penaltyTimers = [];
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = 0;
  }
}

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

// Initialize vector HUD icons
if ($("open-rules")) $("open-rules").innerHTML = hudIconSvg("help", 18);
if ($("stage-menu-btn")) $("stage-menu-btn").innerHTML = hudIconSvg("gear", 18);
if ($("chat-toggle-icon")) $("chat-toggle-icon").innerHTML = hudIconSvg("chat", 15);
if ($("cam-reset-look")) $("cam-reset-look").innerHTML = hudIconSvg("reset-view", 18);
if ($("eye-contact-pill") && stage3d.isWebGL) {
  $("eye-contact-pill").innerHTML = `${hudIconSvg("eye", 14)}<span>Kéo / Bấm nhân vật để nhìn mắt</span>`;
}

function showSoundState() {
  const btn = $("sound-toggle");
  if (!btn) return;
  const muted = sfx.isMuted();
  btn.innerHTML = hudIconSvg(muted ? "sound-off" : "sound-on", 18);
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
    toast.style.background = "rgba(21, 128, 61, 0.94)";
    toast.style.borderColor = "#86efac";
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

function showLanding(note = "") {
  generation++;
  stopListening?.();
  stopListening = null;
  fx.stop();
  stage3d.stop();
  clearPenaltyFx();
  if (demo) {
    demo.stop();
    demo = null;
    session = readSession();
  } else {
    keepSession(null);
  }
  state = null;
  lastRender = {};
  lastPhaseKey = "";
  lastPileCount = 0;
  lastPlayKey = "";
  lastShowdownKey = "";
  lastEndSoundKey = "";
  lastMsgCount = 0;
  selectedCardIds.clear();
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
    const identity = await client.enter(mode, code, name, password, options, undefined, { game: "liars" });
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
  const modeKey = $("demo-mode")?.value || "deck_classic";
  const cfg = MODES[modeKey] ?? MODES.deck_classic;
  const count = Number($("demo-count")?.value || 4);
  const playerName = $("name")?.value.trim() || "Bạn";

  generation++;
  stopListening?.();
  stopListening = null;
  lastRender = {};
  session = { code: "DEMO", name: playerName, owner: true, game: "liars" };
  demo = createLiarsDemo(draw, {
    mode: cfg.mode,
    variant: cfg.variant,
    playerCount: count,
    playerName
  });
  const url = new URL(home);
  url.searchParams.set("demo", "1");
  history.replaceState(null, "", url);
  demo.render();
}

function currentModeKey(st) {
  return Object.entries(MODES).find(([, v]) => v.mode === st.mode && v.variant === st.variant)?.[0] ?? "deck_classic";
}

function updateClock() {
  const el = $("clock");
  const fuse = $("turn-fuse-bar");
  if (!el || !state) return;
  if (!state.deadline) {
    el.textContent = "--";
    el.classList.remove("is-urgent");
    if (fuse) fuse.style.width = "0%";
    return;
  }
  const serverNow = (state.now ?? Date.now()) + (Date.now() - receivedAt);
  const remaining = Math.max(0, state.deadline - serverNow);
  const left = Math.ceil(remaining / 1000);
  el.textContent = left + "s";
  el.classList.toggle("is-urgent", left <= 5);
  if (fuse) {
    const total = Math.max(1000, state.deadline - (state.phaseStartedAt ?? (state.deadline - state.turnSeconds * 1000)));
    const pct = Math.max(0, Math.min(100, (remaining / total) * 100));
    fuse.style.width = pct.toFixed(1) + "%";
  }
}

function renderChat(container, messages) {
  if (!container) return;
  const atBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 30;
  container.innerHTML = (messages ?? []).map(m =>
    `<div class="chat-msg"><strong>${esc(m.name)}:</strong><span>${esc(m.text)}</span></div>`
  ).join("");
  if (atBottom) container.scrollTop = container.scrollHeight;
}

function renderLobby(st) {
  $("lobby-view").hidden = false;
  $("stage-view").hidden = true;
  fx.stop();
  stage3d.stop();
  clearPenaltyFx();
  const isHost = st.host === st.me.id;

  $("lobby-copy-code").textContent = "Mã bàn: " + st.code;
  $("lobby-player-count").textContent = `${st.players.length}/${st.max}`;

  update("lobby-seats", [st.players, st.host, st.me.id], () => {
    const seatsHtml = [];
    for (let i = 0; i < st.max; i++) {
      const p = st.players[i];
      if (p) {
        const charObj = CHARACTERS.find(c => c.id === p.char) ?? CHARACTERS[0];
        const isMe = p.id === st.me.id;
        const canKick = isHost && !isMe;
        seatsHtml.push(`
          <div class="lobby-seat${isMe ? " is-me" : ""}">
            ${characterPortraitHtml(p.char, { variant: "mini" })}
            <div class="lobby-seat-info">
              <div class="lobby-seat-name">${esc(p.name)}${isMe ? " (Bạn)" : ""}</div>
              <div class="lobby-seat-role">${esc(charObj.name)}${p.id === st.host ? " · Chủ bàn" : ""}</div>
            </div>
            ${canKick ? `<button type="button" class="btn-bar btn-crimson btn-sm kick-btn" data-kick="${esc(p.id)}">Đuổi</button>` : ""}
          </div>
        `);
      } else {
        seatsHtml.push(`
          <div class="lobby-seat is-empty">
            <div class="lobby-seat-info">
              <div class="lobby-seat-name">Ghế trống #${i + 1}</div>
              <div class="lobby-seat-role">Chờ tay chơi vào bàn...</div>
            </div>
          </div>
        `);
      }
    }
    $("lobby-player-list").innerHTML = seatsHtml.join("");
  });

  $("lobby-count-control").hidden = !demo;
  if (demo) {
    document.querySelectorAll("#lobby-count-control [data-bots]").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.bots) === st.players.length);
    });
  }

  update("lobby-chars", [st.me.char, st.players.map(p => [p.id, p.char])], () => {
    const takenByOther = new Set(st.players.filter(p => p.id !== st.me.id).map(p => p.char));
    $("lobby-char-grid").innerHTML = CHARACTERS.map(c => {
      const mine = st.me.char === c.id;
      const taken = takenByOther.has(c.id);
      return `
        <button type="button" class="char-card${mine ? " is-mine" : ""}${taken ? " is-taken" : ""}"
          data-char="${c.id}" ${taken ? "disabled" : ""}>
          ${characterPortraitHtml(c.id, { variant: "lobby" })}
          <strong>${esc(c.name)}</strong>
          <span>${esc(c.title)}</span>
        </button>
      `;
    }).join("");
  });

  update("lobby-modes", [st.mode, st.variant, st.turnSeconds, isHost], () => {
    const activeModeKey = currentModeKey(st);
    $("lobby-mode-list").innerHTML = Object.entries(MODES).map(([key, info]) => `
      <button type="button" class="mode-card${key === activeModeKey ? " is-active" : ""}"
        data-cfg="cfg_${key}" ${!isHost ? "disabled" : ""}>
        <strong>${esc(info.label)}</strong>
        <span>${esc(MODE_DESCRIPTIONS[key])}</span>
      </button>
    `).join("");

    document.querySelectorAll("#lobby-turn-chips [data-turn]").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.turn) === st.turnSeconds);
      btn.disabled = !isHost;
    });
  });

  update("lobby-chat", st.messages, () => renderChat($("lobby-messages"), st.messages));

  const startBtn = $("start");
  startBtn.hidden = !isHost;
  startBtn.disabled = st.players.length < st.min;
  startBtn.textContent = st.players.length < st.min
    ? `Cần tối thiểu ${st.min} người`
    : `Bắt đầu (${st.players.length} người)`;
}

function relativeOpponents(st) {
  const meIdx = Math.max(0, st.players.findIndex(p => p.id === st.me.id));
  const others = [];
  for (let i = 1; i < st.players.length; i++) {
    others.push(st.players[(meIdx + i) % st.players.length]);
  }
  if (others.length === 1) return { top: others[0], left: null, right: null };
  if (others.length === 2) return { left: others[0], top: null, right: others[1] };
  return { left: others[0], top: others[1], right: others[2] };
}

function slotOfPlayer(st, playerId) {
  if (!playerId) return "me";
  if (playerId === st.me.id) return "me";
  const opps = relativeOpponents(st);
  if (opps.left?.id === playerId) return "left";
  if (opps.top?.id === playerId) return "top";
  if (opps.right?.id === playerId) return "right";
  return "me";
}

function renderOpponentSeat(el, slotName, p, st) {
  if (!el) return;
  if (!p) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const isTurn = st.phase === "turn" && st.turnId === p.id;
  const isPen = st.phase === "penalty" && st.penaltyTargetId === p.id;
  el.classList.toggle("is-turn", isTurn || isPen);
  el.classList.toggle("is-dead", !p.alive);

  update("opp-" + slotName, [
    p.id, p.name, p.char, p.alive, p.handCount, p.diceCount,
    p.shotsFired, p.poisonDrunk, p.safeThisRound, p.lastActionText, st.mode
  ], () => {
    const miniProp = !p.alive
      ? ""
      : st.mode === "deck"
        ? `<div class="seat-mini-cards">${Array.from({ length: Math.min(5, p.handCount) }, () => '<span class="mini-back-card"></span>').join("")}</div>`
        : `<div class="seat-mini-cup">${diceCupSvg({ size: 36 })}</div>`;

    const statsHtml = st.mode === "deck"
      ? `${chamberPipsHtml(p.shotsFired)}<span>${p.handCount} lá</span>`
      : `${poisonVialSvg(p.poisonDrunk >= 1, 18)}${poisonVialSvg(p.poisonDrunk >= 2, 18)}`;

    const bubble = p.safeThisRound
      ? `<div class="seat-bubble is-safe">AN TOÀN</div>`
      : (p.lastActionText ? `<div class="seat-bubble">${esc(p.lastActionText)}</div>` : "");

    el.innerHTML = `
      <div class="seat-portrait-wrap">
        ${characterPortraitHtml(p.char, { dead: !p.alive, variant: "seat" })}
        ${miniProp}
      </div>
      <div class="seat-plate">
        <div class="seat-name">${esc(p.name)}${!p.alive ? " · Đã loại" : ""}</div>
        <div class="seat-sub-stats">${statsHtml}</div>
      </div>
      ${bubble}
    `;
  });
}

function renderTableCenter(st) {
  update("table-center", [
    st.phase, st.round, st.mode, st.variant, st.tableCard,
    st.pileCount, st.lastPlay, st.currentBid, st.totalDice
  ], () => {
    const center = $("table-center");
    if (!center) return;

    if (st.phase === "deal") {
      center.innerHTML = st.mode === "deck"
        ? `<div class="table-stand">
            ${cardSvg(st.tableCard, { small: true })}
            <div class="table-stand-meta">
              <small>VÁN ${st.round} · CHIA BÀI</small>
              <strong>Bàn ${esc(RANK_TEXT[st.tableCard] ?? st.tableCard)}</strong>
              <span>Chia 5 lá cho mỗi tay chơi...</span>
            </div>
          </div>`
        : `<div class="dice-table-plaque">
            ${diceCupSvg({ size: 48 })}
            <div class="table-stand-meta">
              <small>VÁN ${st.round} · LẮC XÚC XẮC</small>
              <strong>5 viên dưới cốc</strong>
            </div>
          </div>`;
      return;
    }

    if (st.mode === "deck") {
      const count = Math.min(7, Math.max(0, st.pileCount ?? 0));
      const pileCards = Array.from({ length: count }, (_, idx) => {
        const rot = ((idx * 37) % 44) - 22;
        const tx = ((idx * 13) % 14) - 7;
        const ty = ((idx * 9) % 10) - 5;
        return `<div class="pile-card-item" style="--r:${rot}deg;--tx:${tx}px;--ty:${ty}px;">${cardSvg("A", { faceDown: true, small: true })}</div>`;
      }).join("");
      const lastInfo = st.lastPlay
        ? `${esc(st.lastPlay.name)} vừa úp ${st.lastPlay.count} lá`
        : "Chưa có ai úp bài";
      center.innerHTML = `
        <div class="table-stand">
          ${cardSvg(st.tableCard, { small: true })}
          <div class="table-stand-meta">
            <small>BÀI BÀN HIỆN TẠI</small>
            <strong>${esc(RANK_TEXT[st.tableCard] ?? st.tableCard)}</strong>
            <span>${lastInfo}</span>
          </div>
        </div>
        <div class="table-pile-3d">
          ${pileCards}
          <span class="pile-count-tag">${st.pileCount ?? 0} lá úp</span>
        </div>
      `;
    } else {
      const bid = st.currentBid;
      const wildHint = st.variant === "traditional" ? " · Mặt 1 là Wildcard" : "";
      center.innerHTML = bid
        ? `<div class="dice-table-plaque">
            ${diceCupSvg({ size: 46 })}
            <div class="table-stand-meta">
              <small>CƯỢC HIỆN TẠI · ${esc(bid.name)}</small>
              <div class="dice-bid-val">
                <span>${bid.qty} ×</span>
                ${dieSvg(bid.face, { size: 38, match: true })}
              </div>
              <span>Tổng ${st.totalDice} xúc xắc trên bàn${wildHint}</span>
            </div>
          </div>`
        : `<div class="dice-table-plaque">
            ${diceCupSvg({ size: 46 })}
            <div class="table-stand-meta">
              <small>BÁT XÚC XẮC KÍN</small>
              <strong>${st.totalDice} xúc xắc trên bàn</strong>
              <span>Chờ người mở cược đầu tiên${wildHint}</span>
            </div>
          </div>`;
    }
  });
}

function renderShowdown(st) {
  const box = $("showdown-overlay");
  if (!box) return;
  if (st.phase !== "reveal" || !st.showdown) {
    lastShowdownKey = "";
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  const sd = st.showdown;
  const sdKey = `${st.round}:${sd.kind}:${sd.outcome}:${sd.challengerId}`;
  if (sdKey === lastShowdownKey) return;
  lastShowdownKey = sdKey;
  box.hidden = false;

  if (sd.kind === "deck") {
    let verdictClass = "is-lie";
    let verdictText = `${esc(sd.accusedName)} ĐÃ NÓI DỐI!`;
    if (sd.outcome === "truth") {
      verdictClass = "is-truth";
      verdictText = `${esc(sd.accusedName)} ĐÁNH THẬT! ${esc(sd.challengerName)} bị phạt!`;
    } else if (sd.outcome === "devil") {
      verdictClass = "is-devil";
      verdictText = `LÁ ÁC QUỶ! CẢ BÀN PHẢI BÓP CÒ!`;
    }
    box.innerHTML = `
      <div class="showdown-card">
        <h3 class="verdict-title ${verdictClass}">${verdictText}</h3>
        <div class="reveal-cards-row">
          ${(sd.cards ?? []).map((c, idx) => flippableCardHtml(c.rank, { index: idx })).join("")}
        </div>
        <div class="my-status-sub">${esc(sd.challengerName)} lật bài của ${esc(sd.accusedName)} (Bàn ${esc(sd.tableCard)})</div>
      </div>
    `;
    requestAnimationFrame(() => {
      box.querySelectorAll(".flip-card").forEach((el, idx) => {
        el.classList.add("is-flipped");
        setTimeout(() => sfx.flipCard(), idx * 360 + 120);
      });
    });
  } else {
    const wildOnes = sd.wildOnes;
    const bidFace = sd.bid?.face;
    let verdictClass = "is-lie";
    let verdictText = `NÓI DỐI! Chỉ có ${sd.actualCount}/${sd.bid?.qty} viên!`;
    if (sd.outcome === "truth") {
      verdictClass = "is-truth";
      verdictText = `BẮT HỤT! Có tới ${sd.actualCount}/${sd.bid?.qty} viên!`;
    } else if (sd.outcome === "spot_hit") {
      verdictClass = "is-truth";
      verdictText = `CHÍNH XÁC TUYỆT ĐỐI (${sd.actualCount} viên)! Cả bàn uống độc!`;
    } else if (sd.outcome === "spot_miss") {
      verdictClass = "is-lie";
      verdictText = `ĐOÁN TRẬT! Thực tế có ${sd.actualCount} viên (cược ${sd.bid?.qty})!`;
    }
    box.innerHTML = `
      <div class="showdown-card">
        <h3 class="verdict-title ${verdictClass}">${verdictText}</h3>
        <div class="reveal-dice-grid">
          ${(sd.playersDice ?? []).map(pd => `
            <div class="reveal-dice-player">
              <strong>${esc(pd.name)} (${pd.matchCount})</strong>
              <div class="reveal-dice-list">
                ${(pd.dice ?? []).map(d => dieSvg(d, {
                  size: 32,
                  match: d === bidFace,
                  wild: wildOnes && d === 1
                })).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
}

function triggerBangImpact() {
  const flashEl = $("muzzle-flash-screen");
  if (flashEl) {
    flashEl.classList.remove("is-flash");
    void flashEl.offsetWidth;
    flashEl.classList.add("is-flash");
  }
  sfx.revolverBang();
  fx.burstMuzzleFlash(true);
  fx.setCamera("penalty-bang");
  const shell = $("stage-view");
  if (shell) {
    shell.classList.remove("is-shaking");
    void shell.offsetWidth;
    shell.classList.add("is-shaking");
  }
}

function renderPenalty(st) {
  const box = $("penalty-overlay");
  if (!box) return;
  if (st.phase !== "penalty" || !st.penaltyTargetId) {
    clearPenaltyFx();
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  update("penalty", [st.round, st.penaltyTargetId, st.penaltyStage, st.penaltyResult, st.me.canPenaltyAct], () => {
    clearPenaltyFx();
    const target = st.players.find(p => p.id === st.penaltyTargetId);
    const res = st.penaltyResult;

    if (st.mode === "dice") {
      if (st.penaltyStage === "aim") {
        box.innerHTML = `
          <div class="penalty-card">
            <h3 class="verdict-title">${esc(target?.name)} phải uống 1 bình thuốc độc!</h3>
            <div class="penalty-visual-row">
              ${characterPortraitHtml(target?.char ?? "dog", { variant: "spotlight" })}
              <div style="display:flex;gap:10px;">
                ${poisonVialSvg((target?.poisonDrunk ?? 0) >= 1, 52)}
                ${poisonVialSvg((target?.poisonDrunk ?? 0) >= 2, 52)}
              </div>
            </div>
            ${st.me.canPenaltyAct ? `<button id="penalty-act-btn" type="button" class="btn-bar btn-emerald btn-trigger-pulse">UỐNG THUỐC ĐỘC!</button>` : ""}
          </div>
        `;
        return;
      }

      // Dice shot suspense -> impact
      box.innerHTML = `
        <div class="penalty-card is-suspense">
          <h3 class="verdict-title">${esc(target?.name)} đang uống thuốc độc...</h3>
          <div class="penalty-visual-row">
            ${characterPortraitHtml(target?.char ?? "dog", { variant: "spotlight" })}
            <div style="display:flex;gap:10px;">
              ${poisonVialSvg(true, 52)}
              ${poisonVialSvg((res?.poisonDrunk ?? 0) >= 2, 52)}
            </div>
          </div>
        </div>
      `;
      sfx.drinkPoison();
      penaltyTimers.push(setTimeout(() => {
        fx.burstPoisonMist();
        const card = box.querySelector(".penalty-card");
        const title = box.querySelector(".verdict-title");
        if (!card || !title) return;
        card.classList.remove("is-suspense");
        if (res?.kind === "fatal") {
          card.classList.add("is-bang");
          title.className = "verdict-title is-lie";
          title.textContent = `${res.name} uống bình độc thứ 2 và gục ngã!`;
          card.querySelector(".char-portrait")?.classList.add("is-dead", "is-shot-jolt");
          stage3d.triggerPenaltyImpact(slotOfPlayer(st, st.penaltyTargetId), "fatal");
        } else {
          card.classList.add("is-blank");
          title.className = "verdict-title is-truth";
          title.textContent = `${res?.name ?? target?.name} đã uống bình độc thứ 1/2!`;
          stage3d.triggerPenaltyImpact(slotOfPlayer(st, st.penaltyTargetId), "survive");
        }
      }, 650));
      return;
    }

    // Liar's Deck Russian Roulette
    const currentShots = target?.shotsFired ?? 0;
    if (st.penaltyStage === "aim") {
      const tremblePx = (0.7 + currentShots * 0.45).toFixed(2) + "px";
      const odds = deathOddsText(currentShots);
      box.innerHTML = `
        <div class="penalty-card is-suspense">
          <span class="odds-pill">PHÁT THỨ ${currentShots + 1}/6 · ${esc(odds)}</span>
          <h3 class="verdict-title">${esc(target?.name)} giương súng kê thái dương...</h3>
          <div class="penalty-visual-row">
            <div class="gun-tremble" style="--tremble:${tremblePx};">
              ${characterPortraitHtml(target?.char ?? "dog", { variant: "spotlight" })}
            </div>
            ${revolverStageSvg(currentShots, { stage: "aim" })}
          </div>
          ${st.me.canPenaltyAct ? `<button id="penalty-act-btn" type="button" class="btn-bar btn-crimson btn-trigger-pulse">BÓP CÒ NGAY!</button>` : ""}
        </div>
      `;
      sfx.heartbeat();
      heartbeatInterval = setInterval(() => sfx.heartbeat(), currentShots >= 4 ? 620 : 850);
      return;
    }

    // Stage "shot": Beat 1 (0..1350ms) Suspense spin + hammer cock + silence -> Beat 2 (1350ms) BANG or TÁCH!
    const prevShots = Math.max(0, (res?.shotsFired ?? 1) - 1);
    const odds = deathOddsText(prevShots);
    box.innerHTML = `
      <div class="penalty-card is-suspense">
        <span class="odds-pill">PHÁT THỨ ${prevShots + 1}/6 · ${esc(odds)}</span>
        <h3 class="verdict-title">${esc(target?.name)} đang kéo cò...</h3>
        <div class="penalty-visual-row">
          <div class="gun-tremble" style="--tremble:2.1px;">
            ${characterPortraitHtml(target?.char ?? "dog", { variant: "spotlight" })}
          </div>
          <div id="penalty-gun-wrap">
            ${revolverStageSvg(prevShots, { stage: "shot", suspense: true })}
          </div>
        </div>
      </div>
    `;
    sfx.cylinderSpin();
    penaltyTimers.push(setTimeout(() => sfx.hammerCock(), 600));
    penaltyTimers.push(setTimeout(() => sfx.heartbeat(), 920));

    penaltyTimers.push(setTimeout(() => {
      const card = box.querySelector(".penalty-card");
      const title = box.querySelector(".verdict-title");
      const gunWrap = box.querySelector("#penalty-gun-wrap");
      const portrait = box.querySelector(".char-portrait");
      const trembleWrap = box.querySelector(".gun-tremble");
      if (!card || !title || !gunWrap) return;

      card.classList.remove("is-suspense");
      trembleWrap?.classList.remove("gun-tremble");
      gunWrap.innerHTML = revolverStageSvg(res?.shotsFired ?? prevShots + 1, { stage: "shot", result: res, suspense: false });

      if (res?.kind === "bang") {
        triggerBangImpact();
        stage3d.triggerPenaltyImpact(slotOfPlayer(st, st.penaltyTargetId), "bang");
        card.classList.add("is-bang");
        title.className = "verdict-title is-lie";
        title.textContent = `ĐOÀNG! ${res.name} trúng đạn thật và bị loại!`;
        portrait?.classList.add("is-dead", "is-shot-jolt");
      } else {
        sfx.revolverClick();
        fx.burstMuzzleFlash(false);
        stage3d.triggerPenaltyImpact(slotOfPlayer(st, st.penaltyTargetId), "blank");
        card.classList.add("is-blank");
        title.className = "verdict-title is-truth";
        title.textContent = `TÁCH! ${res?.name ?? target?.name} thoát chết (${res?.shotsFired ?? prevShots + 1}/6)!`;
        penaltyTimers.push(setTimeout(() => sfx.reliefExhale(), 320));
      }
    }, 1350));
  });
}

function isBidValid(qty, face, cur, totalDice) {
  if (qty < 1 || qty > totalDice || face < 1 || face > 6) return false;
  if (!cur) return true;
  return qty > cur.qty || (qty === cur.qty && face > cur.face);
}

function normalizeBidSelection(st) {
  const total = Math.max(1, st.totalDice || 10);
  const cur = st.currentBid;
  if (!cur) {
    bidQty = Math.max(1, Math.min(total, bidQty));
    return;
  }
  if (!isBidValid(bidQty, bidFace, cur, total)) {
    if (cur.face < 6) {
      bidQty = cur.qty;
      bidFace = cur.face + 1;
    } else if (cur.qty < total) {
      bidQty = cur.qty + 1;
      bidFace = 1;
    } else {
      bidQty = cur.qty;
      bidFace = cur.face;
    }
  }
}

function renderMyDock(st) {
  const dock = $("my-dock");
  if (!dock) return;
  const mePlayer = st.players.find(p => p.id === st.me.id);
  const isMyTurn = st.me.canAct;

  const subText = !st.me.alive
    ? "Bạn đã bị loại — đang theo dõi bàn đấu"
    : st.me.safeThisRound
      ? "Bạn đã hết bài · AN TOÀN vòng này"
      : isMyTurn
        ? (st.forcedLiar ? "Bắt buộc hô NÓI DỐI!" : "TỚI LƯỢT BẠN!")
        : "Chờ đối thủ hành động...";

  const healthHtml = st.mode === "deck"
    ? `${chamberPipsHtml(st.me.shotsFired)}<span>${st.me.shotsFired}/6</span>`
    : `${poisonVialSvg(st.me.poisonDrunk >= 1, 18)}${poisonVialSvg(st.me.poisonDrunk >= 2, 18)}<span>Độc ${st.me.poisonDrunk}/2</span>`;

  const stripHtml = `
    <div class="fp-me-strip${isMyTurn ? " is-turn" : ""}">
      <strong>${esc(mePlayer?.name ?? session?.name ?? "Bạn")}</strong>
      <span>·</span>
      <span>${esc(subText)}</span>
      <span>·</span>
      ${healthHtml}
    </div>
  `;

  if (!st.me.alive) {
    dock.innerHTML = stripHtml;
    return;
  }

  if (st.mode === "deck") {
    const handIds = new Set(st.me.hand.map(c => c.id));
    for (const id of [...selectedCardIds]) {
      if (!handIds.has(id)) selectedCardIds.delete(id);
    }
    const selectedCards = st.me.hand.filter(c => selectedCardIds.has(c.id));
    const hasDevil = selectedCards.some(c => c.rank === "DEVIL");
    const devilInvalid = hasDevil && selectedCards.length > 1;
    const canPlay = isMyTurn && !st.forcedLiar && selectedCards.length >= 1 && selectedCards.length <= 3 && !devilInvalid;

    const totalCards = st.me.hand.length;
    const handHtml = totalCards
      ? st.me.hand.map((c, idx) => {
          const sel = selectedCardIds.has(c.id);
          const mid = (totalCards - 1) / 2;
          const delta = idx - mid;
          const rot = delta * 5.2;
          const offsetY = Math.abs(delta) * Math.abs(delta) * 2.4;
          return `<button type="button" class="fp-card-btn${sel ? " is-selected" : ""}"
            style="--fan-rot:${rot.toFixed(1)}deg;--fan-y:${offsetY.toFixed(1)}px;"
            data-card-id="${esc(c.id)}" ${!isMyTurn || st.forcedLiar ? "disabled" : ""}>
            ${cardSvg(c.rank)}
          </button>`;
        }).join("")
      : "";

    dock.innerHTML = `
      ${stripHtml}
      ${handHtml ? `<div class="fp-hand-fan">${handHtml}</div>` : ""}
      ${devilInvalid ? '<p class="warn-text">Lá Ác Quỷ (DEVIL) chỉ được đánh lẻ 1 mình!</p>' : ""}
      <div class="fp-action-bar">
        <button id="play-cards-btn" type="button" class="btn-bar btn-gold" ${!canPlay ? "disabled" : ""}>
          Úp ${selectedCards.length || 0} lá ${esc(RANK_TEXT[st.tableCard] ?? st.tableCard ?? "")}${selectedCards.length === 3 ? " (tối đa)" : ""}
        </button>
        <button id="call-liar-btn" type="button" class="btn-bar btn-crimson" ${!st.me.canChallenge ? "disabled" : ""}>
          NÓI DỐI! (LIAR)
        </button>
      </div>
    `;
  } else {
    normalizeBidSelection(st);
    const total = Math.max(1, st.totalDice || 10);
    const cur = st.currentBid;
    const wild = st.variant === "traditional";
    const bidValid = isMyTurn && !st.forcedLiar && isBidValid(bidQty, bidFace, cur, total);

    const diceHtml = st.me.dice.map(d => dieSvg(d, {
      size: 42,
      match: cur ? d === cur.face : false,
      wild: wild && d === 1 && (!cur || cur.face !== 1)
    })).join("");

    const facesHtml = [1, 2, 3, 4, 5, 6].map(f => {
      const ok = !cur || isBidValid(bidQty, f, cur, total);
      return `<button type="button" class="face-btn${bidFace === f ? " is-active" : ""}" data-face="${f}" ${!isMyTurn || !ok ? "disabled" : ""}>
        ${dieSvg(f, { size: 28 })}
      </button>`;
    }).join("");

    dock.innerHTML = `
      ${stripHtml}
      <div class="fp-dice-tray">${diceHtml}</div>
      <div class="bid-builder">
        <div class="qty-stepper">
          <button id="qty-dec" type="button" ${!isMyTurn || bidQty <= 1 ? "disabled" : ""}>-</button>
          <strong>${bidQty}×</strong>
          <button id="qty-inc" type="button" ${!isMyTurn || bidQty >= total ? "disabled" : ""}>+</button>
        </div>
        <div class="face-picker">${facesHtml}</div>
      </div>
      <div class="fp-action-bar">
        <button id="place-bid-btn" type="button" class="btn-bar btn-gold" ${!bidValid ? "disabled" : ""}>
          Cược ${bidQty} viên mặt ${bidFace}
        </button>
        <button id="call-liar-btn" type="button" class="btn-bar btn-crimson" ${!st.me.canChallenge ? "disabled" : ""}>
          NÓI DỐI! (LIAR)
        </button>
        ${st.variant === "traditional" ? `
          <button id="call-spot-btn" type="button" class="btn-bar btn-emerald" ${!st.me.canSpotOn ? "disabled" : ""}>
            CHÍNH XÁC!
          </button>` : ""}
      </div>
    `;
  }
}

function renderEndgame(st) {
  const modal = $("endgame-modal");
  if (!modal) return;
  if (st.phase !== "finished") {
    modal.hidden = true;
    return;
  }
  modal.hidden = false;
  const endKey = `${st.code}:${st.round}:${st.winnerId}`;
  if (endKey !== lastEndSoundKey) {
    lastEndSoundKey = endKey;
    if (st.me.won) sfx.victory();
  }

  $("endgame-banner").textContent = st.winnerId
    ? (st.me.won ? "BẠN LÀ NGƯỜI SỐNG SÓT CUỐI CÙNG!" : `${st.winner} THẮNG BÀN ĐẤU!`)
    : "VÁN ĐẤU HÒA!";
  $("endgame-subtitle").textContent = `${MODES[currentModeKey(st)]?.label ?? ""} · ${st.round} vòng đấu`;

  $("endgame-list").innerHTML = st.players.map(p => {
    const isWin = p.id === st.winnerId;
    const stats = p.stats ?? {};
    return `
      <div class="endgame-row${isWin ? " is-winner" : ""}">
        ${characterPortraitHtml(p.char, { dead: !p.alive, variant: "mini" })}
        <div class="endgame-row-info">
          <strong>${esc(p.name)}${isWin ? hudIconSvg("crown", 15) : ""}</strong>
          <span>Lượt chơi: ${stats.plays ?? 0} · Bắt láo: ${stats.liesCaught ?? 0} · Thoát phạt: ${stats.pullsSurvived ?? 0}</span>
        </div>
      </div>
    `;
  }).join("");

  $("endgame-lobby-btn").hidden = st.host !== st.me.id;
}

function driveFxAndAudio(st) {
  // Camera direction
  if (st.phase === "deal") {
    fx.setCamera("deal");
  } else if (st.phase === "turn") {
    const slot = slotOfPlayer(st, st.turnId);
    fx.setCamera("turn-" + slot);
  } else if (st.phase === "reveal") {
    fx.setCamera("reveal");
  } else if (st.phase === "penalty") {
    if (st.penaltyStage === "aim") fx.setCamera("penalty-aim");
  } else {
    fx.setCamera("idle");
  }

  // Phase change transitions
  const phaseKey = `${st.phase}:${st.round}`;
  if (phaseKey !== lastPhaseKey) {
    lastPhaseKey = phaseKey;
    if (st.phase === "deal") {
      selectedCardIds.clear();
      lastPileCount = 0;
      lastPlayKey = "";
      if (st.mode === "dice") {
        sfx.rollDice();
      } else {
        sfx.playCard();
        const opps = relativeOpponents(st);
        const slots = ["me"];
        if (opps.left) slots.unshift("left");
        if (opps.top) slots.unshift("top");
        if (opps.right) slots.unshift("right");
        fx.animateDeal(slots);
      }
    } else if (st.phase === "reveal" && st.showdown) {
      if (st.showdown.outcome === "devil") {
        sfx.devilCurse();
        fx.burstDevilFire();
        fx.triggerShoutStamp("LÁ ÁC QUỶ!", "devil");
      } else if (st.showdown.outcome === "spot_hit") {
        sfx.callLiar();
        fx.triggerShoutStamp("CHÍNH XÁC!", "truth");
      } else {
        sfx.callLiar();
        fx.triggerShoutStamp("NÓI DỐI!", "lie");
      }
    }
  }

  // Flying cards when someone plays onto pile
  if (st.mode === "deck" && st.phase === "turn" && st.lastPlay) {
    const playKey = `${st.round}:${st.pileCount}:${st.lastPlay.playerId}`;
    if (playKey !== lastPlayKey && (st.pileCount ?? 0) > lastPileCount) {
      lastPlayKey = playKey;
      lastPileCount = st.pileCount ?? 0;
      const actSlot = slotOfPlayer(st, st.lastPlay.playerId);
      fx.animateCardThrow(actSlot, st.lastPlay.count);
      stage3d.triggerSpeak(actSlot, 900);
      if (st.lastPlay.playerId !== st.me.id) sfx.playCard();
    }
  }
}

function renderStage(st) {
  $("lobby-view").hidden = true;
  $("stage-view").hidden = false;
  $("stage-view").classList.toggle("has-webgl-3d", stage3d.isWebGL);
  fx.set3dMode(stage3d.isWebGL);
  fx.start();
  stage3d.start();
  stage3d.syncState(st);
  if ($("eye-contact-pill")) $("eye-contact-pill").hidden = !stage3d.isWebGL;
  if ($("cam-reset-look")) $("cam-reset-look").hidden = !stage3d.isWebGL;
  $("stage-view").classList.toggle("mode-dice", st.mode === "dice");
  $("stage-view").classList.toggle("mode-deck", st.mode === "deck");

  $("hud-mode-pill").innerHTML = `${hudIconSvg(st.mode === "dice" ? "dice" : "cards", 14)}<span>${esc(MODES[currentModeKey(st)]?.label ?? "Liar's Bar")}</span>`;
  $("hud-round-pill").textContent = `Ván ${st.round}`;

  const banner = $("phase-banner");
  const activeActor = st.players.find(p => p.id === st.turnId);
  const penActor = st.players.find(p => p.id === st.penaltyTargetId);
  let bannerText = "Đang chuẩn bị...";
  if (st.phase === "deal") bannerText = st.mode === "deck" ? `Chia bài · Bàn ${st.tableCard}` : "Lắc xúc xắc mới...";
  else if (st.phase === "turn") bannerText = st.me.canAct ? (st.forcedLiar ? "Bắt buộc hô NÓI DỐI!" : "Tới lượt của bạn!") : `Lượt của ${activeActor?.name ?? "..."}`;
  else if (st.phase === "reveal") bannerText = "Mở kiểm chứng!";
  else if (st.phase === "penalty") bannerText = `${penActor?.name ?? "..."} chịu phạt!`;
  else if (st.phase === "finished") bannerText = `Kết thúc · ${st.winner ?? ""}`;

  banner.textContent = bannerText;
  banner.classList.toggle("is-my-turn", st.phase === "turn" && st.me.canAct);

  $("demo-step").hidden = !demo;
  $("close-room").hidden = !!demo || st.host !== st.me.id;
  $("stage-meta-line").textContent = demo ? "Chế độ Bot AI" : `Mã bàn: ${st.code}`;

  const opps = relativeOpponents(st);
  renderOpponentSeat($("seat-left"), "left", opps.left, st);
  renderOpponentSeat($("seat-top"), "top", opps.top, st);
  renderOpponentSeat($("seat-right"), "right", opps.right, st);

  renderTableCenter(st);
  renderShowdown(st);
  renderPenalty(st);

  update("my-dock", [
    st.phase, st.round, st.me.alive, st.me.safeThisRound, st.me.canAct,
    st.me.canChallenge, st.me.canSpotOn, st.me.shotsFired, st.me.poisonDrunk,
    st.forcedLiar, st.tableCard, st.currentBid, st.totalDice, st.me.hand, st.me.dice
  ], () => renderMyDock(st));

  update("stage-chat", st.messages, () => {
    renderChat($("messages"), st.messages);
    const count = (st.messages ?? []).length;
    if (count > lastMsgCount) {
      const newest = st.messages[count - 1];
      const msgOwner = st.players.find(p => p.name === newest?.name);
      if (msgOwner && msgOwner.id !== st.me.id) {
        stage3d.triggerSpeak(slotOfPlayer(st, msgOwner.id), 1200);
      }
      if ($("stage-chat-box")?.classList.contains("is-collapsed")) {
        $("chat-unread-dot").hidden = false;
      }
    }
    lastMsgCount = count;
  });

  update("events-log", st.events, () => {
    const logBox = $("events-log");
    logBox.innerHTML = (st.events ?? []).slice().reverse()
      .map(line => `<div class="event-line">${esc(line)}</div>`)
      .join("");
  });

  renderEndgame(st);
  driveFxAndAudio(st);
}

function draw(next) {
  state = next;
  receivedAt = Date.now();
  $("landing").hidden = true;
  $("room").hidden = false;

  if (next.phase === "lobby") {
    $("endgame-modal").hidden = true;
    renderLobby(next);
  } else {
    renderStage(next);
  }
  updateClock();
}

// ===== EVENT DELEGATION & CONTROLS =====
$("lobby-player-list")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-kick]");
  if (btn && confirm("Đuổi người chơi này khỏi bàn?")) {
    command("kick", { target: btn.dataset.kick });
  }
});

$("lobby-count-control")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-bots]");
  if (btn && demo) demo.setPlayerCount(Number(btn.dataset.bots));
});

$("lobby-char-grid")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-char]");
  if (btn && !btn.disabled) {
    command("vote", { round: 1, target: "char_" + btn.dataset.char });
  }
});

$("lobby-mode-list")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-cfg]");
  if (btn && !btn.disabled) {
    command("vote", { round: 1, target: btn.dataset.cfg });
  }
});

$("lobby-turn-chips")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-turn]");
  if (btn && !btn.disabled) {
    command("vote", { round: 1, target: "cfg_turn_" + btn.dataset.turn });
  }
});

$("lobby-copy-code")?.addEventListener("click", () => {
  if (state?.code) copyText(state.code, "Đã sao chép mã bàn " + state.code);
});
$("lobby-copy-link")?.addEventListener("click", () => {
  if (state?.code) copyText(inviteLink(state.code), "Đã sao chép link mời bạn bè!");
});
$("stage-copy-link")?.addEventListener("click", () => {
  $("stage-menu-popover").hidden = true;
  if (state?.code) copyText(inviteLink(state.code), "Đã sao chép link mời bạn bè!");
});

$("start")?.addEventListener("click", () => command("start"));
$("lobby-leave")?.addEventListener("click", () => command("leave"));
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
  const btn = e.target.closest("[data-taunt]");
  if (btn) command("chat", { text: btn.dataset.taunt });
});

$("toggle-chat-btn")?.addEventListener("click", () => {
  const panel = $("stage-chat-box");
  const collapsed = panel.classList.toggle("is-collapsed");
  if (!collapsed) $("chat-unread-dot").hidden = true;
});

$("my-dock")?.addEventListener("click", e => {
  if (!state) return;
  const cardBtn = e.target.closest("[data-card-id]");
  if (cardBtn && !cardBtn.disabled) {
    const id = cardBtn.dataset.cardId;
    if (selectedCardIds.has(id)) selectedCardIds.delete(id);
    else if (selectedCardIds.size < 3) selectedCardIds.add(id);
    renderMyDock(state);
    return;
  }
  const faceBtn = e.target.closest("[data-face]");
  if (faceBtn && !faceBtn.disabled) {
    bidFace = Number(faceBtn.dataset.face);
    renderMyDock(state);
    return;
  }
  if (e.target.id === "qty-dec") {
    bidQty = Math.max(1, bidQty - 1);
    renderMyDock(state);
    return;
  }
  if (e.target.id === "qty-inc") {
    bidQty = Math.min(Math.max(1, state.totalDice || 10), bidQty + 1);
    renderMyDock(state);
    return;
  }
  if (e.target.id === "play-cards-btn" && !e.target.disabled) {
    const ids = [...selectedCardIds];
    if (ids.length) {
      sfx.playCard();
      command("vote", { round: state.round, target: "play_" + ids.join("_") }).then(ok => {
        if (ok) selectedCardIds.clear();
      });
    }
    return;
  }
  if (e.target.id === "place-bid-btn" && !e.target.disabled) {
    sfx.playCard();
    command("vote", { round: state.round, target: `bid_${bidQty}_${bidFace}` });
    return;
  }
  if (e.target.id === "call-liar-btn" && !e.target.disabled) {
    sfx.callLiar();
    command("vote", { round: state.round, target: "liar" });
    return;
  }
  if (e.target.id === "call-spot-btn" && !e.target.disabled) {
    sfx.callLiar();
    command("vote", { round: state.round, target: "spot" });
  }
});

$("my-dock")?.addEventListener("pointerover", e => {
  if (e.target.closest("#call-liar-btn:not(:disabled)")) stage3d.setLiarHover(true);
});
$("my-dock")?.addEventListener("pointerout", e => {
  if (e.target.closest("#call-liar-btn")) stage3d.setLiarHover(false);
});

for (const slot of ["left", "top", "right"]) {
  $("seat-" + slot)?.addEventListener("pointerdown", e => {
    e.stopPropagation();
    stage3d.toggleStare(slot);
  });
}
$("cam-reset-look")?.addEventListener("click", () => stage3d.resetLook());

$("penalty-overlay")?.addEventListener("click", e => {
  if (e.target.id === "penalty-act-btn" && state) {
    const act = state.mode === "deck" ? "pull" : "drink";
    command("vote", { round: state.round, target: act });
  }
});

$("stage-menu-btn")?.addEventListener("click", () => {
  $("stage-menu-popover").hidden = !$("stage-menu-popover").hidden;
});
document.addEventListener("click", e => {
  const pop = $("stage-menu-popover");
  if (pop && !pop.hidden && !e.target.closest(".hud-right")) pop.hidden = true;
});

$("demo-step")?.addEventListener("click", () => {
  $("stage-menu-popover").hidden = true;
  if (demo) demo.step();
});
$("leave")?.addEventListener("click", () => {
  if (!session?.owner && state && !["lobby", "finished"].includes(state.phase) && !confirm("Rời bàn đang chơi?")) return;
  command("leave");
});
$("close-room")?.addEventListener("click", () => {
  if (session?.owner && confirm("Đóng phòng cho tất cả tay chơi?")) command("close");
});

$("open-rules")?.addEventListener("click", () => { $("rules-modal").hidden = false; });
$("close-rules")?.addEventListener("click", () => { $("rules-modal").hidden = true; });
$("rules-modal")?.addEventListener("click", e => {
  if (e.target === $("rules-modal")) $("rules-modal").hidden = true;
});

$("play-demo")?.addEventListener("click", startDemo);

$("entry")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const code = $("code").value.trim().toUpperCase();
  const name = $("name").value.trim();
  const mode = event.submitter?.value ?? "join";
  const password = $("password").value;
  const notice = $("entry-error");

  if (mode === "join" && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    notice.textContent = "Nhập mã phòng gồm 6 ký tự hợp lệ.";
    notice.hidden = false;
    $("code").focus();
    return;
  }
  notice.textContent = "Đang kết nối…";
  notice.hidden = false;
  try {
    let options;
    if (mode === "create") {
      const cfg = MODES[$("create-mode")?.value] ?? MODES.deck_classic;
      options = {
        mode: cfg.mode,
        variant: cfg.variant,
        turnSeconds: Number($("create-turn")?.value || 30)
      };
    }
    await openRoom(mode, code, name, password, options);
    notice.hidden = true;
  } catch (err) {
    if (err.redirectGame === "feign" && err.code) {
      location.href = "./index.html?room=" + encodeURIComponent(err.code);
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

setInterval(updateClock, 350);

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
  $("entry-error").textContent = "Đang kết nối lại với bàn…";
  $("entry-error").hidden = false;
  openRoom("resume", session.code, session.name).then(() => {
    $("entry-error").hidden = true;
  }).catch(err => {
    if (err.redirectGame === "feign" && err.code) {
      keepSession(null);
      location.href = "./index.html?room=" + encodeURIComponent(err.code);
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

window.__liarsDebug = {
  step: () => demo?.step(),
  getState: () => state,
  toggleStare: slot => stage3d.toggleStare(slot),
  resetLook: () => stage3d.resetLook()
};
