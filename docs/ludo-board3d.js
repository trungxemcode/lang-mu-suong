import {
  COLORS, COLOR_ORDER,
  HOME_ENTRY_POS, HOME_POS, getGlobalTrackIndex
} from "./ludo-game.mjs?v=ludo-2";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

const CELL = 56;
const BOARD_HALF = 7.5 * CELL; // 420
const BOARD_TOP_Y = 16;

const DEFAULT_PITCH = 0.78;
const DEFAULT_DIST = 2240;

// 52-cell clockwise main track in 15x15 Ludo grid coordinates (col, row), starting at Red Start (1, 6)
export const TRACK_COORDS = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],             // 0..4 (Red arm -> center)
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],     // 5..10 (Top arm up)
  [7, 0], [8, 0],                                     // 11..12 (Top turn)
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],             // 13..17 (Green Start -> center)
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],// 18..23 (Right arm right)
  [14, 7], [14, 8],                                   // 24..25 (Right turn)
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],         // 26..30 (Yellow Start -> center)
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],// 31..36 (Bottom arm down)
  [7, 14], [6, 14],                                   // 37..38 (Bottom turn)
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],         // 39..43 (Blue Start -> center)
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],     // 44..49 (Left arm left)
  [0, 7], [0, 6]                                      // 50..51 (Left turn)
];

// 5-cell private Home Columns (pos 51..55)
export const HOME_COORDS = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  green: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]
};

// 4 corner yard slots per color (pos = -1)
export const YARD_SLOTS = {
  red: [[1.55, 1.55], [3.45, 1.55], [1.55, 3.45], [3.45, 3.45]],
  green: [[10.55, 1.55], [12.45, 1.55], [10.55, 3.45], [12.45, 3.45]],
  yellow: [[10.55, 10.55], [12.45, 10.55], [10.55, 12.45], [12.45, 12.45]],
  blue: [[1.55, 10.55], [3.45, 10.55], [1.55, 12.45], [3.45, 12.45]]
};

// 4 victory podium slots inside each color's center triangle (pos = 56)
export const FINISH_SLOTS = {
  red: [[6.18, 6.55], [6.18, 6.85], [6.18, 7.15], [6.18, 7.45]],
  green: [[6.55, 6.18], [6.85, 6.18], [7.15, 6.18], [7.45, 6.18]],
  yellow: [[7.82, 6.55], [7.82, 6.85], [7.82, 7.15], [7.82, 7.45]],
  blue: [[6.55, 7.82], [6.85, 7.82], [7.15, 7.82], [7.45, 7.82]]
};

export function gridToWorld(col, row) {
  return [(col - 7) * CELL, BOARD_TOP_Y, (row - 7) * CELL];
}

export function getTokenGridCoord(color, pos, tokenIdx) {
  if (pos < 0) {
    const slots = YARD_SLOTS[color] ?? YARD_SLOTS.red;
    return slots[tokenIdx % 4];
  }
  if (pos >= HOME_POS) {
    const slots = FINISH_SLOTS[color] ?? FINISH_SLOTS.red;
    return slots[tokenIdx % 4];
  }
  if (pos > HOME_ENTRY_POS) {
    const idx = clamp(pos - (HOME_ENTRY_POS + 1), 0, 4);
    return (HOME_COORDS[color] ?? HOME_COORDS.red)[idx];
  }
  const trackIdx = getGlobalTrackIndex(color, pos);
  return TRACK_COORDS[trackIdx] ?? [7, 7];
}

function perspectiveYawForColor(color) {
  switch (color) {
    case "red": return -Math.PI * 0.78;
    case "green": return Math.PI * 0.78;
    case "yellow": return Math.PI * 0.22;
    case "blue":
    default: return -Math.PI * 0.22;
  }
}

function hexToRgb01(hex) {
  const clean = String(hex || "#ffffff").replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function mat4Identity() {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ]);
}

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4Perspective(fovy, aspect, near, far) {
  const f = 1.0 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / Math.max(0.1, aspect), 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1
  ]);
}

function mat4TRS(tx, ty, tz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  const m00 = cy * cz + syr * sxr * szr;
  const m10 = cx * szr;
  const m20 = -syr * cz + cy * sxr * szr;

  const m01 = -cy * szr + syr * sxr * cz;
  const m11 = cx * cz;
  const m21 = syr * szr + cy * sxr * cz;

  const m02 = syr * cx;
  const m12 = -sxr;
  const m22 = cy * cx;

  return new Float32Array([
    m00 * sx, m10 * sx, m20 * sx, 0,
    m01 * sy, m11 * sy, m21 * sy, 0,
    m02 * sz, m12 * sz, m22 * sz, 0,
    tx, ty, tz, 1
  ]);
}

function transformVec4(m, x, y, z, w = 1) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12] * w,
    m[1] * x + m[5] * y + m[9] * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
    m[3] * x + m[7] * y + m[11] * z + m[15] * w
  ];
}

function pushVertex(buf, p, n, uv, col) {
  buf.push(
    p[0], p[1], p[2],
    n[0], n[1], n[2],
    uv[0], uv[1],
    col[0], col[1], col[2], col[3] ?? 1
  );
}

function pushQuad(buf, p0, p1, p2, p3, n, uvs, col) {
  pushVertex(buf, p0, n, uvs[0], col);
  pushVertex(buf, p1, n, uvs[1], col);
  pushVertex(buf, p2, n, uvs[2], col);
  pushVertex(buf, p0, n, uvs[0], col);
  pushVertex(buf, p2, n, uvs[2], col);
  pushVertex(buf, p3, n, uvs[3], col);
}

function pushTri(buf, p0, p1, p2, uv0, uv1, uv2, col) {
  const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
  const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
  let nx = ay * bz - az * by;
  let ny = az * bx - ax * bz;
  let nz = ax * by - ay * bx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  pushVertex(buf, p0, [nx, ny, nz], uv0, col);
  pushVertex(buf, p1, [nx, ny, nz], uv1, col);
  pushVertex(buf, p2, [nx, ny, nz], uv2, col);
}

function pushBox(buf, cx, y0, cz, sx, sy, sz, col, topUv = [[0, 0], [1, 0], [1, 1], [0, 1]], rotY = 0) {
  const hx = sx * 0.5, hz = sz * 0.5, y1 = y0 + sy;
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const pt = (lx, y, lz) => [cx + lx * c + lz * s, y, cz - lx * s + lz * c];
  const rn = (lx, ny, lz) => [lx * c + lz * s, ny, -lx * s + lz * c];

  const b0 = pt(-hx, y0, hz), b1 = pt(hx, y0, hz), b2 = pt(hx, y0, -hz), b3 = pt(-hx, y0, -hz);
  const t0 = pt(-hx, y1, hz), t1 = pt(hx, y1, hz), t2 = pt(hx, y1, -hz), t3 = pt(-hx, y1, -hz);
  const sideUv = [[0, 0], [1, 0], [1, 1], [0, 1]];

  pushQuad(buf, t3, t2, t1, t0, [0, 1, 0], topUv, col);
  pushQuad(buf, b0, b1, b2, b3, [0, -1, 0], sideUv, col);
  pushQuad(buf, b0, t0, t1, b1, rn(0, 0, 1), sideUv, col);
  pushQuad(buf, b2, t2, t3, b3, rn(0, 0, -1), sideUv, col);
  pushQuad(buf, b1, t1, t2, b2, rn(1, 0, 0), sideUv, col);
  pushQuad(buf, b3, t3, t0, b0, rn(-1, 0, 0), sideUv, col);
}

function pushCylinder(buf, cx, cz, y0, y1, r0, r1, segs, col, capped = true) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const p00 = [cx + c0 * r0, y0, cz + s0 * r0];
    const p01 = [cx + c1 * r0, y0, cz + s1 * r0];
    const p11 = [cx + c1 * r1, y1, cz + s1 * r1];
    const p10 = [cx + c0 * r1, y1, cz + s0 * r1];
    const nm = [Math.cos((a0 + a1) * 0.5), 0.15, Math.sin((a0 + a1) * 0.5)];
    pushQuad(buf, p00, p10, p11, p01, nm, [[0, 0], [0, 1], [1, 1], [1, 0]], col);
    if (capped && r1 > 0.01) {
      pushTri(buf, [cx, y1, cz], p11, p10, [0.5, 0.5], [1, 0], [0, 0], col);
    }
    if (capped && r0 > 0.01) {
      pushTri(buf, [cx, y0, cz], p00, p01, [0.5, 0.5], [0, 0], [1, 0], col);
    }
  }
}

function pushRing(buf, cx, y0, y1, cz, rIn, rOut, segs, col) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const i0 = [cx + c0 * rIn, y1, cz + s0 * rIn];
    const o0 = [cx + c0 * rOut, y1, cz + s0 * rOut];
    const o1 = [cx + c1 * rOut, y1, cz + s1 * rOut];
    const i1 = [cx + c1 * rIn, y1, cz + s1 * rIn];
    pushQuad(buf, i0, i1, o1, o0, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], col);
    if (y1 > y0) {
      const bo0 = [cx + c0 * rOut, y0, cz + s0 * rOut];
      const bo1 = [cx + c1 * rOut, y0, cz + s1 * rOut];
      pushQuad(buf, bo0, o0, o1, bo1, [c0, 0, s0], [[0, 0], [0, 1], [1, 1], [1, 0]], col);
    }
  }
}

function pushSphere(buf, cx, cy, cz, r, stacks, slices, col) {
  for (let i = 0; i < stacks; i++) {
    const p0 = (i / stacks) * Math.PI;
    const p1 = ((i + 1) / stacks) * Math.PI;
    for (let j = 0; j < slices; j++) {
      const t0 = (j / slices) * Math.PI * 2;
      const t1 = ((j + 1) / slices) * Math.PI * 2;
      const pt = (p, t) => [
        cx + r * Math.sin(p) * Math.cos(t),
        cy + r * Math.cos(p),
        cz + r * Math.sin(p) * Math.sin(t)
      ];
      const a = pt(p0, t0), b = pt(p1, t0), c = pt(p1, t1), d = pt(p0, t1);
      const n = [
        Math.sin((p0 + p1) * 0.5) * Math.cos((t0 + t1) * 0.5),
        Math.cos((p0 + p1) * 0.5),
        Math.sin((p0 + p1) * 0.5) * Math.sin((t0 + t1) * 0.5)
      ];
      pushQuad(buf, a, b, c, d, n, [[0, 0], [0, 1], [1, 1], [1, 0]], col);
    }
  }
}

// Sculpted 3D Horse-Pawn mesh (+Z forward so it gallops facing direction of travel)
function buildHorsePawnMesh(rgb) {
  const buf = [];
  const main = [rgb[0], rgb[1], rgb[2], 1];
  const dark = [rgb[0] * 0.68, rgb[1] * 0.68, rgb[2] * 0.68, 1];
  const light = [Math.min(1, rgb[0] * 0.8 + 0.28), Math.min(1, rgb[1] * 0.8 + 0.28), Math.min(1, rgb[2] * 0.8 + 0.28), 1];
  const gold = [0.98, 0.80, 0.22, 1];
  const cream = [0.98, 0.96, 0.91, 1];

  // Stepped circular pedestal + gold collar
  pushCylinder(buf, 0, 0, 0, 4.5, 16.5, 15.2, 16, dark);
  pushCylinder(buf, 0, 0, 4.5, 7.2, 14.5, 12.8, 16, gold);
  pushCylinder(buf, 0, 0, 7.2, 10.5, 12.6, 10.5, 16, main);

  // Tapered horse torso / chest
  pushCylinder(buf, 0, -1, 10.5, 24.5, 10.6, 7.6, 14, main);
  // Gold breastplate ring
  pushCylinder(buf, 0, 0.5, 22.5, 25.5, 8.3, 7.9, 14, gold);

  // Arched equine neck angled forward (+Z)
  pushBox(buf, 0, 24.5, 1.8, 9.2, 12.5, 10.2, main, undefined, 0);
  pushBox(buf, 0, 32, 3.8, 8.6, 9.0, 9.6, main, undefined, 0);

  // Horse Head + Tapered Snout facing +Z
  pushBox(buf, 0, 36.5, 5.8, 8.4, 9.2, 11.5, light, undefined, 0);
  pushBox(buf, 0, 35.2, 12.6, 6.2, 6.4, 8.2, main, undefined, 0);
  // White nose blaze + tiny dark eyes
  pushBox(buf, 0, 37.2, 16.5, 3.4, 3.8, 1.4, cream, undefined, 0);
  pushBox(buf, -4.3, 41.2, 7.6, 1.2, 2.2, 2.2, [0.08, 0.1, 0.14, 1]);
  pushBox(buf, 4.3, 41.2, 7.6, 1.2, 2.2, 2.2, [0.08, 0.1, 0.14, 1]);

  // Pointed Ears
  pushTri(buf, [-3.6, 45.5, 2.5], [-1.4, 45.5, 5.2], [-2.5, 51.5, 3.4], [0, 0], [1, 0], [0.5, 1], main);
  pushTri(buf, [1.4, 45.5, 5.2], [3.6, 45.5, 2.5], [2.5, 51.5, 3.4], [0, 0], [1, 0], [0.5, 1], main);
  pushTri(buf, [-2.5, 51.5, 3.4], [-1.4, 45.5, 5.2], [-3.6, 45.5, 2.5], [0, 0], [1, 0], [0.5, 1], light);
  pushTri(buf, [2.5, 51.5, 3.4], [3.6, 45.5, 2.5], [1.4, 45.5, 5.2], [0, 0], [1, 0], [0.5, 1], light);

  // Sculpted Dorsal Mane Crest along -Z spine
  pushBox(buf, 0, 27.0, -4.2, 3.4, 17.5, 4.6, gold);
  pushBox(buf, 0, 37.5, -2.2, 3.2, 8.8, 4.8, gold);
  return buf;
}

function buildDiceMesh() {
  const buf = [];
  const h = 21;
  const w = [1, 1, 1, 1];
  const cellUv = (col, row) => [
    [col * 0.25 + 0.015, row * 0.5 + 0.02],
    [(col + 1) * 0.25 - 0.015, row * 0.5 + 0.02],
    [(col + 1) * 0.25 - 0.015, (row + 1) * 0.5 - 0.02],
    [col * 0.25 + 0.015, (row + 1) * 0.5 - 0.02]
  ];
  // 1=+Y, 6=-Y, 2=+Z, 5=-Z, 3=+X, 4=-X
  pushQuad(buf, [-h, h, -h], [h, h, -h], [h, h, h], [-h, h, h], [0, 1, 0], cellUv(0, 0), w);
  pushQuad(buf, [-h, -h, h], [h, -h, h], [h, -h, -h], [-h, -h, -h], [0, -1, 0], cellUv(1, 1), w);
  pushQuad(buf, [-h, -h, h], [-h, h, h], [h, h, h], [h, -h, h], [0, 0, 1], cellUv(1, 0), w);
  pushQuad(buf, [h, -h, -h], [h, h, -h], [-h, h, -h], [-h, -h, -h], [0, 0, -1], cellUv(0, 1), w);
  pushQuad(buf, [h, -h, h], [h, h, h], [h, h, -h], [h, -h, -h], [1, 0, 0], cellUv(2, 0), w);
  pushQuad(buf, [-h, -h, -h], [-h, h, -h], [-h, h, h], [-h, -h, h], [-1, 0, 0], cellUv(3, 0), w);
  return buf;
}

function createDiceAtlasTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");

  const pipMaps = {
    1: [[0.5, 0.5]],
    2: [[0.28, 0.28], [0.72, 0.72]],
    3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
    4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
    5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
    6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]]
  };

  for (let face = 1; face <= 6; face++) {
    const col = (face - 1) % 4;
    const row = Math.floor((face - 1) / 4);
    const x0 = col * 256;
    const y0 = row * 256;

    const grad = ctx.createRadialGradient(x0 + 128, y0 + 128, 16, x0 + 128, y0 + 128, 175);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(1, "#e7dfd1");
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y0, 256, 256);

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 10;
    ctx.strokeRect(x0 + 8, y0 + 8, 240, 240);

    ctx.fillStyle = face === 1 ? "#dc2626" : "#0f172a";
    const radius = face === 1 ? 34 : 22;
    for (const [px, py] of pipMaps[face]) {
      ctx.beginPath();
      ctx.arc(x0 + px * 256, y0 + py * 256, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR, fill, stroke = null) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawArrow(ctx, cx, cy, angle, col, size) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.45, -size * 0.72);
  ctx.lineTo(-size * 0.15, 0);
  ctx.lineTo(-size * 0.45, size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function createLudoBoardTexture() {
  const S = 2048;
  const U = S / 15;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");

  // Crisp ivory board base
  ctx.fillStyle = "#f8f6f0";
  ctx.fillRect(0, 0, S, S);

  // Subtle checkerboard shading on track arm background
  for (let col = 0; col < 15; col++) {
    for (let row = 0; row < 15; row++) {
      const inCorner = (col < 6 || col > 8) && (row < 6 || row > 8);
      const inCenter = col >= 6 && col <= 8 && row >= 6 && row <= 8;
      if (inCorner || inCenter) continue;
      const x = col * U, y = row * U;
      ctx.fillStyle = (col + row) % 2 === 0 ? "#ffffff" : "#f1f5f9";
      ctx.fillRect(x, y, U, U);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, U - 3, U - 3);
    }
  }

  // Paint 4 Colored Home Columns (5 cells each)
  for (const color of COLOR_ORDER) {
    const meta = COLORS[color];
    for (const [col, row] of HOME_COORDS[color]) {
      const x = col * U, y = row * U;
      ctx.fillStyle = meta.hex;
      ctx.fillRect(x + 3, y + 3, U - 6, U - 6);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 6, y + 6, U - 12, U - 12);
    }
  }

  // Paint 4 Colored Start Squares + Arrows (no Star Safe tiles under Vietnamese blocking rules)
  const startDirs = { red: 0, green: Math.PI * 0.5, yellow: Math.PI, blue: -Math.PI * 0.5 };
  for (const color of COLOR_ORDER) {
    const meta = COLORS[color];
    const [col, row] = TRACK_COORDS[meta.startIndex];
    const x = col * U, y = row * U;
    ctx.fillStyle = meta.hex;
    ctx.fillRect(x + 3, y + 3, U - 6, U - 6);
    drawStar(ctx, x + U * 0.5, y + U * 0.5, 5, U * 0.34, U * 0.15, "rgba(255,255,255,0.92)");
    drawArrow(ctx, x + U * 0.5, y + U * 0.5, startDirs[color], meta.dark, U * 0.18);
  }

  // Paint 4 Corner Yards (6x6)
  const yardOrigins = {
    red: [0, 0],
    green: [9, 0],
    yellow: [9, 9],
    blue: [0, 9]
  };
  for (const color of COLOR_ORDER) {
    const meta = COLORS[color];
    const [ox, oy] = yardOrigins[color];
    const x = ox * U, y = oy * U, size = 6 * U;

    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    grad.addColorStop(0, meta.hex);
    grad.addColorStop(1, meta.dark);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 8;
    ctx.strokeRect(x + 6, y + 6, size - 12, size - 12);

    // Rounded white inner courtyard
    const pad = U * 0.72;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, size - pad * 2, size - pad * 2, U * 0.55);
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.14)";
    ctx.lineWidth = 6;
    ctx.stroke();

    // 4 circular colored pawn docks
    for (const [sc, sr] of YARD_SLOTS[color]) {
      const cx = (sc + 0.5) * U;
      const cy = (sr + 0.5) * U;
      ctx.fillStyle = meta.hex;
      ctx.beginPath();
      ctx.arc(cx, cy, U * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = meta.dark;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.beginPath();
      ctx.arc(cx - U * 0.12, cy - U * 0.12, U * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Center 3x3 Victory Home Triangles
  const cx0 = 6 * U, cy0 = 6 * U, cSize = 3 * U;
  const midX = cx0 + cSize * 0.5, midY = cy0 + cSize * 0.5;
  const tris = [
    { color: "red", pts: [[cx0, cy0], [cx0, cy0 + cSize]] },
    { color: "green", pts: [[cx0, cy0], [cx0 + cSize, cy0]] },
    { color: "yellow", pts: [[cx0 + cSize, cy0], [cx0 + cSize, cy0 + cSize]] },
    { color: "blue", pts: [[cx0, cy0 + cSize], [cx0 + cSize, cy0 + cSize]] }
  ];
  for (const t of tris) {
    ctx.fillStyle = COLORS[t.color].hex;
    ctx.beginPath();
    ctx.moveTo(midX, midY);
    ctx.lineTo(t.pts[0][0], t.pts[0][1]);
    ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // Center golden crown medallion
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(midX, midY, U * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 7;
  ctx.stroke();
  drawStar(ctx, midX, midY, 5, U * 0.28, U * 0.12, "#f59e0b");

  // Outer board border line
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, S - 10, S - 10);

  return c;
}

const VERT_WORLD = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec2 aUv;
  attribute vec4 aCol;
  uniform mat4 uViewProj;
  uniform mat4 uModel;
  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;
  varying vec4 vCol;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNorm = mat3(uModel) * aNorm;
    vUv = aUv;
    vCol = aCol;
    gl_Position = uViewProj * wp;
  }
`;

const FRAG_WORLD = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform float uUseTex;
  uniform float uEmissive;
  uniform vec3 uEye;
  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;
  varying vec4 vCol;
  void main() {
    vec3 N = normalize(vNorm);
    vec3 L = normalize(vec3(0.42, 0.88, 0.34));
    vec3 V = normalize(uEye - vWorldPos);
    vec3 H = normalize(L + V);
    vec4 texCol = mix(vec4(1.0), texture2D(uTex, vUv), uUseTex);
    vec3 base = vCol.rgb * texCol.rgb;

    float diff = max(dot(N, L), 0.0);
    float spec = pow(max(dot(N, H), 0.0), 28.0) * (1.0 - uUseTex * 0.72) * 0.36;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.18;
    float ambient = 0.56 + max(N.y, 0.0) * 0.14;
    vec3 lit = base * (ambient + diff * 0.42) + vec3(1.0, 0.98, 0.92) * (spec + rim);
    lit = mix(lit, base * 1.12, uEmissive);
    gl_FragColor = vec4(lit, vCol.a * texCol.a);
  }
`;

const VERT_BG = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.999, 1.0);
  }
`;

const FRAG_BG = `
  precision mediump float;
  uniform float uTime;
  uniform float uYaw;
  uniform float uTheme;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - 0.5;
    float radial = length(p);
    float wave = sin(vUv.x * 8.0 + uYaw * 0.8 + uTime * 0.2) * cos(vUv.y * 6.0 - uTime * 0.15) * 0.04;
    vec3 col;
    if (uTheme < 0.5) {
      // Royal Sapphire & Gold Arena
      vec3 inner = vec3(0.08, 0.24, 0.42);
      vec3 outer = vec3(0.03, 0.07, 0.15);
      col = mix(inner, outer, clamp(radial * 1.45 + wave, 0.0, 1.0));
      col += vec3(0.24, 0.17, 0.05) * exp(-radial * 4.5);
    } else if (uTheme < 1.5) {
      // Bright Sky Island
      vec3 top = vec3(0.32, 0.70, 0.97);
      vec3 horizon = vec3(0.76, 0.92, 1.0);
      col = mix(horizon, top, clamp(vUv.y * 1.15 + wave, 0.0, 1.0));
    } else {
      // Midnight Emerald Parlor
      vec3 inner = vec3(0.06, 0.28, 0.22);
      vec3 outer = vec3(0.02, 0.08, 0.09);
      col = mix(inner, outer, clamp(radial * 1.5 + wave, 0.0, 1.0));
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || "Shader compile error");
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
  }
  return prog;
}

function makeTexture(gl, sourceCanvas) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

export function createLudoBoard3D(canvasEl, handlers = {}) {
  const onPawnClick = handlers.onPawnClick ?? (() => {});
  const onPawnHover = handlers.onPawnHover ?? (() => {});
  const onFrame = handlers.onFrame ?? (() => {});

  let playersState = [];
  let activeTurnId = "";
  let selectableTokens = new Set();
  let hoveredTokenIdx = -1;
  let previewPath = []; // [{ x, z, tone }]
  let myColor = "blue";
  let themeMode = "royal";
  let autoZoom = true;

  // Camera state + Director choreography
  let yaw = perspectiveYawForColor("blue");
  let targetYaw = yaw;
  let pitch = DEFAULT_PITCH;
  let targetPitch = DEFAULT_PITCH;
  let distance = DEFAULT_DIST;
  let targetDistance = DEFAULT_DIST;
  let camTarget = [0, 12, 0];
  let desiredCamTarget = [0, 12, 0];
  let userOrbitUntil = 0;
  let shakeTimer = 0;

  const camDirector = {
    mode: "idle", // intro | overview | dice | follow | capture | home | victory
    until: 0,
    focusX: 0,
    focusZ: 0
  };

  // Token animation map: `${playerId}:${tokenIdx}` -> { x, y, z, rotY, pitch, roll, scale, queue, victimQueue, onDone }
  const pawnAnim = new Map();

  const diceAnim = {
    active: false,
    t: 1,
    duration: 0.72,
    val: 6,
    posX: 0,
    posZ: 0,
    spin: [0, 0, 0],
    end: [0, 0, 0]
  };

  let width = 1280;
  let height = 720;
  let lastViewProj = mat4Identity();
  let lastEye = [0, 900, 1200];

  let gl = null;
  try {
    gl = canvasEl.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" })
      || canvasEl.getContext("experimental-webgl", { alpha: false, antialias: true });
  } catch {
    gl = null;
  }

  function diceEndAngles(val) {
    switch (val) {
      case 1: return [0, 0.3, 0];
      case 2: return [-Math.PI / 2, -0.25, 0];
      case 3: return [0, 0.35, Math.PI / 2];
      case 4: return [0, -0.35, -Math.PI / 2];
      case 5: return [Math.PI / 2, 0.2, 0];
      case 6: return [Math.PI, -0.28, 0];
      default: return [0, 0, 0];
    }
  }

  function pawnKey(playerId, tokenIdx) {
    return `${playerId}:${tokenIdx}`;
  }

  function computeSlotOffset(playerId, tokenIdx) {
    const p = playersState.find(x => x.id === playerId);
    if (!p) return { ox: 0, oz: 0, scale: 1 };
    const pos = p.tokens?.[tokenIdx] ?? -1;
    if (pos < 0) return { ox: 0, oz: 0, scale: 1 };
    if (pos >= HOME_POS) return { ox: 0, oz: 0, scale: 0.78 };

    // Group tokens occupying the exact same world cell
    const [myCol, myRow] = getTokenGridCoord(p.color, pos, tokenIdx);
    const group = [];
    for (const pl of playersState) {
      if (pl.left) continue;
      for (let ti = 0; ti < 4; ti++) {
        const tPos = pl.tokens?.[ti] ?? -1;
        if (tPos < 0 || tPos >= HOME_POS) continue;
        const [c, r] = getTokenGridCoord(pl.color, tPos, ti);
        if (c === myCol && r === myRow) {
          group.push(pawnKey(pl.id, ti));
        }
      }
    }
    if (group.length <= 1) return { ox: 0, oz: 0, scale: 1 };
    const idx = group.indexOf(pawnKey(playerId, tokenIdx));
    const angle = (idx / group.length) * Math.PI * 2 + Math.PI * 0.25;
    const rad = group.length === 2 ? 12.5 : 15;
    return {
      ox: Math.cos(angle) * rad,
      oz: Math.sin(angle) * rad,
      scale: group.length >= 3 ? 0.8 : 0.88
    };
  }

  function syncPawnTargets() {
    for (const p of playersState) {
      if (p.left) continue;
      for (let ti = 0; ti < 4; ti++) {
        const pos = p.tokens?.[ti] ?? -1;
        const [col, row] = getTokenGridCoord(p.color, pos, ti);
        const [wx, wy, wz] = gridToWorld(col, row);
        const { ox, oz, scale } = computeSlotOffset(p.id, ti);
        const key = pawnKey(p.id, ti);
        const existing = pawnAnim.get(key);
        const facing = perspectiveYawForColor(p.color) + Math.PI;

        if (!existing) {
          pawnAnim.set(key, {
            playerId: p.id,
            color: p.color,
            tokenIdx: ti,
            x: wx + ox,
            y: wy,
            z: wz + oz,
            tx: wx + ox,
            tz: wz + oz,
            rotY: facing,
            pitch: 0,
            roll: 0,
            scale,
            queue: []
          });
        } else if (existing.queue.length === 0) {
          existing.color = p.color;
          existing.tx = wx + ox;
          existing.tz = wz + oz;
          existing.scale = scale;
        }
      }
    }
  }

  function setCameraDirector(mode, durationMs = 1500, focusX = 0, focusZ = 0) {
    if (!autoZoom && mode !== "idle" && mode !== "victory") return;
    camDirector.mode = mode;
    camDirector.until = performance.now() + durationMs;
    camDirector.focusX = focusX;
    camDirector.focusZ = focusZ;
  }

  function playIntroSweep(color) {
    myColor = color || myColor;
    targetYaw = perspectiveYawForColor(myColor);
    yaw = targetYaw - 0.55;
    pitch = 1.05;
    distance = 2750;
    targetPitch = DEFAULT_PITCH;
    targetDistance = DEFAULT_DIST;
    userOrbitUntil = 0;
    setCameraDirector("intro", 1450, 0, 0);
  }

  function rollDice3D(val, actorColor = "blue") {
    const cornerFocus = {
      red: [-110, -110],
      green: [110, -110],
      yellow: [110, 110],
      blue: [-110, 110]
    }[actorColor] ?? [0, 0];

    diceAnim.active = true;
    diceAnim.t = 0;
    diceAnim.val = val;
    diceAnim.posX = cornerFocus[0] * 0.45;
    diceAnim.posZ = cornerFocus[1] * 0.45;
    const e = diceEndAngles(val);
    diceAnim.end = [e[0] + Math.PI * 4, e[1] + Math.PI * 2, e[2] + Math.PI * 2];
    diceAnim.spin = [e[0] - 6.2, e[1] - 5.1, e[2] - 4.4];

    if (performance.now() > userOrbitUntil) {
      setCameraDirector(val === 6 ? "dice_six" : "dice", 1350, diceAnim.posX, diceAnim.posZ);
    }
  }

  function hopPawnPath(playerId, color, tokenIdx, fromPos, toPos, opts = {}) {
    const key = pawnKey(playerId, tokenIdx);
    let st = pawnAnim.get(key);
    if (!st) {
      syncPawnTargets();
      st = pawnAnim.get(key);
    }
    if (!st) {
      opts.onComplete?.();
      return;
    }

    const steps = [];
    if (fromPos < 0 && toPos >= 0) {
      // Deploy leap from Yard to Start cell
      const [col, row] = getTokenGridCoord(color, 0, tokenIdx);
      const [wx, , wz] = gridToWorld(col, row);
      steps.push({ toX: wx, toZ: wz, duration: 0.44, peak: opts.hasCapture ? 88 : 84, pos: 0, isDeploy: true });
    } else {
      for (let p = fromPos + 1; p <= toPos; p++) {
        const [col, row] = getTokenGridCoord(color, p, tokenIdx);
        const [wx, , wz] = gridToWorld(col, row);
        const isLast = p === toPos;
        const { ox, oz } = isLast ? computeSlotOffset(playerId, tokenIdx) : { ox: 0, oz: 0 };
        steps.push({
          toX: wx + ox,
          toZ: wz + oz,
          duration: isLast && opts.hasCapture ? 0.24 : 0.145,
          peak: isLast && opts.hasCapture ? 68 : 34,
          pos: p,
          isLast
        });
      }
    }

    if (steps.length === 0) {
      opts.onComplete?.();
      return;
    }

    st.queue = steps.map((s, idx) => ({
      ...s,
      onStep: opts.onStep,
      onImpact: idx === steps.length - 1 ? opts.onImpact : null
    }));
    st.onDone = opts.onComplete ?? null;

    if (performance.now() > userOrbitUntil) {
      if (opts.hasCapture) {
        const last = steps[steps.length - 1];
        setCameraDirector("capture", 1700, last.toX, last.toZ);
      } else if (toPos >= HOME_POS) {
        setCameraDirector("home", 1550, 0, 0);
      } else {
        setCameraDirector("follow", steps.length * 165 + 750, st.x, st.z);
      }
    }
  }

  function launchVictimHome(playerId, color, tokenIdx) {
    const key = pawnKey(playerId, tokenIdx);
    const st = pawnAnim.get(key);
    if (!st) return;
    const [col, row] = getTokenGridCoord(color, -1, tokenIdx);
    const [wx, , wz] = gridToWorld(col, row);
    st.queue = [{
      toX: wx,
      toZ: wz,
      duration: 0.62,
      peak: 165,
      spinKnock: true,
      pos: -1
    }];
    shakeTimer = 0.28;
  }

  function buildStaticBoardBaseVerts() {
    const v = [];
    const darkWood = [0.22, 0.14, 0.09, 1];
    const warmWood = [0.42, 0.26, 0.15, 1];
    const brass = [0.89, 0.71, 0.24, 1];

    // Sculpted tournament board plinth (top sits strictly below topBoardMesh Y=16 to prevent z-fighting)
    pushBox(v, 0, -24, 0, 912, 20, 912, darkWood);
    pushBox(v, 0, -6, 0, 882, 16, 882, warmWood);
    pushBox(v, 0, 8, 0, 854, 6, 854, [0.94, 0.92, 0.87, 1]);

    // 4 Brass Corner Guards (flush with wooden plinth at Y=12)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pushBox(v, sx * 436, -24, sz * 436, 36, 36, 36, brass);
      }
    }

    // Subtle 3D raised rims around the 4 colored yards
    const yardCenters = {
      red: [-4.5 * CELL, -4.5 * CELL],
      green: [4.5 * CELL, -4.5 * CELL],
      yellow: [4.5 * CELL, 4.5 * CELL],
      blue: [-4.5 * CELL, 4.5 * CELL]
    };
    for (const color of COLOR_ORDER) {
      const [cx, cz] = yardCenters[color];
      const rgb = hexToRgb01(COLORS[color].hex);
      const rimCol = [rgb[0] * 0.86, rgb[1] * 0.86, rgb[2] * 0.86, 1];
      const w = 6 * CELL;
      pushBox(v, cx, BOARD_TOP_Y, cz - w * 0.5 + 3, w, 4.5, 6, rimCol);
      pushBox(v, cx, BOARD_TOP_Y, cz + w * 0.5 - 3, w, 4.5, 6, rimCol);
      pushBox(v, cx - w * 0.5 + 3, BOARD_TOP_Y, cz, 6, 4.5, w, rimCol);
      pushBox(v, cx + w * 0.5 - 3, BOARD_TOP_Y, cz, 6, 4.5, w, rimCol);
    }

    // Central golden victory crown pedestal
    pushCylinder(v, 0, 0, BOARD_TOP_Y, BOARD_TOP_Y + 4, 22, 18, 16, brass);
    pushCylinder(v, 0, 0, BOARD_TOP_Y + 4, BOARD_TOP_Y + 10, 12, 5, 8, [0.99, 0.88, 0.38, 1]);
    return v;
  }

  let glResources = null;
  if (gl) {
    const progWorld = createProgram(gl, VERT_WORLD, FRAG_WORLD);
    const progBg = createProgram(gl, VERT_BG, FRAG_BG);

    const boardTexCanvas = createLudoBoardTexture();
    const diceTexCanvas = createDiceAtlasTexture();
    const texBoard = makeTexture(gl, boardTexCanvas);
    const texDice = makeTexture(gl, diceTexCanvas);

    const makeMesh = verts => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      return { buf, count: verts.length / 12 };
    };

    const baseMesh = makeMesh(buildStaticBoardBaseVerts());

    const topBoardVerts = [];
    pushBox(topBoardVerts, 0, BOARD_TOP_Y - 6, 0, BOARD_HALF * 2, 6, BOARD_HALF * 2, [1, 1, 1, 1]);
    const topBoardMesh = makeMesh(topBoardVerts);

    const diceMesh = makeMesh(buildDiceMesh());

    const ringVerts = [];
    pushRing(ringVerts, 0, 0, 3.2, 0, 17, 23, 24, [0.99, 0.85, 0.24, 1]);
    const selectRingMesh = makeMesh(ringVerts);

    const shadowVerts = [];
    pushCylinder(shadowVerts, 0, 0, 0.2, 0.6, 16, 16, 16, [0.08, 0.12, 0.18, 0.32]);
    const shadowMesh = makeMesh(shadowVerts);

    const previewDotVerts = [];
    pushCylinder(previewDotVerts, 0, 0, 0, 4.5, 9, 7, 12, [1, 1, 1, 1]);
    const previewDotMesh = makeMesh(previewDotVerts);

    const cloudVerts = [];
    pushSphere(cloudVerts, 0, 0, 0, 26, 6, 8, [0.98, 0.99, 1, 1]);
    pushSphere(cloudVerts, -22, -4, 4, 18, 6, 8, [0.98, 0.99, 1, 1]);
    pushSphere(cloudVerts, 22, -5, -3, 19, 6, 8, [0.98, 0.99, 1, 1]);
    const cloudMesh = makeMesh(cloudVerts);

    const pawnMeshes = new Map();
    for (const color of COLOR_ORDER) {
      pawnMeshes.set(color, makeMesh(buildHorsePawnMesh(hexToRgb01(COLORS[color].hex))));
    }

    const bgBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);

    const locW = {
      aPos: gl.getAttribLocation(progWorld, "aPos"),
      aNorm: gl.getAttribLocation(progWorld, "aNorm"),
      aUv: gl.getAttribLocation(progWorld, "aUv"),
      aCol: gl.getAttribLocation(progWorld, "aCol"),
      uViewProj: gl.getUniformLocation(progWorld, "uViewProj"),
      uModel: gl.getUniformLocation(progWorld, "uModel"),
      uTex: gl.getUniformLocation(progWorld, "uTex"),
      uUseTex: gl.getUniformLocation(progWorld, "uUseTex"),
      uEmissive: gl.getUniformLocation(progWorld, "uEmissive"),
      uEye: gl.getUniformLocation(progWorld, "uEye")
    };
    const locBg = {
      aPos: gl.getAttribLocation(progBg, "aPos"),
      uTime: gl.getUniformLocation(progBg, "uTime"),
      uYaw: gl.getUniformLocation(progBg, "uYaw"),
      uTheme: gl.getUniformLocation(progBg, "uTheme")
    };

    const identity = mat4Identity();

    function drawWorldMesh(mesh, modelMat, tex = null, emissive = 0) {
      if (!mesh || mesh.count === 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      const stride = 12 * 4;
      if (locW.aPos >= 0) { gl.enableVertexAttribArray(locW.aPos); gl.vertexAttribPointer(locW.aPos, 3, gl.FLOAT, false, stride, 0); }
      if (locW.aNorm >= 0) { gl.enableVertexAttribArray(locW.aNorm); gl.vertexAttribPointer(locW.aNorm, 3, gl.FLOAT, false, stride, 3 * 4); }
      if (locW.aUv >= 0) { gl.enableVertexAttribArray(locW.aUv); gl.vertexAttribPointer(locW.aUv, 2, gl.FLOAT, false, stride, 6 * 4); }
      if (locW.aCol >= 0) { gl.enableVertexAttribArray(locW.aCol); gl.vertexAttribPointer(locW.aCol, 4, gl.FLOAT, false, stride, 8 * 4); }
      gl.uniformMatrix4fv(locW.uModel, false, modelMat);
      gl.uniform1f(locW.uEmissive, emissive);
      if (tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(locW.uTex, 0);
        gl.uniform1f(locW.uUseTex, 1);
      } else {
        gl.uniform1f(locW.uUseTex, 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    glResources = {
      render(timeSec) {
        gl.viewport(0, 0, canvasEl.width, canvasEl.height);
        gl.clearColor(0.05, 0.1, 0.18, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(progBg);
        gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
        if (locBg.aPos >= 0) {
          gl.enableVertexAttribArray(locBg.aPos);
          gl.vertexAttribPointer(locBg.aPos, 2, gl.FLOAT, false, 0, 0);
        }
        gl.uniform1f(locBg.uTime, timeSec);
        gl.uniform1f(locBg.uYaw, yaw);
        gl.uniform1f(locBg.uTheme, themeMode === "royal" ? 0 : (themeMode === "sky" ? 1 : 2));
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(progWorld);
        gl.uniformMatrix4fv(locW.uViewProj, false, lastViewProj);
        gl.uniform3f(locW.uEye, lastEye[0], lastEye[1], lastEye[2]);

        if (themeMode === "sky") {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + timeSec * 0.025;
            const r = 820 + (i % 2) * 140;
            drawWorldMesh(cloudMesh, mat4TRS(Math.cos(a) * r, 24 + (i % 3) * 28, Math.sin(a) * r, 0, -a, 0, 1.1, 0.8, 1.1), null, 0.25);
          }
        }

        drawWorldMesh(baseMesh, identity, null, 0);
        drawWorldMesh(topBoardMesh, identity, texBoard, 0.14);

        // Hover Path Preview Trail
        for (let i = 0; i < previewPath.length; i++) {
          const step = previewPath[i];
          const isLast = i === previewPath.length - 1;
          const bob = Math.sin(timeSec * 5 + i * 0.4) * 3;
          const sc = isLast ? 1.55 : 0.72;
          drawWorldMesh(previewDotMesh, mat4TRS(step.x, BOARD_TOP_Y + 2 + bob, step.z, 0, 0, 0, sc, 1, sc), null, isLast ? 0.5 : 0.32);
        }

        // 3D Glossy Die
        const dt = clamp(diceAnim.t, 0, 1);
        const ease = 1 - Math.pow(1 - dt, 3);
        const bounce = dt < 1 ? Math.abs(Math.sin(dt * Math.PI * 2.6)) * (1 - dt) * 115 : 0;
        const rot = dt < 1
          ? [lerp(diceAnim.spin[0], diceAnim.end[0], ease), lerp(diceAnim.spin[1], diceAnim.end[1], ease), lerp(diceAnim.spin[2], diceAnim.end[2], ease)]
          : diceEndAngles(diceAnim.val);
        drawWorldMesh(diceMesh, mat4TRS(diceAnim.posX, BOARD_TOP_Y + 21 + bounce, diceAnim.posZ, rot[0], rot[1], rot[2]), texDice, 0.14);

        // 3D Horse Pawns + Selectable Rings + Ground Shadows
        for (const p of playersState) {
          if (p.left) continue;
          const mesh = pawnMeshes.get(p.color) ?? pawnMeshes.get("red");
          const isTurn = p.id === activeTurnId;
          for (let ti = 0; ti < 4; ti++) {
            const st = pawnAnim.get(pawnKey(p.id, ti));
            if (!st) continue;
            const isSelectable = isTurn && selectableTokens.has(ti);
            const isHovered = isSelectable && hoveredTokenIdx === ti;
            const idleHop = isSelectable && st.queue.length === 0 ? Math.abs(Math.sin(timeSec * 4.2 + ti)) * 5.5 : 0;
            const sc = (st.scale ?? 1) * (isHovered ? 1.14 : 1);

            drawWorldMesh(shadowMesh, mat4TRS(st.x, BOARD_TOP_Y + 0.5, st.z, 0, 0, 0, sc, 1, sc), null, 0);
            if (isSelectable) {
              const pulse = 1.0 + Math.sin(timeSec * 6 + ti) * 0.14;
              drawWorldMesh(selectRingMesh, mat4TRS(st.x, BOARD_TOP_Y + 1.2, st.z, 0, timeSec * 1.4, 0, pulse, 1, pulse), null, 0.45);
            }
            drawWorldMesh(
              mesh,
              mat4TRS(st.x, st.y + idleHop, st.z, st.pitch, st.rotY, st.roll, sc, sc, sc),
              null,
              isHovered ? 0.35 : (isSelectable ? 0.2 : 0.05)
            );
          }
        }
      },
      dispose() {
        gl.deleteBuffer(baseMesh.buf);
        gl.deleteBuffer(topBoardMesh.buf);
        gl.deleteBuffer(diceMesh.buf);
        gl.deleteBuffer(selectRingMesh.buf);
        gl.deleteBuffer(shadowMesh.buf);
        gl.deleteBuffer(previewDotMesh.buf);
        gl.deleteBuffer(cloudMesh.buf);
        gl.deleteBuffer(bgBuf);
        pawnMeshes.forEach(m => gl.deleteBuffer(m.buf));
        gl.deleteTexture(texBoard);
        gl.deleteTexture(texDice);
        gl.deleteProgram(progWorld);
        gl.deleteProgram(progBg);
      }
    };
  }

  function projectWorld(wx, wy, wz) {
    const v = transformVec4(lastViewProj, wx, wy, wz, 1);
    if (v[3] <= 1) return { x: -9999, y: -9999, visible: false };
    const ndcX = v[0] / v[3];
    const ndcY = v[1] / v[3];
    return {
      x: (ndcX * 0.5 + 0.5) * width,
      y: (-ndcY * 0.5 + 0.5) * height,
      visible: Math.abs(ndcX) <= 1.15 && Math.abs(ndcY) <= 1.15
    };
  }

  function projectPawn(playerId, tokenIdx = 0, yOffset = 58) {
    const st = pawnAnim.get(pawnKey(playerId, tokenIdx));
    if (!st) return { x: width * 0.5, y: height * 0.5, visible: false };
    return projectWorld(st.x, st.y + yOffset, st.z);
  }

  function projectTrack(trackIdx, yOffset = 46) {
    const coord = TRACK_COORDS[trackIdx];
    if (!coord) return { x: width * 0.5, y: height * 0.5, visible: false };
    const [wx, , wz] = gridToWorld(coord[0], coord[1]);
    return projectWorld(wx, BOARD_TOP_Y + yOffset, wz);
  }

  function pickPawnAt(clientX, clientY) {
    if (!activeTurnId || selectableTokens.size === 0) return -1;
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;

    let bestToken = -1;
    let bestDist = 44;
    for (const ti of selectableTokens) {
      const st = pawnAnim.get(pawnKey(activeTurnId, ti));
      if (!st) continue;
      const pt = projectWorld(st.x, st.y + 26, st.z);
      if (!pt.visible) continue;
      const d = Math.hypot(sx - pt.x, sy - pt.y);
      if (d < bestDist) {
        bestDist = d;
        bestToken = ti;
      }
    }
    return bestToken;
  }

  // Orbit & Zoom Pointer Controls
  let pointerDown = false;
  let dragDist = 0;
  let lastX = 0;
  let lastY = 0;

  canvasEl.addEventListener("pointerdown", e => {
    pointerDown = true;
    dragDist = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvasEl.setPointerCapture?.(e.pointerId);
  });

  canvasEl.addEventListener("pointermove", e => {
    if (pointerDown) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragDist += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw -= dx * 0.0055;
      targetPitch = clamp(targetPitch + dy * 0.0045, 0.34, 1.22);
      userOrbitUntil = performance.now() + 7000;
      camDirector.mode = "idle";
      return;
    }
    const ti = pickPawnAt(e.clientX, e.clientY);
    if (ti !== hoveredTokenIdx) {
      hoveredTokenIdx = ti;
      canvasEl.style.cursor = ti >= 0 ? "pointer" : "grab";
      onPawnHover(ti);
    }
  });

  canvasEl.addEventListener("pointerup", e => {
    const wasClick = pointerDown && dragDist < 7;
    pointerDown = false;
    canvasEl.releasePointerCapture?.(e.pointerId);
    if (wasClick) {
      const ti = pickPawnAt(e.clientX, e.clientY);
      if (ti >= 0) onPawnClick(ti);
    }
  });

  canvasEl.addEventListener("wheel", e => {
    e.preventDefault();
    targetDistance = clamp(targetDistance + e.deltaY * 1.15, 760, 2950);
    userOrbitUntil = performance.now() + 6500;
    camDirector.mode = "idle";
  }, { passive: false });

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvasEl.clientWidth || window.innerWidth || 1280;
    height = canvasEl.clientHeight || window.innerHeight || 720;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
  }
  resize();

  let rafId = 0;
  let prevMs = performance.now();

  function frame(nowMs) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
    prevMs = nowMs;

    let movingPawn = null;
    for (const [, st] of pawnAnim.entries()) {
      if (st.queue.length > 0) {
        const seg = st.queue[0];
        if (seg.startX === undefined) {
          seg.startX = st.x;
          seg.startZ = st.z;
          seg.onStep?.(seg.pos);
        }
        seg.elapsed = (seg.elapsed ?? 0) + dt;
        const t = clamp(seg.elapsed / seg.duration, 0, 1);
        st.x = lerp(seg.startX, seg.toX, t);
        st.z = lerp(seg.startZ, seg.toZ, t);
        st.y = BOARD_TOP_Y + Math.sin(t * Math.PI) * seg.peak;
        if (seg.spinKnock) {
          st.rotY += dt * 16;
          st.roll = Math.sin(t * Math.PI * 4) * 0.7;
          st.pitch = Math.cos(t * Math.PI * 3) * 0.45;
        } else {
          const dx = seg.toX - seg.startX;
          const dz = seg.toZ - seg.startZ;
          if (Math.hypot(dx, dz) > 0.5) st.rotY = Math.atan2(dx, dz);
          st.pitch = Math.cos(t * Math.PI) * 0.22;
          st.roll = 0;
          if (!seg.isDeploy) movingPawn = st;
        }
        if (t >= 1) {
          st.x = seg.toX;
          st.z = seg.toZ;
          st.y = BOARD_TOP_Y;
          st.pitch = 0;
          st.roll = 0;
          seg.onImpact?.();
          st.queue.shift();
          if (st.queue.length === 0) {
            st.tx = st.x;
            st.tz = st.z;
            st.onDone?.();
            st.onDone = null;
          }
        }
      } else if (st.tx !== undefined) {
        st.x = lerp(st.x, st.tx, 1 - Math.exp(-dt * 11));
        st.z = lerp(st.z, st.tz, 1 - Math.exp(-dt * 11));
        st.y = BOARD_TOP_Y;
        st.pitch = 0;
        st.roll = 0;
      }
    }

    if (diceAnim.active) {
      diceAnim.t = Math.min(1, diceAnim.t + dt / diceAnim.duration);
      if (diceAnim.t >= 1) diceAnim.active = false;
    }

    // Cinematic Camera Zoom-In Director
    const aspect = width / Math.max(1, height);
    const aspectFit = aspect < 1.48 ? Math.min(1.42, 1.48 / Math.max(0.68, aspect)) : 1;

    let directorDist = targetDistance;
    let directorPitch = targetPitch;
    if (nowMs > userOrbitUntil) {
      if (camDirector.mode === "victory") {
        targetYaw += dt * 0.34;
        directorDist = 1080;
        directorPitch = 0.54;
        desiredCamTarget = [0, 22, 0];
      } else if (camDirector.mode !== "idle" && nowMs < camDirector.until && autoZoom) {
        switch (camDirector.mode) {
          case "intro":
            directorDist = DEFAULT_DIST;
            directorPitch = DEFAULT_PITCH;
            desiredCamTarget = [0, 12, 0];
            break;
          case "dice":
            directorDist = 1040;
            directorPitch = 0.60;
            desiredCamTarget = [camDirector.focusX * 0.55, 22, camDirector.focusZ * 0.55];
            break;
          case "dice_six":
            directorDist = 920;
            directorPitch = 0.54;
            desiredCamTarget = [camDirector.focusX * 0.65, 24, camDirector.focusZ * 0.65];
            break;
          case "follow": {
            const fx = movingPawn ? movingPawn.x : camDirector.focusX;
            const fz = movingPawn ? movingPawn.z : camDirector.focusZ;
            directorDist = 1050;
            directorPitch = 0.58;
            desiredCamTarget = [fx * 0.58, 22, fz * 0.58];
            break;
          }
          case "capture":
            directorDist = 790;
            directorPitch = 0.46;
            desiredCamTarget = [camDirector.focusX * 0.78, 26, camDirector.focusZ * 0.78];
            break;
          case "home":
            directorDist = 880;
            directorPitch = 0.52;
            desiredCamTarget = [0, 24, 0];
            break;
          default:
            desiredCamTarget = [0, 12, 0];
        }
      } else {
        if (camDirector.mode !== "idle" && camDirector.mode !== "victory") camDirector.mode = "idle";
        directorDist = targetDistance;
        directorPitch = targetPitch;
        desiredCamTarget = [0, 12, 0];
      }
    } else {
      desiredCamTarget = [0, 12, 0];
    }

    const desiredDist = directorDist * aspectFit;
    const camEase = 1 - Math.exp(-dt * 5.2);
    yaw = lerp(yaw, targetYaw, camEase);
    pitch = lerp(pitch, directorPitch, camEase);
    distance = lerp(distance, desiredDist, camEase);
    camTarget[0] = lerp(camTarget[0], desiredCamTarget[0], camEase);
    camTarget[1] = lerp(camTarget[1], desiredCamTarget[1], camEase);
    camTarget[2] = lerp(camTarget[2], desiredCamTarget[2], camEase);

    let shakeX = 0, shakeY = 0;
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      const amp = (shakeTimer / 0.28) * 14;
      shakeX = Math.sin(nowMs * 0.085) * amp;
      shakeY = Math.cos(nowMs * 0.11) * amp * 0.7;
    }

    lastEye = [
      camTarget[0] + shakeX + distance * Math.cos(pitch) * Math.sin(yaw),
      camTarget[1] + shakeY + distance * Math.sin(pitch),
      camTarget[2] + distance * Math.cos(pitch) * Math.cos(yaw)
    ];
    const viewMat = mat4LookAt(lastEye, [camTarget[0] + shakeX * 0.4, camTarget[1], camTarget[2] + shakeY * 0.4], [0, 1, 0]);
    const projMat = mat4Perspective((26 * Math.PI) / 180, width / Math.max(1, height), 80, 5800);
    lastViewProj = mat4Multiply(projMat, viewMat);

    if (glResources) glResources.render(nowMs * 0.001);
    onFrame?.(nowMs);
  }

  return {
    isWebGL: !!gl,
    start() {
      if (!rafId) {
        prevMs = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    },
    stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    resize,
    setState({ players, turnId, legalMoves, phase, myColor: nextMyColor }) {
      playersState = players ?? playersState;
      activeTurnId = turnId ?? "";
      if (nextMyColor) myColor = nextMyColor;
      selectableTokens = new Set((legalMoves ?? []).map(m => m.tokenIdx));
      if (phase === "finished") {
        camDirector.mode = "victory";
      } else if (selectableTokens.size > 1 && activeTurnId && performance.now() > userOrbitUntil) {
        // Pull back cleanly when picking among multiple movable horses
        if (camDirector.mode === "dice" || camDirector.mode === "dice_six") {
          camDirector.mode = "idle";
        }
      }
      syncPawnTargets();
    },
    setPreviewPath(color, fromPos, toPos) {
      if (fromPos === undefined || toPos === undefined || toPos <= fromPos) {
        previewPath = [];
        return;
      }
      const pts = [];
      const start = fromPos < 0 ? 0 : fromPos + 1;
      for (let p = start; p <= toPos; p++) {
        const [col, row] = getTokenGridCoord(color, p, 0);
        const [wx, , wz] = gridToWorld(col, row);
        pts.push({ x: wx, z: wz });
      }
      previewPath = pts;
    },
    clearPreviewPath() {
      previewPath = [];
    },
    playIntroSweep,
    rollDice3D,
    hopPawnPath,
    launchVictimHome,
    projectWorld,
    projectPawn,
    projectTrack,
    rotateBy(deltaRad) {
      targetYaw += deltaRad;
      userOrbitUntil = performance.now() + 7000;
      camDirector.mode = "idle";
    },
    zoomBy(deltaDist) {
      targetDistance = clamp(targetDistance + deltaDist, 760, 2950);
      userOrbitUntil = performance.now() + 6500;
      camDirector.mode = "idle";
    },
    resetCamera(color = myColor) {
      myColor = color || myColor;
      targetYaw = perspectiveYawForColor(myColor);
      targetPitch = DEFAULT_PITCH;
      targetDistance = DEFAULT_DIST;
      desiredCamTarget = [0, 12, 0];
      camDirector.mode = "idle";
      userOrbitUntil = 0;
    },
    setAutoZoom(flag) {
      autoZoom = !!flag;
      if (!autoZoom && camDirector.mode !== "victory") camDirector.mode = "idle";
      return autoZoom;
    },
    getAutoZoom: () => autoZoom,
    toggleTheme() {
      themeMode = themeMode === "royal" ? "sky" : (themeMode === "sky" ? "night" : "royal");
      return themeMode;
    },
    getCameraInfo: () => ({
      mode: camDirector.mode,
      distance: Math.round(distance),
      targetDistance: Math.round(targetDistance),
      yaw: Number(yaw.toFixed(2)),
      pitch: Number(pitch.toFixed(2)),
      autoZoom
    }),
    dispose() {
      this.stop();
      glResources?.dispose();
    }
  };
}
