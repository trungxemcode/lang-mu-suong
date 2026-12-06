import { roleIconSvg, hudIconSvg } from "./feign-art.js?v=feign-13";

const svgNS = "http://www.w3.org/2000/svg";
const replayDefault = 9000;
const waveTimes = [0, 950, 2150, 3450];
const walkTime = 2450;
const visitorReveal = 550;
const visitorWalk = 2150;
const visitorArrival = visitorReveal + visitorWalk - 260;
const labels = {
  visitor: "Có khách ghé",
  survivor: "🛡 Khiên bảo vệ",
  sorcerer: "⚡ Tia sét",
  trapper: "🕸 Đặt bẫy",
  caught: "⚠ Dính bẫy",
  blocked: "🔒 Bị khóa cửa",
  police: "🔒 Khóa cửa",
  lookout: "👁 Quan sát",
  "watch-trail": "👣 Ghé thăm",
  tracker: "👣 Theo dấu",
  investigator: "🔍 Điều tra",
  doctor: "✚ Bảo vệ",
  blamer: "🎭 Đổ tội",
  snitch: "👉 Chỉ điểm",
  provoker: "📢 +2 phiếu",
  cleaner: "🧹 Dọn sạch",
  strike: "💀 Bị loại",
  approach: "🗡 Áp sát",
  "strike-landed": "🩸 Đòn trúng đích",
  serial: "🔪 Ám sát",
  thief: "🗝 Trộm vai",
  transfer: "✨ Đã đổi vai",
  haunter: "🕯 Dấu nến",
  heal: "✚ Được cứu"
};
const colors = {
  trail: "#63ead2", "watch-trail": "#70e1f5", tracker: "#63ead2", heal: "#77efaa", survivor: "#6ad6f0",
  police: "#8fb7ff", blocked: "#8fb7ff", lookout: "#70e1f5", investigator: "#ffd98a",
  trapper: "#f5a16d", caught: "#f5a16d", strike: "#ea7588", "strike-landed": "#f5a1ad",
  approach: "#dc7885", visitor: "#f6bf73", sorcerer: "#ffe0a1", blamer: "#e68dbd",
  cleaner: "#c8cddb", provoker: "#ffbe73", snitch: "#a8e6cf",
  haunter: "#cfa2ff", transfer: "#cfa2ff"
};
const ringKinds = new Set(["police", "blocked", "trapper", "caught", "lookout", "blamer", "cleaner", "provoker", "haunter", "survivor"]);

function dramaticCue(event, me) {
  if (event.kind === "visitor" && event.target === me) return "visitor";
  if (event.kind === "strike" && event.target === me) return "victim";
  if (event.kind === "strike-landed" && event.target !== me) return "striker";
  if (event.kind === "heal" && event.target === me) return "heal";
  return "";
}

const cues = {
  visitor: ["Có tiếng động ngoài cửa", "Ai đó vừa đến nhà bạn."],
  victim: ["Bạn đã bị hạ", "Mọi âm thanh vụt tắt."],
  striker: ["Đòn tấn công trúng đích", ""],
  heal: ["Bạn vừa được cứu sống!", "Bác Sĩ đã kịp thời bảo vệ bạn trong đêm."]
};

export function createNightEffects(grid, overlay, flash, stage, cue, soundButton, visitorSummary, phaseBanner) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const timers = new Set();
  const animations = new Set();
  let key = "";
  let lastBannerKey = "";
  let bannerTimer;
  let cueTimer;
  let pulseTimer;
  let audio;
  let soundOn = false;
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;

  if (soundButton) {
    soundButton.hidden = !AudioContextClass;
    const syncSoundBtn = () => {
      soundButton.dataset.sound = soundOn ? "on" : "off";
      soundButton.setAttribute("aria-pressed", String(soundOn));
      soundButton.setAttribute("aria-label", soundOn ? "Âm hiệu đang bật" : "Âm hiệu đang tắt");
      const iconEl = soundButton.querySelector(".hud-btn-icon");
      const labelEl = soundButton.querySelector(".hud-btn-label");
      if (iconEl) iconEl.innerHTML = hudIconSvg(soundOn ? "sound-on" : "sound-off");
      if (labelEl) labelEl.textContent = soundOn ? "Âm: bật" : "Âm: tắt";
      if (!iconEl && !labelEl) soundButton.innerHTML = hudIconSvg(soundOn ? "sound-on" : "sound-off");
    };
    syncSoundBtn();
    soundButton.addEventListener("click", async () => {
      if (!soundOn) {
        try {
          audio ??= new AudioContextClass();
          await audio.resume();
          soundOn = true;
        } catch {
          return;
        }
      } else {
        soundOn = false;
      }
      syncSoundBtn();
    });
  }

  function sound(type) {
    if (!soundOn || document.hidden || audio?.state !== "running") return;
    const profiles = {
      visitor: { wave: "sine", gain: .18, notes: [[92, 48, 0, .18], [82, 42, .21, .18]] },
      victim: { wave: "sine", gain: .28, notes: [[120, 35, 0, .24], [64, 29, .16, .22]] },
      striker: { wave: "sine", gain: .24, notes: [[172, 52, 0, .2]] },
      heal: { wave: "triangle", gain: .2, notes: [[262, 330, 0, .18], [330, 440, .11, .2]] },
      sorcerer: { wave: "sawtooth", gain: .14, notes: [[620, 110, 0, .26]] },
      police: { wave: "triangle", gain: .16, notes: [[420, 210, 0, .09], [280, 160, .09, .1]] },
      caught: { wave: "square", gain: .12, notes: [[310, 95, 0, .14]] },
      boing: { wave: "triangle", gain: .22, notes: [[180, 560, 0, .22], [540, 320, .22, .14], [320, 480, .36, .16]] }
    };
    const profile = profiles[type];
    if (!profile) return;
    for (const [start, end, delay, len] of profile.notes) {
      const at = audio.currentTime + delay;
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.type = profile.wave;
      tone.frequency.setValueAtTime(start, at);
      tone.frequency.exponentialRampToValueAtTime(end, at + len);
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(profile.gain, at + .025);
      level.gain.exponentialRampToValueAtTime(.001, at + len + .04);
      tone.connect(level);
      level.connect(audio.destination);
      tone.start(at);
      tone.stop(at + len + .05);
    }
  }

  function showPhaseBanner(state) {
    if (!phaseBanner) return;
    const bKey = [state.code, state.phase, state.round].join("/");
    if (bKey === lastBannerKey) return;
    lastBannerKey = bKey;
    const text = state.phase === "night" ? `Đêm ${state.round} bắt đầu` :
      state.phase === "discussion" ? `Trời đã sáng · Ngày ${state.round}` :
      state.phase === "vote" ? `Bỏ phiếu trục xuất · Cần ${state.voteMajority ?? "?"} phiếu đa số` :
      "";
    if (!text) {
      phaseBanner.hidden = true;
      return;
    }
    clearTimeout(bannerTimer);
    phaseBanner.textContent = text;
    phaseBanner.dataset.phase = state.phase;
    phaseBanner.hidden = false;
    bannerTimer = setTimeout(() => { phaseBanner.hidden = true; }, 2800);
  }

  function announce(type, name, pace) {
    if (!cue) return;
    clearTimeout(cueTimer);
    cue.className = "cue-" + type;
    cue.querySelector("strong").textContent = cues[type][0];
    cue.querySelector("span").textContent = type === "striker" ? (name || "") : cues[type][1];
    cue.hidden = false;
    cueTimer = setTimeout(() => { cue.hidden = true; }, 2100 * pace);
    sound(type);
  }

  function after(delay, callback) {
    const timer = setTimeout(() => { timers.delete(timer); callback(); }, Math.max(0, delay));
    timers.add(timer);
  }

  function clear() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    for (const animation of animations) animation.cancel();
    animations.clear();
    overlay.replaceChildren();
    grid.querySelectorAll(".card-fx-layer").forEach(layer => layer.replaceChildren());
    grid.querySelectorAll(".door-open,.house-fx-visitor,.house-fx-victim,.house-fx-striker,.house-fx-heal").forEach(card => {
      card.classList.remove("door-open", "house-fx-visitor", "house-fx-victim", "house-fx-striker", "house-fx-heal");
    });
    flash.className = "";
    clearTimeout(pulseTimer);
    clearTimeout(cueTimer);
    clearTimeout(bannerTimer);
    if (cue) cue.hidden = true;
    if (phaseBanner) phaseBanner.hidden = true;
    stage.hidden = true;
    visitorSummary.hidden = true;
    key = "";
  }

  function card(id) { return grid.querySelector('[data-player="' + CSS.escape(id) + '"]'); }

  function position(element, anchor = ".house-svg-wrap", foot = false) {
    const bounds = overlay.getBoundingClientRect();
    const viewW = overlay.clientWidth || 1600;
    const viewH = overlay.clientHeight || 900;
    const scaleX = bounds.width > 0 ? bounds.width / viewW : 1;
    const scaleY = bounds.height > 0 ? bounds.height / viewH : 1;
    const r = (element.querySelector(anchor) ?? element.querySelector(".house-visual") ?? element).getBoundingClientRect();
    return {
      x: (r.left + r.width / 2 - bounds.left) / scaleX,
      y: ((foot ? r.bottom : r.top + r.height / 2) - bounds.top) / scaleY
    };
  }

  function svg(tag, attrs, parent = overlay) {
    const el = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    parent.append(el);
    return el;
  }

  function ensureArrowMarker() {
    if (overlay.querySelector("#arrow-dir")) return;
    const defs = svg("defs", {});
    const marker = svg("marker", {
      id: "arrow-dir", viewBox: "0 0 10 10", refX: "8", refY: "5",
      markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse"
    }, defs);
    svg("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "context-stroke" }, marker);
  }

  function pulse(type, duration = 260) {
    if (motion.matches || document.hidden) return;
    flash.className = type;
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(() => { flash.className = ""; }, duration);
  }

  function animateNode(node, frames, duration, delay, finish) {
    const animation = node.animate(frames, { duration, delay, easing: "linear", fill: "both" });
    animations.add(animation);
    animation.onfinish = () => {
      animations.delete(animation);
      node.remove();
      finish?.();
    };
    animation.oncancel = () => animations.delete(animation);
  }

  function openDoor(tile, pace) {
    if (!tile) return;
    tile.classList.add("door-open");
    after(560 * pace, () => tile.classList.remove("door-open"));
  }

  function walker(color, flipX = false) {
    const actor = svg("g", { "aria-hidden": "true" });
    const sprite = document.createElementNS(svgNS, "g");
    sprite.setAttribute("class", "character-step");
    const facing = flipX ? " scale(-1,1)" : "";
    sprite.setAttribute("transform", "translate(0,-6)" + facing);
    sprite.innerHTML =
      '<ellipse cx="0" cy="14.5" rx="10" ry="3" fill="rgba(16,24,18,0.28)"/>' +
      '<ellipse cx="-4.2" cy="11.5" rx="3.4" ry="2.2" fill="#232832"/>' +
      '<ellipse cx="4.2" cy="11.5" rx="3.4" ry="2.2" fill="#232832"/>' +
      '<path d="M-9.5 -2c0-7.5 4.2-11.5 9.5-11.5s9.5 4 9.5 11.5v8.5c0 4.5-3.5 6.8-9.5 6.8s-9.5-2.3-9.5-6.8z" fill="' + color + '" stroke="#181e28" stroke-width="2"/>' +
      '<ellipse class="character-eyes" cx="1.8" cy="-4.5" rx="1.5" ry="2.2" fill="#171d27"/>' +
      '<ellipse class="character-eyes" cx="5.8" cy="-4.5" rx="1.4" ry="2.1" fill="#171d27"/>' +
      '<circle class="character-lantern" cx="12" cy="1" r="3" fill="#fde047" stroke="#181e28" stroke-width="1.3"/>';
    actor.append(sprite);
    return actor;
  }

  function visitorRoute(to, pace, index) {
    const end = position(to, ".house-door-anchor", true);
    const width = overlay.clientWidth;
    const height = overlay.clientHeight;
    const xSign = end.x < width / 2 ? 1 : -1;
    const ySign = end.y < height / 2 ? 1 : -1;
    const start = { x: end.x + xSign * (53 + 9 * (index % 3)), y: end.y + ySign * (56 - 8 * (index % 3)) };
    const light = svg("g", { class: "visitor-light", transform: `translate(${start.x},${start.y - 10})` });
    for (const [radius, className] of [[23, "visitor-halo"], [8, "visitor-spark"]]) {
      svg("circle", { r: radius, class: className }, light);
    }
    animateNode(light, [{ opacity: 0 }, { opacity: 1, offset: .36 }, { opacity: 0 }],
      (visitorReveal + 420) * pace, 0);
    const actor = walker("#d4d4e0", end.x < start.x);
    const at = (x, y, scale, opacity, offset) => ({ transform: `translate(${x}px,${y}px) scale(${scale})`, opacity, offset });
    animateNode(actor, [
      at(start.x, start.y - 10, .4, 0, 0),
      at(start.x, start.y - 10, 1.12, 1, .2),
      at(end.x + xSign * 10, end.y + 7, 1.12, 1, .84),
      at(end.x, end.y - 6, .58, 0, 1)
    ], visitorWalk * pace, visitorReveal * pace);
    after(visitorArrival * pace, () => openDoor(to, pace));
  }

  function stampFootprints(path, color, pace, steps = 6) {
    if (typeof path.getPointAtLength !== "function") return;
    const length = path.getTotalLength();
    for (let i = 1; i <= steps; i++) {
      const p1 = path.getPointAtLength(Math.max(0, length * (i / (steps + 1)) - 2));
      const p2 = path.getPointAtLength(Math.min(length, length * (i / (steps + 1)) + 2));
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI + 90;
      after((i - 1) * 165 * pace, () => {
        const pair = svg("g", {
          class: "svg-prop fx-footprint",
          transform: `translate(${p1.x},${p1.y}) rotate(${angle})`,
          fill: color
        });
        svg("ellipse", { cx: -3.2, cy: -1.5, rx: 1.9, ry: 3.4 }, pair);
        svg("ellipse", { cx: 3.2, cy: 2.2, rx: 1.9, ry: 3.4 }, pair);
        after(2100 * pace, () => pair.remove());
      });
    }
  }

  function route(from, to, color, kind, pace, index) {
    if (motion.matches || document.hidden) return;
    if (kind === "visitor") return visitorRoute(to, pace, index);
    if (!from || from === to) return;
    const isTrail = kind === "trail" || kind === "watch-trail";
    if (isTrail) ensureArrowMarker();
    const a = position(from, ".house-door-anchor", true);
    const b = position(to, ".house-door-anchor", true);
    const bend = kind === "trail" ? 28 : kind === "watch-trail" ? (index % 2 === 0 ? -24 : 24) : -32;
    const pathAttrs = {
      d: `M${a.x},${a.y} Q${(a.x + b.x) / 2},${(a.y + b.y) / 2 + bend} ${b.x},${b.y}`,
      stroke: color, class: isTrail ? "night-path trail" : "night-path", fill: "none"
    };
    if (isTrail) pathAttrs["marker-end"] = "url(#arrow-dir)";
    const path = svg("path", pathAttrs);
    if (isTrail) {
      stampFootprints(path, color, pace, 6);
    } else if (typeof path.getPointAtLength === "function") {
      openDoor(from, pace);
      const length = path.getTotalLength();
      const points = Array.from({ length: 13 }, (_, i) => {
        const p = path.getPointAtLength(length * i / 12);
        return { transform: `translate(${p.x}px,${p.y - 7}px)`, opacity: i === 12 ? 0 : 1 };
      });
      after((walkTime - 230) * pace, () => openDoor(to, pace));
      animateNode(walker(color, b.x < a.x), points, walkTime * pace, 0);
    }
    after((isTrail ? Math.max(walkTime, 2400) : walkTime + 180) * pace, () => path.remove());
  }

  function highlightHouse(tile, kind, pace) {
    if (motion.matches || document.hidden) return;
    const className = "house-fx-" + kind;
    tile.style.setProperty("--impact-time", (1350 * pace) + "ms");
    tile.classList.add(className);
    after(1350 * pace, () => tile.classList.remove(className));
  }

  function spawnHealCrosses(layer, pace) {
    if (motion.matches || document.hidden) return;
    const offsets = [[-20, -4, 0], [18, -10, 130], [0, -20, 260], [-10, -26, 390], [14, -28, 520]];
    for (const [dx, dy, delay] of offsets) {
      after(delay * pace, () => {
        const plus = document.createElement("span");
        plus.className = "heal-plus";
        plus.textContent = "+";
        plus.style.marginLeft = dx + "px";
        plus.style.marginTop = dy + "px";
        layer.append(plus);
        after(1650 * pace, () => plus.remove());
      });
    }
  }

  function spawnRing(to, color, pace) {
    if (motion.matches || document.hidden) return;
    const { x, y } = position(to);
    const ring = svg("circle", { cx: x, cy: y, r: 8, stroke: color, class: "fx-ring" });
    after(1150 * pace, () => ring.remove());
  }

  function spawnRoleProp(kind, to, color, pace) {
    if (motion.matches || document.hidden) return;
    const { x, y } = position(to);
    const g = svg("g", { class: `svg-prop prop-${kind}`, transform: `translate(${x},${y})` });
    if (kind === "police" || kind === "blocked") {
      svg("path", { d: "M-6,-4 V-10 a6,6 0 0 1 12,0 V-4", fill: "none", stroke: color, "stroke-width": 2.4 }, g);
      svg("rect", { x: -9, y: -4, width: 18, height: 14, rx: 3, fill: "#1d2536", stroke: color, "stroke-width": 2 }, g);
      svg("circle", { cx: 0, cy: 3, r: 2, fill: color }, g);
      if (kind === "blocked") sound("police");
    } else if (kind === "trapper" || kind === "caught") {
      svg("path", { d: "M-16,4 L-8,-6 L-2,2 L4,-6 L10,2 L16,-4", fill: "none", stroke: color, "stroke-width": 2.6, "stroke-linejoin": "round" }, g);
      svg("path", { d: "M-16,8 Q0,14 16,8", fill: "none", stroke: color, "stroke-width": 2.2 }, g);
      if (kind === "caught") sound("caught");
    } else if (kind === "lookout") {
      svg("path", { d: "M-16,0 Q0,-13 16,0 Q0,13 -16,0 Z", fill: "#132330cc", stroke: color, "stroke-width": 2 }, g);
      svg("circle", { cx: 0, cy: 0, r: 4.5, fill: color }, g);
      svg("circle", { cx: 0, cy: 0, r: 1.8, fill: "#132330" }, g);
    } else if (kind === "investigator") {
      svg("polygon", { points: "0,-26 -16,12 16,12", fill: "#ffd98a26", stroke: "#ffd98a66", "stroke-width": 1.2 }, g);
      svg("circle", { cx: -3, cy: -3, r: 9, fill: "#1f2536cc", stroke: color, "stroke-width": 2.6 }, g);
      svg("line", { x1: 4, y1: 4, x2: 14, y2: 14, stroke: color, "stroke-width": 3.4, "stroke-linecap": "round" }, g);
    } else if (kind === "cleaner") {
      svg("path", { d: "M-20,6 Q-6,-10 8,4 T22,-6", fill: "none", stroke: color, "stroke-width": 3, "stroke-linecap": "round" }, g);
      svg("path", { d: "M-16,13 Q-2,-2 12,10", fill: "none", stroke: color, "stroke-width": 2, opacity: .75, "stroke-linecap": "round" }, g);
    } else if (kind === "blamer") {
      svg("circle", { cx: 0, cy: 0, r: 13, fill: "none", stroke: color, "stroke-width": 2.2 }, g);
      svg("path", { d: "M-18,0 H-9 M9,0 H18 M0,-18 V-9 M0,9 V18", stroke: color, "stroke-width": 2.2 }, g);
    } else if (kind === "provoker") {
      svg("path", { d: "M-8,-6 Q-14,0 -8,6 M8,-6 Q14,0 8,6 M-13,-10 Q-21,0 -13,10 M13,-10 Q21,0 13,10", fill: "none", stroke: color, "stroke-width": 2.2, "stroke-linecap": "round" }, g);
    } else if (kind === "haunter") {
      svg("rect", { x: -3.5, y: -1, width: 7, height: 13, rx: 1.5, fill: "#e8dff7", stroke: color, "stroke-width": 1.4 }, g);
      svg("path", { d: "M0,-14 Q6,-6 0,-2 Q-6,-6 0,-14 Z", fill: color }, g);
    } else if (kind === "survivor") {
      svg("polygon", { points: "0,-16 14,-9 12,6 0,16 -12,6 -14,-9", fill: "#18334499", stroke: color, "stroke-width": 2.4 }, g);
    } else if (kind === "strike" || kind === "strike-landed") {
      svg("line", { x1: -18, y1: -16, x2: 18, y2: 16, stroke: "#ff748c", "stroke-width": 4, "stroke-linecap": "round" }, g);
      svg("line", { x1: 16, y1: -14, x2: -16, y2: 14, stroke: "#ffd1da", "stroke-width": 2, opacity: .7, "stroke-linecap": "round" }, g);
    } else {
      g.remove();
      return;
    }
    after(1550 * pace, () => g.remove());
  }

  function show(event, me, pace = 1, drama = "", visitorIndex = 0) {
    const to = card(event.target);
    if (!to) return;
    const from = event.kind !== "visitor" && event.from ? card(event.from) : null;
    const color = event.kind === "watch-trail" && from?.dataset.color
      ? from.dataset.color
      : (colors[event.kind] || from?.dataset.color || "#fcce88");
    const walkColor = event.from === me ? "#ffffff" : from?.dataset.color ?? color;
    route(from, to, walkColor, event.kind, pace, visitorIndex);
    const reveal = () => revealEffect(event, me, to, color, pace, drama);
    if (event.kind === "visitor" && !motion.matches && !document.hidden) {
      after((visitorReveal + visitorWalk) * pace, reveal);
    } else {
      reveal();
    }
  }

  function revealEffect(event, me, to, color, pace, drama) {
    const label = event.kind === "visitor" ? labels.visitor :
      (event.cards ? "🔍 " + event.cards.join(" · ") : null) ||
      (event.label ? (event.kind === "snitch" ? "👉 " + event.label : event.label) :
        (Number.isInteger(event.count) ? `👁 ${event.count} lượt ghé` : labels[event.kind]));
    if (event.kind === "sorcerer") {
      pulse("lightning-flash");
      sound("sorcerer");
      if (!motion.matches && !document.hidden) {
        const { x, y } = position(to);
        const mainBolt = svg("polyline", {
          points: `${x + 22},${Math.max(4, y - 92)} ${x - 8},${y - 34} ${x + 10},${y - 36} ${x - 12},${y + 10} ${x + 6},${y + 34}`,
          fill: "none", class: "night-bolt", stroke: color
        });
        const fork = svg("polyline", {
          points: `${x - 8},${y - 34} ${x - 24},${y - 12} ${x - 16},${y + 6}`,
          fill: "none", class: "night-bolt", stroke: color
        });
        after(850 * pace, () => { mainBolt.remove(); fork.remove(); });
      }
    }
    if (ringKinds.has(event.kind)) spawnRing(to, color, pace);
    spawnRoleProp(event.kind, to, color, pace);
    if (drama) {
      highlightHouse(to, drama, pace);
      const duration = Math.min(1250 * pace, 1250);
      flash.style.setProperty("--flash-time", duration + "ms");
      pulse(drama + "-flash", duration);
      announce(drama, drama === "striker" ? to.querySelector(".player-name")?.title : "", pace);
    }
    if (["strike", "blocked", "caught"].includes(event.kind) && event.target === me && !motion.matches) {
      navigator.vibrate?.(70);
    }
    const layer = to.querySelector(".card-fx-layer");
    if (!layer) return;
    if (event.kind === "heal") {
      highlightHouse(to, "heal", pace);
      spawnHealCrosses(layer, pace);
    }
    if (event.kind === "investigator" && event.cardIds?.length) {
      const cardsWrap = document.createElement("div");
      cardsWrap.className = "fx-investigator-cards";
      cardsWrap.innerHTML = event.cardIds.map(id => `<span class="fx-mini-card">${roleIconSvg(id, "fx-mini-svg")}</span>`).join("");
      layer.append(cardsWrap);
      after(2500 * pace, () => cardsWrap.remove());
    }
    if (!label) return;
    const badge = document.createElement("span");
    badge.className = "night-badge fx-" + event.kind;
    badge.textContent = label;
    badge.style.setProperty("--effect-color", color);
    layer.append(badge);
    const badgeLife = event.cards || event.kind === "trail" || event.kind === "watch-trail" ? 2500 : 1950;
    after(badgeLife * pace, () => badge.remove());
  }

  function showVisitorTotal(count, past = false) {
    visitorSummary.textContent = count ? `Đêm ${past ? "qua" : "nay"} có ${count} người ghé nhà bạn.` : "Đêm qua không có ai ghé nhà bạn.";
    visitorSummary.hidden = false;
  }

  function update(state) {
    const phaseKey = [state.code, state.phase, state.round, state.phaseStartedAt].join("/");
    if (phaseKey === key) return;
    clear();
    key = phaseKey;
    showPhaseBanner(state);
    grid.closest("#room").dataset.phase = state.phase;
    if (Number.isInteger(state.me.nightVisitors)) showVisitorTotal(state.me.nightVisitors, true);
    const elapsed = Math.max(0, state.now - (state.phaseStartedAt ?? state.now));
    if (state.phase === "replay") {
      const duration = state.deadline - state.phaseStartedAt || replayDefault;
      const scale = duration / replayDefault;
      const pace = Math.min(1, scale);
      const offsets = waveTimes.map(time => time * scale);
      const cleanupAt = 7400 * scale;
      const captions = ["Bước 1 · Khóa cửa", "Bước 2 · Đặt bẫy & theo dõi", "Bước 3 · Xử lý kỹ năng", "Bước 4 · Phân giải hạ sát"];
      const replay = state.me.replay ?? [];
      let arrived = 0;
      for (const [wave, offset] of offsets.entries()) {
        const visitors = replay.filter(event => event.wave === wave && dramaticCue(event, state.me.id) === "visitor").length;
        if (!visitors) continue;
        const remaining = offset + (visitorReveal + visitorWalk) * pace - elapsed;
        const addVisitors = () => {
          arrived += visitors;
          showVisitorTotal(arrived);
        };
        if (remaining <= 0) addVisitors();
        else after(remaining, addVisitors);
      }
      stage.hidden = false;
      const waveClock = Math.max(0, offsets.findLastIndex(t => t <= elapsed));
      stage.textContent = captions[waveClock];
      for (let wave = waveClock; wave < offsets.length; wave++) {
        if (offsets[wave] + 950 * pace < elapsed) continue;
        after(offsets[wave] - elapsed, () => {
          stage.textContent = captions[wave];
          const batch = replay.filter(event => event.wave === wave);
          const visitors = batch.filter(event => dramaticCue(event, state.me.id) === "visitor");
          const impact = batch.find(event => dramaticCue(event, state.me.id) === "victim") ??
            batch.find(event => dramaticCue(event, state.me.id) === "striker") ??
            batch.find(event => dramaticCue(event, state.me.id) === "heal");
          let trailIdx = 0;
          for (const event of batch) {
            if (!visitors.includes(event) && event !== impact) {
              show(event, state.me.id, pace, "", event.kind === "watch-trail" ? trailIdx++ : 0);
            }
          }
          visitors.forEach((event, index) => show(event, state.me.id, pace, index === 0 ? "visitor" : "", index));
          if (impact) {
            const reveal = () => show(impact, state.me.id, pace, dramaticCue(impact, state.me.id));
            if (visitors.length && !motion.matches && !document.hidden) {
              after((visitorReveal + visitorWalk + 160) * pace, reveal);
            } else {
              reveal();
            }
          }
        });
      }
      if (elapsed < cleanupAt) after(cleanupAt - elapsed, () => {
        overlay.replaceChildren();
        stage.textContent = "Trời sắp sáng";
      });
      else stage.textContent = "Trời sắp sáng";
    } else if (["discussion", "finished"].includes(state.phase) && elapsed < 3000) {
      const events = state.morning ?? [];
      events.forEach((event, i) => after(i * 170, () => show(event, state.me.id)));
    } else if (state.phase === "vote" && elapsed < 3000) {
      for (const event of state.voteEffects ?? []) show(event, state.me.id);
    }
  }
  return { clear, update, playSound: sound };
}
