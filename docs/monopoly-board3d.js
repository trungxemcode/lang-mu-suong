import { BOARD_TILES, AVATARS, calcTileRent, formatCurbAmount } from "./monopoly-game.mjs?v=mono-2";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

const DEFAULT_YAW = Math.PI * 0.25;
const DEFAULT_PITCH = 0.59;
const DEFAULT_DIST = 2120;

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

function mat4Invert(m) {
  const inv = new Float32Array(16);
  inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
  inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
  inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
  inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
  inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
  inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
  inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
  inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
  inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
  inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
  inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
  inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
  inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
  inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
  inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
  inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];

  const det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
  if (Math.abs(det) < 1e-8) return mat4Identity();
  const s = 1 / det;
  for (let i = 0; i < 16; i++) inv[i] *= s;
  return inv;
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

// 32-tile geometry coordinates:
// Camera at (+X, +Y, +Z) -> Start(0) bottom, Lost Island(8) left, World Cup(16) top, World Tour(24) right.
// Sides 0 & 2 use rotY = 0; Sides 1 & 3 use rotY = +PI/2 so text always reads upright and curbs face camera!
export function getTilePose(idx) {
  if (idx === 0) return { x: 356, z: 356, w: 108, d: 108, hitW: 108, hitD: 108, rotY: 0, corner: true };
  if (idx === 8) return { x: -356, z: 356, w: 108, d: 108, hitW: 108, hitD: 108, rotY: 0, corner: true };
  if (idx === 16) return { x: -356, z: -356, w: 108, d: 108, hitW: 108, hitD: 108, rotY: 0, corner: true };
  if (idx === 24) return { x: 356, z: -356, w: 108, d: 108, hitW: 108, hitD: 108, rotY: 0, corner: true };

  if (idx >= 1 && idx <= 7) {
    return { x: 249 - (idx - 1) * 83, z: 356, w: 80, d: 108, hitW: 80, hitD: 108, rotY: 0, corner: false };
  }
  if (idx >= 9 && idx <= 15) {
    return { x: -356, z: 249 - (idx - 9) * 83, w: 80, d: 108, hitW: 108, hitD: 80, rotY: Math.PI * 0.5, corner: false };
  }
  if (idx >= 17 && idx <= 23) {
    return { x: -249 + (idx - 17) * 83, z: -356, w: 80, d: 108, hitW: 80, hitD: 108, rotY: 0, corner: false };
  }
  return { x: 356, z: -249 + (idx - 25) * 83, w: 80, d: 108, hitW: 108, hitD: 80, rotY: Math.PI * 0.5, corner: false };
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

function pushPrismRoof(buf, cx, y0, cz, sx, sy, sz, col, rotY = 0) {
  const hx = sx * 0.5, hz = sz * 0.5, y1 = y0 + sy;
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const pt = (lx, y, lz) => [cx + lx * c + lz * s, y, cz - lx * s + lz * c];

  const fl = pt(-hx, y0, hz), fr = pt(hx, y0, hz), br = pt(hx, y0, -hz), bl = pt(-hx, y0, -hz);
  const rl = pt(-hx, y1, 0), rr = pt(hx, y1, 0);

  pushQuad(buf, fl, rl, rr, fr, [0, 0.7, 0.7], [[0, 0], [1, 0], [1, 1], [0, 1]], col);
  pushQuad(buf, br, rr, rl, bl, [0, 0.7, -0.7], [[0, 0], [1, 0], [1, 1], [0, 1]], col);
  pushTri(buf, fl, bl, rl, [0, 0], [1, 0], [0.5, 1], col);
  pushTri(buf, br, fr, rr, [0, 0], [1, 0], [0.5, 1], col);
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

function pushPalmTree(buf, cx, y0, cz, scale = 1, accentCol = null) {
  const trunkCol = [0.64, 0.42, 0.22, 1];
  const leafCol = [0.22, 0.72, 0.26, 1];
  const leafDark = [0.14, 0.56, 0.19, 1];
  let tx = cx, ty = y0, tz = cz;
  for (let s = 0; s < 4; s++) {
    const nx = tx + 2.2 * scale;
    const ny = ty + 8.5 * scale;
    const nz = tz + 1.0 * scale;
    const r0 = (4.0 - s * 0.55) * scale;
    const r1 = (3.3 - s * 0.55) * scale;
    pushCylinder(buf, (tx + nx) * 0.5, (tz + nz) * 0.5, ty, ny, r0, r1, 7, trunkCol, false);
    tx = nx; ty = ny; tz = nz;
  }
  for (let f = 0; f < 5; f++) {
    const ang = (f / 5) * Math.PI * 2 + 0.3;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const tip = [tx + dx * 22 * scale, ty - 4.5 * scale, tz + dz * 22 * scale];
    const mid = [tx + dx * 11 * scale, ty + 6.5 * scale, tz + dz * 11 * scale];
    const side = [-dz * 5.0 * scale, 0, dx * 5.0 * scale];
    const pL = [mid[0] + side[0], mid[1], mid[2] + side[2]];
    const pR = [mid[0] - side[0], mid[1], mid[2] - side[2]];
    const col = f % 2 === 0 ? leafCol : leafDark;
    pushTri(buf, [tx, ty, tz], pL, tip, [0, 0], [0.5, 1], [1, 0], col);
    pushTri(buf, [tx, ty, tz], tip, pR, [0, 0], [1, 0], [0.5, 1], col);
  }
  if (accentCol) {
    pushCylinder(buf, cx - 10 * scale, cz + 7 * scale, y0, y0 + 16 * scale, 1.3 * scale, 1.1 * scale, 6, [0.95, 0.95, 0.96, 1]);
    pushCylinder(buf, cx - 10 * scale, cz + 7 * scale, y0 + 15 * scale, y0 + 22 * scale, 12 * scale, 1.4 * scale, 8, accentCol);
  }
}

function buildCityBuildings(buf, cx, y0, cz, rotY, level, ownerRgb) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const toW = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  const wall = [0.98, 0.98, 0.97, 1];
  const win = [0.22, 0.34, 0.48, 1];
  const glass = [0.26, 0.76, 0.96, 1];
  const roof = [ownerRgb[0], ownerRgb[1], ownerRgb[2], 1];

  if (level === 0) {
    const [fx, fz] = toW(-18, -32);
    pushCylinder(buf, fx, fz, y0, y0 + 28, 1.5, 1.3, 6, [0.95, 0.95, 0.96, 1]);
    pushBox(buf, fx + 6 * c, y0 + 21, fz - 6 * s, 11, 6.5, 2.2, roof, undefined, rotY);
    return;
  }

  if (level === 1) {
    const [hx, hz] = toW(0, -33);
    pushBox(buf, hx, y0, hz, 18, 14, 18, wall, undefined, rotY);
    pushPrismRoof(buf, hx, y0 + 14, hz, 21, 9, 21, roof, rotY);
    return;
  }

  if (level === 2) {
    const [x1, z1] = toW(-13, -33);
    const [x2, z2] = toW(14, -32);
    pushBox(buf, x1, y0, z1, 18, 24, 18, wall, undefined, rotY);
    pushBox(buf, x1, y0 + 24, z1, 20, 4.5, 20, roof, undefined, rotY);
    pushBox(buf, x1, y0 + 11, z1, 18.8, 3.8, 18.8, win, undefined, rotY);
    pushBox(buf, x2, y0, z2, 14, 12, 14, wall, undefined, rotY);
    pushPrismRoof(buf, x2, y0 + 12, z2, 17, 8, 17, roof, rotY);
    return;
  }

  if (level === 3) {
    const [x1, z1] = toW(-20, -33);
    const [x2, z2] = toW(1, -34);
    const [x3, z3] = toW(21, -32);
    pushBox(buf, x1, y0, z1, 14, 15, 14, wall, undefined, rotY);
    pushPrismRoof(buf, x1, y0 + 15, z1, 16.5, 8, 16.5, roof, rotY);
    pushBox(buf, x2, y0, z2, 18, 32, 18, wall, undefined, rotY);
    pushBox(buf, x2, y0 + 32, z2, 20, 4.5, 20, roof, undefined, rotY);
    pushBox(buf, x2, y0 + 17, z2, 18.8, 3.8, 18.8, win, undefined, rotY);
    pushBox(buf, x3, y0, z3, 14, 20, 14, wall, undefined, rotY);
    pushBox(buf, x3, y0 + 20, z3, 16, 4, 16, roof, undefined, rotY);
    return;
  }

  // Level 4: Luxury Hotel + Immunity Shield!
  const [hx, hz] = toW(0, -33);
  pushBox(buf, hx, y0, hz, 32, 8, 28, roof, undefined, rotY);
  pushBox(buf, hx, y0 + 8, hz, 26, 32, 24, wall, undefined, rotY);
  pushBox(buf, hx, y0 + 16, hz, 27.2, 5.5, 25.2, glass, undefined, rotY);
  pushBox(buf, hx, y0 + 27, hz, 27.2, 5.5, 25.2, glass, undefined, rotY);
  pushBox(buf, hx, y0 + 40, hz, 21, 8, 19, roof, undefined, rotY);
  pushCylinder(buf, hx, hz, y0 + 48, y0 + 58, 4.5, 1, 8, [0.98, 0.80, 0.22, 1]);

  // Gold-rimmed Crimson Immunity Shield on front facade
  const [sx, sz] = toW(0, -17);
  pushBox(buf, sx, y0 + 7, sz, 13, 15, 3.5, [0.98, 0.80, 0.22, 1], undefined, rotY);
  pushBox(buf, sx, y0 + 9, sz, 9.5, 11, 4.5, [0.88, 0.14, 0.28, 1], undefined, rotY);
}

function buildMoneyPiles(buf) {
  const billGreen = [0.54, 0.86, 0.44, 1];
  const billSide = [0.40, 0.72, 0.34, 1];
  const strapGold = [0.98, 0.84, 0.24, 1];
  const silverBar = [0.82, 0.86, 0.90, 1];
  const goldBar = [0.96, 0.76, 0.20, 1];

  const spots = [
    [0, -10, 520, 0.2],
    [-520, -10, 0, 1.7],
    [0, -10, -520, 3.3],
    [520, -10, 0, -1.3]
  ];
  for (const [x, y, z, rot] of spots) {
    // 2 stacks of dollar bills
    for (let s = 0; s < 3; s++) {
      pushBox(buf, x - 24, y + s * 9, z - 12, 48, 8, 26, s === 2 ? billGreen : billSide, undefined, rot);
      pushBox(buf, x - 24, y + s * 9, z - 12, 10, 8.6, 26.8, strapGold, undefined, rot);
    }
    for (let s = 0; s < 2; s++) {
      pushBox(buf, x + 28, y + s * 9, z + 10, 48, 8, 26, s === 1 ? billGreen : billSide, undefined, rot + 0.15);
      pushBox(buf, x + 28, y + s * 9, z + 10, 10, 8.6, 26.8, strapGold, undefined, rot + 0.15);
    }
    // Silver & Gold bars beside money stacks
    pushBox(buf, x - 20, y, z + 26, 36, 10, 16, silverBar, undefined, rot - 0.1);
    pushBox(buf, x + 22, y, z - 24, 34, 10, 15, goldBar, undefined, rot + 0.1);
  }
}

function buildPawnMesh(avatarId, rgb) {
  const buf = [];
  const suit = [rgb[0], rgb[1], rgb[2], 1];
  const darkPants = [0.16, 0.20, 0.28, 1];
  const shirt = [0.97, 0.98, 0.99, 1];
  const skin = [0.97, 0.83, 0.70, 1];
  const gold = [0.98, 0.78, 0.22, 1];

  // Base shadow disc + shoes + legs + suited torso + arms + head
  pushCylinder(buf, 0, 0, 0, 2.5, 14, 13, 12, gold);
  pushBox(buf, -4.5, 2.5, 0, 6.2, 16, 7, darkPants);
  pushBox(buf, 4.5, 2.5, 0, 6.2, 16, 7, darkPants);
  pushBox(buf, 0, 18.5, 0, 18, 21, 10, suit);
  pushBox(buf, 0, 24, 4.6, 6, 14, 2, shirt);
  pushBox(buf, -12, 19, 0, 5, 17, 6, suit);
  pushBox(buf, 12, 19, 0, 5, 17, 6, suit);
  pushSphere(buf, 0, 47, 0, 9.5, 8, 12, skin);

  switch (String(avatarId)) {
    case "0": // Green Tycoon Sunglasses + Spiky Hair
      pushBox(buf, 0, 46, 8.2, 15, 4.5, 3, [0.1, 0.12, 0.16, 1]);
      pushPrismRoof(buf, 0, 53, 0, 16, 8, 15, [0.22, 0.16, 0.12, 1], 0);
      break;
    case "1": // Crimson Queen Crown
      pushBox(buf, 0, 53, 0, 16, 5, 15, [0.25, 0.12, 0.16, 1]);
      pushCylinder(buf, 0, 0, 55, 62, 7.5, 9.5, 8, gold);
      break;
    case "2": // Golden Boss Top Hat
      pushCylinder(buf, 0, 0, 54, 56.5, 13, 13, 12, [0.14, 0.16, 0.20, 1]);
      pushCylinder(buf, 0, 0, 56.5, 67, 8.5, 9, 12, [0.14, 0.16, 0.20, 1]);
      pushCylinder(buf, 0, 0, 56.5, 59, 8.8, 8.8, 12, suit);
      break;
    case "3": // Sky Blue Explorer / Robin Hat
      pushPrismRoof(buf, 0, 52, 0, 17, 10, 18, suit, 0);
      break;
    case "4": // Purple Tech Visor
      pushBox(buf, 0, 46.5, 8, 16, 5, 4, [0.15, 0.88, 0.96, 1]);
      pushSphere(buf, 0, 51, -1, 9.8, 6, 10, [0.18, 0.14, 0.28, 1]);
      break;
    default: // Orange Oil Baron Hat
      pushCylinder(buf, 0, 0, 54, 56.5, 14, 14, 12, [0.95, 0.92, 0.86, 1]);
      pushSphere(buf, 0, 56, 0, 8, 6, 10, [0.92, 0.88, 0.78, 1]);
      break;
  }
  return buf;
}

function buildPlumbobMesh() {
  const buf = [];
  const cyan = [0.22, 0.78, 0.98, 1];
  const hi = [0.58, 0.92, 1.0, 1];
  pushCylinder(buf, 0, 0, 0, 10, 0.1, 7, 4, cyan, false);
  pushCylinder(buf, 0, 0, 10, 20, 7, 0.1, 4, hi, false);
  return buf;
}

function buildDiceMesh() {
  const buf = [];
  const w = [1, 1, 1, 1];
  const h = 16;
  const cellUv = (col, row) => {
    const u0 = col / 4 + 0.004, u1 = (col + 1) / 4 - 0.004;
    const v0 = row / 2 + 0.008, v1 = (row + 1) / 2 - 0.008;
    return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  };
  pushQuad(buf, [-h, h, -h], [h, h, -h], [h, h, h], [-h, h, h], [0, 1, 0], cellUv(0, 0), w);
  pushQuad(buf, [-h, -h, h], [h, -h, h], [h, -h, -h], [-h, -h, -h], [0, -1, 0], cellUv(1, 1), w);
  pushQuad(buf, [-h, -h, h], [-h, h, h], [h, h, h], [h, -h, h], [0, 0, 1], cellUv(1, 0), w);
  pushQuad(buf, [h, -h, -h], [h, h, -h], [-h, h, -h], [-h, -h, -h], [0, 0, -1], cellUv(0, 1), w);
  pushQuad(buf, [h, -h, h], [h, h, h], [h, h, -h], [h, -h, -h], [1, 0, 0], cellUv(2, 0), w);
  pushQuad(buf, [-h, -h, -h], [-h, h, -h], [-h, h, h], [-h, -h, h], [-1, 0, 0], cellUv(3, 0), w);
  return buf;
}

function buildJetMesh() {
  const buf = [];
  const white = [0.97, 0.98, 1, 1];
  const accent = [0.05, 0.65, 0.92, 1];
  const red = [0.92, 0.22, 0.34, 1];
  pushBox(buf, 0, 0, 0, 9, 8, 38, white);
  pushBox(buf, 0, 2, 19, 6, 5, 9, accent);
  pushTri(buf, [-4, 2, 8], [-30, 2, -6], [-4, 2, -8], [0, 0], [1, 0], [0.5, 1], white);
  pushTri(buf, [4, 2, 8], [4, 2, -8], [30, 2, -6], [0, 0], [0.5, 1], [1, 0], white);
  pushTri(buf, [0, 7, -8], [0, 19, -18], [0, 7, -19], [0, 0], [0.5, 1], [1, 0], red);
  return buf;
}

function createLawnRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d");

  // Asphalt outer ring road
  ctx.fillStyle = "#5b606a";
  ctx.fillRect(0, 0, 1024, 1024);

  // Dashed white lane line
  ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 16]);
  ctx.strokeRect(24, 24, 976, 976);
  ctx.setLineDash([]);

  // Curb shadow border around sunken grass
  ctx.fillStyle = "#7b808a";
  ctx.fillRect(50, 50, 924, 924);

  // Business Tour signature lime-green sunken courtyard lawn
  const g = ctx.createRadialGradient(512, 512, 40, 512, 512, 620);
  g.addColorStop(0, "#b8dc63");
  g.addColorStop(1, "#9cc64c");
  ctx.fillStyle = g;
  ctx.fillRect(62, 62, 900, 900);

  // Subtle mowed grass stripes & small turf tufts
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  for (let i = 62; i < 962; i += 90) {
    ctx.fillRect(i, 62, 45, 900);
  }
  ctx.fillStyle = "rgba(101, 145, 34, 0.25)";
  for (const [tx, ty] of [[240, 290], [740, 260], [320, 720], [760, 710], [510, 510]]) {
    ctx.beginPath(); ctx.ellipse(tx, ty, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  return c;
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

    // Signature Business Tour crimson-magenta dice!
    const grad = ctx.createRadialGradient(x0 + 128, y0 + 128, 18, x0 + 128, y0 + 128, 175);
    grad.addColorStop(0, "#ec2a6d");
    grad.addColorStop(1, "#ad0d48");
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y0, 256, 256);

    ctx.strokeStyle = "#880938";
    ctx.lineWidth = 10;
    ctx.strokeRect(x0 + 10, y0 + 10, 236, 236);

    ctx.fillStyle = "#ffffff";
    const radius = face === 1 ? 30 : 21;
    for (const [px, py] of pipMaps[face]) {
      ctx.beginPath();
      ctx.arc(x0 + px * 256, y0 + py * 256, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

function drawTileAtlas(canvas, boardState, players, wcTile, wcMult, blackoutTile, blackoutRoundsLeft, selectableSet, selectedTile) {
  const ctx = canvas.getContext("2d");
  const playerMap = new Map((players ?? []).map(p => [p.id, p]));
  const avatarMap = new Map(AVATARS.map(a => [a.id, a]));
  const fakeRoom = { board: boardState, wcTile, wcMult, blackoutTile, blackoutRoundsLeft };

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (const tile of BOARD_TILES) {
    const col = tile.idx % 8;
    const row = Math.floor(tile.idx / 8);
    const x0 = col * 256;
    const y0 = row * 256;
    const cell = boardState?.[tile.idx];
    const owner = cell?.owner ? playerMap.get(cell.owner) : null;
    const ownerHex = owner ? (avatarMap.get(owner.avatar)?.accent ?? "#f59e0b") : null;
    const isSelectable = selectableSet.has(tile.idx);
    const isSelected = selectedTile === tile.idx;

    if (tile.type === "city" || tile.type === "resort") {
      // Top pad (back half where 3D building sits) + Bottom cream curb (front half facing camera)
      ctx.fillStyle = ownerHex ? ownerHex : (tile.type === "resort" ? "#ebd3ae" : "#d6dce4");
      ctx.fillRect(x0 + 4, y0 + 4, 248, 170);

      if (!ownerHex && tile.type === "city") {
        // Subtle color stripe on back edge when unowned
        ctx.fillStyle = tile.color;
        ctx.fillRect(x0 + 4, y0 + 4, 248, 22);
      } else if (ownerHex) {
        // Lighter inner pad tint so 3D houses pop clearly
        ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
        ctx.fillRect(x0 + 10, y0 + 10, 236, 118);
      }

      // City Name in middle band
      ctx.fillStyle = ownerHex ? "rgba(15, 23, 42, 0.14)" : "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(x0 + 4, y0 + 132, 248, 40);
      ctx.textAlign = "center";
      ctx.fillStyle = ownerHex ? "#ffffff" : "#1e293b";
      ctx.font = "900 28px 'Be Vietnam Pro', sans-serif";
      ctx.fillText(tile.short, x0 + 128, y0 + 162);

      // Camera-facing bright cream curb ledge with bold rent number (140K, 413K, 1,1M)
      ctx.fillStyle = ownerHex ? "#faf6ee" : "#c5ccd6";
      ctx.fillRect(x0 + 4, y0 + 174, 248, 78);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0 + 4, y0 + 174);
      ctx.lineTo(x0 + 252, y0 + 174);
      ctx.stroke();

      const dispAmount = owner
        ? formatCurbAmount(calcTileRent(fakeRoom, tile.idx))
        : formatCurbAmount(tile.type === "resort" ? tile.price : tile.costs[0]);

      ctx.fillStyle = ownerHex ? "#0f172a" : "#334155";
      ctx.font = "900 44px 'Outfit', 'Be Vietnam Pro', sans-serif";
      ctx.fillText(dispAmount, x0 + 128, y0 + 228);
    } else if (tile.type === "chance") {
      ctx.fillStyle = "#e2e6ec";
      ctx.fillRect(x0 + 4, y0 + 4, 248, 248);
      // 8-slice rainbow wheel
      const wheelCols = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899"];
      const cx = x0 + 128, cy = y0 + 108, r = 74;
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = wheelCols[i];
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = "#1e293b";
      ctx.font = "900 28px 'Be Vietnam Pro', sans-serif";
      ctx.fillText("CƠ HỘI", x0 + 128, y0 + 222);
    } else if (tile.type === "island") {
      // Turquoise water pool + sand shore
      ctx.fillStyle = "#22b8cf";
      ctx.fillRect(x0 + 4, y0 + 4, 248, 248);
      ctx.fillStyle = "#f2d6a2";
      ctx.beginPath(); ctx.arc(x0 + 115, y0 + 105, 68, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = "#083344";
      ctx.font = "900 28px 'Be Vietnam Pro', sans-serif";
      ctx.fillText("ĐẢO HOANG", x0 + 128, y0 + 222);
    } else {
      const bgMap = {
        start: "#d5dec7",
        championship: "#d8dce2",
        world_tour: "#cbd5e1",
        tax: "#d8dce2"
      };
      ctx.fillStyle = bgMap[tile.type] ?? "#d8dce2";
      ctx.fillRect(x0 + 4, y0 + 4, 248, 248);
      ctx.textAlign = "center";
      ctx.fillStyle = "#0f172a";
      ctx.font = "900 28px 'Be Vietnam Pro', sans-serif";
      const labelMap = {
        start: "XUẤT PHÁT",
        championship: "WORLD CUP",
        world_tour: "DU LỊCH",
        tax: "THUẾ 10%"
      };
      ctx.fillText(labelMap[tile.type] ?? tile.short, x0 + 128, y0 + 220);
    }

    if (wcTile === tile.idx) {
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.roundRect(x0 + 146, y0 + 10, 100, 38, 10); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 22px 'Outfit', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`WC x${wcMult}`, x0 + 196, y0 + 36);
    }

    if (blackoutTile === tile.idx && blackoutRoundsLeft > 0) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath(); ctx.roundRect(x0 + 14, y0 + 12, 134, 38, 10); ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.font = "900 20px 'Be Vietnam Pro', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("MẤT ĐIỆN", x0 + 81, y0 + 38);
    }

    if (isSelectable || isSelected) {
      ctx.strokeStyle = isSelected ? "#facc15" : "#0284c7";
      ctx.lineWidth = 14;
      ctx.strokeRect(x0 + 7, y0 + 7, 242, 242);
    }
  }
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
    vec3 L = normalize(vec3(0.45, 0.85, 0.35));
    vec3 V = normalize(uEye - vWorldPos);
    vec4 texCol = mix(vec4(1.0), texture2D(uTex, vUv), uUseTex);
    vec3 base = vCol.rgb * texCol.rgb;

    float diff = max(dot(N, L), 0.0);
    float ambient = 0.54 + max(N.y, 0.0) * 0.16;
    vec3 lit = base * (ambient + diff * 0.44);
    lit = mix(lit, base * 1.06, uEmissive);
    gl_FragColor = vec4(lit, vCol.a * texCol.a);
  }
`;

const VERT_SKY = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.999, 1.0);
  }
`;

const FRAG_SKY = `
  precision mediump float;
  uniform float uTime;
  uniform float uYaw;
  uniform float uPitch;
  uniform float uTheme;
  varying vec2 vUv;

  float ridge(float x, float seed) {
    return sin(x * 3.1 + seed) * 0.45
      + sin(x * 7.3 - seed * 1.4) * 0.25
      + sin(x * 15.7 + seed * 2.1) * 0.12;
  }

  float cloudFbm(vec2 p) {
    float n = sin(p.x * 1.6 + sin(p.y * 1.9)) * 0.5
      + sin(p.x * 3.4 - p.y * 2.7 + 1.2) * 0.28
      + cos(p.x * 6.8 + p.y * 5.2 - 0.7) * 0.14;
    return n * 0.5 + 0.5;
  }

  void main() {
    float horizon = clamp(0.41 + (uPitch - 0.59) * 0.28, 0.26, 0.58);
    float panX = uYaw * 0.48;
    vec2 uv = vUv;

    vec3 skyTop;
    vec3 skyMid;
    vec3 skyGlow;
    vec3 seaTop;
    vec3 seaBot;
    vec3 mtnFar;
    vec3 mtnNear;
    vec3 cloudHi;
    vec3 sunCol;
    vec2 sunPos = vec2(0.74 - mod(uYaw * 0.08, 0.35), horizon + 0.22);

    if (uTheme < 0.5) {
      // Sunset Harbor (default 1:1 MixiGaming stream palette)
      skyTop = vec3(0.40, 0.46, 0.74);
      skyMid = vec3(0.91, 0.63, 0.72);
      skyGlow = vec3(0.99, 0.80, 0.62);
      seaTop = vec3(0.75, 0.64, 0.78);
      seaBot = vec3(0.36, 0.46, 0.68);
      mtnFar = vec3(0.58, 0.46, 0.64);
      mtnNear = vec3(0.38, 0.31, 0.50);
      cloudHi = vec3(1.0, 0.90, 0.84);
      sunCol = vec3(1.0, 0.88, 0.64);
    } else if (uTheme < 1.5) {
      // Tropical Day Bay
      skyTop = vec3(0.36, 0.72, 0.96);
      skyMid = vec3(0.68, 0.88, 0.99);
      skyGlow = vec3(0.88, 0.96, 1.0);
      seaTop = vec3(0.24, 0.72, 0.88);
      seaBot = vec3(0.14, 0.52, 0.78);
      mtnFar = vec3(0.46, 0.72, 0.86);
      mtnNear = vec3(0.30, 0.58, 0.74);
      cloudHi = vec3(1.0, 1.0, 1.0);
      sunCol = vec3(1.0, 0.98, 0.86);
    } else {
      // Night Metropolis
      skyTop = vec3(0.05, 0.09, 0.20);
      skyMid = vec3(0.10, 0.18, 0.36);
      skyGlow = vec3(0.18, 0.32, 0.52);
      seaTop = vec3(0.08, 0.16, 0.32);
      seaBot = vec3(0.04, 0.08, 0.18);
      mtnFar = vec3(0.12, 0.18, 0.34);
      mtnNear = vec3(0.07, 0.11, 0.22);
      cloudHi = vec3(0.46, 0.58, 0.78);
      sunCol = vec3(0.86, 0.92, 1.0);
    }

    vec3 col;
    if (uv.y >= horizon) {
      float t = clamp((uv.y - horizon) / max(0.01, 1.0 - horizon), 0.0, 1.0);
      col = mix(skyGlow, skyMid, smoothstep(0.0, 0.36, t));
      col = mix(col, skyTop, smoothstep(0.32, 1.0, t));

      // Sun / Moon disc & soft halo
      float dSun = length((uv - sunPos) * vec2(1.5, 1.0));
      col += sunCol * exp(-dSun * 8.5) * 0.45;
      col = mix(col, sunCol, smoothstep(0.045, 0.028, dSun) * 0.65);

      // Soft drifting sky clouds
      vec2 cUv = vec2((uv.x + panX * 0.3) * 3.8 + uTime * 0.018, (uv.y - horizon) * 6.5);
      float cDensity = smoothstep(0.56, 0.84, cloudFbm(cUv));
      float cHeightMask = smoothstep(0.02, 0.18, t) * (1.0 - smoothstep(0.65, 0.98, t));
      col = mix(col, cloudHi, cDensity * cHeightMask * 0.52);

      // Parallax coastal mountain ridges
      float rFar = horizon + 0.055 + ridge(uv.x * 2.8 + panX * 0.45, 1.2) * 0.04;
      float rNear = horizon + 0.028 + ridge(uv.x * 4.1 + panX * 0.72, 3.8) * 0.026;
      if (uv.y < rFar) col = mix(col, mtnFar, 0.82);
      if (uv.y < rNear) col = mix(col, mtnNear, 0.92);
    } else {
      float wt = clamp((horizon - uv.y) / max(0.01, horizon), 0.0, 1.0);
      col = mix(seaTop, seaBot, smoothstep(0.0, 1.0, wt));

      // Sun shimmer column on water
      float sunColMask = exp(-abs(uv.x - sunPos.x) * 9.5) * (1.0 - wt * 0.65);
      float ripple = sin(uv.y * 140.0 - uTime * 2.4 + sin(uv.x * 24.0) * 1.4);
      col += sunCol * sunColMask * (0.14 + 0.10 * max(ripple, 0.0));

      // Subtle horizon shore glow & twinkling harbor lights
      float shore = exp(-wt * 36.0);
      float lights = smoothstep(0.86, 0.98, sin(uv.x * 95.0 + panX * 14.0) * cos(uv.x * 41.0 + uTime * 1.4));
      col += vec3(1.0, 0.86, 0.55) * shore * (0.14 + lights * 0.45);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "Program link error");
  }
  return p;
}

function makeTexture(gl, source, linear = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return tex;
}

export function createMonopolyBoard3D(canvasEl, options = {}) {
  const onTileClick = options.onTileClick ?? (() => {});
  const onTileHover = options.onTileHover ?? (() => {});
  const onFrame = options.onFrame ?? null;

  const tileAtlasCanvas = document.createElement("canvas");
  tileAtlasCanvas.width = 2048;
  tileAtlasCanvas.height = 1024;
  const lawnTexCanvas = createLawnRoadTexture();
  const diceTexCanvas = createDiceAtlasTexture();

  let boardState = BOARD_TILES.map(t => ({ idx: t.idx, owner: "", level: 0 }));
  let playersState = [];
  let wcTile = -1;
  let wcMult = 1;
  let blackoutTile = -1;
  let blackoutRoundsLeft = 0;
  let selectableSet = new Set();
  let selectedTile = -1;
  let hoveredTile = -1;
  let activeTurnId = "";
  let skyTheme = "sunset";

  let yaw = DEFAULT_YAW;
  let targetYaw = DEFAULT_YAW;
  let pitch = DEFAULT_PITCH;
  let targetPitch = DEFAULT_PITCH;
  let distance = DEFAULT_DIST;
  let targetDistance = DEFAULT_DIST;
  let camTarget = [0, 6, 0];
  let desiredCamTarget = [0, 6, 0];
  let autoFollow = false;
  let userOrbitUntil = 0;
  const buildPulse = new Float32Array(32);

  const pawnAnim = new Map();
  const diceAnim = {
    active: false,
    t: 1,
    duration: 0.78,
    d1: 3,
    d2: 4,
    spin1: [0, 0, 0],
    spin2: [0, 0, 0],
    end1: [0, 0, 0],
    end2: [0, 0, 0]
  };
  const jetAnim = {
    active: false,
    t: 0,
    duration: 0.9,
    from: [356, 22, -356],
    to: [356, 22, 356]
  };

  let width = 1280;
  let height = 720;
  let lastViewProj = mat4Identity();
  let lastInvViewProj = mat4Identity();
  let lastEye = [1200, 1100, 1200];

  let gl = null;
  try {
    gl = canvasEl.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" })
      || canvasEl.getContext("experimental-webgl", { alpha: false, antialias: true });
  } catch {
    gl = null;
  }

  function diceEndAngles(val) {
    switch (val) {
      case 1: return [0, 0.35, 0];
      case 2: return [-Math.PI / 2, -0.25, 0];
      case 3: return [0, 0.4, Math.PI / 2];
      case 4: return [0, -0.45, -Math.PI / 2];
      case 5: return [Math.PI / 2, 0.2, 0];
      case 6: return [Math.PI, -0.3, 0];
      default: return [0, 0, 0];
    }
  }

  function computeSlotOffset(playerId) {
    const p = playersState.find(x => x.id === playerId);
    if (!p) return [0, 0];
    const sameTile = playersState.filter(x => !x.left && !x.bankrupt && x.tile === p.tile);
    if (sameTile.length <= 1) return [0, 0];
    const idx = sameTile.findIndex(x => x.id === playerId);
    const angle = (idx / sameTile.length) * Math.PI * 2;
    return [Math.cos(angle) * 20, Math.sin(angle) * 20];
  }

  function syncPawnTargets() {
    for (const p of playersState) {
      if (p.left || p.bankrupt) continue;
      const pose = getTilePose(p.tile ?? 0);
      const [ox, oz] = computeSlotOffset(p.id);
      const existing = pawnAnim.get(p.id);
      if (!existing) {
        pawnAnim.set(p.id, {
          x: pose.x + ox,
          y: 16,
          z: pose.z + oz,
          rotY: Math.PI * 0.25,
          pitch: 0,
          queue: [],
          onDone: null
        });
      } else if (existing.queue.length === 0) {
        existing.tx = pose.x + ox;
        existing.tz = pose.z + oz;
      }
    }
  }

  function hopPawnPath(playerId, pathTiles, opts = {}) {
    if (!Array.isArray(pathTiles) || pathTiles.length === 0) {
      opts.onComplete?.();
      return;
    }
    const st = pawnAnim.get(playerId);
    if (!st) {
      syncPawnTargets();
      opts.onComplete?.();
      return;
    }
    const isFlight = !!opts.flight;
    const steps = isFlight ? [pathTiles[pathTiles.length - 1]] : pathTiles;
    const perHop = isFlight ? 0.65 : (steps.length > 10 ? 0.1 : 0.135);
    const peak = isFlight ? 145 : 34;

    if (isFlight) {
      const fromPose = getTilePose(opts.fromTile ?? 24);
      const toPose = getTilePose(steps[0]);
      jetAnim.active = true;
      jetAnim.t = 0;
      jetAnim.duration = 0.72;
      jetAnim.from = [fromPose.x, 38, fromPose.z];
      jetAnim.to = [toPose.x, 38, toPose.z];
    }

    st.queue = steps.map((tileIdx, i) => {
      const pose = getTilePose(tileIdx);
      const isLast = i === steps.length - 1;
      const [ox, oz] = isLast ? computeSlotOffset(playerId) : [0, 0];
      return {
        toX: pose.x + ox,
        toZ: pose.z + oz,
        duration: perHop,
        elapsed: 0,
        peak,
        tileIdx,
        onStep: opts.onStep
      };
    });
    st.onDone = opts.onComplete ?? null;
  }

  function rollDice3D(d1, d2) {
    diceAnim.active = true;
    diceAnim.t = 0;
    diceAnim.d1 = d1;
    diceAnim.d2 = d2;
    const e1 = diceEndAngles(d1);
    const e2 = diceEndAngles(d2);
    diceAnim.end1 = [e1[0] + Math.PI * 4, e1[1] + Math.PI * 2, e1[2] + Math.PI * 2];
    diceAnim.end2 = [e2[0] + Math.PI * 2, e2[1] - Math.PI * 2, e2[2] + Math.PI * 4];
    diceAnim.spin1 = [e1[0] - 5.5, e1[1] - 4.2, e1[2] - 3.6];
    diceAnim.spin2 = [e2[0] - 4.8, e2[1] + 4.5, e2[2] - 5.1];
  }

  function focusTile() {
    // Keep camera rock-steady; no sudden camera yanking on tile events
  }

  function pickTileAt(clientX, clientY) {
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    const pNear = transformVec4(lastInvViewProj, nx, ny, -1, 1);
    const pFar = transformVec4(lastInvViewProj, nx, ny, 1, 1);
    if (Math.abs(pNear[3]) < 1e-6 || Math.abs(pFar[3]) < 1e-6) return -1;
    const ro = [pNear[0] / pNear[3], pNear[1] / pNear[3], pNear[2] / pNear[3]];
    const rf = [pFar[0] / pFar[3], pFar[1] / pFar[3], pFar[2] / pFar[3]];
    const dy = rf[1] - ro[1];
    if (Math.abs(dy) < 1e-5) return -1;
    const t = (16 - ro[1]) / dy;
    if (t <= 0) return -1;
    const hitX = ro[0] + (rf[0] - ro[0]) * t;
    const hitZ = ro[2] + (rf[2] - ro[2]) * t;

    for (const tile of BOARD_TILES) {
      const pose = getTilePose(tile.idx);
      if (Math.abs(hitX - pose.x) <= pose.hitW * 0.5 && Math.abs(hitZ - pose.z) <= pose.hitD * 0.5) {
        return tile.idx;
      }
    }
    return -1;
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

  function projectTile(idx, yOffset = 34) {
    const pose = getTilePose(idx);
    return projectWorld(pose.x, yOffset, pose.z);
  }

  function projectPawn(playerId, yOffset = 68) {
    const st = pawnAnim.get(playerId);
    if (!st) {
      const p = playersState.find(x => x.id === playerId);
      return projectTile(p?.tile ?? 0, yOffset);
    }
    return projectWorld(st.x, st.y + yOffset, st.z);
  }

  function projectScoreboard() {
    return projectWorld(-185, 50, -185);
  }

  // Camera Drag & Wheel Controls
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
      targetPitch = clamp(targetPitch + dy * 0.0045, 0.36, 1.15);
      userOrbitUntil = performance.now() + 7000;
      return;
    }
    const idx = pickTileAt(e.clientX, e.clientY);
    if (idx !== hoveredTile) {
      hoveredTile = idx;
      canvasEl.style.cursor = idx >= 0 ? "pointer" : "grab";
      onTileHover(idx);
    }
  });

  canvasEl.addEventListener("pointerup", e => {
    const wasClick = pointerDown && dragDist < 6;
    pointerDown = false;
    canvasEl.releasePointerCapture?.(e.pointerId);
    if (wasClick) {
      const idx = pickTileAt(e.clientX, e.clientY);
      if (idx >= 0) onTileClick(idx);
    }
  });

  canvasEl.addEventListener("wheel", e => {
    e.preventDefault();
    targetDistance = clamp(targetDistance + e.deltaY * 1.1, 1350, 2750);
    userOrbitUntil = performance.now() + 6000;
  }, { passive: false });

  function buildStaticBoardBaseVerts() {
    const v = [];
    // Sculpted floating island underside strata (warm limestone -> terracotta -> deep slate)
    pushBox(v, 0, -56, 0, 660, 18, 660, [0.32, 0.35, 0.44, 1]);
    pushBox(v, 0, -38, 0, 740, 16, 740, [0.46, 0.42, 0.44, 1]);
    pushBox(v, 0, -22, 0, 810, 12, 810, [0.62, 0.55, 0.50, 1]);
    // Stepped stone outer board plinth
    pushBox(v, 0, -12, 0, 844, 18, 844, [0.52, 0.45, 0.43, 1]);
    pushBox(v, 0, -2, 0, 824, 14, 824, [0.78, 0.77, 0.75, 1]);

    // 4 surrounding 3D money & bullion stacks
    buildMoneyPiles(v);

    // 3D Scoreboard on the lawn facing camera (+45 deg)
    pushCylinder(v, -206, -164, 4, 34, 2.5, 2.5, 6, [0.34, 0.38, 0.44, 1]);
    pushCylinder(v, -164, -206, 4, 34, 2.5, 2.5, 6, [0.34, 0.38, 0.44, 1]);
    pushBox(v, -185, 32, -185, 92, 40, 10, [0.22, 0.26, 0.31, 1], undefined, Math.PI * 0.25);

    // Corner 0: Start Green Arch Sign + Flags
    pushBox(v, 326, 16, 338, 6, 32, 6, [0.26, 0.56, 0.16, 1]);
    pushBox(v, 386, 16, 338, 6, 32, 6, [0.26, 0.56, 0.16, 1]);
    pushBox(v, 356, 44, 338, 72, 16, 8, [0.46, 0.78, 0.22, 1]);

    // Corner 8: Lost Island Palms
    pushPalmTree(v, -378, 16, 334, 0.85);
    pushPalmTree(v, -342, 16, 350, 0.65);

    // Corner 16: World Championships Colosseum Stadium
    pushCylinder(v, -356, -356, 16, 34, 44, 46, 16, [0.88, 0.86, 0.82, 1]);
    pushCylinder(v, -356, -356, 34, 44, 46, 40, 16, [0.64, 0.24, 0.34, 1]);
    pushCylinder(v, -356, -356, 16, 26, 28, 28, 16, [0.58, 0.80, 0.32, 1]);

    // Corner 24: World Tour Airport Control Tower
    pushCylinder(v, 386, -384, 16, 56, 8, 6, 10, [0.88, 0.92, 0.96, 1]);
    pushCylinder(v, 386, -384, 56, 66, 14, 16, 10, [0.18, 0.68, 0.94, 1]);
    pushCylinder(v, 386, -384, 66, 70, 16, 4, 10, [0.92, 0.94, 0.96, 1]);

    // Tile 30: Tax stack of papers
    pushBox(v, 352, 16, 236, 30, 8, 24, [0.97, 0.97, 0.99, 1], undefined, 0.22);
    pushBox(v, 354, 24, 236, 28, 6, 22, [0.92, 0.94, 0.97, 1], undefined, -0.15);
    return v;
  }

  function buildTileBoxesVerts() {
    const v = [];
    for (const tile of BOARD_TILES) {
      const pose = getTilePose(tile.idx);
      const col = tile.idx % 8;
      const row = Math.floor(tile.idx / 8);
      const u0 = col / 8 + 0.002, u1 = (col + 1) / 8 - 0.002;
      const v0 = row / 4 + 0.004, v1 = (row + 1) / 4 - 0.004;
      const topUv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      const elev = selectableSet.has(tile.idx) ? 21 : (selectedTile === tile.idx ? 19 : 16);
      const bodyCol = selectableSet.has(tile.idx) ? [0.85, 0.98, 1.0, 1] : [0.82, 0.84, 0.88, 1];
      pushBox(v, pose.x, 0, pose.z, pose.w, elev, pose.d, bodyCol, topUv, pose.rotY);
    }
    return v;
  }

  function buildDynamicBuildingsVerts() {
    const v = [];
    const avatarMap = new Map(AVATARS.map(a => [a.id, a]));
    const playerMap = new Map((playersState ?? []).map(p => [p.id, p]));

    for (const tile of BOARD_TILES) {
      const cell = boardState[tile.idx];
      const pose = getTilePose(tile.idx);
      const owner = cell?.owner ? playerMap.get(cell.owner) : null;
      const ownerRgb = owner ? hexToRgb01(avatarMap.get(owner.avatar)?.accent ?? "#f59e0b") : null;
      const c = Math.cos(pose.rotY), s = Math.sin(pose.rotY);
      const toW = (lx, lz) => [pose.x + lx * c + lz * s, pose.z - lx * s + lz * c];

      if (tile.type === "resort") {
        const [rx, rz] = toW(8, -22);
        pushPalmTree(v, rx, 16, rz, 0.7, ownerRgb ? [ownerRgb[0], ownerRgb[1], ownerRgb[2], 1] : [0.08, 0.72, 0.84, 1]);
      } else if (tile.type === "city" && ownerRgb) {
        buildCityBuildings(v, pose.x, 16, pose.z, pose.rotY, cell.level, ownerRgb);
      }

      // Business Tour World Cup Orange Arch Banner over wcTile!
      if (wcTile === tile.idx) {
        const [p1x, p1z] = toW(-30, -14);
        const [p2x, p2z] = toW(30, -14);
        const [bx, bz] = toW(0, -14);
        pushCylinder(v, p1x, p1z, 16, 78, 2, 2, 6, [0.95, 0.96, 0.98, 1]);
        pushCylinder(v, p2x, p2z, 16, 78, 2, 2, 6, [0.95, 0.96, 0.98, 1]);
        pushBox(v, bx, 66, bz, 64, 12, 4, [0.98, 0.45, 0.08, 1], undefined, pose.rotY);
      }
    }
    return v;
  }

  let glResources = null;
  if (gl) {
    const progWorld = createProgram(gl, VERT_WORLD, FRAG_WORLD);
    const progSky = createProgram(gl, VERT_SKY, FRAG_SKY);

    const texAtlas = makeTexture(gl, tileAtlasCanvas, true);
    const texLawn = makeTexture(gl, lawnTexCanvas, true);
    const texDice = makeTexture(gl, diceTexCanvas, true);

    const makeMesh = (verts, dynamic = false) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      return { buf, count: verts.length / 12 };
    };

    const baseMesh = makeMesh(buildStaticBoardBaseVerts());
    const lawnVerts = [];
    // Lawn top sits at Y = 13.5 (cleanly above baseMesh Y = 12, sunken slightly below tile tops Y = 16)
    pushBox(lawnVerts, 0, 2.5, 0, 604, 11, 604, [1, 1, 1, 1]);
    const lawnMesh = makeMesh(lawnVerts);

    const tileBoxesMesh = makeMesh(buildTileBoxesVerts(), true);
    const buildingsMesh = makeMesh(buildDynamicBuildingsVerts(), true);
    const diceMesh = makeMesh(buildDiceMesh());
    const jetMesh = makeMesh(buildJetMesh());
    const plumbobMesh = makeMesh(buildPlumbobMesh());

    const cloudVerts = [];
    const cloudCol = [0.99, 0.99, 1.0, 1];
    pushSphere(cloudVerts, 0, 0, 0, 26, 6, 8, cloudCol);
    pushSphere(cloudVerts, -22, -4, 4, 19, 6, 8, cloudCol);
    pushSphere(cloudVerts, 23, -5, -3, 20, 6, 8, cloudCol);
    pushSphere(cloudVerts, 6, -6, 18, 17, 6, 8, cloudCol);
    const cloudMesh = makeMesh(cloudVerts);
    const cloudAnchors = [
      { ang: 0.45, rad: 940, y: 12, sc: 1.15, spd: 0.022 },
      { ang: 1.52, rad: 1020, y: 55, sc: 0.95, spd: 0.017 },
      { ang: 2.55, rad: 960, y: -18, sc: 1.25, spd: 0.02 },
      { ang: 3.65, rad: 1060, y: 42, sc: 1.05, spd: 0.015 },
      { ang: 4.72, rad: 920, y: -8, sc: 1.1, spd: 0.024 },
      { ang: 5.75, rad: 1010, y: 68, sc: 0.9, spd: 0.019 }
    ];

    const pawnMeshes = new Map();
    for (const av of AVATARS) {
      pawnMeshes.set(av.id, makeMesh(buildPawnMesh(av.id, hexToRgb01(av.accent))));
    }

    const skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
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
    const locSky = {
      aPos: gl.getAttribLocation(progSky, "aPos"),
      uTime: gl.getUniformLocation(progSky, "uTime"),
      uYaw: gl.getUniformLocation(progSky, "uYaw"),
      uPitch: gl.getUniformLocation(progSky, "uPitch"),
      uTheme: gl.getUniformLocation(progSky, "uTheme")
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
      refreshDynamic() {
        drawTileAtlas(tileAtlasCanvas, boardState, playersState, wcTile, wcMult, blackoutTile, blackoutRoundsLeft, selectableSet, selectedTile);
        gl.bindTexture(gl.TEXTURE_2D, texAtlas);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tileAtlasCanvas);

        const tv = buildTileBoxesVerts();
        gl.bindBuffer(gl.ARRAY_BUFFER, tileBoxesMesh.buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tv), gl.DYNAMIC_DRAW);
        tileBoxesMesh.count = tv.length / 12;

        const bv = buildDynamicBuildingsVerts();
        gl.bindBuffer(gl.ARRAY_BUFFER, buildingsMesh.buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bv), gl.DYNAMIC_DRAW);
        buildingsMesh.count = bv.length / 12;
      },
      render(timeSec) {
        gl.viewport(0, 0, canvasEl.width, canvasEl.height);
        gl.clearColor(0.75, 0.89, 0.98, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        // Pass 1: Panoramic Scenic Sky, Clouds, Parallax Mountains & Harbor Water
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(progSky);
        gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
        if (locSky.aPos >= 0) {
          gl.enableVertexAttribArray(locSky.aPos);
          gl.vertexAttribPointer(locSky.aPos, 2, gl.FLOAT, false, 0, 0);
        }
        gl.uniform1f(locSky.uTime, timeSec);
        gl.uniform1f(locSky.uYaw, yaw);
        gl.uniform1f(locSky.uPitch, pitch);
        gl.uniform1f(locSky.uTheme, skyTheme === "sunset" ? 0 : (skyTheme === "day" ? 1 : 2));
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // Pass 2: 3D Isometric Board, Drifting Clouds, Money Piles, Buildings, Dice & Characters
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.useProgram(progWorld);
        gl.uniformMatrix4fv(locW.uViewProj, false, lastViewProj);
        gl.uniform3f(locW.uEye, lastEye[0], lastEye[1], lastEye[2]);

        for (const cl of cloudAnchors) {
          const a = cl.ang + timeSec * cl.spd;
          const cx = Math.cos(a) * cl.rad;
          const cz = Math.sin(a) * cl.rad;
          const bob = Math.sin(timeSec * 0.7 + cl.ang) * 8;
          drawWorldMesh(cloudMesh, mat4TRS(cx, cl.y + bob, cz, 0, -a, 0, cl.sc, cl.sc * 0.75, cl.sc), null, 0.22);
        }

        drawWorldMesh(baseMesh, identity, null, 0);
        drawWorldMesh(lawnMesh, identity, texLawn, 0.08);
        drawWorldMesh(tileBoxesMesh, identity, texAtlas, 0.14);
        drawWorldMesh(buildingsMesh, identity, null, 0.04);

        // Parked or Flying Jetliner
        if (jetAnim.active) {
          const t = clamp(jetAnim.t, 0, 1);
          const jx = lerp(jetAnim.from[0], jetAnim.to[0], t);
          const jz = lerp(jetAnim.from[2], jetAnim.to[2], t);
          const jy = 38 + Math.sin(t * Math.PI) * 165;
          const jYaw = Math.atan2(jetAnim.to[0] - jetAnim.from[0], jetAnim.to[2] - jetAnim.from[2]);
          drawWorldMesh(jetMesh, mat4TRS(jx, jy, jz, -Math.cos(t * Math.PI) * 0.35, jYaw, 0, 1.35, 1.35, 1.35), null, 0.16);
        } else {
          drawWorldMesh(jetMesh, mat4TRS(342, 22, -342, 0, -Math.PI * 0.25, 0, 0.92, 0.92, 0.92), null, 0.1);
        }

        // Crimson-Red 3D Dice
        const dt = clamp(diceAnim.t, 0, 1);
        const ease = 1 - Math.pow(1 - dt, 3);
        const bounce = dt < 1 ? Math.abs(Math.sin(dt * Math.PI * 2.5)) * (1 - dt) * 115 : 0;
        const d1Rot = dt < 1
          ? [lerp(diceAnim.spin1[0], diceAnim.end1[0], ease), lerp(diceAnim.spin1[1], diceAnim.end1[1], ease), lerp(diceAnim.spin1[2], diceAnim.end1[2], ease)]
          : diceEndAngles(diceAnim.d1);
        const d2Rot = dt < 1
          ? [lerp(diceAnim.spin2[0], diceAnim.end2[0], ease), lerp(diceAnim.spin2[1], diceAnim.end2[1], ease), lerp(diceAnim.spin2[2], diceAnim.end2[2], ease)]
          : diceEndAngles(diceAnim.d2);
        drawWorldMesh(diceMesh, mat4TRS(-46, 24 + bounce, -16, d1Rot[0], d1Rot[1], d1Rot[2]), texDice, 0.14);
        drawWorldMesh(diceMesh, mat4TRS(46, 24 + bounce * 0.9, 16, d2Rot[0], d2Rot[1], d2Rot[2]), texDice, 0.14);

        // Full-Body 3D Pawns + Plumbob above active turn player
        for (const p of playersState) {
          if (p.left || p.bankrupt) continue;
          const st = pawnAnim.get(p.id);
          if (!st) continue;
          const mesh = pawnMeshes.get(String(p.avatar ?? "0")) ?? pawnMeshes.get("0");
          const isTurn = p.id === activeTurnId;
          const bob = isTurn && st.queue.length === 0 ? Math.abs(Math.sin(timeSec * 3.4)) * 3.5 : 0;
          drawWorldMesh(mesh, mat4TRS(st.x, st.y + bob, st.z, st.pitch, st.rotY, 0, 1, 1, 1), null, isTurn ? 0.16 : 0.05);
          if (isTurn) {
            drawWorldMesh(plumbobMesh, mat4TRS(st.x, st.y + bob + 74 + Math.sin(timeSec * 4) * 3, st.z, 0, timeSec * 2.2, 0), null, 0.25);
          }
        }
      },
      dispose() {
        gl.deleteBuffer(baseMesh.buf);
        gl.deleteBuffer(lawnMesh.buf);
        gl.deleteBuffer(tileBoxesMesh.buf);
        gl.deleteBuffer(buildingsMesh.buf);
        gl.deleteBuffer(diceMesh.buf);
        gl.deleteBuffer(jetMesh.buf);
        gl.deleteBuffer(plumbobMesh.buf);
        gl.deleteBuffer(cloudMesh.buf);
        gl.deleteBuffer(skyBuf);
        pawnMeshes.forEach(m => gl.deleteBuffer(m.buf));
        gl.deleteTexture(texAtlas);
        gl.deleteTexture(texLawn);
        gl.deleteTexture(texDice);
        gl.deleteProgram(progWorld);
        gl.deleteProgram(progSky);
      }
    };
  }

  const ctx2d = !gl ? canvasEl.getContext("2d") : null;
  function render2dFallback() {
    if (!ctx2d) return;
    ctx2d.fillStyle = skyTheme === "sunset" ? "#fbcfe8" : "#c7e5fc";
    ctx2d.fillRect(0, 0, width, height);
    for (const t of BOARD_TILES) {
      const pose = getTilePose(t.idx);
      const pt = projectWorld(pose.x, 16, pose.z);
      ctx2d.fillStyle = "#e2e8f0";
      ctx2d.fillRect(pt.x - 16, pt.y - 12, 32, 24);
    }
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvasEl.clientWidth || window.innerWidth || 1280;
    height = canvasEl.clientHeight || window.innerHeight || 720;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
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
          seg.onStep?.(seg.tileIdx);
        }
        seg.elapsed += dt;
        const t = clamp(seg.elapsed / seg.duration, 0, 1);
        st.x = lerp(seg.startX, seg.toX, t);
        st.z = lerp(seg.startZ, seg.toZ, t);
        st.y = 16 + Math.sin(t * Math.PI) * seg.peak;
        st.rotY = Math.atan2(seg.toX - seg.startX, seg.toZ - seg.startZ);
        st.pitch = Math.cos(t * Math.PI) * 0.22;
        movingPawn = st;
        if (t >= 1) {
          st.x = seg.toX;
          st.z = seg.toZ;
          st.y = 16;
          st.pitch = 0;
          st.queue.shift();
          if (st.queue.length === 0) {
            st.onDone?.();
            st.onDone = null;
          }
        }
      } else if (st.tx !== undefined) {
        st.x = lerp(st.x, st.tx, 1 - Math.exp(-dt * 10));
        st.z = lerp(st.z, st.tz, 1 - Math.exp(-dt * 10));
        st.y = 16;
        st.pitch = 0;
      }
    }

    if (diceAnim.active) {
      diceAnim.t = Math.min(1, diceAnim.t + dt / diceAnim.duration);
      if (diceAnim.t >= 1) diceAnim.active = false;
    }
    if (jetAnim.active) {
      jetAnim.t = Math.min(1, jetAnim.t + dt / jetAnim.duration);
      if (jetAnim.t >= 1) jetAnim.active = false;
    }

    for (let i = 0; i < 32; i++) {
      if (buildPulse[i] > 0) buildPulse[i] = Math.max(0, buildPulse[i] - dt * 2.5);
    }

    // Rock-steady Isometric Camera (zero zoom pumping; gentle optional follow if enabled)
    const aspect = width / Math.max(1, height);
    const aspectFit = aspect < 1.5 ? Math.min(1.38, 1.5 / Math.max(0.7, aspect)) : 1;
    const desiredDist = targetDistance * aspectFit;
    if (autoFollow && nowMs > userOrbitUntil && movingPawn) {
      desiredCamTarget = [movingPawn.x * 0.12, 6, movingPawn.z * 0.12];
    } else {
      desiredCamTarget = [0, 6, 0];
    }

    const camEase = 1 - Math.exp(-dt * 4.5);
    yaw = lerp(yaw, targetYaw, camEase);
    pitch = lerp(pitch, targetPitch, camEase);
    distance = lerp(distance, desiredDist, camEase);
    camTarget[0] = lerp(camTarget[0], desiredCamTarget[0], camEase);
    camTarget[1] = lerp(camTarget[1], desiredCamTarget[1], camEase);
    camTarget[2] = lerp(camTarget[2], desiredCamTarget[2], camEase);

    lastEye = [
      camTarget[0] + distance * Math.cos(pitch) * Math.sin(yaw),
      camTarget[1] + distance * Math.sin(pitch),
      camTarget[2] + distance * Math.cos(pitch) * Math.cos(yaw)
    ];
    const viewMat = mat4LookAt(lastEye, camTarget, [0, 1, 0]);
    const projMat = mat4Perspective((23 * Math.PI) / 180, width / Math.max(1, height), 80, 6000);
    lastViewProj = mat4Multiply(projMat, viewMat);
    lastInvViewProj = mat4Invert(lastViewProj);

    if (glResources) glResources.render(nowMs * 0.001);
    else render2dFallback();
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
    setState({ board, players, wcTile: nextWc, wcMult: nextMult, blackoutTile: nextBo, blackoutRoundsLeft: nextBoLeft, selectable, selected, turnId }) {
      boardState = board ?? boardState;
      playersState = players ?? playersState;
      wcTile = nextWc ?? -1;
      wcMult = nextMult ?? 1;
      blackoutTile = nextBo ?? -1;
      blackoutRoundsLeft = nextBoLeft ?? 0;
      selectableSet = new Set(selectable ?? []);
      selectedTile = selected ?? -1;
      activeTurnId = turnId ?? "";
      syncPawnTargets();
      glResources?.refreshDynamic();
    },
    setSelectedTile(idx) {
      selectedTile = idx;
      glResources?.refreshDynamic();
    },
    rollDice3D,
    hopPawnPath,
    focusTile,
    triggerBuildPulse(tileIdx) {
      if (tileIdx >= 0 && tileIdx < 32) buildPulse[tileIdx] = 1.0;
    },
    pickTileAt,
    projectTile,
    projectPawn,
    projectScoreboard,
    rotateBy(deltaRad) {
      targetYaw += deltaRad;
      userOrbitUntil = performance.now() + 7000;
    },
    toggleSkyTheme() {
      skyTheme = skyTheme === "sunset" ? "day" : (skyTheme === "day" ? "night" : "sunset");
      return skyTheme;
    },
    resetCamera() {
      targetYaw = DEFAULT_YAW;
      targetPitch = DEFAULT_PITCH;
      targetDistance = DEFAULT_DIST;
      desiredCamTarget = [0, 6, 0];
      userOrbitUntil = 0;
    },
    setAutoFollow(flag) {
      autoFollow = !!flag;
      return autoFollow;
    },
    getAutoFollow: () => autoFollow,
    dispose() {
      this.stop();
      glResources?.dispose();
    }
  };
}
