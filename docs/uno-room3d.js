// Real-time WebGL 1 3D Speakeasy / Tavern Room Renderer + Baize Felt Generator
// Synchronized 1:1 with CSS perspective (900px, origin 50% 47%, head yaw/pitch)

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function drawWoodPlanks(ctx, x, y, w, h, baseHex, darkHex, vertical = false, step = 28) {
  ctx.save();
  ctx.fillStyle = baseHex;
  ctx.fillRect(x, y, w, h);

  const count = Math.ceil((vertical ? w : h) / step);
  for (let i = 0; i < count; i++) {
    const shade = ((i * 37) % 11) - 5;
    ctx.fillStyle = shade > 0
      ? `rgba(255, 215, 160, ${(shade * 0.008).toFixed(3)})`
      : `rgba(0, 0, 0, ${(-shade * 0.014).toFixed(3)})`;
    if (vertical) {
      ctx.fillRect(x + i * step, y, step, h);
    } else {
      ctx.fillRect(x, y + i * step, w, step);
    }

    ctx.fillStyle = darkHex;
    if (vertical) {
      ctx.fillRect(x + i * step, y, 2, h);
    } else {
      ctx.fillRect(x, y + i * step, w, 2);
    }
  }
  ctx.restore();
}

function drawBrickWall(ctx, x, y, w, h) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, "#1d100d");
  grad.addColorStop(0.55, "#2b1612");
  grad.addColorStop(1, "#180c09");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const bw = 46;
  const bh = 20;
  let row = 0;
  for (let py = y; py < y + h; py += bh) {
    const offset = (row % 2) * (bw * 0.5);
    for (let px = x - bw; px < x + w + bw; px += bw) {
      const hash = Math.abs(Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1;
      const r = Math.round(44 + hash * 26);
      const g = Math.round(20 + hash * 12);
      const b = Math.round(16 + hash * 10);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(px + offset + 2, py + 2, bw - 3, bh - 3);
      if (hash > 0.72) {
        ctx.fillStyle = "rgba(255, 195, 130, 0.04)";
        ctx.fillRect(px + offset + 2, py + 2, bw - 3, 2);
      }
    }
    row++;
  }
  ctx.restore();
}

function drawWainscoting(ctx, x, y, w, h, panels = 8) {
  ctx.save();
  const railGrad = ctx.createLinearGradient(0, y, 0, y + h);
  railGrad.addColorStop(0, "#4a2513");
  railGrad.addColorStop(0.08, "#2c150a");
  railGrad.addColorStop(1, "#140804");
  ctx.fillStyle = railGrad;
  ctx.fillRect(x, y, w, h);

  // Brass & oak chair rail
  ctx.fillStyle = "#6c3a1e";
  ctx.fillRect(x, y, w, 10);
  ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
  ctx.fillRect(x, y + 10, w, 2);

  const pad = 18;
  const pw = (w - pad * (panels + 1)) / panels;
  const py = y + 24;
  const ph = h - 42;
  for (let i = 0; i < panels; i++) {
    const px = x + pad + i * (pw + pad);
    ctx.fillStyle = "#1c0d06";
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = "#562c16";
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 8, py + 8, pw - 16, ph - 16);
  }
  ctx.restore();
}

function drawWallSconce(ctx, cx, cy) {
  ctx.save();
  // Warm glow pool on masonry
  const pool = ctx.createRadialGradient(cx, cy - 10, 8, cx, cy, 185);
  pool.addColorStop(0, "rgba(255, 224, 145, 0.72)");
  pool.addColorStop(0.28, "rgba(245, 158, 11, 0.26)");
  pool.addColorStop(0.68, "rgba(180, 83, 9, 0.08)");
  pool.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = pool;
  ctx.fillRect(cx - 190, cy - 190, 380, 380);

  // Brass backplate & arm
  ctx.fillStyle = "#78350f";
  ctx.fillRect(cx - 10, cy + 6, 20, 34);
  ctx.fillStyle = "#d97706";
  ctx.fillRect(cx - 6, cy + 9, 12, 26);

  // Frosted amber glass shade
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy - 16);
  ctx.lineTo(cx + 16, cy - 16);
  ctx.lineTo(cx + 10, cy + 10);
  ctx.lineTo(cx - 10, cy + 10);
  ctx.closePath();
  const shadeGrad = ctx.createLinearGradient(cx, cy - 16, cx, cy + 10);
  shadeGrad.addColorStop(0, "#fef3c7");
  shadeGrad.addColorStop(0.55, "#f59e0b");
  shadeGrad.addColorStop(1, "#92400e");
  ctx.fillStyle = shadeGrad;
  ctx.fill();
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawFramedPainting(ctx, x, y, w, h, variant = 0) {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(x + 6, y + 8, w, h);

  // Carved gilt frame
  const fg = ctx.createLinearGradient(x, y, x + w, y + h);
  fg.addColorStop(0, "#784f1d");
  fg.addColorStop(0.5, "#b48334");
  fg.addColorStop(1, "#4e300d");
  ctx.fillStyle = fg;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = "rgba(254, 240, 138, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

  // Inner dark canvas art
  const ix = x + 12;
  const iy = y + 12;
  const iw = w - 24;
  const ih = h - 24;
  const bg = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  if (variant === 0) {
    bg.addColorStop(0, "#1c2833");
    bg.addColorStop(0.65, "#3e2723");
    bg.addColorStop(1, "#140d0a");
  } else {
    bg.addColorStop(0, "#241914");
    bg.addColorStop(0.6, "#4a2518");
    bg.addColorStop(1, "#130906");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(ix, iy, iw, ih);

  // Silhouette artwork (card club / moon / bottle still-life)
  ctx.fillStyle = "rgba(251, 191, 36, 0.18)";
  ctx.beginPath();
  ctx.arc(ix + iw * 0.68, iy + ih * 0.32, Math.min(iw, ih) * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.moveTo(ix, iy + ih * 0.72);
  ctx.quadraticCurveTo(ix + iw * 0.45, iy + ih * 0.48, ix + iw, iy + ih * 0.68);
  ctx.lineTo(ix + iw, iy + ih);
  ctx.lineTo(ix, iy + ih);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBottleRow(ctx, x, y, w, shelfY, seed = 1) {
  const colors = [
    ["#d97706", "#78350f"],
    ["#15803d", "#052e16"],
    ["#b91c1c", "#450a0a"],
    ["#eab308", "#713f12"],
    ["#0f766e", "#042f2e"]
  ];
  let cx = x + 12;
  let i = 0;
  while (cx < x + w - 20) {
    const bw = 13 + ((i * 7 + seed * 3) % 7);
    const bh = 38 + ((i * 11 + seed * 5) % 18);
    const [hi, lo] = colors[(i + seed) % colors.length];
    const by = shelfY - bh;

    const g = ctx.createLinearGradient(cx, by, cx + bw, shelfY);
    g.addColorStop(0, hi);
    g.addColorStop(0.65, lo);
    g.addColorStop(1, "#090503");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(cx, by + 13, bw, bh - 13, 3);
    ctx.fill();
    // Neck
    ctx.fillRect(cx + bw * 0.3, by, bw * 0.4, 15);
    // Foil cap
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(cx + bw * 0.28, by - 2, bw * 0.44, 5);
    // Paper label
    ctx.fillStyle = "rgba(254, 243, 199, 0.85)";
    ctx.fillRect(cx + 2, by + 20, bw - 4, 12);
    // Specular edge
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(cx + 2, by + 15, 2, bh - 19);

    cx += bw + 7 + ((i * 3) % 5);
    i++;
  }
}

function buildBackWallTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");

  drawBrickWall(ctx, 0, 0, 1024, 345);
  drawWainscoting(ctx, 0, 340, 1024, 172, 10);

  // Dark carved oak pilasters framing the bar bay
  for (const px of [12, 286, 714, 988]) {
    const pg = ctx.createLinearGradient(px, 0, px + 24, 0);
    pg.addColorStop(0, "#140905");
    pg.addColorStop(0.5, "#3d1e10");
    pg.addColorStop(1, "#120703");
    ctx.fillStyle = pg;
    ctx.fillRect(px, 0, 24, 512);
  }

  // Left & Right framed art + wall sconces
  drawFramedPainting(ctx, 76, 86, 170, 132, 0);
  drawFramedPainting(ctx, 778, 86, 170, 132, 1);
  drawWallSconce(ctx, 258, 158);
  drawWallSconce(ctx, 766, 158);

  // Center Speakeasy Backbar Hutch & Mirror (330..694)
  const bx = 330;
  const by = 42;
  const bw = 364;
  const bh = 328;

  ctx.fillStyle = "#160a05";
  ctx.fillRect(bx - 12, by - 12, bw + 24, bh + 20);
  ctx.strokeStyle = "#6c3a1e";
  ctx.lineWidth = 6;
  ctx.strokeRect(bx - 9, by - 9, bw + 18, bh + 14);

  // Warm backlit mirror recess
  const barGlow = ctx.createRadialGradient(512, 185, 24, 512, 190, 220);
  barGlow.addColorStop(0, "rgba(251, 191, 36, 0.34)");
  barGlow.addColorStop(0.45, "rgba(180, 83, 9, 0.20)");
  barGlow.addColorStop(1, "#120805");
  ctx.fillStyle = barGlow;
  ctx.fillRect(bx, by, bw, bh);

  // Arched mirror reflection lines
  ctx.strokeStyle = "rgba(253, 230, 138, 0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 14, by + 14, bw - 28, bh - 92);
  ctx.beginPath();
  ctx.moveTo(bx + 42, by + 22);
  ctx.lineTo(bx + 106, by + 188);
  ctx.moveTo(bx + 62, by + 22);
  ctx.lineTo(bx + 126, by + 188);
  ctx.stroke();

  // Three backlit liquor shelves
  for (const [sy, seed] of [[146, 1], [218, 3], [292, 5]]) {
    drawBottleRow(ctx, bx + 12, by, bw - 24, sy, seed);
    ctx.fillStyle = "rgba(253, 224, 71, 0.22)";
    ctx.fillRect(bx + 8, sy - 2, bw - 16, 3);
    ctx.fillStyle = "#3f1f0f";
    ctx.fillRect(bx + 4, sy, bw - 8, 9);
  }

  // Polished bar counter top at wainscoting level
  ctx.fillStyle = "#5c2e16";
  ctx.fillRect(bx - 24, 326, bw + 48, 20);
  ctx.fillStyle = "rgba(253, 230, 138, 0.25)";
  ctx.fillRect(bx - 24, 326, bw + 48, 2);

  return c;
}

function buildLeftWallTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");

  drawBrickWall(ctx, 0, 0, 1024, 345);
  drawWainscoting(ctx, 0, 340, 1024, 172, 9);

  // Tall Arched Rainy Night Tavern Window (X 360..660, Y 42..330)
  const wx = 368;
  const wy = 46;
  const ww = 288;
  const wh = 282;

  // Window night sky
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, [144, 144, 6, 6]);
  ctx.clip();

  const sky = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  sky.addColorStop(0, "#050b16");
  sky.addColorStop(0.55, "#0b1a2e");
  sky.addColorStop(1, "#112236");
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);

  // Distant warm streetlamp bokeh outside
  for (const [bx, by, br, col] of [
    [wx + 78, wy + 188, 34, "rgba(251, 191, 36, 0.30)"],
    [wx + 214, wy + 165, 26, "rgba(253, 224, 71, 0.22)"],
    [wx + 150, wy + 220, 42, "rgba(56, 189, 248, 0.14)"]
  ]) {
    const bg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    bg.addColorStop(0, col);
    bg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bg;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Diagonal rain streaks on glass
  ctx.strokeStyle = "rgba(186, 230, 253, 0.20)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 42; i++) {
    const rx = wx + ((i * 53) % ww);
    const ry = wy + ((i * 71) % wh);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 12, ry + 26);
    ctx.stroke();
  }

  // Dark oak mullions
  ctx.fillStyle = "#1c0d06";
  ctx.fillRect(wx + ww * 0.5 - 5, wy, 10, wh);
  ctx.fillRect(wx, wy + 132, ww, 8);
  ctx.fillRect(wx, wy + 218, ww, 8);
  ctx.restore();

  // Window frame + velvet curtains on both sides
  ctx.strokeStyle = "#4a2513";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, [144, 144, 6, 6]);
  ctx.stroke();

  for (const cx of [wx - 42, wx + ww - 8]) {
    const dr = ctx.createLinearGradient(cx, wy, cx + 52, wy);
    dr.addColorStop(0, "#3b0a14");
    dr.addColorStop(0.35, "#6b1224");
    dr.addColorStop(0.7, "#2a060d");
    dr.addColorStop(1, "#540e1c");
    ctx.fillStyle = dr;
    ctx.fillRect(cx, wy - 6, 52, wh + 14);
  }

  drawFramedPainting(ctx, 110, 96, 150, 120, 1);
  drawFramedPainting(ctx, 764, 96, 150, 120, 0);
  drawWallSconce(ctx, 298, 162);
  drawWallSconce(ctx, 728, 162);

  return c;
}

function buildRightWallTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");

  drawBrickWall(ctx, 0, 0, 1024, 345);
  drawWainscoting(ctx, 0, 340, 1024, 172, 9);

  // Built-in Oak Wine & Whiskey Cellar Cabinet (X 340..684)
  const cx = 340;
  const cy = 54;
  const cw = 344;
  const ch = 286;
  ctx.fillStyle = "#160a05";
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = "#5c2e16";
  ctx.lineWidth = 8;
  ctx.strokeRect(cx, cy, cw, ch);

  const glow = ctx.createRadialGradient(cx + cw * 0.5, cy + ch * 0.45, 20, cx + cw * 0.5, cy + ch * 0.5, 200);
  glow.addColorStop(0, "rgba(245, 158, 11, 0.24)");
  glow.addColorStop(1, "rgba(12, 5, 3, 0.85)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx + 6, cy + 6, cw - 12, ch - 12);

  for (const [sy, seed] of [[132, 2], [206, 4], [278, 6]]) {
    drawBottleRow(ctx, cx + 10, cy, cw - 20, sy, seed);
    ctx.fillStyle = "#3f1f0f";
    ctx.fillRect(cx + 4, sy, cw - 8, 8);
  }

  // Antique Brass Tavern Clock on left bay
  const clkX = 188;
  const clkY = 152;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.arc(clkX + 5, clkY + 6, 56, 0, Math.PI * 2);
  ctx.fill();

  const brass = ctx.createLinearGradient(clkX - 54, clkY - 54, clkX + 54, clkY + 54);
  brass.addColorStop(0, "#fbbf24");
  brass.addColorStop(0.5, "#92400e");
  brass.addColorStop(1, "#fde68a");
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(clkX, clkY, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f5ebd6";
  ctx.beginPath();
  ctx.arc(clkX, clkY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1c1917";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX, clkY - 26);
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + 20, clkY + 8);
  ctx.stroke();

  drawFramedPainting(ctx, 756, 92, 162, 128, 0);
  drawWallSconce(ctx, 294, 162);
  drawWallSconce(ctx, 720, 162);

  return c;
}

function buildCeilingTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#120906";
  ctx.fillRect(0, 0, 512, 512);

  const step = 128;
  for (let gx = 0; gx < 512; gx += step) {
    for (let gy = 0; gy < 512; gy += step) {
      ctx.fillStyle = "#1a0e09";
      ctx.fillRect(gx + 10, gy + 10, step - 20, step - 20);
      ctx.strokeStyle = "#3b1e0f";
      ctx.lineWidth = 6;
      ctx.strokeRect(gx + 6, gy + 6, step - 12, step - 12);
    }
  }
  return c;
}

function buildFloorTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  drawWoodPlanks(ctx, 0, 0, 512, 512, "#241209", "#0b0502", false, 32);
  for (let i = 0; i < 16; i++) {
    const seamX = ((i * 157 + 44) % 440) + 36;
    ctx.fillStyle = "#0b0502";
    ctx.fillRect(seamX, i * 32, 2, 32);
  }
  return c;
}

export function generateFeltTextureUrl() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  const base = ctx.createRadialGradient(256, 256, 20, 256, 256, 260);
  base.addColorStop(0, "#1c6e4d");
  base.addColorStop(0.42, "#124c34");
  base.addColorStop(0.78, "#0b3121");
  base.addColorStop(1, "#061d14");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven baize wool grain
  const img = ctx.getImageData(0, 0, 512, 512);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const px = (i >> 2) & 511;
    const py = (i >> 2) >> 9;
    const n = (((px * 73856093) ^ (py * 19349663)) & 255) / 255 - 0.5;
    const delta = n * 16;
    data[i] = clamp(data[i] + delta, 0, 255);
    data[i + 1] = clamp(data[i + 1] + delta, 0, 255);
    data[i + 2] = clamp(data[i + 2] + delta, 0, 255);
  }
  ctx.putImageData(img, 0, 0);

  // Fine inlaid gold casino track lines
  ctx.strokeStyle = "rgba(251, 191, 36, 0.24)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 174, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(254, 240, 138, 0.14)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(256, 256, 166, 0, Math.PI * 2);
  ctx.stroke();

  return c.toDataURL("image/png");
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(err || "Shader error");
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "Link error");
  }
  return p;
}

function pushQuad(arr, p0, p1, p2, p3, n, uvs) {
  const verts = [
    p0, uvs[0],
    p1, uvs[1],
    p2, uvs[2],
    p0, uvs[0],
    p2, uvs[2],
    p3, uvs[3]
  ];
  for (let i = 0; i < verts.length; i += 2) {
    const p = verts[i];
    const uv = verts[i + 1];
    arr.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1]);
  }
}

function pushCylinder(arr, cx, cz, yTop, yBot, rTop, rBot, segs, uTile = 1) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const x0t = cx + Math.cos(a0) * rTop;
    const z0t = cz + Math.sin(a0) * rTop;
    const x1t = cx + Math.cos(a1) * rTop;
    const z1t = cz + Math.sin(a1) * rTop;

    const x0b = cx + Math.cos(a0) * rBot;
    const z0b = cz + Math.sin(a0) * rBot;
    const x1b = cx + Math.cos(a1) * rBot;
    const z1b = cz + Math.sin(a1) * rBot;

    const am = (a0 + a1) * 0.5;
    const nx = Math.cos(am);
    const nz = Math.sin(am);
    const ny = (rTop - rBot) / Math.max(1, yBot - yTop);
    const nl = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / nl, ny / nl, nz / nl];

    const u0 = (i / segs) * uTile;
    const u1 = ((i + 1) / segs) * uTile;
    pushQuad(
      arr,
      [x0t, yTop, z0t],
      [x1t, yTop, z1t],
      [x1b, yBot, z1b],
      [x0b, yBot, z0b],
      n,
      [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]
    );
  }
}

function pushDisk(arr, cx, cy, cz, r, segs, ny) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const pts = [
      [cx, cy, cz],
      [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r],
      [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r]
    ];
    for (const p of pts) {
      arr.push(p[0], p[1], p[2], 0, ny, 0, 0.5, 0.5);
    }
  }
}

function makeTextureFromCanvas(gl, canvas, repeat = false) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  return tex;
}

function makeSolidTexture(gl, r, g, b) {
  const c = makeCanvas(4, 4);
  const ctx = c.getContext("2d");
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 4, 4);
  return makeTextureFromCanvas(gl, c, false);
}

const VERT_COMMON = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec2 aUv;

  uniform float uFocal;
  uniform vec2 uRes;
  uniform vec2 uOrigin;
  uniform float uYaw;
  uniform float uPitch;
  uniform float uWorldScale;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;

  void main() {
    vec3 p = aPos * uWorldScale;
    vWorldPos = aPos;
    vNorm = aNorm;
    vUv = aUv;

    p.z -= uFocal;
    float cy = cos(uYaw), sy = sin(uYaw);
    vec3 p1 = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
    float cp = cos(uPitch), sp = sin(uPitch);
    vec3 p2 = vec3(p1.x, p1.y * cp - p1.z * sp, p1.y * sp + p1.z * cp);

    float d = -p2.z;
    float zNear = 10.0;
    float zFar = 4500.0;
    float sx = (p2.x * uFocal) / (uRes.x * 0.5);
    float sy_ = -(p2.y * uFocal) / (uRes.y * 0.5);
    float ox = (uOrigin.x * 2.0 - 1.0) * d;
    float oy = (1.0 - uOrigin.y * 2.0) * d;
    float zClip = (d * (zFar + zNear) - 2.0 * zFar * zNear) / (zFar - zNear);
    gl_Position = vec4(sx + ox, sy_ + oy, zClip, d);
  }
`;

const FRAG_ROOM = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform float uTime;
  uniform vec3 uActiveColor;
  uniform float uEmissive;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;

  float pointLight(vec3 pos, vec3 norm, vec3 lightPos, float radius) {
    vec3 L = lightPos - pos;
    float dist = length(L);
    float atten = clamp(1.0 - dist / radius, 0.0, 1.0);
    atten = atten * atten;
    float ndl = max(dot(normalize(norm), normalize(L)), 0.0);
    return atten * (0.35 + 0.65 * ndl);
  }

  void main() {
    vec3 texCol = texture2D(uTex, vUv).rgb;
    if (uEmissive > 0.5) {
      gl_FragColor = vec4(texCol * 1.45, 1.0);
      return;
    }

    float flicker = 0.96 + 0.04 * sin(uTime * 0.0042) + 0.02 * sin(uTime * 0.011);
    vec3 pos = vWorldPos;
    vec3 norm = vNorm;

    float mainLamp = pointLight(pos, norm, vec3(0.0, -255.0, 35.0), 1550.0) * 1.25 * flicker;
    float sc1 = pointLight(pos, norm, vec3(-450.0, -130.0, -590.0), 780.0) * 0.65;
    float sc2 = pointLight(pos, norm, vec3(450.0, -130.0, -590.0), 780.0) * 0.65;
    float sc3 = pointLight(pos, norm, vec3(-990.0, -110.0, -120.0), 820.0) * 0.55;
    float sc4 = pointLight(pos, norm, vec3(990.0, -110.0, -120.0), 820.0) * 0.55;
    float bounce = pointLight(pos, norm, vec3(0.0, 75.0, 35.0), 760.0) * 0.16;

    vec3 light = vec3(0.16, 0.12, 0.10)
      + vec3(1.0, 0.80, 0.52) * mainLamp
      + vec3(1.0, 0.68, 0.32) * (sc1 + sc2 + sc3 + sc4)
      + uActiveColor * bounce;

    vec3 lit = texCol * light;

    // Atmospheric dark espresso tavern depth fog
    float depth = clamp((-pos.z + 180.0) / 1450.0, 0.0, 0.56);
    vec3 fogCol = vec3(0.045, 0.028, 0.022);
    lit = mix(lit, fogCol, depth * 0.62);

    // Filmic contrast curve
    lit = lit / (lit + vec3(0.55)) * 1.38;
    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
  }
`;

const FRAG_BEAM = `
  precision mediump float;
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;

  void main() {
    float vFade = pow(1.0 - clamp(vUv.y, 0.0, 1.0), 1.45);
    float edgeFade = pow(abs(normalize(vNorm).z), 0.75);
    float wisp1 = sin(vUv.x * 18.849 + uTime * 0.00055 + vUv.y * 4.5);
    float wisp2 = cos(vUv.x * 31.415 - uTime * 0.0008 + vUv.y * 6.0);
    float smoke = 0.68 + 0.32 * (wisp1 * 0.55 + wisp2 * 0.45);
    float alpha = clamp(vFade * edgeFade * smoke * 0.19, 0.0, 0.24);
    vec3 col = vec3(1.0, 0.84, 0.52);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

export function createUnoRoom3D(canvasEl) {
  const backCan = buildBackWallTexture();
  const leftCan = buildLeftWallTexture();
  const rightCan = buildRightWallTexture();
  const ceilCan = buildCeilingTexture();
  const floorCan = buildFloorTexture();

  let gl = null;
  try {
    gl = canvasEl.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" })
      || canvasEl.getContext("experimental-webgl", { alpha: false, antialias: true });
  } catch {
    gl = null;
  }

  let width = 1280;
  let height = 800;

  if (!gl) {
    // Clean 2D Canvas Panoramic Fallback (for software/headless contexts without WebGL)
    const ctx2d = canvasEl.getContext("2d");
    function resize2d() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = canvasEl.clientWidth || window.innerWidth || 1280;
      height = canvasEl.clientHeight || window.innerHeight || 800;
      canvasEl.width = Math.max(1, Math.floor(width * dpr));
      canvasEl.height = Math.max(1, Math.floor(height * dpr));
      ctx2d?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function render2d({ yaw = 0, pitch = 0 }) {
      if (!ctx2d) return;
      ctx2d.fillStyle = "#090503";
      ctx2d.fillRect(0, 0, width, height);
      const panX = -yaw * 10;
      const panY = pitch * 6;
      const roomH = height * 0.84;
      const topY = height * 0.04 + panY;
      const centerW = width * 0.86;
      const centerX = (width - centerW) * 0.5 + panX;

      ctx2d.drawImage(leftCan, centerX - centerW * 0.65, topY, centerW * 0.65, roomH);
      ctx2d.drawImage(backCan, centerX, topY, centerW, roomH);
      ctx2d.drawImage(rightCan, centerX + centerW, topY, centerW * 0.65, roomH);

      // Overhead pendant lamp + warm volumetric beam
      const lx = width * 0.5 + panX * 0.25;
      const ly = height * 0.1 + panY * 0.25;
      const cone = ctx2d.createLinearGradient(lx, ly, lx, height * 0.72);
      cone.addColorStop(0, "rgba(253, 224, 130, 0.24)");
      cone.addColorStop(1, "rgba(253, 224, 130, 0)");
      ctx2d.fillStyle = cone;
      ctx2d.beginPath();
      ctx2d.moveTo(lx - 58, ly);
      ctx2d.lineTo(lx + 58, ly);
      ctx2d.lineTo(lx + 240, height * 0.72);
      ctx2d.lineTo(lx - 240, height * 0.72);
      ctx2d.closePath();
      ctx2d.fill();

      ctx2d.strokeStyle = "#1c1917";
      ctx2d.lineWidth = 4;
      ctx2d.beginPath();
      ctx2d.moveTo(lx, 0);
      ctx2d.lineTo(lx, ly - 24);
      ctx2d.stroke();

      ctx2d.fillStyle = "#b45309";
      ctx2d.beginPath();
      ctx2d.moveTo(lx - 18, ly - 26);
      ctx2d.lineTo(lx + 18, ly - 26);
      ctx2d.lineTo(lx + 68, ly + 8);
      ctx2d.lineTo(lx - 68, ly + 8);
      ctx2d.closePath();
      ctx2d.fill();
    }
    resize2d();
    return { resize: resize2d, render: render2d, dispose() {}, isWebGL: false };
  }

  // WebGL 1 Setup
  const progRoom = createProgram(gl, VERT_COMMON, FRAG_ROOM);
  const progBeam = createProgram(gl, VERT_COMMON, FRAG_BEAM);

  const texBack = makeTextureFromCanvas(gl, backCan, false);
  const texLeft = makeTextureFromCanvas(gl, leftCan, false);
  const texRight = makeTextureFromCanvas(gl, rightCan, false);
  const texCeil = makeTextureFromCanvas(gl, ceilCan, true);
  const texFloor = makeTextureFromCanvas(gl, floorCan, true);
  const texBrass = makeSolidTexture(gl, 168, 108, 38);
  const texMahogany = makeSolidTexture(gl, 68, 30, 14);
  const texBulb = makeSolidTexture(gl, 255, 228, 158);
  const texDarkIron = makeSolidTexture(gl, 24, 20, 18);

  const batches = [];
  const addBatch = (verts, tex, emissive = 0) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    batches.push({ buf, count: verts.length / 8, tex, emissive });
  };

  // Room Bounds: X[-1050, 1050], Y[-520, 420], Z[-640, 1050]
  const vBack = [];
  pushQuad(
    vBack,
    [-1050, -520, -640], [1050, -520, -640], [1050, 420, -640], [-1050, 420, -640],
    [0, 0, 1],
    [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
  addBatch(vBack, texBack);

  const vLeft = [];
  pushQuad(
    vLeft,
    [-1050, -520, 1050], [-1050, -520, -640], [-1050, 420, -640], [-1050, 420, 1050],
    [1, 0, 0],
    [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
  addBatch(vLeft, texLeft);

  const vRight = [];
  pushQuad(
    vRight,
    [1050, -520, -640], [1050, -520, 1050], [1050, 420, 1050], [1050, 420, -640],
    [-1, 0, 0],
    [[0, 0], [1, 0], [1, 1], [0, 1]]
  );
  addBatch(vRight, texRight);

  const vCeil = [];
  pushQuad(
    vCeil,
    [-1050, -520, 1050], [1050, -520, 1050], [1050, -520, -640], [-1050, -520, -640],
    [0, 1, 0],
    [[0, 0], [3, 0], [3, 3], [0, 3]]
  );
  addBatch(vCeil, texCeil);

  const vFloor = [];
  pushQuad(
    vFloor,
    [-1050, 420, -640], [1050, 420, -640], [1050, 420, 1050], [-1050, 420, 1050],
    [0, -1, 0],
    [[0, 0], [4, 0], [4, 4], [0, 4]]
  );
  addBatch(vFloor, texFloor);

  // Turned Mahogany Table Pedestal & Foot under table center (0, Z=35)
  const vPedestal = [];
  pushCylinder(vPedestal, 0, 35, 132, 395, 42, 62, 16, 1);
  pushCylinder(vPedestal, 0, 35, 395, 420, 142, 172, 16, 1);
  addBatch(vPedestal, texMahogany);

  // Hanging Brass Pendant Lamp centered at (0, Z=35)
  const vIron = [];
  pushCylinder(vIron, 0, 35, -520, -346, 5, 5, 8, 1);
  addBatch(vIron, texDarkIron);

  const vBrass = [];
  pushCylinder(vBrass, 0, 35, -356, -340, 18, 28, 16, 1);
  pushCylinder(vBrass, 0, 35, -340, -286, 28, 138, 18, 1);
  pushCylinder(vBrass, 0, 35, -286, -279, 138, 141, 18, 1);
  addBatch(vBrass, texBrass);

  const vBulb = [];
  pushDisk(vBulb, 0, -288, 35, 128, 18, 1);
  addBatch(vBulb, texBulb, 1);

  // Volumetric Cone Buffer (Y=-282 r=128 down to Y=96 r=345)
  const vBeam = [];
  pushCylinder(vBeam, 0, 35, -282, 96, 128, 345, 22, 1);
  const beamBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, beamBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vBeam), gl.STATIC_DRAW);
  const beamCount = vBeam.length / 8;

  function cacheLocs(prog) {
    return {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNorm: gl.getAttribLocation(prog, "aNorm"),
      aUv: gl.getAttribLocation(prog, "aUv"),
      uFocal: gl.getUniformLocation(prog, "uFocal"),
      uRes: gl.getUniformLocation(prog, "uRes"),
      uOrigin: gl.getUniformLocation(prog, "uOrigin"),
      uYaw: gl.getUniformLocation(prog, "uYaw"),
      uPitch: gl.getUniformLocation(prog, "uPitch"),
      uWorldScale: gl.getUniformLocation(prog, "uWorldScale"),
      uTime: gl.getUniformLocation(prog, "uTime"),
      uTex: gl.getUniformLocation(prog, "uTex"),
      uActiveColor: gl.getUniformLocation(prog, "uActiveColor"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive")
    };
  }
  const locRoom = cacheLocs(progRoom);
  const locBeam = cacheLocs(progBeam);

  function bindAttribs(loc, buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = 8 * 4;
    if (loc.aPos >= 0) {
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
    }
    if (loc.aNorm >= 0) {
      gl.enableVertexAttribArray(loc.aNorm);
      gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, stride, 3 * 4);
    }
    if (loc.aUv >= 0) {
      gl.enableVertexAttribArray(loc.aUv);
      gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, stride, 6 * 4);
    }
  }

  function setCameraUniforms(loc, yawDeg, pitchDeg, worldScale, time) {
    gl.uniform1f(loc.uFocal, 900.0);
    gl.uniform2f(loc.uRes, width, height);
    gl.uniform2f(loc.uOrigin, 0.5, 0.47);
    gl.uniform1f(loc.uYaw, (yawDeg * Math.PI) / 180);
    gl.uniform1f(loc.uPitch, (pitchDeg * Math.PI) / 180);
    gl.uniform1f(loc.uWorldScale, worldScale);
    if (loc.uTime) gl.uniform1f(loc.uTime, time);
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvasEl.clientWidth || window.innerWidth || 1280;
    height = canvasEl.clientHeight || window.innerHeight || 800;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    gl.viewport(0, 0, canvasEl.width, canvasEl.height);
  }
  resize();

  function render({ time = 0, yaw = 0, pitch = 0, worldScale = 1, activeRgb = [22, 163, 74] }) {
    gl.clearColor(0.035, 0.022, 0.018, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Pass 1: Opaque 3D Speakeasy Room, Table Pedestal & Brass Pendant Lamp
    gl.useProgram(progRoom);
    setCameraUniforms(locRoom, yaw, pitch, worldScale, time);
    gl.uniform3f(
      locRoom.uActiveColor,
      (activeRgb[0] ?? 22) / 255,
      (activeRgb[1] ?? 163) / 255,
      (activeRgb[2] ?? 74) / 255
    );
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(locRoom.uTex, 0);

    for (const b of batches) {
      gl.bindTexture(gl.TEXTURE_2D, b.tex);
      gl.uniform1f(locRoom.uEmissive, b.emissive);
      bindAttribs(locRoom, b.buf);
      gl.drawArrays(gl.TRIANGLES, 0, b.count);
    }

    // Pass 2: Additive Volumetric Light Cone
    gl.useProgram(progBeam);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    setCameraUniforms(locBeam, yaw, pitch, worldScale, time);
    bindAttribs(locBeam, beamBuf);
    gl.drawArrays(gl.TRIANGLES, 0, beamCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  function dispose() {
    for (const b of batches) gl.deleteBuffer(b.buf);
    gl.deleteBuffer(beamBuf);
    [texBack, texLeft, texRight, texCeil, texFloor, texBrass, texMahogany, texBulb, texDarkIron]
      .forEach(t => gl.deleteTexture(t));
    gl.deleteProgram(progRoom);
    gl.deleteProgram(progBeam);
  }

  return { resize, render, dispose, isWebGL: true };
}
