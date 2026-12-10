import { AVATARS, COLOR_META, TARGET_SCORES } from "./uno-game.mjs?v=uno-1";
import { createUnoDemo } from "./uno-demo.mjs?v=uno-1";
import { unoCardSvg, unoCardBackSvg, directionRingSvg, miniHandFanHtml, avatarSvg, hudIconSvg, seatChairSvg } from "./uno-art.js?v=uno-5";
import { createUnoFx } from "./uno-fx.js?v=uno-5";
import { sfx } from "./uno-sfx.js?v=uno-1";
import { connect, prepare, isAdminLink, sendAdminLink } from "./firebase-room.js?v=uno-1";

const $ = id => document.getElementById(id);
const params = new URL(location.href).searchParams;
const storeKey = "uno-intl-session-v1";
const home = new URL("./uno.html", location.href);

const TARGET_LABELS = {
  500: "Chuẩn Quốc Tế · 500 điểm",
  200: "Đấu nhanh · 200 điểm",
  0: "1 ván duy nhất"
};

const TARGET_DESCRIPTIONS = {
  500: "Chơi nhiều ván, ai đạt 500 điểm trước thắng chung cuộc",
  200: "Chơi nhiều ván, ai đạt 200 điểm trước thắng chung cuộc",
  0: "Ai hết bài trước thắng luôn trận đấu"
};

const COLOR_ORDER = { R: 0, Y: 1, G: 2, B: 3, W: 4 };
const VALUE_ORDER = {
  "0": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  skip: 10, reverse: 11, draw2: 12, wild: 13, wild4: 14
};

let session = readSession();
let state = null;
let stopListening = null;
let client = null;
let demo = null;
let busy = false;
let generation = 0;
let receivedAt = 0;
let lastRender = {};
let pendingWildCardId = null;
let armedUno = false;
let lastTurnKey = "";
let lastFxSeq = 0;
let lastMsgCount = 0;
let pendingAdminLink = "";

const fx = createUnoFx({
  canvasEl: $("uno-fx-canvas"),
  roomCanvasEl: $("uno-room-canvas"),
  feltEl: $("table-felt-3d"),
  stageEl: $("stage-view"),
  viewportEl: $("scene-viewport"),
  flightLayerEl: $("fx-flight-layer"),
  calloutEl: $("uno-callout"),
  discardEl: $("discard-stack"),
  drawEl: $("draw-pile-btn"),
  dockEl: $("my-dock"),
  arenaEl: $("center-piles-3d")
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

if ($("open-rules")) $("open-rules").innerHTML = hudIconSvg("help", 18);
if ($("stage-menu-btn")) $("stage-menu-btn").innerHTML = hudIconSvg("gear", 18);
if ($("chat-toggle-icon")) $("chat-toggle-icon").innerHTML = hudIconSvg("chat", 15);
if ($("cam-left")) $("cam-left").innerHTML = hudIconSvg("look-left", 17);
if ($("cam-reset")) $("cam-reset").innerHTML = hudIconSvg("look-center", 16);
if ($("cam-right")) $("cam-right").innerHTML = hudIconSvg("look-right", 17);
if ($("cam-follow")) $("cam-follow").innerHTML = hudIconSvg("eye", 16);
if (document.querySelector(".draw-stack-card")) {
  document.querySelector(".draw-stack-card").innerHTML = unoCardBackSvg();
}

function fitWorld3D() {
  const vp = $("scene-viewport");
  if (!vp) return;
  const availW = window.innerWidth || 1280;
  const availH = window.innerHeight || 760;
  const scale = availW <= 640
    ? Math.max(0.56, Math.min(0.72, Math.min(availW / 560, availH / 780)))
    : Math.max(0.70, Math.min(1.06, Math.min(availW / 1180, availH / 760)));
  vp.style.setProperty("--world-scale", scale.toFixed(4));
  fx.setWorldScale(scale);
}
fitWorld3D();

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
  if (demo) {
    demo.stop();
    demo = null;
    session = readSession();
  } else {
    keepSession(null);
  }
  state = null;
  lastRender = {};
  pendingWildCardId = null;
  armedUno = false;
  lastTurnKey = "";
  lastFxSeq = 0;
  lastMsgCount = 0;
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
    const identity = await client.enter(mode, code, name, password, options, undefined, { game: "uno" });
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
  const targetScore = Number($("demo-target")?.value ?? 500);
  const count = Number($("demo-count")?.value || 4);
  const playerName = $("name")?.value.trim() || "Bạn";

  generation++;
  stopListening?.();
  stopListening = null;
  state = null;
  lastRender = {};
  lastFxSeq = 0;
  lastMsgCount = 0;
  session = { code: "DEMO", owner: true, game: "uno", name: playerName };
  demo = createUnoDemo(next => draw(next), {
    targetScore,
    playerCount: count,
    playerName
  });
  demo.render();
}

function sortHand(hand) {
  return [...(hand ?? [])].sort((a, b) => {
    const ca = COLOR_ORDER[a.color] ?? 9;
    const cb = COLOR_ORDER[b.color] ?? 9;
    if (ca !== cb) return ca - cb;
    return (VALUE_ORDER[a.value] ?? 99) - (VALUE_ORDER[b.value] ?? 99);
  });
}

function playerNameById(next, id) {
  return next.players.find(p => p.id === id)?.name ?? "";
}

function triggerSfxFromEvent(next) {
  const ev = next.lastEventType;
  if (!ev || ev.seq <= lastFxSeq) return;
  lastFxSeq = ev.seq;

  const actor = ev.actorId === next.me.id ? null : ev.actorId;
  const target = ev.targetId === next.me.id ? null : ev.targetId;
  const actorName = playerNameById(next, ev.actorId);
  const targetName = playerNameById(next, ev.targetId);
  const colorName = COLOR_META[ev.color]?.name ?? "";

  switch (ev.kind) {
    case "deal":
      sfx.deal();
      fx.animateDeal(next.players.filter(p => !p.left).map(p => (p.id === next.me.id ? null : p.id)));
      break;
    case "play":
      sfx.playCard();
      fx.animateCardPlay(actor, ev.card);
      break;
    case "draw":
      sfx.drawCard();
      fx.animateCardDraw(target ?? actor, ev.count ?? 1);
      break;
    case "skip":
      sfx.skip();
      if (ev.card) fx.animateCardPlay(actor, ev.card);
      fx.pulseSeat(ev.targetId, "skip");
      fx.triggerCallout("CẤM LƯỢT!", targetName ? `${targetName} mất lượt` : "", "skip");
      break;
    case "reverse":
      sfx.reverse();
      if (ev.card) fx.animateCardPlay(actor, ev.card);
      fx.flashReverse(next.direction, ev.color);
      fx.triggerCallout("ĐỔI CHIỀU!", next.direction === -1 ? "Ngược chiều kim đồng hồ" : "Thuận chiều kim đồng hồ", "reverse");
      break;
    case "draw2":
      sfx.drawPenalty();
      if (ev.card) fx.animateCardPlay(actor, ev.card);
      fx.animateCardDraw(target, ev.count ?? 2);
      fx.shakeStage("light");
      fx.pulseSeat(ev.targetId, "penalty");
      fx.triggerCallout("+2 LÁ!", targetName ? `${targetName} rút 2 lá` : "", "draw");
      break;
    case "draw4":
      sfx.drawPenalty();
      fx.animateCardDraw(target, ev.count ?? 4);
      fx.shakeStage("heavy");
      fx.pulseSeat(ev.targetId, "penalty");
      fx.triggerCallout("+4 LÁ!", targetName ? `${targetName} rút 4 lá` : "", "draw");
      break;
    case "wild":
      sfx.wild();
      if (ev.card) fx.animateCardPlay(actor, ev.card);
      fx.burstWild(ev.color);
      fx.triggerCallout("ĐỔI MÀU!", colorName ? `Chuyển sang ${colorName}` : "", "wild");
      break;
    case "uno":
      sfx.unoShout();
      if (ev.card) fx.animateCardPlay(actor, ev.card);
      fx.burstUno(actor);
      fx.pulseSeat(ev.actorId, "uno");
      fx.triggerCallout("UNO!", actorName ? `${actorName} còn 1 lá!` : "", "uno");
      break;
    case "catch_uno":
      sfx.catchPenalty();
      fx.animateCardDraw(target, ev.count ?? 2);
      fx.shakeStage("heavy");
      fx.pulseSeat(ev.targetId, "penalty");
      fx.triggerCallout("BẮT UNO! +2", targetName ? `${targetName} quên hô UNO` : "", "catch");
      break;
    case "challenge_start":
      sfx.challengeStart();
      if (ev.card) fx.animateCardPlay(actor, ev.card);
      fx.burstWild(ev.color);
      fx.shakeStage("light");
      fx.triggerCallout("ĐỔI MÀU +4!", targetName ? `${targetName} có thể Thách đấu` : "", "wild");
      break;
    case "challenge_guilty":
      sfx.challengeGuilty();
      fx.animateCardDraw(target, ev.count ?? 4);
      fx.pulseSeat(ev.targetId, "penalty");
      fx.burstVictory(0.45);
      fx.triggerCallout("BẮT LÁO +4!", targetName ? `${targetName} bị phạt 4 lá` : "", "guilty");
      break;
    case "challenge_innocent":
      sfx.challengeInnocent();
      fx.animateCardDraw(target, ev.count ?? 6);
      fx.shakeStage("heavy");
      fx.pulseSeat(ev.targetId, "penalty");
      fx.triggerCallout("THÁCH THUA +6!", targetName ? `${targetName} phải rút 6 lá` : "", "innocent");
      break;
    case "round_win":
      sfx.roundWin();
      fx.burstVictory(0.85);
      break;
    case "victory":
      sfx.victory();
      fx.burstVictory(1.1);
      break;
  }
}

function updateClock() {
  if (!state) return;
  const clockEl = $("clock");
  const fuseEl = $("turn-fuse-bar");
  if (!state.deadline) {
    if (clockEl) clockEl.textContent = "--";
    if (fuseEl) fuseEl.style.width = "0%";
    return;
  }
  const now = state.now + (Date.now() - receivedAt);
  const leftMs = Math.max(0, state.deadline - now);
  const secs = Math.ceil(leftMs / 1000);
  if (clockEl) clockEl.textContent = `${secs}s`;
  if (fuseEl && state.phaseStartedAt) {
    const total = Math.max(1000, state.deadline - state.phaseStartedAt);
    const pct = Math.max(0, Math.min(100, (leftMs / total) * 100));
    fuseEl.style.width = `${pct.toFixed(1)}%`;
    fuseEl.style.backgroundColor = pct < 26 ? "#ef4444" : pct < 55 ? "#f59e0b" : "#4ade80";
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
        ${avatarSvg(pl.avatar, 34)}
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
          ${avatarSvg(av.id, 30)}
          <span>${esc(av.name)}</span>
        </button>
      `;
    }).join("");
  });

  update("lobbyConfig", { targetScore: next.targetScore, turnSeconds: next.turnSeconds, isHost }, () => {
    $("lobby-target-list").innerHTML = TARGET_SCORES.map(score => `
      <button type="button" class="target-option${next.targetScore === score ? " is-active" : ""}" data-target="${score}" ${isHost ? "" : "disabled"}>
        <strong>${esc(TARGET_LABELS[score])}</strong>
        <span>${esc(TARGET_DESCRIPTIONS[score])}</span>
      </button>
    `).join("");
    $("lobby-turn-chips").querySelectorAll("[data-turn]").forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.turn) === next.turnSeconds);
      btn.disabled = !isHost;
    });
  });

  const canStart = isHost && next.players.length >= next.min;
  $("start").hidden = !isHost;
  $("start").disabled = !canStart;
  $("start").textContent = next.players.length < next.min ? `Cần tối thiểu ${next.min} người` : "Bắt đầu";

  update("lobbyMessages", next.messages, () => {
    const box = $("lobby-messages");
    box.innerHTML = (next.messages ?? []).map(m => `
      <div class="chat-line"><strong>${esc(m.name)}:</strong> ${esc(m.text)}</div>
    `).join("");
    box.scrollTop = box.scrollHeight;
  });
}

function renderSeats3D(next) {
  const activePlayers = next.players.filter(p => !p.left);
  const myIdx = activePlayers.findIndex(p => p.id === next.me.id);
  const opponents = myIdx === -1
    ? activePlayers
    : activePlayers.slice(myIdx + 1).concat(activePlayers.slice(0, myIdx)).filter(p => p.id !== next.me.id);

  const count = opponents.length;
  const maxArc = count <= 3 ? 56 : count <= 5 ? 68 : 78;
  const radiusX = count >= 6 ? 450 : 395;
  const radiusZ = 310;
  const zCenter = 35;
  const activeActorId = next.phase === "challenge" ? next.challenge?.victimId : next.turnId;
  let activeAngle = 0;
  const activeIsMe = activeActorId === next.me.id;

  const html = opponents.map((pl, idx) => {
    const angleDeg = count <= 1 ? 0 : (-maxArc + (idx / (count - 1)) * (2 * maxArc));
    const rad = (angleDeg * Math.PI) / 180;
    const sx = (Math.sin(rad) * radiusX).toFixed(1);
    const sz = (zCenter - Math.cos(rad) * radiusZ).toFixed(1);
    const sy = (-172 + (1 - Math.cos(rad)) * 66).toFixed(1);
    const faceRot = (-angleDeg * 0.65).toFixed(1);
    const isTurn = activeActorId === pl.id;
    if (isTurn) activeAngle = angleDeg;

    const showCatch = pl.unoVulnerable && pl.handCount === 1 && ["turn", "challenge"].includes(next.phase);
    const showUnoBadge = pl.unoSafe && pl.handCount === 1;
    const zOrder = Math.round(50 + Math.sin(Math.abs(rad)) * 30);

    return `
      <div class="seat-fp-anchor${isTurn ? " is-turn" : ""}${pl.left ? " is-left" : ""}" style="--sx:${sx}px;--sy:${sy}px;--sz:${sz}px;--face-rot:${faceRot}deg;z-index:${zOrder}" data-seat-id="${esc(pl.id)}" data-angle="${angleDeg.toFixed(1)}">
        <div class="seat-fp-card-wrap">
          <div class="seat-chair-back" aria-hidden="true">${seatChairSvg()}</div>
          <div class="seat-turn-halo" aria-hidden="true"></div>
          ${miniHandFanHtml(pl.handCount)}
          <div class="seat-card">
            ${avatarSvg(pl.avatar, 40)}
            <div class="seat-info">
              <span class="seat-name">${esc(pl.name)}</span>
              <div class="seat-meta">
                <span class="seat-cards-badge">${pl.handCount} lá</span>
                <span class="seat-score">${pl.score}đ</span>
              </div>
              ${pl.lastActionText ? `<span class="seat-action-tag">${esc(pl.lastActionText)}</span>` : ""}
            </div>
            ${showUnoBadge ? `<span class="seat-uno-badge">UNO!</span>` : ""}
            ${showCatch ? `<button type="button" class="catch-uno-btn" data-catch="${esc(pl.id)}">BẮT UNO! (+2)</button>` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("");

  return { html, activeAngle, activeIsMe };
}

function phaseText(next) {
  const turnPl = next.players.find(p => p.id === next.turnId);
  switch (next.phase) {
    case "deal": return `Chia bài Ván ${next.round}…`;
    case "choose_start_color":
      return next.me.canChooseStartColor ? "Chọn màu khởi đầu!" : `${turnPl?.name ?? ""} đang chọn màu…`;
    case "turn":
      if (next.me.canAct) {
        return next.turnStage === "drawn" ? "Lượt bạn: Đánh lá vừa rút hoặc Qua lượt" : "Lượt của bạn!";
      }
      return `Lượt của ${turnPl?.name ?? "đối thủ"}`;
    case "challenge":
      return next.me.canChallengeDecision
        ? `${next.challenge?.offenderName} đánh +4! Chấp nhận hay Thách đấu?`
        : `${next.challenge?.victimName} đang cân nhắc Thách đấu +4…`;
    case "challenge_result":
      return next.challengeResult?.wasIllegal
        ? `Thách đấu thắng! ${next.challengeResult.offenderName} rút 4 lá`
        : `Thách đấu thua! ${next.challengeResult?.victimName} rút 6 lá`;
    case "round_end":
      return `Kết thúc Ván ${next.round}`;
    case "finished":
      return `Chung cuộc: ${next.winner} vô địch!`;
    default:
      return "";
  }
}

function renderStage(next) {
  const isHost = next.host === next.me.id;
  $("hud-mode-pill").textContent = TARGET_LABELS[next.targetScore] ?? "500 điểm";
  $("hud-round-pill").textContent = `Ván ${next.round}`;
  $("phase-banner").textContent = phaseText(next);

  $("stage-meta-line").textContent = demo
    ? `Chế độ Bot AI · ${next.players.length} người`
    : `Mã phòng: ${next.code}`;
  $("demo-step").hidden = !demo;
  $("stage-copy-link").hidden = !!demo;
  $("close-room").hidden = !isHost || !!demo;

  fitWorld3D();
  if ($("table-felt-3d")) $("table-felt-3d").dataset.color = next.activeColor || "";
  fx.setActiveColor(next.activeColor);

  // Direction orbital ring
  const ringEl = $("direction-ring");
  if (ringEl) {
    ringEl.dataset.color = next.activeColor || "";
    update("dirRing", next.direction, () => {
      ringEl.innerHTML = directionRingSvg(next.direction);
    });
  }

  // First-person seated opponents around the 3D table arc
  update("seats3d", {
    players: next.players.map(p => [p.id, p.handCount, p.score, p.unoSafe, p.unoVulnerable, p.lastActionText, p.left]),
    turnId: next.turnId,
    phase: next.phase,
    victimId: next.challenge?.victimId
  }, () => {
    const { html, activeAngle, activeIsMe } = renderSeats3D(next);
    if ($("seats-3d-layer")) $("seats-3d-layer").innerHTML = html;
    fx.lookAtSeatAngle(activeAngle, activeIsMe);
  });

  // Draw & Discard Piles
  $("draw-count-badge").textContent = String(next.drawCount ?? 0);
  const drawBtn = $("draw-pile-btn");
  drawBtn.disabled = !next.me.canDraw;
  drawBtn.classList.toggle("is-suggested", next.me.canDraw && next.me.playableIds.length === 0);

  update("discard", { recent: next.recentDiscard, activeColor: next.activeColor }, () => {
    const cards = next.recentDiscard ?? [];
    $("discard-stack").innerHTML = cards.map((card, idx) => {
      const tilt = idx === cards.length - 1 ? 0 : (idx % 2 === 0 ? -7 : 6);
      const shift = (idx - (cards.length - 1)) * 4;
      return `<div class="discard-card-layer" style="--idx:${idx};--tx:${shift}px;--ty:${shift}px;--rot:${tilt}deg;z-index:${idx + 1};">${unoCardSvg(card)}</div>`;
    }).join("");

    const cMeta = COLOR_META[next.activeColor];
    $("active-color-pill").innerHTML = cMeta
      ? `<span class="color-swatch" style="background:${cMeta.hex}"></span><span>Màu: ${esc(cMeta.name)}</span>`
      : `<span>Chưa chọn màu</span>`;
  });

  // Reset armedUno if hand size != 2 or not my turn
  if (!next.me.canPreArmUno) armedUno = false;

  // Player Foreground Hand Dock
  const sortedHand = sortHand(next.me.hand);
  const playableSet = new Set(next.me.playableIds ?? []);
  update("myDock", {
    hand: sortedHand,
    playableIds: next.me.playableIds,
    drawnCardId: next.me.drawnCardId,
    canAct: next.me.canAct,
    canPass: next.me.canPass,
    canCallUno: next.me.canCallUno,
    canPreArmUno: next.me.canPreArmUno,
    unoSafe: next.me.unoSafe,
    armedUno,
    score: next.me.score,
    avatar: next.me.avatar,
    targetScore: next.targetScore
  }, () => {
    const scoreTargetText = next.targetScore > 0 ? `${next.me.score}/${next.targetScore} điểm` : `${next.me.score} điểm`;
    const unoBtnDisabled = !(next.me.canCallUno || next.me.canPreArmUno);
    const unoBtnLabel = next.me.unoSafe ? "ĐÃ HÔ UNO" : (armedUno ? "SẼ HÔ UNO ✓" : "UNO!");
    const unoBtnClass = [
      "uno-shout-btn",
      armedUno ? "is-armed" : "",
      next.me.canCallUno ? "is-urgent" : ""
    ].filter(Boolean).join(" ");

    $("my-dock").innerHTML = `
      <div class="dock-controls-bar">
        <div class="dock-me-meta">
          ${avatarSvg(next.me.avatar, 36)}
          <div class="dock-me-text">
            <strong>Bạn · ${sortedHand.length} lá</strong>
            <span>${esc(scoreTargetText)}${next.me.unoSafe ? " · Đã hô UNO" : ""}</span>
          </div>
        </div>
        <div class="dock-action-cluster">
          ${next.me.canPass ? `<button type="button" id="btn-pass-turn" class="btn-uno btn-slate btn-sm">Giữ bài · Qua lượt</button>` : ""}
          <button type="button" id="btn-uno-shout" class="${unoBtnClass}" ${unoBtnDisabled ? "disabled" : ""}>${unoBtnLabel}</button>
        </div>
      </div>
      <div class="hand-fan-scroll">
        <div class="hand-fan">
          ${sortedHand.map((card, idx) => {
            const canPlay = next.me.canAct && playableSet.has(card.id);
            const isDrawn = next.me.drawnCardId && next.me.drawnCardId === card.id;
            const total = sortedHand.length;
            const norm = total > 1 ? (idx - (total - 1) / 2) / ((total - 1) / 2) : 0;
            const fanRot = total <= 14 ? (norm * Math.min(7, total * 0.7)).toFixed(2) : "0";
            const fanY = total <= 14 ? ((norm * norm) * 6).toFixed(1) : "0";
            const cls = [
              "uno-card-btn",
              canPlay ? "is-playable" : "is-dimmed",
              isDrawn ? "is-drawn-highlight" : ""
            ].filter(Boolean).join(" ");
            return `<button type="button" class="${cls}" style="--fan-rot:${fanRot}deg;--fan-y:${fanY}px" data-card="${esc(card.id)}" data-color="${esc(card.color)}" ${canPlay ? "" : "disabled"}>${unoCardSvg(card)}</button>`;
          }).join("")}
        </div>
      </div>
    `;
  });

  // Wild Color Picker (Choose Start Color or pending Wild card)
  const showStartPicker = next.phase === "choose_start_color" && next.me.canChooseStartColor;
  const showCardPicker = next.phase === "turn" && next.me.canAct && !!pendingWildCardId;
  if (!next.me.canAct) pendingWildCardId = null;
  $("color-picker-backdrop").hidden = !(showStartPicker || showCardPicker);
  $("color-picker-title").textContent = showStartPicker ? "Lá mở đầu Đổi Màu — Chọn màu!" : "Chọn màu tiếp theo";
  $("color-picker-cancel").hidden = showStartPicker;

  // Wild +4 Challenge Modal (for Challenge & Challenge Result)
  if (next.phase === "challenge" && next.challenge) {
    $("challenge-modal").hidden = false;
    const c = next.challenge;
    const prevName = COLOR_META[c.prevColor]?.name ?? "không rõ";
    const chosenName = COLOR_META[c.chosenColor]?.name ?? "";
    $("challenge-title").textContent = `${c.offenderName} đánh Đổi Màu +4 (→ ${chosenName})`;
    $("challenge-desc").textContent = next.me.canChallengeDecision
      ? `Màu trước đó là ${prevName}. Bạn có quyền Chấp nhận rút 4 lá, hoặc Thách đấu xem ${c.offenderName} có đánh láo không!`
      : `Đang chờ ${c.victimName} quyết định chấp nhận +4 hay Thách đấu…`;
    $("challenge-reveal-hand").hidden = true;
    $("challenge-actions").hidden = !next.me.canChallengeDecision;
  } else if (next.phase === "challenge_result" && next.challengeResult) {
    $("challenge-modal").hidden = false;
    const r = next.challengeResult;
    const prevName = COLOR_META[r.prevColor]?.name ?? "";
    $("challenge-title").textContent = r.wasIllegal
      ? `THÁCH ĐẤU THÀNH CÔNG!`
      : `THÁCH ĐẤU THẤT BẠI!`;
    $("challenge-desc").textContent = r.wasIllegal
      ? `${r.offenderName} vẫn còn lá màu ${prevName} trên tay! ${r.offenderName} phải rút 4 lá và ${r.victimName} giữ lượt.`
      : `${r.offenderName} hoàn toàn hết lá màu ${prevName}. ${r.victimName} phải rút 6 lá và mất lượt!`;
    $("challenge-actions").hidden = true;
    $("challenge-reveal-hand").hidden = false;
    $("challenge-reveal-hand").innerHTML = (r.offenderHand ?? []).map(card => {
      const guilty = r.wasIllegal && card.color === r.prevColor;
      return `<div class="mini-card-item${guilty ? " is-guilty-card" : ""}">${unoCardSvg(card)}</div>`;
    }).join("");
  } else {
    $("challenge-modal").hidden = true;
  }

  // Round End Modal
  if (next.phase === "round_end" && next.roundSummary) {
    const s = next.roundSummary;
    $("round-modal").hidden = false;
    $("round-winner-title").textContent = `${s.winnerName} thắng Ván ${s.round}!`;
    $("round-winner-sub").textContent = `Cộng +${s.pointsGained} điểm từ bài còn lại của đối thủ (Mốc thắng: ${s.targetScore} điểm).`;
    $("round-breakdown").innerHTML = s.breakdown.map(row => `
      <div class="score-row${row.id === s.winnerId ? " is-winner" : ""}">
        <div class="score-row-left">
          ${avatarSvg(row.avatar, 32)}
          <div>
            <strong>${esc(row.name)}</strong>
            <div style="font-size:0.75rem;color:var(--ink-dim)">${row.id === s.winnerId ? "Hết bài!" : `Còn ${row.hand.length} lá (${row.handPoints}đ)`}</div>
          </div>
        </div>
        <div class="score-row-right">
          <strong>${row.totalScore} đ</strong>
        </div>
      </div>
    `).join("");
    $("btn-next-round").hidden = !isHost;
    $("round-wait-note").textContent = isHost ? "Tự sang ván sau 10 giây hoặc bấm nút." : "Đang chuẩn bị ván tiếp theo…";
  } else {
    $("round-modal").hidden = true;
  }

  // Endgame Modal
  if (next.phase === "finished") {
    $("endgame-modal").hidden = false;
    const iWon = next.me.won;
    $("endgame-banner").innerHTML = `${hudIconSvg("crown", 28)} <span>${iWon ? "BẠN ĐÃ VÔ ĐỊCH!" : `${esc(next.winner)} VÔ ĐỊCH!`}</span>`;
    $("endgame-subtitle").textContent = next.targetScore > 0
      ? `Ván đấu kết thúc sau ${next.round} ván ở mốc ${next.targetScore} điểm.`
      : `Ván đấu kết thúc sau ${next.round} ván.`;
    const sorted = [...next.players].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    $("endgame-list").innerHTML = sorted.map((pl, idx) => `
      <div class="score-row${pl.id === next.winnerId ? " is-winner" : ""}">
        <div class="score-row-left">
          <strong class="tabular">#${idx + 1}</strong>
          ${avatarSvg(pl.avatar, 32)}
          <div>
            <strong>${esc(pl.name)}${pl.id === next.me.id ? " (Bạn)" : ""}</strong>
            <div style="font-size:0.74rem;color:var(--ink-dim)">Thắng ${pl.roundWins ?? 0} ván · Bắt UNO ${pl.stats?.unoCatches ?? 0} lần</div>
          </div>
        </div>
        <div class="score-row-right">
          <strong>${pl.score ?? 0} đ</strong>
        </div>
      </div>
    `).join("");
    $("endgame-lobby-btn").hidden = !isHost;
  } else {
    $("endgame-modal").hidden = true;
  }

  // Events & Messages
  update("events", next.events, () => {
    $("events-log").innerHTML = (next.events ?? []).slice(-4).map(ev => `
      <div class="event-line">${esc(ev)}</div>
    `).join("");
  });

  update("messages", next.messages, () => {
    const msgs = next.messages ?? [];
    const box = $("messages");
    box.innerHTML = msgs.map(m => `
      <div class="chat-line"><strong>${esc(m.name)}:</strong> ${esc(m.text)}</div>
    `).join("");
    box.scrollTop = box.scrollHeight;
    if ($("chat-popover")?.hidden && msgs.length > lastMsgCount) {
      $("chat-unread-dot").hidden = false;
    }
    lastMsgCount = msgs.length;
  });

  updateClock();
}

function draw(next) {
  state = next;
  receivedAt = Date.now();
  $("landing").hidden = true;
  $("room").hidden = false;

  const turnKey = `${next.phase}:${next.round}:${next.turnId}:${next.turnStage}`;
  if (turnKey !== lastTurnKey) {
    lastTurnKey = turnKey;
    pendingWildCardId = null;
    if (next.me.canAct && next.turnStage === "play") sfx.turnPing();
  }

  if (next.phase === "lobby") {
    fx.stop();
    $("lobby-view").hidden = false;
    $("stage-view").hidden = true;
    renderLobby(next);
  } else {
    $("lobby-view").hidden = true;
    $("stage-view").hidden = false;
    fx.start();
    renderStage(next);
  }

  triggerSfxFromEvent(next);
}

// EVENT DELEGATION & BINDINGS
$("play-demo")?.addEventListener("click", startDemo);

$("lobby-copy-code")?.addEventListener("click", () => {
  if (state?.code && !demo) copyText(state.code, "Đã sao chép mã phòng!");
});
$("lobby-copy-link")?.addEventListener("click", () => {
  if (state?.code && !demo) copyText(inviteLink(state.code), "Đã sao chép link mời!");
});
$("stage-copy-link")?.addEventListener("click", () => {
  if (state?.code && !demo) copyText(inviteLink(state.code), "Đã sao chép link mời!");
});

$("lobby-player-list")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-kick]");
  if (btn) command("kick", { target: btn.dataset.kick });
});

$("lobby-count-control")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-bots]");
  if (btn && demo) demo.setPlayerCount(Number(btn.dataset.bots));
});

$("lobby-avatar-grid")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-avatar]");
  if (btn && !btn.disabled) command("vote", { round: 1, target: "avatar_" + btn.dataset.avatar });
});

$("lobby-target-list")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-target]");
  if (btn && !btn.disabled) {
    if (demo) demo.setConfig(Number(btn.dataset.target), null);
    else command("vote", { round: 1, target: "cfg_target_" + btn.dataset.target });
  }
});

$("lobby-turn-chips")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-turn]");
  if (btn && !btn.disabled) {
    if (demo) demo.setConfig(null, Number(btn.dataset.turn));
    else command("vote", { round: 1, target: "cfg_turn_" + btn.dataset.turn });
  }
});

$("start")?.addEventListener("click", () => command("start"));
$("lobby-leave")?.addEventListener("click", () => command("leave"));

$("lobby-chat-form")?.addEventListener("submit", async e => {
  e.preventDefault();
  const input = $("lobby-chat-input");
  const text = input.value.trim();
  if (text && await command("chat", { text }) && input.value.trim() === text) input.value = "";
});

// First-person head-look controls
$("cam-left")?.addEventListener("click", () => fx.lookBy(-12));
$("cam-right")?.addEventListener("click", () => fx.lookBy(12));
$("cam-reset")?.addEventListener("click", () => fx.resetLook());
$("cam-follow")?.addEventListener("click", () => {
  const following = fx.toggleAutoFollow();
  $("cam-follow")?.classList.toggle("is-active", following);
});
document.addEventListener("keydown", e => {
  if (!state || state.phase === "lobby") return;
  if (e.target.closest("input, textarea, select")) return;
  if (e.key === "ArrowLeft") fx.lookBy(-10);
  else if (e.key === "ArrowRight") fx.lookBy(10);
});

// Stage bindings
$("stage-menu-btn")?.addEventListener("click", () => {
  $("chat-popover").hidden = true;
  $("stage-menu-popover").hidden = !$("stage-menu-popover").hidden;
});
document.addEventListener("click", e => {
  const pop = $("stage-menu-popover");
  if (pop && !pop.hidden && !e.target.closest("#stage-menu-popover") && !e.target.closest("#stage-menu-btn")) {
    pop.hidden = true;
  }
  const chatPop = $("chat-popover");
  if (chatPop && !chatPop.hidden && !e.target.closest("#chat-popover") && !e.target.closest("#toggle-chat-btn")) {
    chatPop.hidden = true;
  }
});

$("demo-step")?.addEventListener("click", () => demo?.step());
$("leave")?.addEventListener("click", () => {
  if (!session?.owner && state?.phase !== "finished" && !confirm("Rời trận đấu đang diễn ra?")) return;
  command("leave");
});
$("close-room")?.addEventListener("click", () => {
  if (session?.owner && confirm("Đóng phòng cho tất cả người chơi?")) command("close");
});

$("open-rules")?.addEventListener("click", () => { $("rules-modal").hidden = false; });
$("close-rules")?.addEventListener("click", () => { $("rules-modal").hidden = true; });
$("rules-modal")?.addEventListener("click", e => {
  if (e.target === $("rules-modal")) $("rules-modal").hidden = true;
});

$("draw-pile-btn")?.addEventListener("click", () => {
  if (state?.me?.canDraw) command("vote", { round: state.round, target: "draw" });
});

// Catch opponent UNO
document.addEventListener("click", e => {
  const catchBtn = e.target.closest("[data-catch]");
  if (catchBtn && state) {
    command("vote", { round: state.round, target: "catch_" + catchBtn.dataset.catch });
  }
});

// Hand cards & Dock buttons
$("my-dock")?.addEventListener("click", e => {
  if (!state) return;
  const passBtn = e.target.closest("#btn-pass-turn");
  if (passBtn && state.me.canPass) {
    command("vote", { round: state.round, target: "pass" });
    return;
  }
  const unoBtn = e.target.closest("#btn-uno-shout");
  if (unoBtn && !unoBtn.disabled) {
    if (state.me.canCallUno) {
      command("vote", { round: state.round, target: "uno" });
    } else if (state.me.canPreArmUno) {
      armedUno = !armedUno;
      if (armedUno) sfx.unoShout();
      renderStage(state);
    }
    return;
  }
  const cardBtn = e.target.closest("[data-card]");
  if (!cardBtn || cardBtn.disabled || !state.me.canAct) return;
  const cardId = cardBtn.dataset.card;
  const color = cardBtn.dataset.color;
  if (color === "W") {
    pendingWildCardId = cardId;
    renderStage(state);
  } else {
    const suffix = armedUno && state.me.canPreArmUno ? "_uno" : "";
    armedUno = false;
    command("vote", { round: state.round, target: `play_${cardId}${suffix}` });
  }
});

// Wild color picker
$("color-picker-backdrop")?.addEventListener("click", e => {
  const quad = e.target.closest("[data-color]");
  if (!quad || !state) return;
  const chosen = quad.dataset.color;
  if (state.phase === "choose_start_color" && state.me.canChooseStartColor) {
    command("vote", { round: state.round, target: "color_" + chosen });
    return;
  }
  if (pendingWildCardId) {
    const cardId = pendingWildCardId;
    const suffix = armedUno && state.me.canPreArmUno ? "_uno" : "";
    pendingWildCardId = null;
    armedUno = false;
    command("vote", { round: state.round, target: `play_${cardId}_${chosen}${suffix}` });
  }
});

$("color-picker-cancel")?.addEventListener("click", () => {
  pendingWildCardId = null;
  if (state) renderStage(state);
});

// Wild +4 Challenge actions
$("btn-accept-wd4")?.addEventListener("click", () => {
  if (state) command("vote", { round: state.round, target: "accept_wd4" });
});
$("btn-challenge-wd4")?.addEventListener("click", () => {
  if (state) command("vote", { round: state.round, target: "challenge_wd4" });
});

$("btn-next-round")?.addEventListener("click", () => {
  if (state) command("vote", { round: state.round, target: "next_round" });
});

$("endgame-leave")?.addEventListener("click", () => command("leave"));
$("endgame-lobby-btn")?.addEventListener("click", () => command("reset"));

// Stage chat
$("toggle-chat-btn")?.addEventListener("click", () => {
  $("stage-menu-popover").hidden = true;
  const pop = $("chat-popover");
  pop.hidden = !pop.hidden;
  if (!pop.hidden) $("chat-unread-dot").hidden = true;
});

$("taunt-strip")?.addEventListener("click", e => {
  const chip = e.target.closest("[data-taunt]");
  if (chip) command("chat", { text: chip.dataset.taunt });
});

$("chat")?.addEventListener("submit", async e => {
  e.preventDefault();
  const input = $("chat-text");
  const text = input.value.trim();
  if (text && await command("chat", { text }) && input.value.trim() === text) input.value = "";
});

// Entry form (Create / Join via Firebase)
$("entry")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (busy) return;
  const notice = $("entry-error");
  notice.hidden = true;
  const mode = e.submitter?.value === "create" ? "create" : "join";
  const name = $("name").value.trim();
  const code = $("code").value.trim().toUpperCase();
  const password = $("password").value;

  if (!name) {
    notice.textContent = "Hãy nhập tên người chơi.";
    notice.hidden = false;
    $("name").focus();
    return;
  }
  if (mode === "join" && !code) {
    notice.textContent = "Hãy nhập mã phòng để vào bàn.";
    notice.hidden = false;
    $("code").focus();
    return;
  }
  notice.textContent = "Đang kết nối…";
  notice.hidden = false;
  try {
    let options;
    if (mode === "create") {
      options = {
        targetScore: Number($("create-target")?.value ?? 500),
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
    if (err.redirectGame === "liars" && err.code) {
      location.href = "./liars.html?room=" + encodeURIComponent(err.code);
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
  fitWorld3D();
  if (state && state.phase !== "lobby") renderStage(state);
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

window.__unoDebug = {
  step: () => demo?.step(),
  getState: () => state,
  fx
};
