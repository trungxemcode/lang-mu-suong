const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createLudoFx({ canvasEl, calloutEl, stageEl }) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvasEl?.getContext("2d") ?? null;
  let width = 1280;
  let height = 720;
  let rafId = 0;
  let calloutTimer = 0;
  let shakeTimer = 0;

  const sparks = [];
  const popups = [];
  const rings = [];
  const confetti = [];

  function resize() {
    if (!canvasEl || !stageEl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = stageEl.clientWidth || window.innerWidth || 1280;
    height = stageEl.clientHeight || window.innerHeight || 720;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function triggerCallout(title, subtitle = "", tone = "gold") {
    if (!calloutEl) return;
    calloutEl.dataset.tone = tone;
    calloutEl.innerHTML = `<strong>${title}</strong>${subtitle ? `<span>${subtitle}</span>` : ""}`;
    calloutEl.hidden = false;
    calloutEl.classList.remove("is-active");
    void calloutEl.offsetWidth;
    calloutEl.classList.add("is-active");
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => {
      calloutEl.classList.remove("is-active");
      calloutEl.hidden = true;
    }, 2200);
  }

  function triggerShake() {
    if (!stageEl || reducedMotion.matches) return;
    stageEl.classList.remove("is-shaking");
    void stageEl.offsetWidth;
    stageEl.classList.add("is-shaking");
    clearTimeout(shakeTimer);
    shakeTimer = setTimeout(() => stageEl.classList.remove("is-shaking"), 380);
  }

  function spawnPopup(x, y, text, color = "#fde047") {
    popups.push({ x, y, text, color, vy: -1.2, life: 1 });
  }

  function spawnRing(x, y, color = "251, 191, 36", maxR = 95) {
    if (reducedMotion.matches) return;
    rings.push({ x, y, r: 10, maxR, color, life: 1 });
  }

  function spawnSparks(x, y, color = "#fbbf24", count = 18) {
    if (reducedMotion.matches) return;
    const n = clamp(count, 6, 36);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.4 + Math.random() * 5.2;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.5,
        size: 3 + Math.random() * 4,
        color,
        life: 1
      });
    }
  }

  function burstVictory() {
    if (reducedMotion.matches) return;
    const palette = ["#e11d48", "#16a34a", "#eab308", "#0284c7", "#fde047", "#ffffff"];
    for (let i = 0; i < 100; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 6.8;
      confetti.push({
        x: width * 0.5 + (Math.random() - 0.5) * 180,
        y: height * 0.42 + (Math.random() - 0.5) * 80,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 4.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        size: 5 + Math.random() * 5,
        color: palette[i % palette.length],
        life: 1
      });
    }
  }

  function tick() {
    rafId = requestAnimationFrame(tick);
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * 0.15;
      rg.life -= 0.032;
      if (rg.life <= 0) { rings.splice(i, 1); continue; }
      ctx.save();
      ctx.strokeStyle = `rgba(${rg.color}, ${rg.life.toFixed(3)})`;
      ctx.lineWidth = 3.5 * rg.life;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.vx *= 0.96;
      sp.vy = sp.vy * 0.96 + 0.12;
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 0.028;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.14;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= 0.008;
      if (p.life <= 0) { confetti.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      ctx.restore();
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y += pop.vy;
      pop.life -= 0.017;
      if (pop.life <= 0) { popups.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop.life * 1.4);
      ctx.font = "900 18px 'Outfit', 'Be Vietnam Pro', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(8, 17, 31, 0.92)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  return {
    resize,
    start() {
      resize();
      if (!rafId) rafId = requestAnimationFrame(tick);
    },
    stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      sparks.length = 0;
      popups.length = 0;
      rings.length = 0;
      confetti.length = 0;
      clearTimeout(calloutTimer);
      clearTimeout(shakeTimer);
      if (calloutEl) calloutEl.hidden = true;
      stageEl?.classList.remove("is-shaking");
    },
    triggerCallout,
    triggerShake,
    spawnPopup,
    spawnRing,
    spawnSparks,
    burstVictory
  };
}
