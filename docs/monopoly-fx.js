const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function createMonopolyFx({ canvasEl, calloutEl, stageEl }) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvasEl?.getContext("2d") ?? null;
  let width = 1280;
  let height = 720;
  let rafId = 0;
  let calloutTimer = 0;

  const coins = [];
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
    }, 2100);
  }

  function spawnCashPopup(x, y, text, color = "#4ade80") {
    popups.push({
      x,
      y,
      text,
      color,
      vy: -1.15,
      life: 1
    });
  }

  function spawnCoinStream(fromPt, toPt, count = 12) {
    if (reducedMotion.matches) return;
    const n = clamp(count, 4, 24);
    for (let i = 0; i < n; i++) {
      coins.push({
        sx: fromPt.x + (Math.random() - 0.5) * 16,
        sy: fromPt.y + (Math.random() - 0.5) * 16,
        tx: toPt.x + (Math.random() - 0.5) * 14,
        ty: toPt.y + (Math.random() - 0.5) * 14,
        t: -i * 0.06,
        arc: 48 + Math.random() * 44
      });
    }
  }

  function spawnRing(x, y, color = "251, 191, 36", maxR = 110) {
    if (reducedMotion.matches) return;
    rings.push({ x, y, r: 12, maxR, color, life: 1 });
  }

  function burstVictory() {
    if (reducedMotion.matches) return;
    const palette = ["#f59e0b", "#10b981", "#38bdf8", "#f43f5e", "#a855f7", "#fde047"];
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      confetti.push({
        x: width * 0.5 + (Math.random() - 0.5) * 160,
        y: height * 0.42 + (Math.random() - 0.5) * 80,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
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

    // Expanding rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * 0.14;
      rg.life -= 0.032;
      if (rg.life <= 0) { rings.splice(i, 1); continue; }
      ctx.save();
      ctx.strokeStyle = `rgba(${rg.color}, ${rg.life.toFixed(3)})`;
      ctx.lineWidth = 3 * rg.life;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Flying gold coins
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.t += 0.045;
      if (c.t < 0) continue;
      if (c.t >= 1) { coins.splice(i, 1); continue; }
      const x = c.sx + (c.tx - c.sx) * c.t;
      const y = c.sy + (c.ty - c.sy) * c.t - Math.sin(c.t * Math.PI) * c.arc;
      ctx.save();
      ctx.fillStyle = "#fbbf24";
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 8, 6, c.t * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Confetti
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

    // Floating money popups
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
      ctx.strokeStyle = "rgba(8, 17, 31, 0.9)";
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
      coins.length = 0;
      popups.length = 0;
      rings.length = 0;
      confetti.length = 0;
      clearTimeout(calloutTimer);
      if (calloutEl) calloutEl.hidden = true;
    },
    triggerCallout,
    spawnCashPopup,
    spawnCoinStream,
    spawnRing,
    burstVictory
  };
}
