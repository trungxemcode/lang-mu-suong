const svgNS = "http://www.w3.org/2000/svg";
const replayDefault = 6500;
const waveTimes = [0, 600, 1400, 2200];
const labels = {
  visitor: "Có khách", survivor: "Khiên", sorcerer: "Tia sét", trapper: "Đặt bẫy",
  caught: "Dính bẫy", blocked: "Bị khóa cửa", police: "Khóa cửa", lookout: "Canh gác",
  tracker: "Dấu sơn", investigator: "Điều tra", doctor: "Bảo vệ", blamer: "Gán tội",
  snitch: "Công bố vai", provoker: "+2 phiếu", cleaner: "Che danh tính", strike: "Bị loại",
  approach: "Áp sát", "strike-landed": "Đòn đã trúng", serial: "Ám sát", thief: "Trộm vai", transfer: "Đã đổi vai", haunter: "Dấu nến", heal: "+"
};
const colors = {
  trail: "#63ead2", tracker: "#63ead2", heal: "#77efaa", survivor: "#6ad6f0",
  caught: "#f5a16d", strike: "#ea7588", "strike-landed": "#f5a1ad", approach: "#dc7885", visitor: "#f6bf73", sorcerer: "#ffe0a1", blamer: "#e68dbd",
  haunter: "#cfa2ff", transfer: "#cfa2ff"
};

function dramaticCue(event, me) {
  if (event.kind === "visitor" && event.target === me) return "visitor";
  if (event.kind === "strike" && event.target === me) return "victim";
  if (event.kind === "strike-landed" && event.target !== me) return "striker";
  return "";
}

const cues = {
  visitor: ["Có tiếng động ngoài cửa", "Ai đó vừa đến nhà bạn."],
  victim: ["Bạn đã bị hạ", "Mọi âm thanh vụt tắt."],
  striker: ["Đòn tấn công trúng đích", ""]
};

export function createNightEffects(grid, overlay, flash, stage, cue, soundButton) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const timers = new Set();
  const animations = new Set();
  let key = "";
  let cueTimer;
  let pulseTimer;
  let audio;
  let soundOn = false;
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;

  if (soundButton) {
    soundButton.hidden = !AudioContextClass;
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
      soundButton.textContent = soundOn ? "Âm hiệu: bật" : "Âm hiệu: tắt";
      soundButton.setAttribute("aria-pressed", String(soundOn));
    });
  }

  function sound(type) {
    if (!soundOn || document.hidden || audio?.state !== "running") return;
    const notes = type === "visitor" ? [[90, 49, 0], [80, 44, .21]] :
      type === "victim" ? [[115, 37, 0], [62, 31, .16]] : [[168, 55, 0]];
    for (const [start, end, delay] of notes) {
      const at = audio.currentTime + delay;
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.type = "sine";
      tone.frequency.setValueAtTime(start, at);
      tone.frequency.exponentialRampToValueAtTime(end, at + .17);
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(type === "visitor" ? .18 : .27, at + .028);
      level.gain.exponentialRampToValueAtTime(.001, at + .23);
      tone.connect(level);
      level.connect(audio.destination);
      tone.start(at);
      tone.stop(at + .24);
    }
  }

  function announce(type, name, pace) {
    if (!cue) return;
    clearTimeout(cueTimer);
    cue.className = "cue-" + type;
    cue.querySelector("strong").textContent = cues[type][0];
    cue.querySelector("span").textContent = type === "visitor" && name ? name + " vừa tới nhà bạn." : type === "striker" ? (name || "") : cues[type][1];
    cue.hidden = false;
    cueTimer = setTimeout(() => { cue.hidden = true; }, 1450 * pace);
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
    grid.querySelectorAll(".door-open,.house-fx-visitor,.house-fx-victim,.house-fx-striker").forEach(card => {
      card.classList.remove("door-open", "house-fx-visitor", "house-fx-victim", "house-fx-striker");
    });
    flash.className = "";
    clearTimeout(pulseTimer);
    clearTimeout(cueTimer);
    if (cue) cue.hidden = true;
    stage.hidden = true;

    key = "";
  }
  function card(id) { return grid.querySelector('[data-player="' + CSS.escape(id) + '"]'); }
  function center(element) {
    const r = (element.querySelector(".house-visual") ?? element).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function svg(tag, attrs) {
    const el = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    overlay.append(el);
    return el;
  }
  function pulse(type, duration = 260) {
    if (motion.matches || document.hidden) return;
    flash.className = type;
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(() => { flash.className = ""; }, duration);
  }
  function route(from, to, color, kind, pace) {
    if (motion.matches || document.hidden || !from || !to || from === to) return;
    const a = center(from);
    const b = center(to);
    const bend = kind === "trail" ? 28 : -32;
    const path = svg("path", {
      d: `M${a.x},${a.y} Q${(a.x + b.x) / 2},${(a.y + b.y) / 2 + bend} ${b.x},${b.y}`,
      stroke: color, class: kind === "trail" ? "night-path trail" : "night-path", fill: "none"
    });
    if (kind !== "trail" && typeof path.getPointAtLength === "function" && typeof path.animate === "function") {
      const length = path.getTotalLength();
      const orb = svg("g", { "aria-hidden": "true" });
      const sprite = document.createElementNS(svgNS, "g");
      sprite.setAttribute("class", "character-step");
      sprite.innerHTML = '<path class="character-body" d="M-8 7V0a8 8 0 0 1 16 0v7l-4 4-4-3-4 3Z"/><circle class="character-eyes" cx="-2.5" cy="1" r="1"/><circle class="character-eyes" cx="2.5" cy="1" r="1"/>';
      sprite.setAttribute("fill", color);
      orb.append(sprite);
      const points = Array.from({ length: 11 }, (_, i) => {
        const p = path.getPointAtLength(length * i / 10);
        return { transform: `translate(${p.x}px,${p.y}px)` };
      });
      const animation = orb.animate(points, { duration: 700 * pace, easing: "ease-out", fill: "forwards" });
      animations.add(animation);
      animation.onfinish = () => {
        animations.delete(animation);
        orb.remove();
        to.classList.add("door-open");
        after(400 * pace, () => to.classList.remove("door-open"));
      };
      animation.oncancel = () => animations.delete(animation);
    }
    after(1000 * pace, () => path.remove());
  }
  function highlightHouse(tile, kind, pace) {
    if (motion.matches || document.hidden) return;
    const className = "house-fx-" + kind;
    tile.style.setProperty("--impact-time", (920 * pace) + "ms");
    tile.classList.add(className);
    after(920 * pace, () => tile.classList.remove(className));
  }

  function show(event, me, pace = 1, drama = "") {
    const to = card(event.target);
    if (!to) return;
    const from = event.from ? card(event.from) : null;
    const color = colors[event.kind] || from?.dataset.color || "#fcce88";
    const walkColor = event.from === me ? "#ffffff" : from?.dataset.color ?? color;
    route(from, to, walkColor, event.kind, pace);
    const label = event.cards?.length ? event.cards.join(" · ") :
      event.label ?? (Number.isInteger(event.count) ? event.count + " lượt ghé" : labels[event.kind]);
    if (event.kind === "sorcerer") {
      pulse("lightning-flash");
      if (!motion.matches && !document.hidden) {
        const { x, y } = center(to);
        const bolt = svg("polyline", { points: `${x + 14},${y - 42} ${x - 8},${y - 8} ${x + 8},${y - 10} ${x - 13},${y + 29}`,
          fill: "none", class: "night-bolt", stroke: color });
        after(480 * pace, () => bolt.remove());
      }
    }
    if (drama) {
      highlightHouse(to, drama, pace);
      const duration = Math.min(820 * pace, 820);
      flash.style.setProperty("--flash-time", duration + "ms");
      pulse(drama + "-flash", duration);
      announce(drama, drama === "visitor" ? from?.querySelector(".player-name")?.title : to.querySelector(".player-name")?.title, pace);
    }
    if (["strike", "blocked", "caught"].includes(event.kind) && event.target === me && !motion.matches) {
      navigator.vibrate?.(70);
    }
    if (!label) return;
    const layer = to.querySelector(".card-fx-layer");
    if (!layer) return;
    const badge = document.createElement("span");
    badge.className = "night-badge fx-" + event.kind;
    badge.textContent = label;
    badge.style.setProperty("--effect-color", color);
    layer.append(badge);
    after(1200 * pace, () => badge.remove());
  }
  function update(state) {
    const phaseKey = [state.code, state.phase, state.round, state.phaseStartedAt].join("/");
    if (phaseKey === key) return;
    clear();
    key = phaseKey;
    grid.closest("#room").dataset.phase = state.phase;
    const elapsed = Math.max(0, state.now - (state.phaseStartedAt ?? state.now));
    if (state.phase === "replay") {
      const duration = state.deadline - state.phaseStartedAt || replayDefault;
      const scale = duration / replayDefault;
      const pace = Math.min(1, scale);
      const offsets = waveTimes.map(time => time * scale);
      const cleanupAt = 5000 * scale;
      const captions = ["Kích hoạt tại nhà", "Khống chế và theo dõi", "Xử lý kỹ năng", "Phân giải hạ sát"];
      stage.hidden = false;
      const waveClock = Math.max(0, offsets.findLastIndex(t => t <= elapsed));
      stage.textContent = captions[waveClock];
      for (let wave = waveClock; wave < offsets.length; wave++) {
        if (offsets[wave] + 950 * pace < elapsed) continue;
        after(offsets[wave] - elapsed, () => {

          stage.textContent = captions[wave];
          const batch = (state.me.replay ?? []).filter(event => event.wave === wave);
          const visitor = batch.find(event => dramaticCue(event, state.me.id) === "visitor");
          const impact = batch.find(event => dramaticCue(event, state.me.id) === "victim") ??
            batch.find(event => dramaticCue(event, state.me.id) === "striker");
          for (const event of batch) {
            if (event !== visitor && event !== impact) {
              show(event, state.me.id, pace);
            }
          }
          if (visitor) show(visitor, state.me.id, pace, "visitor");
          if (impact) {
            const reveal = () => show(impact, state.me.id, pace, dramaticCue(impact, state.me.id));
            if (visitor) after(620 * pace, reveal);
            else reveal();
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
  const clearRoutes = () => overlay.replaceChildren();
  window.addEventListener("scroll", clearRoutes, { passive: true });
  window.addEventListener("resize", clearRoutes);
  return { clear, update };
}


