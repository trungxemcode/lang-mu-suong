import { cardSvg } from "./liars-art.js?v=liars-2";

export function createLiarsFx({ canvasEl, cameraEl, flightLayerEl, stampEl, vignetteEl }) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvasEl?.getContext("2d") ?? null;
  let rafId = 0;
  let running = false;
  let width = 1280;
  let height = 720;
  let flashAlpha = 0;
  let flashColor = "255, 220, 150";
  let stampTimer = 0;
  let use3d = false;

  const dust = Array.from({ length: 28 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + (i % 3) * 0.75,
    vx: (Math.random() - 0.5) * 0.00012,
    vy: -0.00018 - Math.random() * 0.00024,
    phase: Math.random() * Math.PI * 2
  }));

  const smokeWisps = Array.from({ length: 12 }, (_, i) => ({
    x: 0.25 + (i / 12) * 0.5 + (Math.random() - 0.5) * 0.08,
    y: 0.3 + Math.random() * 0.65,
    vy: -0.00032 - Math.random() * 0.00025,
    amp: 14 + Math.random() * 24,
    freq: 0.0014 + Math.random() * 0.001,
    alpha: 0.04 + Math.random() * 0.055,
    width: 34 + Math.random() * 44,
    phase: Math.random() * Math.PI * 2
  }));

  const particles = [];

  function resize() {
    if (!canvasEl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvasEl.clientWidth || window.innerWidth || 1280;
    height = canvasEl.clientHeight || window.innerHeight || 720;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnParticles(count, originX, originY, palette, speedScale = 1, upward = 0) {
    if (reducedMotion.matches) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.5 + Math.random() * 5.5) * speedScale;
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + upward,
        size: 2 + Math.random() * 4.5,
        life: 1,
        decay: 0.015 + Math.random() * 0.025,
        color: palette[i % palette.length],
        gravity: upward < 0 ? -0.02 : 0.14
      });
    }
  }

  function drawFrame(t) {
    if (!running || !ctx) return;
    rafId = requestAnimationFrame(drawFrame);
    if (document.hidden) return;

    ctx.clearRect(0, 0, width, height);

    // 1. Soft feathered amber pendant glow (skipped when WebGL 3D volumetric beam renders)
    if (!use3d) {
      const sway = Math.sin(t * 0.00075) * (width * 0.015);
      const beamX = width * 0.5 + sway;
      const beamGrad = ctx.createRadialGradient(
        beamX, height * 0.14, 16,
        beamX, height * 0.42, Math.max(width, height) * 0.44
      );
      beamGrad.addColorStop(0, "rgba(255, 202, 110, 0.14)");
      beamGrad.addColorStop(0.45, "rgba(217, 119, 6, 0.05)");
      beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Rising cigarette smoke wisps
    for (const w of smokeWisps) {
      w.y += w.vy;
      if (w.y < -0.15) {
        w.y = 0.92;
        w.x = 0.25 + Math.random() * 0.5;
      }
      const px = w.x * width + Math.sin(t * w.freq + w.phase) * w.amp;
      const py = w.y * height;
      const g = ctx.createRadialGradient(px, py, 2, px, py, w.width);
      g.addColorStop(0, `rgba(215, 200, 185, ${w.alpha})`);
      g.addColorStop(1, "rgba(215, 200, 185, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, w.width, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Floating warm dust motes
    for (const d of dust) {
      d.x += d.vx + Math.sin(t * 0.001 + d.phase) * 0.00008;
      d.y += d.vy;
      if (d.y < 0.02) d.y = 0.9;
      if (d.x < 0.15) d.x = 0.85;
      if (d.x > 0.85) d.x = 0.15;
      const twinkle = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.003 + d.phase));
      ctx.fillStyle = `rgba(253, 224, 140, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(d.x * width, d.y * height, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Event burst particles (sparks, embers, gunsmoke, poison)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Muzzle / impact flash overlay
    if (flashAlpha > 0.005) {
      ctx.fillStyle = `rgba(${flashColor}, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      flashAlpha *= 0.84;
    }
  }

  function start() {
    if (running) return;
    resize();
    running = true;
    if (!reducedMotion.matches) rafId = requestAnimationFrame(drawFrame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  const PRESETS = {
    idle: { x: "0px", y: "0px", scale: "1", rot: "0deg" },
    deal: { x: "0px", y: "6px", scale: "1.02", rot: "0deg" },
    "turn-left": { x: "22px", y: "6px", scale: "1.035", rot: "-0.7deg" },
    "turn-top": { x: "0px", y: "14px", scale: "1.035", rot: "0deg" },
    "turn-right": { x: "-22px", y: "6px", scale: "1.035", rot: "0.7deg" },
    "turn-me": { x: "0px", y: "-6px", scale: "1.015", rot: "0deg" },
    reveal: { x: "0px", y: "-14px", scale: "1.06", rot: "0deg" },
    "penalty-aim": { x: "0px", y: "-18px", scale: "1.09", rot: "0deg" },
    "penalty-bang": { x: "0px", y: "10px", scale: "1.14", rot: "-1.2deg" }
  };

  function setCamera(mode) {
    if (!cameraEl) return;
    const cfg = (use3d || reducedMotion.matches) ? PRESETS.idle : (PRESETS[mode] ?? PRESETS.idle);
    cameraEl.style.setProperty("--cam-x", cfg.x);
    cameraEl.style.setProperty("--cam-y", cfg.y);
    cameraEl.style.setProperty("--cam-scale", cfg.scale);
    cameraEl.style.setProperty("--cam-rot", cfg.rot);
    if (vignetteEl) {
      vignetteEl.classList.toggle("is-aiming", mode === "penalty-aim");
      vignetteEl.classList.toggle("is-bang", mode === "penalty-bang");
    }
  }

  function set3dMode(enabled) {
    use3d = !!enabled;
    if (use3d) setCamera("idle");
  }

  const SEAT_ORIGINS = {
    left: [0.18, 0.35],
    top: [0.5, 0.22],
    right: [0.82, 0.35],
    me: [0.5, 0.88]
  };

  function animateCardThrow(fromSlot = "me", count = 1) {
    if (!flightLayerEl || reducedMotion.matches) return;
    const [sx, sy] = SEAT_ORIGINS[fromSlot] ?? SEAT_ORIGINS.me;
    const n = Math.min(3, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      const el = document.createElement("div");
      el.className = "fx-flying-card";
      el.innerHTML = cardSvg("A", { faceDown: true, small: true });
      flightLayerEl.appendChild(el);
      const endRot = (Math.random() - 0.5) * 32;
      const offsetX = (i - (n - 1) / 2) * 18;
      el.animate([
        {
          left: `${sx * 100}%`,
          top: `${sy * 100}%`,
          transform: "translate(-50%, -50%) scale(0.92) rotate(0deg)",
          opacity: 0.95
        },
        {
          left: `calc(50% + ${offsetX * 0.5}px)`,
          top: "38%",
          transform: `translate(-50%, -50%) scale(1.12) rotate(${endRot * 0.5}deg)`,
          opacity: 1,
          offset: 0.5
        },
        {
          left: `calc(50% + ${offsetX}px)`,
          top: "52%",
          transform: `translate(-50%, -50%) scale(0.76) rotate(${endRot}deg)`,
          opacity: 0
        }
      ], {
        duration: 420,
        delay: i * 75,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards"
      }).onfinish = () => el.remove();
    }
  }

  function animateDeal(slots = ["left", "top", "right", "me"]) {
    if (!flightLayerEl || reducedMotion.matches) return;
    slots.forEach((slot, idx) => {
      const [tx, ty] = SEAT_ORIGINS[slot] ?? SEAT_ORIGINS.me;
      const el = document.createElement("div");
      el.className = "fx-flying-card";
      el.innerHTML = cardSvg("A", { faceDown: true, small: true });
      flightLayerEl.appendChild(el);
      el.animate([
        { left: "50%", top: "48%", transform: "translate(-50%,-50%) scale(0.7) rotate(0deg)", opacity: 0.95 },
        { left: `${tx * 100}%`, top: `${ty * 100}%`, transform: "translate(-50%,-50%) scale(0.85) rotate(160deg)", opacity: 0 }
      ], {
        duration: 480,
        delay: idx * 95,
        easing: "cubic-bezier(0.25, 0.8, 0.25, 1)",
        fill: "forwards"
      }).onfinish = () => el.remove();
    });
  }

  function triggerShoutStamp(text, kind = "lie") {
    if (!stampEl) return;
    clearTimeout(stampTimer);
    stampEl.textContent = text;
    stampEl.className = `shout-stamp is-${kind}`;
    stampEl.hidden = false;
    void stampEl.offsetWidth;
    stampEl.classList.add("is-active");
    stampTimer = setTimeout(() => {
      stampEl.hidden = true;
      stampEl.classList.remove("is-active");
    }, 1150);
  }

  function burstMuzzleFlash(bang = true) {
    if (bang) {
      flashColor = "255, 224, 150";
      flashAlpha = 0.88;
      spawnParticles(64, width * 0.44, height * 0.48, ["#ffffff", "#fde047", "#f97316", "#ef4444"], 2.2, -1.0);
      spawnParticles(28, width * 0.44, height * 0.48, ["rgba(200,195,190,0.5)", "rgba(85,80,75,0.45)"], 0.85, -2.4);
    } else {
      flashColor = "186, 230, 253";
      flashAlpha = 0.16;
      spawnParticles(14, width * 0.5, height * 0.46, ["#e0f2fe", "#94a3b8"], 0.9, -0.6);
    }
  }

  function burstDevilFire() {
    flashColor = "220, 38, 38";
    flashAlpha = 0.48;
    spawnParticles(45, width * 0.5, height * 0.65, ["#ef4444", "#f97316", "#fde047", "#991b1b"], 1.3, -2.6);
  }

  function burstPoisonMist() {
    flashColor = "34, 197, 94";
    flashAlpha = 0.28;
    spawnParticles(32, width * 0.5, height * 0.52, ["#4ade80", "#16a34a", "#bbf7d0"], 0.9, -1.8);
  }

  window.addEventListener("resize", resize);

  return {
    start,
    stop,
    resize,
    set3dMode,
    setCamera,
    animateCardThrow,
    animateDeal,
    triggerShoutStamp,
    burstMuzzleFlash,
    burstDevilFire,
    burstPoisonMist
  };
}
