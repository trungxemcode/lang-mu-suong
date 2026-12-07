import { unoCardSvg, unoCardBackSvg, hudIconSvg } from "./uno-art.js?v=uno-5";
import { createUnoRoom3D, generateFeltTextureUrl } from "./uno-room3d.js?v=uno-5";

const COLOR_RGB = {
  R: [244, 63, 94],
  Y: [250, 204, 21],
  G: [34, 197, 94],
  B: [59, 130, 246]
};

const COLOR_HEX = {
  R: ["#fb7185", "#f43f5e", "#fecdd3"],
  Y: ["#fde047", "#eab308", "#fef08a"],
  G: ["#4ade80", "#16a34a", "#bbf7d0"],
  B: ["#60a5fa", "#2563eb", "#bfdbfe"]
};

const ALL_COLORS = ["#f43f5e", "#facc15", "#22c55e", "#3b82f6"];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createUnoFx({
  canvasEl, roomCanvasEl, feltEl, stageEl, viewportEl,
  flightLayerEl, calloutEl, discardEl, drawEl, dockEl, arenaEl
}) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvasEl?.getContext("2d") ?? null;
  const room3d = roomCanvasEl ? createUnoRoom3D(roomCanvasEl) : null;
  if (feltEl) {
    try {
      feltEl.style.setProperty("--felt-tex", `url("${generateFeltTextureUrl()}")`);
    } catch {}
  }
  let rafId = 0;
  let running = false;
  let width = 1280;
  let height = 720;
  let worldScale = 1;
  let currentRgb = [22, 163, 74];
  let targetRgb = [22, 163, 74];
  let flashAlpha = 0;
  let flashRgb = "255, 255, 255";
  let calloutTimer = 0;

  // First-Person Seated Head Camera State (Table stays stationary)
  let curYaw = 0;
  let targetYaw = 0;
  let curPitch = 0;
  let targetPitch = 0;
  let autoFollow = true;
  let userLockedUntil = 0;
  let dragging = false;
  let pointerId = null;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;

  const dust = Array.from({ length: 24 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + (i % 3) * 0.65,
    vx: (Math.random() - 0.5) * 0.00011,
    vy: -0.00014 - Math.random() * 0.00016,
    phase: Math.random() * Math.PI * 2
  }));

  const rings = [];
  const particles = [];

  function applyCameraCss() {
    if (!viewportEl) return;
    viewportEl.style.setProperty("--head-yaw", `${curYaw.toFixed(2)}deg`);
    viewportEl.style.setProperty("--head-pitch", `${curPitch.toFixed(2)}deg`);
  }

  function resize() {
    room3d?.resize();
    if (!canvasEl || !stageEl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = stageEl.clientWidth || window.innerWidth || 1280;
    height = stageEl.clientHeight || window.innerHeight || 720;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setWorldScale(scale) {
    worldScale = clamp(Number(scale) || 1, 0.45, 1.35);
  }

  function centerOf(el, fallbackX = 0.5, fallbackY = 0.5) {
    if (!stageEl) return { x: width * fallbackX, y: height * fallbackY };
    const sr = stageEl.getBoundingClientRect();
    if (!el) return { x: sr.width * fallbackX, y: sr.height * fallbackY };
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return { x: sr.width * fallbackX, y: sr.height * fallbackY };
    return {
      x: r.left - sr.left + r.width / 2,
      y: r.top - sr.top + r.height / 2
    };
  }

  function anchorOf(playerId) {
    if (playerId && stageEl) {
      const seat = stageEl.querySelector(`[data-seat-id="${CSS.escape(playerId)}"]`);
      if (seat) return centerOf(seat, 0.5, 0.28);
    }
    return centerOf(dockEl, 0.5, 0.88);
  }

  function setActiveColor(code) {
    targetRgb = COLOR_RGB[code] ?? [22, 163, 74];
  }

  function spawnRing(x, y, rgb, maxR = 135) {
    if (reducedMotion.matches) return;
    rings.push({ x, y, r: 22, maxR, rgb, life: 1 });
  }

  function spawnSparks(x, y, palette, count = 14, speed = 4.2, confetti = false) {
    if (reducedMotion.matches) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.45 + Math.random() * 0.9) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (confetti ? 3.2 : 0.6),
        size: confetti ? 4 + Math.random() * 4 : 2 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        life: 1,
        decay: confetti ? 0.01 + Math.random() * 0.01 : 0.024 + Math.random() * 0.022,
        gravity: confetti ? 0.12 : 0.08,
        drag: confetti ? 0.985 : 0.96,
        color: palette[i % palette.length],
        confetti
      });
    }
  }

  function drawFrame(t) {
    if (!running) return;
    rafId = requestAnimationFrame(drawFrame);
    if (document.hidden) return;

    // 1. Update smooth spring-damped First-Person Head Camera + 3D Speakeasy Room
    const lerp = dragging ? 0.42 : 0.13;
    curYaw += (targetYaw - curYaw) * lerp;
    curPitch += (targetPitch - curPitch) * lerp;
    applyCameraCss();

    // 2. Smoothly blend bounce/spotlight tint toward activeColor
    for (let i = 0; i < 3; i++) {
      currentRgb[i] += (targetRgb[i] - currentRgb[i]) * 0.06;
    }
    room3d?.render({ time: t, yaw: curYaw, pitch: curPitch, worldScale, activeRgb: currentRgb });

    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Subtle localized center color aura right over discard stack (not full-screen green wash)
    const [r, g, b] = currentRgb.map(Math.round);
    const dPos = centerOf(discardEl, 0.54, 0.54);
    const pulse = 1 + Math.sin(t * 0.0018) * 0.06;
    const auraR = Math.min(width, height) * 0.22 * pulse;
    const aura = ctx.createRadialGradient(dPos.x, dPos.y, 6, dPos.x, dPos.y, auraR);
    aura.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.14)`);
    aura.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.04)`);
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    // 3. Subtle floating lounge dust motes
    if (!reducedMotion.matches) {
      for (const d of dust) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < 0.04) d.y = 0.94;
        if (d.x < 0.04) d.x = 0.96;
        if (d.x > 0.96) d.x = 0.04;
        const alpha = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 0.0025 + d.phase));
        ctx.fillStyle = `rgba(253, 230, 180, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(d.x * width, d.y * height, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Expanding shockwave rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.life -= 0.035;
      ring.r += (ring.maxR - ring.r) * 0.14;
      if (ring.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = `rgba(${ring.rgb[0]}, ${ring.rgb[1]}, ${ring.rgb[2]}, ${(ring.life * 0.65).toFixed(3)})`;
      ctx.lineWidth = 2 + ring.life * 4;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Sparks & Confetti
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      if (p.confetti) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + p.life * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Soft screen flash
    if (flashAlpha > 0.008) {
      ctx.fillStyle = `rgba(${flashRgb}, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      flashAlpha *= 0.85;
    }
  }

  // First-person pointer drag to glance left/right and slightly up/down
  function onPointerDown(e) {
    if (!viewportEl || e.button > 0) return;
    if (e.target.closest("button, input, select, a, .player-dock, .stage-hud, .modal-backdrop, .camera-controls, .chat-popover, .menu-popover")) {
      return;
    }
    pointerId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragging = false;
  }

  function onPointerMove(e) {
    if (pointerId === null || e.pointerId !== pointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (!dragging) {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 4) return;
      dragging = true;
      viewportEl?.classList.add("is-dragging");
      try { viewportEl?.setPointerCapture(pointerId); } catch {}
    }
    userLockedUntil = Date.now() + 6_000;
    targetYaw = clamp(targetYaw - dx * 0.13, -38, 38);
    targetPitch = clamp(targetPitch + dy * 0.07, -10, 12);
  }

  function onPointerUp(e) {
    if (pointerId === null || e.pointerId !== pointerId) return;
    if (dragging) {
      try { viewportEl?.releasePointerCapture(pointerId); } catch {}
    }
    pointerId = null;
    dragging = false;
    viewportEl?.classList.remove("is-dragging");
  }

  if (viewportEl) {
    viewportEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  function start() {
    if (running) return;
    resize();
    applyCameraCss();
    running = true;
    rafId = requestAnimationFrame(drawFrame);
  }

  function stop() {
    running = false;
    dragging = false;
    pointerId = null;
    viewportEl?.classList.remove("is-dragging");
    cancelAnimationFrame(rafId);
    rings.length = 0;
    particles.length = 0;
    if (flightLayerEl) flightLayerEl.innerHTML = "";
  }

  function lookBy(dYaw) {
    userLockedUntil = Date.now() + 6_000;
    targetYaw = clamp(targetYaw + dYaw, -38, 38);
  }

  function resetLook() {
    userLockedUntil = 0;
    targetYaw = 0;
    targetPitch = 0;
  }

  function toggleAutoFollow() {
    autoFollow = !autoFollow;
    if (autoFollow) userLockedUntil = 0;
    return autoFollow;
  }

  function lookAtSeatAngle(angleDeg, isMe = false) {
    if (!autoFollow || dragging || Date.now() < userLockedUntil || reducedMotion.matches) return;
    if (isMe) {
      targetYaw = 0;
      targetPitch = -2;
      return;
    }
    targetYaw = clamp(angleDeg * 0.32, -26, 26);
    targetPitch = 1.5;
  }

  function getCameraState() {
    return { yaw: curYaw, pitch: curPitch, autoFollow };
  }

  function animateCardPlay(actorId, card) {
    const end = centerOf(discardEl, 0.54, 0.45);
    const colorCode = card?.color && COLOR_RGB[card.color] ? card.color : null;
    const rgb = colorCode ? COLOR_RGB[colorCode] : targetRgb;
    const palette = colorCode ? COLOR_HEX[colorCode] : ALL_COLORS;

    if (!flightLayerEl || reducedMotion.matches || !card) {
      spawnRing(end.x, end.y, rgb, 120);
      spawnSparks(end.x, end.y, palette, 12, 3.8);
      return;
    }

    const startPt = anchorOf(actorId);
    const el = document.createElement("div");
    el.className = "fx-flying-card";
    el.innerHTML = unoCardSvg(card);
    flightLayerEl.appendChild(el);

    const midX = (startPt.x + end.x) / 2;
    const midY = Math.min(startPt.y, end.y) - 44;
    const tilt = (Math.random() - 0.5) * 16;

    const anim = el.animate([
      {
        left: `${startPt.x}px`,
        top: `${startPt.y}px`,
        transform: "translate(-50%, -50%) perspective(700px) rotateX(18deg) scale(0.72) rotate(-8deg)",
        opacity: 0.96
      },
      {
        left: `${midX}px`,
        top: `${midY}px`,
        transform: `translate(-50%, -50%) perspective(700px) rotateX(34deg) scale(1.14) rotate(${tilt * 0.5}deg)`,
        opacity: 1,
        offset: 0.55
      },
      {
        left: `${end.x}px`,
        top: `${end.y}px`,
        transform: `translate(-50%, -50%) perspective(700px) rotateX(22deg) scale(0.96) rotate(${tilt}deg)`,
        opacity: 0.95
      }
    ], {
      duration: 340,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      fill: "forwards"
    });
    anim.onfinish = () => {
      el.remove();
      spawnRing(end.x, end.y, rgb, 135);
      spawnSparks(end.x, end.y, palette, 14, 4.2);
      if (discardEl) {
        discardEl.classList.remove("fx-card-land");
        void discardEl.offsetWidth;
        discardEl.classList.add("fx-card-land");
      }
    };
  }

  function animateCardDraw(targetId, count = 1) {
    if (!flightLayerEl || reducedMotion.matches) return;
    const startPt = centerOf(drawEl, 0.44, 0.45);
    const end = anchorOf(targetId);
    const n = Math.min(6, Math.max(1, count));

    for (let i = 0; i < n; i++) {
      const el = document.createElement("div");
      el.className = "fx-flying-card is-back";
      el.innerHTML = unoCardBackSvg();
      flightLayerEl.appendChild(el);
      const rot = (Math.random() - 0.5) * 24;
      const anim = el.animate([
        {
          left: `${startPt.x}px`,
          top: `${startPt.y}px`,
          transform: "translate(-50%, -50%) perspective(700px) rotateX(24deg) scale(0.88) rotate(0deg)",
          opacity: 0.98
        },
        {
          left: `${end.x}px`,
          top: `${end.y}px`,
          transform: `translate(-50%, -50%) perspective(700px) rotateX(12deg) scale(0.6) rotate(${rot}deg)`,
          opacity: 0.15
        }
      ], {
        duration: 350,
        delay: i * 65,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards"
      });
      anim.onfinish = () => el.remove();
    }
  }

  function animateDeal(playerIds = []) {
    if (!flightLayerEl || reducedMotion.matches || !playerIds.length) return;
    const startPt = centerOf(drawEl, 0.44, 0.45);
    playerIds.slice(0, 10).forEach((id, idx) => {
      const end = anchorOf(id);
      const el = document.createElement("div");
      el.className = "fx-flying-card is-back";
      el.innerHTML = unoCardBackSvg();
      flightLayerEl.appendChild(el);
      el.animate([
        { left: `${startPt.x}px`, top: `${startPt.y}px`, transform: "translate(-50%, -50%) perspective(700px) rotateX(25deg) scale(0.85) rotate(0deg)", opacity: 0.95 },
        { left: `${end.x}px`, top: `${end.y}px`, transform: "translate(-50%, -50%) perspective(700px) rotateX(10deg) scale(0.55) rotate(140deg)", opacity: 0 }
      ], {
        duration: 380,
        delay: idx * 55,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "forwards"
      }).onfinish = () => el.remove();
    });
  }

  function burstWild(chosenColor) {
    const end = centerOf(discardEl, 0.54, 0.45);
    const rgb = COLOR_RGB[chosenColor] ?? [255, 255, 255];
    flashRgb = `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`;
    flashAlpha = 0.18;
    spawnRing(end.x, end.y, rgb, 180);
    spawnSparks(end.x, end.y, ALL_COLORS, 30, 5.4, false);
  }

  function burstUno(actorId) {
    const pt = anchorOf(actorId);
    flashRgb = "250, 204, 21";
    flashAlpha = 0.22;
    spawnRing(pt.x, pt.y, [250, 204, 21], 165);
    spawnSparks(pt.x, pt.y, ["#fde047", "#f43f5e", "#ffffff"], 38, 6.2, true);
  }

  function burstVictory(scale = 1) {
    if (reducedMotion.matches) return;
    flashRgb = "250, 204, 21";
    flashAlpha = 0.24 * scale;
    const count = Math.round(70 * scale);
    spawnSparks(width * 0.25, height * 0.35, ALL_COLORS, Math.round(count / 2), 6.5, true);
    spawnSparks(width * 0.75, height * 0.35, ALL_COLORS, Math.round(count / 2), 6.5, true);
  }

  function flashReverse(direction, colorCode) {
    const ringEl = stageEl?.querySelector("#direction-ring");
    if (ringEl) {
      ringEl.classList.remove("is-reversing");
      void ringEl.offsetWidth;
      ringEl.classList.add("is-reversing");
    }
    const end = centerOf(discardEl, 0.54, 0.45);
    const rgb = COLOR_RGB[colorCode] ?? targetRgb;
    spawnRing(end.x, end.y, rgb, 190);
  }

  function pulseSeat(playerId, kind = "penalty") {
    if (!stageEl || !playerId) return;
    const seat = stageEl.querySelector(`[data-seat-id="${CSS.escape(playerId)}"]`);
    if (!seat) return;
    const cls = `fx-hit-${kind}`;
    seat.classList.remove("fx-hit-skip", "fx-hit-penalty", "fx-hit-uno");
    void seat.offsetWidth;
    seat.classList.add(cls);
  }

  function shakeStage(intensity = "light") {
    if (!arenaEl || reducedMotion.matches) return;
    const cls = intensity === "heavy" ? "fx-shake-heavy" : "fx-shake-light";
    arenaEl.classList.remove("fx-shake-light", "fx-shake-heavy");
    void arenaEl.offsetWidth;
    arenaEl.classList.add(cls);
  }

  function triggerCallout(title, subtitle = "", kind = "uno") {
    if (!calloutEl) return;
    clearTimeout(calloutTimer);
    const iconName = kind === "skip" ? "skip"
      : kind === "reverse" ? "cw"
      : kind === "wild" ? "sparkles"
      : kind === "guilty" ? "trophy"
      : "bolt";
    calloutEl.className = `uno-callout is-${kind}`;
    calloutEl.innerHTML = `
      <span class="callout-icon">${hudIconSvg(iconName, 22)}</span>
      <div class="callout-copy">
        <strong>${title}</strong>
        ${subtitle ? `<span>${subtitle}</span>` : ""}
      </div>
    `;
    calloutEl.hidden = false;
    void calloutEl.offsetWidth;
    calloutEl.classList.add("is-active");
    calloutTimer = setTimeout(() => {
      calloutEl.classList.remove("is-active");
      calloutEl.hidden = true;
    }, 1350);
  }

  window.addEventListener("resize", resize);

  return {
    start,
    stop,
    resize,
    setWorldScale,
    setActiveColor,
    lookBy,
    resetLook,
    toggleAutoFollow,
    lookAtSeatAngle,
    getCameraState,
    animateCardPlay,
    animateCardDraw,
    animateDeal,
    burstWild,
    burstUno,
    burstVictory,
    flashReverse,
    pulseSeat,
    shakeStage,
    triggerCallout
  };
}
