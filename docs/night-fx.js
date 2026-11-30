const svgNS = "http://www.w3.org/2000/svg";
const replayDefault = 6500;
const waveTimes = [0, 600, 1400, 2200];
const walkTime = 1850;
const visitorReveal = 400;
const visitorWalk = 1600;
const visitorArrival = visitorReveal + visitorWalk - 230;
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

export function createNightEffects(grid, overlay, flash, stage, cue, soundButton, visitorSummary) {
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
    cue.querySelector("span").textContent = type === "striker" ? (name || "") : cues[type][1];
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
    visitorSummary.hidden = true;

    key = "";
  }
  function card(id) { return grid.querySelector('[data-player="' + CSS.escape(id) + '"]'); }
  function position(element, anchor = ".house-visual", foot = false) {
    const bounds = overlay.getBoundingClientRect();
    const r = (element.querySelector(anchor) ?? element).getBoundingClientRect();
    return { x: r.left + r.width / 2 - bounds.left, y: (foot ? r.bottom : r.top + r.height / 2) - bounds.top };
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
    tile.classList.add("door-open");
    after(560 * pace, () => tile.classList.remove("door-open"));
  }

  function walker(color) {
    const actor = svg("g", { "aria-hidden": "true" });
    const sprite = document.createElementNS(svgNS, "g");
    sprite.setAttribute("class", "character-step");
    sprite.innerHTML = '<path class="character-body" d="M-8 7V0a8 8 0 0 1 16 0v7l-4 4-4-3-4 3Z"/><circle class="character-eyes" cx="-2.5" cy="1" r="1"/><circle class="character-eyes" cx="2.5" cy="1" r="1"/>';
    sprite.setAttribute("fill", color);
    actor.append(sprite);
    return actor;
  }

  function visitorRoute(to, pace, index) {
    const end = position(to, ".house-door", true);
    const width = overlay.clientWidth;
    const height = overlay.clientHeight;
    const xSign = end.x < width / 2 ? 1 : -1;
    const ySign = end.y < height / 2 ? 1 : -1;
    const start = { x: end.x + xSign * (53 + 9 * (index % 3)), y: end.y + ySign * (56 - 8 * (index % 3)) };
    const light = svg("g", { class: "visitor-light", transform: `translate(${start.x},${start.y - 10})` });
    for (const [radius, className] of [[23, "visitor-halo"], [8, "visitor-spark"]]) {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("r", radius);
      circle.setAttribute("class", className);
      light.append(circle);
    }
    animateNode(light, [{ opacity: 0 }, { opacity: 1, offset: .36 }, { opacity: 0 }],
      (visitorReveal + 420) * pace, 0);
    const actor = walker("#c5c5d2");
    const at = (x, y, scale, opacity, offset) => ({ transform: `translate(${x}px,${y}px) scale(${scale})`, opacity, offset });
    animateNode(actor, [
      at(start.x, start.y - 10, .4, 0, 0),
      at(start.x, start.y - 10, 1.12, 1, .2),
      at(end.x + xSign * 10, end.y + 7, 1.12, 1, .84),
      at(end.x, end.y - 6, .58, 0, 1)
    ], visitorWalk * pace, visitorReveal * pace);
    after(visitorArrival * pace, () => openDoor(to, pace));
  }

  function route(from, to, color, kind, pace, index) {
    if (motion.matches || document.hidden) return;
    if (kind === "visitor") return visitorRoute(to, pace, index);
    if (!from || from === to) return;
    const a = position(from, ".house-door", true);
    const b = position(to, ".house-door", true);
    const bend = kind === "trail" ? 28 : -32;
    const path = svg("path", {
      d: `M${a.x},${a.y} Q${(a.x + b.x) / 2},${(a.y + b.y) / 2 + bend} ${b.x},${b.y}`,
      stroke: color, class: kind === "trail" ? "night-path trail" : "night-path", fill: "none"
    });
    if (kind !== "trail" && typeof path.getPointAtLength === "function") {
      const length = path.getTotalLength();
      const points = Array.from({ length: 13 }, (_, i) => {
        const p = path.getPointAtLength(length * i / 12);
        return { transform: `translate(${p.x}px,${p.y - 7}px)`, opacity: i === 12 ? 0 : 1 };
      });
      after((walkTime - 230) * pace, () => openDoor(to, pace));
      animateNode(walker(color), points, walkTime * pace, 0);
    }
    after((walkTime + 180) * pace, () => path.remove());
  }
  function highlightHouse(tile, kind, pace) {
    if (motion.matches || document.hidden) return;
    const className = "house-fx-" + kind;
    tile.style.setProperty("--impact-time", (920 * pace) + "ms");
    tile.classList.add(className);
    after(920 * pace, () => tile.classList.remove(className));
  }

  function show(event, me, pace = 1, drama = "", visitorIndex = 0) {
    const to = card(event.target);
    if (!to) return;
    const from = event.kind !== "visitor" && event.from ? card(event.from) : null;
    const color = colors[event.kind] || from?.dataset.color || "#fcce88";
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
      event.cards?.join(" · ") || (event.label ?? (Number.isInteger(event.count) ? event.count + " lượt ghé" : labels[event.kind]));
    if (event.kind === "sorcerer") {
      pulse("lightning-flash");
      if (!motion.matches && !document.hidden) {
        const { x, y } = position(to);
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
      announce(drama, drama === "striker" ? to.querySelector(".player-name")?.title : "", pace);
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
  function showVisitorTotal(count, past = false) {
    visitorSummary.textContent = count ? `Đêm ${past ? "qua" : "nay"} có ${count} người ghé nhà bạn.` : "Đêm qua không có ai ghé nhà bạn.";
    visitorSummary.hidden = false;
  }

  function update(state) {
    const phaseKey = [state.code, state.phase, state.round, state.phaseStartedAt].join("/");
    if (phaseKey === key) return;
    clear();
    key = phaseKey;
    grid.closest("#room").dataset.phase = state.phase;
    if (Number.isInteger(state.me.nightVisitors)) showVisitorTotal(state.me.nightVisitors, true);
    const elapsed = Math.max(0, state.now - (state.phaseStartedAt ?? state.now));
    if (state.phase === "replay") {
      const duration = state.deadline - state.phaseStartedAt || replayDefault;
      const scale = duration / replayDefault;
      const pace = Math.min(1, scale);
      const offsets = waveTimes.map(time => time * scale);
      const cleanupAt = 5000 * scale;
      const captions = ["Khóa cửa", "Đặt bẫy và theo dõi", "Xử lý kỹ năng", "Phân giải hạ sát"];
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
            batch.find(event => dramaticCue(event, state.me.id) === "striker");
          for (const event of batch) {
            if (!visitors.includes(event) && event !== impact) {
              show(event, state.me.id, pace);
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
  return { clear, update };
}


