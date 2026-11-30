const svgNS = "http://www.w3.org/2000/svg";
const replayDefault = 6500;
const waveTimes = [0, 600, 1400, 2200];
const labels = {
  visitor: "Có khách", survivor: "Khiên", sorcerer: "Tia sét", trapper: "Đặt bẫy",
  caught: "Dính bẫy", blocked: "Bị khóa cửa", police: "Khóa cửa", lookout: "Canh gác",
  tracker: "Dấu sơn", investigator: "Điều tra", doctor: "Bảo vệ", blamer: "Gán tội",
  snitch: "Công bố vai", provoker: "+2 phiếu", cleaner: "Che danh tính", strike: "Bị loại",
  serial: "Ám sát", thief: "Trộm vai", transfer: "Đã đổi vai", haunter: "Dấu nến", heal: "+"
};
const colors = {
  trail: "#63ead2", tracker: "#63ead2", heal: "#77efaa", survivor: "#6ad6f0",
  caught: "#f5a16d", strike: "#ea7588", sorcerer: "#ffe0a1", blamer: "#e68dbd",
  haunter: "#cfa2ff", transfer: "#cfa2ff"
};

export function createNightEffects(grid, overlay, flash, stage) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const timers = new Set();
  const animations = new Set();
  let key = "";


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
    grid.querySelectorAll(".door-open").forEach(card => card.classList.remove("door-open"));
    flash.className = "";
    stage.hidden = true;

    key = "";
  }
  function card(id) { return grid.querySelector('[data-player="' + CSS.escape(id) + '"]'); }
  function center(element) {
    const r = element.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function svg(tag, attrs) {
    const el = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    overlay.append(el);
    return el;
  }
  function pulse(type) {
    if (motion.matches || document.hidden) return;
    flash.className = type;
    after(260, () => { flash.className = ""; });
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
      const orb = svg("circle", { r: 5, fill: color });
      const points = Array.from({ length: 11 }, (_, i) => {
        const p = path.getPointAtLength(length * i / 10);
        return { transform: `translate(${p.x}px,${p.y}px)` };
      });
      const animation = orb.animate(points, { duration: 520 * pace, easing: "ease-out", fill: "forwards" });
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
  function show(event, me, pace = 1) {
    const to = card(event.target);
    if (!to) return;
    const from = event.from ? card(event.from) : null;
    const color = colors[event.kind] || from?.dataset.color || "#fcce88";
    route(from, to, color, event.kind, pace);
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
    if (event.kind === "strike" && event.target === me) pulse("strike-flash");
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
    layer.replaceChildren(badge);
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
          for (const event of state.me.replay ?? []) {
            if (event.wave === wave) show(event, state.me.id, pace);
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


