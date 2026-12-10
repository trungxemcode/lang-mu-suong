// Real-Time WebGL 1 First-Person 3D Speakeasy Tavern
// - Noir textured & contoured 6-species animal rigs with recessed intense eyes
// - True seated camera rotation synced to head/eye direction (including looking down at your own 3D cards)
// - Upright 3D perspective card fans for both opponents and first-person player hand + exact quad hit-testing
// - Analytical 2-Bone Arm IK + grip-parented articulated steel revolver for Russian Roulette

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// ===== 4x4 MATRIX & VECTOR MATH (COLUMN-MAJOR) =====
function mat4Identity() {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ]);
}

function mat4Mul(a, b) {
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

function mat4Translate(x, y, z) {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    x, y, z, 1
  ]);
}

function mat4Scale(x, y, z) {
  return new Float32Array([
    x, 0, 0, 0,
    0, y, 0, 0,
    0, 0, z, 0,
    0, 0, 0, 1
  ]);
}

function mat4RotateX(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return new Float32Array([
    1, 0, 0, 0,
    0, c, s, 0,
    0, -s, c, 0,
    0, 0, 0, 1
  ]);
}

function mat4RotateY(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1
  ]);
}

function mat4RotateZ(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return new Float32Array([
    c, s, 0, 0,
    -s, c, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ]);
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function mat4LookAt(eye, target, up = [0, 1, 0]) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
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

// Orthonormal transform pointing local +Z directly from originPos toward targetPos
function lookAxisMatrix(originPos, targetPos, scale = 1, refUp = [0, 1, 0]) {
  let fzX = targetPos[0] - originPos[0];
  let fzY = targetPos[1] - originPos[1];
  let fzZ = targetPos[2] - originPos[2];
  const fLen = Math.hypot(fzX, fzY, fzZ) || 1;
  fzX /= fLen; fzY /= fLen; fzZ /= fLen;

  let up = refUp;
  if (Math.abs(fzX * up[0] + fzY * up[1] + fzZ * up[2]) > 0.94) {
    up = [0, 0, 1];
  }
  let rx = up[1] * fzZ - up[2] * fzY;
  let ry = up[2] * fzX - up[0] * fzZ;
  let rz = up[0] * fzY - up[1] * fzX;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen; ry /= rLen; rz /= rLen;

  const ux = fzY * rz - fzZ * ry;
  const uy = fzZ * rx - fzX * rz;
  const uz = fzX * ry - fzY * rx;

  return new Float32Array([
    rx * scale, ry * scale, rz * scale, 0,
    ux * scale, uy * scale, uz * scale, 0,
    fzX * scale, fzY * scale, fzZ * scale, 0,
    originPos[0], originPos[1], originPos[2], 1
  ]);
}

function transformPoint(m, p) {
  const x = p[0], y = p[1], z = p[2];
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14]
  ];
}

function projectToScreen(vp, p, width, height) {
  const x = p[0], y = p[1], z = p[2];
  const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (cw <= 0.1) return { x: -999, y: -999, visible: false };
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (-ndcY * 0.5 + 0.5) * height,
    visible: ndcX > -1.15 && ndcX < 1.15 && ndcY > -1.15 && ndcY < 1.15
  };
}

function pointInConvexQuad(px, py, quad) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    const cross = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
    if (Math.abs(cross) < 1e-4) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return sign !== 0;
}

// Analytical 2-Bone IK solver returning exact elbow position + upper/forearm transforms
function solveTwoBoneIK(shoulder, wrist, poleHint, L1, L2) {
  const tx = wrist[0] - shoulder[0];
  const ty = wrist[1] - shoulder[1];
  const tz = wrist[2] - shoulder[2];
  const rawDist = Math.hypot(tx, ty, tz) || 0.001;
  const maxReach = Math.max(0.5, L1 + L2 - 0.15);
  const d = clamp(rawDist, Math.abs(L1 - L2) + 0.35, maxReach);
  const dx = tx / rawDist, dy = ty / rawDist, dz = tz / rawDist;

  // Direction perpendicular to shoulder->wrist toward poleHint (elbow guide)
  const px = poleHint[0] - shoulder[0];
  const py = poleHint[1] - shoulder[1];
  const pz = poleHint[2] - shoulder[2];
  const dot = px * dx + py * dy + pz * dz;
  let sx = px - dx * dot;
  let sy = py - dy * dot;
  let sz = pz - dz * dot;
  const sLen = Math.hypot(sx, sy, sz) || 0.001;
  sx /= sLen; sy /= sLen; sz /= sLen;

  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const elbow = [
    shoulder[0] + dx * (L1 * cosA) + sx * (L1 * sinA),
    shoulder[1] + dy * (L1 * cosA) + sy * (L1 * sinA),
    shoulder[2] + dz * (L1 * cosA) + sz * (L1 * sinA)
  ];

  // Clamp wrist position cleanly to solved reach L2 from elbow
  const ewX = wrist[0] - elbow[0];
  const ewY = wrist[1] - elbow[1];
  const ewZ = wrist[2] - elbow[2];
  const ewLen = Math.hypot(ewX, ewY, ewZ) || 1;
  const solvedWrist = [
    elbow[0] + (ewX / ewLen) * L2,
    elbow[1] + (ewY / ewLen) * L2,
    elbow[2] + (ewZ / ewLen) * L2
  ];

  return {
    elbow,
    wrist: solvedWrist,
    upperMat: lookAxisMatrix(shoulder, elbow),
    foreMat: lookAxisMatrix(elbow, solvedWrist)
  };
}

// ===== GEOMETRY BUILDERS (12 floats per vertex: pos3, norm3, uv2, col3, mat1) =====
function pushV(arr, x, y, z, nx, ny, nz, u, v, col, mat = 0) {
  arr.push(x, y, z, nx, ny, nz, u, v, col[0], col[1], col[2], mat);
}

function pushTri(arr, p0, p1, p2, n0, n1, n2, uv0, uv1, uv2, col, mat = 0) {
  pushV(arr, p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], uv0[0], uv0[1], col, mat);
  pushV(arr, p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], uv1[0], uv1[1], col, mat);
  pushV(arr, p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], uv2[0], uv2[1], col, mat);
}

function pushQuad(arr, p0, p1, p2, p3, n, uvs, col = [1, 1, 1], mat = 0) {
  pushTri(arr, p0, p1, p2, n, n, n, uvs[0], uvs[1], uvs[2], col, mat);
  pushTri(arr, p0, p2, p3, n, n, n, uvs[0], uvs[2], uvs[3], col, mat);
}

function pushBox(arr, cx, cy, cz, sx, sy, sz, col = [1, 1, 1], mat = 0, atlasQuad = -1) {
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const x0 = cx - hx, x1 = cx + hx;
  const y0 = cy - hy, y1 = cy + hy;
  const z0 = cz - hz, z1 = cz + hz;
  const qx = atlasQuad >= 0 ? (atlasQuad % 2) * 0.5 + 0.02 : 0;
  const qy = atlasQuad >= 0 ? Math.floor(atlasQuad / 2) * 0.5 + 0.02 : 0;
  const qw = atlasQuad >= 0 ? 0.46 : 1;
  const u = [[qx, qy], [qx + qw, qy], [qx + qw, qy + qw], [qx, qy + qw]];
  pushQuad(arr, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], u, col, mat);
  pushQuad(arr, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], u, col, mat);
  pushQuad(arr, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], u, col, mat);
  pushQuad(arr, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], u, col, mat);
  pushQuad(arr, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], u, col, mat);
  pushQuad(arr, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], u, col, mat);
}

// Contoured ellipsoid with spherical UVs mapped cleanly inside Material Atlas quadrant (0..3)
function pushEllipsoid(arr, cx, cy, cz, rx, ry, rz, col, mat = 1, rings = 12, segs = 18, tiltX = 0, atlasQuad = 0) {
  const ct = Math.cos(tiltX), st = Math.sin(tiltX);
  const qx = (atlasQuad % 2) * 0.5 + 0.02;
  const qy = Math.floor(atlasQuad / 2) * 0.5 + 0.02;
  const pt = (lat, lon) => {
    const cl = Math.cos(lat), sl = Math.sin(lat);
    const co = Math.cos(lon), so = Math.sin(lon);
    const lx = co * cl, ly = sl, lz = so * cl;
    const vx = lx * rx, vy = ly * ry, vz = lz * rz;
    const nx = lx / (rx || 1), ny = ly / (ry || 1), nz = lz / (rz || 1);
    const nl = Math.hypot(nx, ny, nz) || 1;
    const tx = vx;
    const ty = vy * ct - vz * st;
    const tz = vy * st + vz * ct;
    const rnx = nx / nl;
    const rny = (ny * ct - nz * st) / nl;
    const rnz = (ny * st + nz * ct) / nl;
    const u = qx + (lon / (Math.PI * 2)) * 0.46;
    const v = qy + ((lat + Math.PI * 0.5) / Math.PI) * 0.46;
    return [[cx + tx, cy + ty, cz + tz], [rnx, rny, rnz], [u, v]];
  };

  for (let i = 0; i < rings; i++) {
    const lat0 = -Math.PI * 0.5 + (i / rings) * Math.PI;
    const lat1 = -Math.PI * 0.5 + ((i + 1) / rings) * Math.PI;
    for (let j = 0; j < segs; j++) {
      const lon0 = (j / segs) * Math.PI * 2;
      const lon1 = ((j + 1) / segs) * Math.PI * 2;
      const [p0, n0, uv0] = pt(lat0, lon0);
      const [p1, n1, uv1] = pt(lat0, lon1);
      const [p2, n2, uv2] = pt(lat1, lon1);
      const [p3, n3, uv3] = pt(lat1, lon0);
      pushTri(arr, p0, p2, p1, n0, n2, n1, uv0, uv2, uv1, col, mat);
      pushTri(arr, p0, p3, p2, n0, n3, n2, uv0, uv3, uv2, col, mat);
    }
  }
}

function pushCylinder(arr, x0, y0, z0, x1, y1, z1, r0, r1, col, mat = 0, segs = 14, cap0 = true, cap1 = true, atlasQuad = 0) {
  let ax = x1 - x0, ay = y1 - y0, az = z1 - z0;
  const len = Math.hypot(ax, ay, az) || 1;
  ax /= len; ay /= len; az /= len;
  const ref = Math.abs(ay) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let ux = ref[1] * az - ref[2] * ay;
  let uy = ref[2] * ax - ref[0] * az;
  let uz = ref[0] * ay - ref[1] * ax;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const vx = ay * uz - az * uy;
  const vy = az * ux - ax * uz;
  const vz = ax * uy - ay * ux;

  const qx = (atlasQuad % 2) * 0.5 + 0.02;
  const qy = Math.floor(atlasQuad / 2) * 0.5 + 0.02;

  const ringPt = (cx, cy, cz, r, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = ux * ca + vx * sa;
    const ny = uy * ca + vy * sa;
    const nz = uz * ca + vz * sa;
    return [[cx + nx * r, cy + ny * r, cz + nz * r], [nx, ny, nz]];
  };

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const [p00, n00] = ringPt(x0, y0, z0, r0, a0);
    const [p01, n01] = ringPt(x0, y0, z0, r0, a1);
    const [p10, n10] = ringPt(x1, y1, z1, r1, a0);
    const [p11, n11] = ringPt(x1, y1, z1, r1, a1);
    const u0 = qx + (i / segs) * 0.46, u1 = qx + ((i + 1) / segs) * 0.46;
    const v0 = qy, v1 = qy + 0.46;
    pushTri(arr, p00, p10, p11, n00, n10, n11, [u0, v0], [u0, v1], [u1, v1], col, mat);
    pushTri(arr, p00, p11, p01, n00, n11, n01, [u0, v0], [u1, v1], [u1, v0], col, mat);
    if (cap0 && r0 > 0.01) {
      pushTri(arr, [x0, y0, z0], p01, p00, [-ax, -ay, -az], [-ax, -ay, -az], [-ax, -ay, -az], [qx + 0.23, qy + 0.23], [qx + 0.23, qy + 0.23], [qx + 0.23, qy + 0.23], col, mat);
    }
    if (cap1 && r1 > 0.01) {
      pushTri(arr, [x1, y1, z1], p10, p11, [ax, ay, az], [ax, ay, az], [ax, ay, az], [qx + 0.23, qy + 0.23], [qx + 0.23, qy + 0.23], [qx + 0.23, qy + 0.23], col, mat);
    }
  }
}

function pushCurvedTube(arr, pts, radii, col, mat = 1, segs = 10, atlasQuad = 3) {
  let prevU = null;
  const rings = [];
  const qx = (atlasQuad % 2) * 0.5 + 0.23;
  const qy = Math.floor(atlasQuad / 2) * 0.5 + 0.23;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(pts.length - 1, i + 1)];
    let tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1], tz = pNext[2] - pPrev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    let ux, uy, uz;
    if (!prevU) {
      const ref = Math.abs(ty) < 0.88 ? [0, 1, 0] : [1, 0, 0];
      ux = ref[1] * tz - ref[2] * ty;
      uy = ref[2] * tx - ref[0] * tz;
      uz = ref[0] * ty - ref[1] * tx;
    } else {
      const d = prevU[0] * tx + prevU[1] * ty + prevU[2] * tz;
      ux = prevU[0] - tx * d;
      uy = prevU[1] - ty * d;
      uz = prevU[2] - tz * d;
    }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    prevU = [ux, uy, uz];
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;
    const r = radii[i];
    const ring = [];
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = ux * ca + vx * sa;
      const ny = uy * ca + vy * sa;
      const nz = uz * ca + vz * sa;
      ring.push([[p[0] + nx * r, p[1] + ny * r, p[2] + nz * r], [nx, ny, nz]]);
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const rA = rings[i], rB = rings[i + 1];
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      const [p0, n0] = rA[j], [p1, n1] = rA[j1];
      const [p2, n2] = rB[j1], [p3, n3] = rB[j];
      pushTri(arr, p0, p3, p2, n0, n3, n2, [qx, qy], [qx, qy], [qx, qy], col, mat);
      pushTri(arr, p0, p2, p1, n0, n2, n1, [qx, qy], [qx, qy], [qx, qy], col, mat);
    }
  }
}

// Sculpted Animal Ear with outer fur & hollowed dark inner pinna channel
function pushHollowEar(arr, basePos, tipPos, rBase, colOuter, colInner = [0.06, 0.04, 0.04]) {
  pushCylinder(arr, basePos[0], basePos[1], basePos[2], tipPos[0], tipPos[1], tipPos[2], rBase, rBase * 0.14, colOuter, 1, 10, true, true, 0);
  // Dark recessed inner ear notch along front +Z face
  const midX = lerp(basePos[0], tipPos[0], 0.45);
  const midY = lerp(basePos[1], tipPos[1], 0.45);
  const midZ = lerp(basePos[2], tipPos[2], 0.45) + rBase * 0.36;
  const rx = rBase * 0.44, ry = Math.hypot(tipPos[0] - basePos[0], tipPos[1] - basePos[1]) * 0.34;
  pushEllipsoid(arr, midX, midY, midZ, rx, ry, rBase * 0.25, colInner, 0, 6, 10, 0, 0);
}

// Sculpted 3D Gloved/Furred Hand at local origin (wrist = 0, fingers extend toward +Z, thumb inward)
function pushHandMesh(arr, col, isRight = true, mat = 1) {
  const s = isRight ? 1 : -1;
  // Palm block
  pushEllipsoid(arr, 0, 0, 1.8, 1.9, 1.1, 2.2, col, mat, 8, 12, 0, 1);
  // Curled finger bank
  for (let f = -1.5; f <= 1.5; f += 1) {
    pushCylinder(arr, f * 0.85, 0.1, 3.2, f * 0.85, -0.5, 4.9, 0.45, 0.36, col, mat, 8, true, true, 1);
  }
  // Opposable thumb on inner side (-X for +X arm)
  pushCylinder(arr, -s * 1.6, 0.2, 1.5, -s * 2.1, 0.8, 3.3, 0.52, 0.40, col, mat, 8, true, true, 1);
}

// Polar-mapped unit eyeball centered on +Z pole -> strictly inside 0.5x0.5 atlas quadrant q (0..3)
function pushEyeball(arr, r, quadIndex) {
  const qx = (quadIndex % 2) * 0.5 + 0.25;
  const qy = Math.floor(quadIndex / 2) * 0.5 + 0.25;
  const rings = 14, segs = 20;
  const pt = (phi, theta) => {
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const ct = Math.cos(theta), st = Math.sin(theta);
    const nx = sp * ct, ny = sp * st, nz = cp;
    const rad = Math.min(1, phi / (Math.PI * 0.42)) * 0.238;
    const u = qx + ct * rad;
    const v = qy - st * rad;
    return [[nx * r, ny * r, nz * r], [nx, ny, nz], [u, v]];
  };
  for (let i = 0; i < rings; i++) {
    const p0 = (i / rings) * Math.PI;
    const p1 = ((i + 1) / rings) * Math.PI;
    for (let j = 0; j < segs; j++) {
      const t0 = (j / segs) * Math.PI * 2;
      const t1 = ((j + 1) / segs) * Math.PI * 2;
      const [v0, n0, uv0] = pt(p0, t0);
      const [v1, n1, uv1] = pt(p0, t1);
      const [v2, n2, uv2] = pt(p1, t1);
      const [v3, n3, uv3] = pt(p1, t0);
      pushTri(arr, v0, v1, v2, n0, n1, n2, uv0, uv1, uv2, [1, 1, 1], 4);
      pushTri(arr, v0, v2, v3, n0, n2, n3, uv0, uv2, uv3, [1, 1, 1], 4);
    }
  }
}

function pushEyelidShell(arr, r, col, isUpper = true) {
  const rings = 6, segs = 14;
  const pt = (phi, theta) => {
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const nx = sp * Math.cos(theta), ny = sp * Math.sin(theta), nz = cp;
    return [[nx * r, ny * r, nz * r], [nx, ny, nz]];
  };
  const tStart = isUpper ? 0 : Math.PI;
  const tSpan = Math.PI;
  for (let i = 0; i < rings; i++) {
    const p0 = (i / rings) * (Math.PI * 0.56);
    const p1 = ((i + 1) / rings) * (Math.PI * 0.56);
    for (let j = 0; j < segs; j++) {
      const t0 = tStart + (j / segs) * tSpan;
      const t1 = tStart + ((j + 1) / segs) * tSpan;
      const [v0, n0] = pt(p0, t0);
      const [v1, n1] = pt(p0, t1);
      const [v2, n2] = pt(p1, t1);
      const [v3, n3] = pt(p1, t0);
      pushTri(arr, v0, v1, v2, n0, n1, n2, [0.1, 0.1], [0.1, 0.1], [0.1, 0.1], col, 1);
      pushTri(arr, v0, v2, v3, n0, n2, n3, [0.1, 0.1], [0.1, 0.1], [0.1, 0.1], col, 1);
    }
  }
}

// ===== PROCEDURAL TEXTURES =====
function drawBrickWall(ctx, x, y, w, h) {
  ctx.fillStyle = "#190c09";
  ctx.fillRect(x, y, w, h);
  const bw = 48, bh = 22;
  for (let row = 0, py = y; py < y + h; row++, py += bh) {
    const off = (row % 2) * (bw * 0.5);
    for (let px = x - bw; px < x + w + bw; px += bw) {
      const hsh = Math.abs(Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1;
      const r = Math.round(36 + hsh * 24);
      const g = Math.round(15 + hsh * 11);
      const b = Math.round(11 + hsh * 8);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(px + off + 2, py + 2, bw - 4, bh - 4);
    }
  }
}

function drawWainscoting(ctx, x, y, w, h, panels = 8) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#472211");
  g.addColorStop(0.12, "#291208");
  g.addColorStop(1, "#110603");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#68371c";
  ctx.fillRect(x, y, w, 10);
  const pad = 20, pw = (w - pad * (panels + 1)) / panels;
  for (let i = 0; i < panels; i++) {
    const px = x + pad + i * (pw + pad);
    ctx.fillStyle = "#180a05";
    ctx.fillRect(px, y + 24, pw, h - 42);
    ctx.strokeStyle = "#522914";
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, y + 26, pw - 4, h - 46);
  }
}

function drawBottleRow(ctx, x, w, shelfY, seed) {
  const palette = [["#d97706", "#78350f"], ["#15803d", "#052e16"], ["#b91c1c", "#450a0a"], ["#eab308", "#713f12"]];
  let cx = x + 10, i = 0;
  while (cx < x + w - 18) {
    const bw = 13 + ((i * 7 + seed * 3) % 7);
    const bh = 36 + ((i * 11 + seed * 5) % 16);
    const [hi, lo] = palette[(i + seed) % palette.length];
    const by = shelfY - bh;
    const g = ctx.createLinearGradient(cx, by, cx + bw, shelfY);
    g.addColorStop(0, hi);
    g.addColorStop(1, lo);
    ctx.fillStyle = g;
    ctx.fillRect(cx, by + 12, bw, bh - 12);
    ctx.fillRect(cx + bw * 0.3, by, bw * 0.4, 14);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(cx + bw * 0.25, by - 2, bw * 0.5, 4);
    ctx.fillStyle = "rgba(254, 243, 199, 0.8)";
    ctx.fillRect(cx + 2, by + 19, bw - 4, 10);
    cx += bw + 8;
    i++;
  }
}

function drawSconce(ctx, cx, cy) {
  const glow = ctx.createRadialGradient(cx, cy - 8, 6, cx, cy, 170);
  glow.addColorStop(0, "rgba(255, 220, 140, 0.7)");
  glow.addColorStop(0.35, "rgba(245, 158, 11, 0.22)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 170, cy - 170, 340, 340);
  ctx.fillStyle = "#d97706";
  ctx.fillRect(cx - 7, cy + 6, 14, 28);
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 14);
  ctx.lineTo(cx + 14, cy - 14);
  ctx.lineTo(cx + 9, cy + 8);
  ctx.lineTo(cx - 9, cy + 8);
  ctx.closePath();
  ctx.fill();
}

function buildBackWallCanvas() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");
  drawBrickWall(ctx, 0, 0, 1024, 340);
  drawWainscoting(ctx, 0, 336, 1024, 176, 10);
  const bx = 330, by = 48, bw = 364, bh = 288;
  ctx.fillStyle = "#160a05";
  ctx.fillRect(bx - 12, by - 12, bw + 24, bh + 20);
  const glow = ctx.createRadialGradient(512, 180, 20, 512, 180, 210);
  glow.addColorStop(0, "rgba(251, 191, 36, 0.34)");
  glow.addColorStop(0.55, "rgba(180, 83, 9, 0.14)");
  glow.addColorStop(1, "#120805");
  ctx.fillStyle = glow;
  ctx.fillRect(bx, by, bw, bh);
  for (const [sy, seed] of [[138, 1], [214, 3], [292, 5]]) {
    drawBottleRow(ctx, bx + 12, bw - 24, sy, seed);
    ctx.fillStyle = "#3f1f0f";
    ctx.fillRect(bx + 4, sy, bw - 8, 8);
  }
  drawSconce(ctx, 210, 155);
  drawSconce(ctx, 814, 155);
  return c;
}

function buildSideWallCanvas(hasWindow = false) {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");
  drawBrickWall(ctx, 0, 0, 1024, 340);
  drawWainscoting(ctx, 0, 336, 1024, 176, 8);
  if (hasWindow) {
    const wx = 360, wy = 56, ww = 290, wh = 264;
    const sky = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    sky.addColorStop(0, "#050b16");
    sky.addColorStop(1, "#12263d");
    ctx.fillStyle = sky;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.22)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 36; i++) {
      const rx = wx + ((i * 59) % ww);
      const ry = wy + ((i * 73) % wh);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 24);
      ctx.stroke();
    }
    ctx.strokeStyle = "#3e1e0f";
    ctx.lineWidth = 10;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.fillStyle = "#221008";
    ctx.fillRect(wx + ww * 0.5 - 4, wy, 8, wh);
    ctx.fillRect(wx, wy + wh * 0.48, ww, 8);
  } else {
    drawBottleRow(ctx, 370, 280, 165, 2);
    ctx.fillStyle = "#3f1f0f";
    ctx.fillRect(364, 165, 292, 8);
    drawBottleRow(ctx, 370, 280, 245, 4);
    ctx.fillRect(364, 245, 292, 8);
  }
  drawSconce(ctx, 240, 160);
  drawSconce(ctx, 780, 160);
  return c;
}

function buildWoodCanvas() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2a150b";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    const y = i * 32;
    const tone = ((i * 37) % 11) - 5;
    ctx.fillStyle = tone > 0 ? "rgba(255, 196, 128, 0.045)" : "rgba(0,0,0,0.14)";
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = "#100602";
    ctx.fillRect(0, y + 30, 512, 2);
  }
  for (let i = 0; i < 90; i++) {
    const gy = (i * 19) % 512;
    const gx = (i * 83) % 512;
    ctx.fillStyle = i % 2 ? "rgba(0,0,0,0.16)" : "rgba(217, 155, 86, 0.05)";
    ctx.fillRect(gx, gy, 95 + (i % 55), 1.5);
  }
  ctx.strokeStyle = "rgba(10, 4, 2, 0.25)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(330, 310, 28, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

// 1024x1024 Rich Noir Material Atlas (Q0 Fur, Q1 Leather, Q2 Suit Fabric, Q3 Horn/Steel/Shirt)
function buildMaterialAtlasCanvas() {
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2efe9";
  ctx.fillRect(0, 0, 1024, 1024);

  // Q0 (0..512, 0..512): Coarse layered fur strokes
  for (let i = 0; i < 6500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 504;
    const y = (Math.sin(i * 78.233) * 19341.123 % 1 + 1) % 1 * 504;
    const dark = i % 2 === 0;
    ctx.strokeStyle = dark ? "rgba(0,0,0,0.16)" : "rgba(255,245,230,0.12)";
    ctx.lineWidth = 1.2 + (i % 3) * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 1.4, y + 6 + (i % 5));
    ctx.stroke();
  }

  // Q1 (512..1024, 0..512): Creased oiled leather
  ctx.fillStyle = "#e6e2dc";
  ctx.fillRect(512, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const x = 520 + ((i * 73) % 490);
    const y = 8 + ((i * 139) % 490);
    ctx.strokeStyle = i % 2 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 14, y + 10, x + 28, y - 4);
    ctx.stroke();
  }

  // Q2 (0..512, 512..1024): Woven charcoal suit wool
  ctx.fillStyle = "#ece9e2";
  ctx.fillRect(0, 512, 512, 512);
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  for (let g = 0; g < 512; g += 6) {
    ctx.beginPath();
    ctx.moveTo(g, 512); ctx.lineTo(g, 1024);
    ctx.moveTo(0, 512 + g); ctx.lineTo(512, 512 + g);
    ctx.stroke();
  }

  // Q3 (512..1024, 512..1024): Horn / keratin growth ridges & wood rings
  ctx.fillStyle = "#ede9e0";
  ctx.fillRect(512, 512, 512, 512);
  for (let g = 520; g < 1016; g += 10) {
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(512, g);
    ctx.lineTo(1024, g + 8);
    ctx.stroke();
  }
  return c;
}

// Recessed fierce noir eyes (dark shadowed outer corners so eyeballs sit menacingly under brow, never pale ping-pong balls!)
function buildEyeAtlasCanvas() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  const specs = [
    { qx: 0, qy: 0, irisA: "#f59e0b", irisB: "#9a3412", slit: false, blood: false, scl: "#a89279" }, // 0: dog / bull / pig
    { qx: 256, qy: 0, irisA: "#fde047", irisB: "#b45309", slit: true, blood: false, scl: "#9c8269" }, // 1: fox sharp slit amber
    { qx: 0, qy: 256, irisA: "#facc15", irisB: "#92400e", slit: false, blood: true, scl: "#c9a59e" }, // 2: rabbit bloodshot
    { qx: 256, qy: 256, irisA: "#d9f99d", irisB: "#a16207", slit: true, blood: false, scl: "#9a8968" } // 3: cat chartreuse slit
  ];

  for (const sp of specs) {
    const cx = sp.qx + 128, cy = sp.qy + 128;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sp.qx, sp.qy, 256, 256);
    ctx.clip();

    // Heavy shadowed sclera (never bright cartoonish white corners!)
    const sg = ctx.createRadialGradient(cx, cy, 42, cx, cy, 128);
    sg.addColorStop(0, sp.scl);
    sg.addColorStop(0.55, "#4a3326");
    sg.addColorStop(1, "#0d0604");
    ctx.fillStyle = sg;
    ctx.fillRect(sp.qx, sp.qy, 256, 256);

    if (sp.blood) {
      ctx.strokeStyle = "rgba(185, 28, 28, 0.55)";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 116, cy + Math.sin(a) * 116);
        ctx.quadraticCurveTo(
          cx + Math.cos(a + 0.14) * 86,
          cy + Math.sin(a + 0.14) * 86,
          cx + Math.cos(a) * 60,
          cy + Math.sin(a) * 60
        );
        ctx.stroke();
      }
    }

    // Dark limbal ring + intense glowing iris
    ctx.fillStyle = "#100804";
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    const ig = ctx.createRadialGradient(cx, cy, 10, cx, cy, 58);
    ig.addColorStop(0, sp.irisA);
    ig.addColorStop(0.62, sp.irisB);
    ig.addColorStop(1, "#1e0b04");
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 245, 195, 0.28)";
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 44; k++) {
      const a = (k / 44) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54);
      ctx.stroke();
    }

    ctx.fillStyle = "#040202";
    ctx.beginPath();
    if (sp.slit) {
      ctx.ellipse(cx, cy, 11, 40, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(cx, cy, sp.blood ? 16 : 24, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }
  return c;
}

// Crisp High-Res 1024x512 Playing Card Atlas (with Noto Serif / Be Vietnam Pro Vietnamese glyphs!)
function buildCardAtlasCanvas() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");
  const specs = [
    { key: "BACK", bg: "#3a0e14", rim: "#b88a44", ink: "#eab308", code: "", title: "" },
    { key: "A", bg: "#f3e5c8", rim: "#8f6a34", ink: "#1c1410", code: "A", title: "ÁT" },
    { key: "K", bg: "#f3e5c8", rim: "#9a6b2f", ink: "#8f1d1d", code: "K", title: "GIÀ" },
    { key: "Q", bg: "#f3e5c8", rim: "#9a6b2f", ink: "#7a2335", code: "Q", title: "ĐẦM" },
    { key: "JOKER", bg: "#ebe0f7", rim: "#7c3aed", ink: "#4c1d95", code: "★", title: "JOKER" },
    { key: "DEVIL", bg: "#1b0608", rim: "#dc2626", ink: "#fca5a5", code: "Ψ", title: "ÁC QUỶ" }
  ];

  const serif = "'Noto Serif', 'Be Vietnam Pro', Georgia, serif";
  const sans = "'Be Vietnam Pro', system-ui, sans-serif";

  specs.forEach((s, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const x = col * 256, y = row * 256;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = s.rim;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.strokeStyle = "rgba(184, 138, 68, 0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 220, 220);

    if (s.key === "BACK") {
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(128, 42); ctx.lineTo(192, 128); ctx.lineTo(128, 214); ctx.lineTo(64, 128);
      ctx.closePath();
      ctx.fillStyle = "#24070b";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(128, 128, 22, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = s.ink;
      ctx.font = `900 38px ${serif}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(s.code, 28, 24);

      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(s.code, 228, 232);

      // Center emblem geometry matching SVGs
      ctx.fillStyle = s.ink;
      if (s.key === "A") {
        ctx.beginPath();
        ctx.moveTo(128, 66);
        ctx.bezierCurveTo(96, 102, 74, 124, 74, 148);
        ctx.bezierCurveTo(74, 166, 94, 178, 110, 176);
        ctx.lineTo(100, 198); ctx.lineTo(156, 198); ctx.lineTo(146, 176);
        ctx.bezierCurveTo(162, 178, 182, 166, 182, 148);
        ctx.bezierCurveTo(182, 124, 160, 102, 128, 66);
        ctx.fill();
      } else if (s.key === "K") {
        ctx.beginPath();
        ctx.moveTo(76, 162); ctx.lineTo(82, 96); ctx.lineTo(106, 126); ctx.lineTo(128, 82);
        ctx.lineTo(150, 126); ctx.lineTo(174, 96); ctx.lineTo(180, 162); ctx.closePath();
        ctx.fill();
        ctx.fillRect(76, 168, 104, 14);
      } else if (s.key === "Q") {
        ctx.beginPath();
        ctx.moveTo(128, 72); ctx.lineTo(178, 128); ctx.lineTo(128, 184); ctx.lineTo(78, 128);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#d4a054";
        ctx.beginPath(); ctx.arc(128, 128, 22, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.font = `900 96px ${serif}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(s.code, 128, 122);
      }

      ctx.fillStyle = s.ink;
      ctx.font = `800 24px ${sans}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(s.title, 128, 224);
    }
    ctx.restore();
  });
  return c;
}

function cardUvRect(rank) {
  const idx = { BACK: 0, A: 1, K: 2, Q: 3, JOKER: 4, DEVIL: 5 }[rank] ?? 0;
  const u0 = (idx % 4) * 0.25 + 0.004;
  const v0 = Math.floor(idx / 4) * 0.5 + 0.008;
  return [u0, v0, u0 + 0.242, v0 + 0.484];
}

// ===== STATIC PROP MESH BUILDERS =====
// Upright 3D card centered at local (0, 0, 0), front +Z, back -Z (w = 2.4 -> width 4.8, h = 3.5 -> height 7.0)
function buildUprightCardMesh(rank) {
  const arr = [];
  const [u0, v0, u1, v1] = cardUvRect(rank);
  const [bu0, bv0, bu1, bv1] = cardUvRect("BACK");
  const w = 2.4, h = 3.5, t = 0.07;
  const cream = [0.85, 0.78, 0.65];
  // Front (+Z)
  pushQuad(arr, [-w, -h, t], [w, -h, t], [w, h, t], [-w, h, t], [0, 0, 1], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], [1, 1, 1], 0);
  // Back (-Z)
  pushQuad(arr, [w, -h, -t], [-w, -h, -t], [-w, h, -t], [w, h, -t], [0, 0, -1], [[bu0, bv1], [bu1, bv1], [bu1, bv0], [bu0, bv0]], [1, 1, 1], 0);
  // Thin card edges
  pushQuad(arr, [-w, h, t], [w, h, t], [w, h, -t], [-w, h, -t], [0, 1, 0], [[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]], cream, 0);
  pushQuad(arr, [-w, -h, -t], [w, -h, -t], [w, -h, t], [-w, -h, t], [0, -1, 0], [[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]], cream, 0);
  pushQuad(arr, [w, -h, t], [w, -h, -t], [w, h, -t], [w, h, t], [1, 0, 0], [[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]], cream, 0);
  pushQuad(arr, [-w, -h, -t], [-w, -h, t], [-w, h, t], [-w, h, -t], [-1, 0, 0], [[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]], cream, 0);
  return arr;
}

// Flat-lying card for center table pile (front +Y)
function buildFlatCardMesh(rank) {
  const arr = [];
  const [u0, v0, u1, v1] = cardUvRect(rank);
  const [bu0, bv0, bu1, bv1] = cardUvRect("BACK");
  const w = 2.6, h = 3.7;
  pushQuad(arr, [-w, 0.06, h], [w, 0.06, h], [w, 0.06, -h], [-w, 0.06, -h], [0, 1, 0], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], [1, 1, 1], 0);
  pushQuad(arr, [-w, -0.06, -h], [w, -0.06, -h], [w, -0.06, h], [-w, -0.06, h], [0, -1, 0], [[bu0, bv1], [bu1, bv1], [bu1, bv0], [bu0, bv0]], [1, 1, 1], 0);
  return arr;
}

function buildDieMesh() {
  const arr = [];
  const r = 1.5;
  pushBox(arr, 0, r, 0, r * 2, r * 2, r * 2, [0.95, 0.90, 0.78], 2);
  const pip = [0.08, 0.06, 0.05];
  const off = r * 0.48, yTop = r * 2 + 0.04;
  for (const [px, pz] of [[-off, -off], [off, off], [0, 0], [-off, off], [off, -off]]) {
    pushBox(arr, px, yTop, pz, 0.34, 0.08, 0.34, pip, 0);
  }
  return arr;
}

function buildDiceCupMesh() {
  const arr = [];
  pushCylinder(arr, 0, 0, 0, 0, 7.2, 0, 3.8, 2.7, [0.34, 0.17, 0.09], 2, 16, true, true, 1);
  pushCylinder(arr, 0, 0.1, 0, 0, 0.9, 0, 3.95, 3.85, [0.72, 0.54, 0.25], 3, 16, false, true, 3);
  return arr;
}

function buildPoisonVialMesh(drunk) {
  const arr = [];
  const glass = drunk ? [0.22, 0.25, 0.28] : [0.10, 0.65, 0.32];
  pushCylinder(arr, 0, 0, 0, 0, 4.0, 0, 1.45, 1.0, glass, drunk ? 2 : 5, 12, true, true, 3);
  pushCylinder(arr, 0, 4.0, 0, 0, 5.1, 0, 0.6, 0.68, glass, drunk ? 2 : 5, 10, false, true, 3);
  pushCylinder(arr, 0, 5.1, 0, 0, 5.9, 0, 0.52, 0.56, [0.55, 0.36, 0.18], 0, 10, false, true, 3);
  return arr;
}

// Multi-part Articulated Revolver: grip center = (0, 0, 0) so wrist grips inside hand cleanly! Barrel aims along +Z.
function buildRevolverParts() {
  const steel = [0.60, 0.64, 0.70];
  const darkSteel = [0.20, 0.22, 0.26];
  const brass = [0.80, 0.60, 0.25];
  const gripWood = [0.36, 0.17, 0.08];

  // Frame, grip (at origin), barrel (+Z), ejector, trigger guard
  const body = [];
  pushCylinder(body, 0, 1.6, 0.4, 0, -2.9, -1.6, 0.95, 1.25, gripWood, 2, 10, true, true, 3); // wooden grip wrapped around palm
  pushBox(body, 0, 2.5, 2.2, 1.5, 2.0, 4.8, darkSteel, 3); // frame
  pushCylinder(body, 0, 3.0, 4.5, 0, 3.0, 12.8, 0.64, 0.58, steel, 3, 10, true, true, 3); // barrel
  pushCylinder(body, 0, 2.1, 4.6, 0, 2.1, 10.6, 0.34, 0.32, darkSteel, 3, 8, true, true, 3); // underlug
  pushBox(body, 0, 3.75, 12.0, 0.24, 0.55, 0.65, steel, 3); // front sight
  pushBox(body, 0, 1.25, 2.5, 0.35, 0.9, 1.6, brass, 3); // trigger guard/trigger

  // Separate rotating 6-chamber cylinder (axis along Z, local pivot at Y=2.65)
  const cyl = [];
  pushCylinder(cyl, 0, 0, 0, 0, 0, 2.8, 1.45, 1.45, steel, 3, 12, true, true, 3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pushCylinder(cyl, Math.cos(a) * 0.85, Math.sin(a) * 0.85, -0.05, Math.cos(a) * 0.85, Math.sin(a) * 0.85, 2.85, 0.26, 0.26, [0.06, 0.05, 0.05], 3, 6, true, true, 3);
  }

  // Separate hammer
  const hammer = [];
  pushCylinder(hammer, 0, 0, 0, 0, 1.3, -1.1, 0.34, 0.22, brass, 3, 8, true, true, 3);

  return { body, cyl, hammer };
}

// ===== 6 SCULPTED NOIR ANIMAL RIGS (CONTOURED PLANES + TEXTURED FUR/LEATHER + RECESSED EYES) =====
const SPECIES_SPECS = {
  dog: {
    eyeQuad: 0,
    headY: 39.8,
    eyeX: 2.95, eyeY: 1.55, eyeZ: 6.4, eyeR: 1.28,
    headRx: 7.4, headRy: 8.2, headRz: 8.2,
    furMain: [0.11, 0.10, 0.10],
    furSec: [0.62, 0.35, 0.15],
    coatCol: [0.12, 0.11, 0.11],
    shirtCol: [0.22, 0.21, 0.22],
    pawCol: [0.14, 0.12, 0.12],
    lidCol: [0.09, 0.08, 0.08],
    browCol: [0.64, 0.36, 0.15],
    armMat: 2, // oiled leather sleeves
    buildExtraHead(headArr, jawArr) {
      // Sculpted cheekbones & brow ridge overhanging eyes
      pushEllipsoid(headArr, 0, 3.0, 5.4, 5.2, 1.8, 3.0, this.furMain, 1, 8, 12, -0.15, 0);
      pushEllipsoid(headArr, -4.3, -1.8, 4.4, 2.7, 2.6, 3.1, this.furSec, 1, 8, 12, 0, 0);
      pushEllipsoid(headArr, 4.3, -1.8, 4.4, 2.7, 2.6, 3.1, this.furSec, 1, 8, 12, 0, 0);
      // Continuous sloped Doberman nasal bridge & muzzle
      pushEllipsoid(headArr, 0, -1.5, 8.2, 3.5, 2.4, 5.4, this.furSec, 1, 10, 14, 0.14, 0);
      pushEllipsoid(headArr, 0, -0.2, 8.4, 2.0, 1.35, 5.1, this.furMain, 1, 8, 12, 0.12, 0);
      pushEllipsoid(headArr, 0, -0.4, 13.4, 1.45, 1.15, 1.2, [0.04, 0.04, 0.04], 2, 8, 10, 0, 1);
      // Hollowed cropped Doberman ears
      pushHollowEar(headArr, [-4.3, 4.2, -0.8], [-6.5, 13.8, -1.2], 2.3, this.furMain);
      pushHollowEar(headArr, [4.3, 4.2, -0.8], [6.5, 13.8, -1.2], 2.3, this.furMain);
      pushEllipsoid(jawArr, 0, -3.9, 7.8, 2.6, 1.35, 4.4, this.furSec, 1, 8, 12, 0, 0);
    },
    buildOutfit(torsoArr) {
      pushBox(torsoArr, -5.0, 25.5, 5.4, 3.6, 7.6, 2.0, [0.16, 0.14, 0.14], 2, 1);
      pushBox(torsoArr, 5.0, 25.5, 5.4, 3.6, 7.6, 2.0, [0.16, 0.14, 0.14], 2, 1);
      pushCylinder(torsoArr, -5.8, 27.2, 6.6, -5.8, 27.2, 6.9, 0.5, 0.5, [0.78, 0.80, 0.84], 3, 8, true, true, 3);
      pushCylinder(torsoArr, 5.8, 27.2, 6.6, 5.8, 27.2, 6.9, 0.5, 0.5, [0.78, 0.80, 0.84], 3, 8, true, true, 3);
    }
  },
  fox: {
    eyeQuad: 1,
    headY: 39.4,
    eyeX: 2.75, eyeY: 1.5, eyeZ: 6.2, eyeR: 1.26,
    headRx: 6.9, headRy: 6.8, headRz: 7.8,
    furMain: [0.64, 0.21, 0.07],
    furSec: [0.85, 0.78, 0.68],
    coatCol: [0.10, 0.09, 0.10],
    shirtCol: [0.16, 0.14, 0.15],
    pawCol: [0.06, 0.06, 0.07], // noir leather gloves
    lidCol: [0.46, 0.14, 0.05],
    browCol: [0.12, 0.06, 0.03],
    armMat: 0,
    buildExtraHead(headArr, jawArr) {
      // Sculpted overhanging fox brow bone & sloped nasal bridge
      pushEllipsoid(headArr, 0, 2.8, 5.2, 4.9, 1.6, 3.0, this.furMain, 1, 8, 12, -0.16, 0);
      // Sleek cheek fur swept smoothly backward (no ball ears/cheeks)
      pushEllipsoid(headArr, -4.4, -1.7, 1.4, 3.3, 2.0, 3.4, this.furSec, 1, 8, 12, 0.2, 0);
      pushEllipsoid(headArr, 4.4, -1.7, 1.4, 3.3, 2.0, 3.4, this.furSec, 1, 8, 12, 0.2, 0);
      // Narrow sly tapered fox muzzle
      pushEllipsoid(headArr, 0, -1.2, 7.9, 2.8, 1.85, 5.4, this.furMain, 1, 10, 14, 0.12, 0);
      pushEllipsoid(headArr, 0, -0.5, 13.0, 0.95, 0.78, 0.9, [0.04, 0.04, 0.04], 2, 8, 10, 0, 1);
      // Hollowed pointed fox ears with dark outer tips
      pushHollowEar(headArr, [-4.0, 3.8, -0.8], [-6.8, 12.6, -2.0], 2.2, this.furMain);
      pushHollowEar(headArr, [4.0, 3.8, -0.8], [6.8, 12.6, -2.0], 2.2, this.furMain);
      pushCylinder(headArr, -5.8, 9.6, -1.6, -6.8, 12.6, -2.0, 0.85, 0.24, [0.07, 0.06, 0.06], 1, 8, true, true, 0);
      pushCylinder(headArr, 5.8, 9.6, -1.6, 6.8, 12.6, -2.0, 0.85, 0.24, [0.07, 0.06, 0.06], 1, 8, true, true, 0);
      pushEllipsoid(jawArr, 0, -3.1, 7.4, 1.9, 1.0, 4.0, this.furSec, 1, 8, 10, 0, 0);
    },
    buildOutfit(torsoArr) {
      pushEllipsoid(torsoArr, -5.5, 28.4, 2.2, 3.8, 3.0, 5.2, [0.16, 0.15, 0.16], 1, 8, 12, 0, 0);
      pushEllipsoid(torsoArr, 5.5, 28.4, 2.2, 3.8, 3.0, 5.2, [0.16, 0.15, 0.16], 1, 8, 12, 0, 0);
    }
  },
  pig: {
    eyeQuad: 0,
    headY: 39.2,
    eyeX: 3.15, eyeY: 1.95, eyeZ: 6.9, eyeR: 1.24,
    headRx: 8.8, headRy: 8.2, headRz: 8.4,
    furMain: [0.22, 0.14, 0.10],
    furSec: [0.64, 0.43, 0.36],
    coatCol: [0.34, 0.20, 0.10],
    shirtCol: [0.23, 0.22, 0.21],
    pawCol: [0.32, 0.20, 0.15],
    lidCol: [0.19, 0.11, 0.08],
    browCol: [0.12, 0.07, 0.05],
    armMat: 0,
    buildExtraHead(headArr, jawArr) {
      pushEllipsoid(headArr, 0, 3.4, 5.6, 5.6, 1.9, 3.0, this.furMain, 1, 8, 12, -0.12, 0);
      pushEllipsoid(headArr, 0, 8.2, -0.4, 2.2, 2.2, 5.6, [0.14, 0.09, 0.07], 1, 8, 10, 0, 0);
      pushCylinder(headArr, 0, -1.4, 6.8, 0, -1.8, 11.8, 3.8, 3.0, this.furSec, 1, 14, true, true, 0);
      pushEllipsoid(headArr, -1.1, -1.7, 12.0, 0.7, 0.95, 0.5, [0.12, 0.05, 0.05], 0, 6, 8);
      pushEllipsoid(headArr, 1.1, -1.7, 12.0, 0.7, 0.95, 0.5, [0.12, 0.05, 0.05], 0, 6, 8);
      pushHollowEar(headArr, [-6.4, 5.2, -0.5], [-9.2, 8.6, 0.4], 2.2, this.furMain);
      pushHollowEar(headArr, [6.4, 5.2, -0.5], [9.2, 8.6, 0.4], 2.2, this.furMain);
      pushEllipsoid(jawArr, 0, -4.4, 7.6, 4.0, 1.85, 4.0, this.furMain, 1, 8, 12, 0, 0);
      pushCurvedTube(jawArr, [[-3.1, -4.2, 9.0], [-4.3, -2.9, 10.6], [-3.9, -0.3, 11.4]], [0.75, 0.5, 0.14], [0.90, 0.80, 0.54], 2, 8, 3);
      pushCurvedTube(jawArr, [[3.1, -4.2, 9.0], [4.3, -2.9, 10.6], [3.9, -0.3, 11.4]], [0.75, 0.5, 0.14], [0.90, 0.80, 0.54], 2, 8, 3);
    },
    buildOutfit(torsoArr) {
      pushCylinder(torsoArr, 0, 29.2, 1.8, 0, 26.8, 5.2, 4.5, 3.3, [0.28, 0.24, 0.18], 0, 12, true, true, 2);
      pushBox(torsoArr, 0, 23.8, 6.2, 2.5, 4.0, 1.3, [0.26, 0.22, 0.17], 0, 2);
    }
  },
  bull: {
    eyeQuad: 0,
    headY: 40.4,
    eyeX: 3.55, eyeY: 2.0, eyeZ: 6.8, eyeR: 1.24,
    headRx: 8.8, headRy: 8.8, headRz: 8.6,
    furMain: [0.15, 0.12, 0.11],
    furSec: [0.28, 0.22, 0.18],
    coatCol: [0.16, 0.15, 0.15],
    shirtCol: [0.72, 0.69, 0.63],
    pawCol: [0.20, 0.16, 0.13],
    lidCol: [0.13, 0.10, 0.09],
    browCol: [0.10, 0.08, 0.08],
    armMat: 0,
    buildExtraHead(headArr, jawArr) {
      pushEllipsoid(headArr, 0, 3.5, 5.6, 5.8, 2.0, 3.2, this.furMain, 1, 8, 12, -0.12, 0);
      pushEllipsoid(headArr, 0, -2.3, 8.4, 4.5, 3.1, 4.4, this.furSec, 1, 10, 14, 0.12, 0);
      pushEllipsoid(headArr, -1.8, -2.0, 12.2, 0.9, 1.0, 0.6, [0.05, 0.04, 0.04], 2, 6, 8);
      pushEllipsoid(headArr, 1.8, -2.0, 12.2, 0.9, 1.0, 0.6, [0.05, 0.04, 0.04], 2, 6, 8);
      pushHollowEar(headArr, [-7.2, 2.8, -0.8], [-10.8, 1.6, 0.2], 1.8, this.furMain);
      pushHollowEar(headArr, [7.2, 2.8, -0.8], [10.8, 1.6, 0.2], 1.8, this.furMain);
      pushCurvedTube(headArr, [[-4.6, 6.8, 0.2], [-10.2, 8.5, 1.4], [-12.8, 12.8, 3.4], [-10.8, 16.8, 4.8]], [2.4, 1.9, 1.2, 0.22], [0.68, 0.63, 0.56], 2, 10, 3);
      pushCurvedTube(headArr, [[4.6, 6.8, 0.2], [10.2, 8.5, 1.4], [12.8, 12.8, 3.4], [10.8, 16.8, 4.8]], [2.4, 1.9, 1.2, 0.22], [0.68, 0.63, 0.56], 2, 10, 3);
      pushEllipsoid(jawArr, 0, -5.2, 7.8, 3.6, 1.9, 3.6, this.furMain, 1, 8, 12, 0, 0);
      pushCurvedTube(headArr, [[-1.6, -2.9, 12.4], [-1.8, -5.0, 12.9], [0, -5.9, 13.1], [1.8, -5.0, 12.9], [1.6, -2.9, 12.4]], [0.44, 0.44, 0.46, 0.44, 0.44], [0.92, 0.72, 0.22], 3, 8, 3);
    },
    buildOutfit(torsoArr) {
      pushBox(torsoArr, -4.4, 25.0, 5.4, 3.2, 7.4, 2.0, [0.13, 0.12, 0.12], 0, 2);
      pushBox(torsoArr, 4.4, 25.0, 5.4, 3.2, 7.4, 2.0, [0.13, 0.12, 0.12], 0, 2);
    }
  },
  rabbit: {
    eyeQuad: 2,
    headY: 39.8,
    eyeX: 2.8, eyeY: 1.6, eyeZ: 6.2, eyeR: 1.40,
    headRx: 6.9, headRy: 8.1, headRz: 7.6,
    furMain: [0.56, 0.53, 0.48],
    furSec: [0.74, 0.70, 0.64],
    coatCol: [0.22, 0.21, 0.20],
    shirtCol: [0.72, 0.67, 0.58],
    pawCol: [0.54, 0.50, 0.46],
    lidCol: [0.48, 0.45, 0.40],
    browCol: [0.24, 0.21, 0.19],
    armMat: 0,
    buildExtraHead(headArr, jawArr) {
      pushEllipsoid(headArr, 0, 3.1, 5.0, 4.7, 1.5, 2.8, this.furMain, 1, 8, 12, -0.15, 0);
      pushEllipsoid(headArr, -4.3, -1.4, 4.4, 2.5, 2.1, 2.5, this.furSec, 1, 8, 10, 0, 0);
      pushEllipsoid(headArr, 4.3, -1.4, 4.4, 2.5, 2.1, 2.5, this.furSec, 1, 8, 10, 0, 0);
      pushEllipsoid(headArr, 0, -1.2, 7.8, 2.9, 2.0, 3.6, this.furSec, 1, 8, 12, 0.1, 0);
      pushEllipsoid(headArr, 0, -0.6, 11.2, 1.25, 0.9, 0.85, [0.75, 0.34, 0.34], 1, 6, 8, 0, 0);
      pushCurvedTube(headArr, [[3.4, 6.6, -0.5], [5.4, 13.6, 0.2], [7.0, 19.2, 1.2]], [1.7, 1.95, 0.85], this.furMain, 1, 10, 0);
      pushCurvedTube(headArr, [[-3.4, 6.6, -0.5], [-6.2, 13.4, 0.4], [-8.2, 10.6, 2.2], [-8.8, 7.2, 3.0]], [1.7, 1.85, 1.45, 0.65], this.furMain, 1, 10, 0);
      pushEllipsoid(jawArr, 0, -4.0, 7.4, 2.6, 1.45, 3.4, this.furMain, 1, 8, 10, 0, 0);
      pushBox(jawArr, -0.65, -2.3, 10.3, 0.92, 1.15, 0.5, [0.85, 0.78, 0.45], 2, 3);
      pushBox(jawArr, 0.65, -2.3, 10.3, 0.92, 1.15, 0.5, [0.85, 0.78, 0.45], 2, 3);
    },
    buildOutfit(torsoArr) {
      pushBox(torsoArr, 0.3, 23.0, 6.2, 1.5, 8.2, 0.7, [0.09, 0.08, 0.08], 0, 2);
    }
  },
  cat: {
    eyeQuad: 3,
    headY: 39.4,
    eyeX: 2.85, eyeY: 1.0, eyeZ: 6.3, eyeR: 1.28,
    headRx: 7.7, headRy: 7.3, headRz: 7.6,
    furMain: [0.08, 0.08, 0.09],
    furSec: [0.22, 0.23, 0.25],
    coatCol: [0.09, 0.09, 0.10],
    shirtCol: [0.14, 0.14, 0.16],
    pawCol: [0.08, 0.08, 0.09],
    lidCol: [0.07, 0.07, 0.08],
    browCol: [0.16, 0.16, 0.18],
    armMat: 2,
    buildExtraHead(headArr, jawArr) {
      pushEllipsoid(headArr, 0, 2.5, 5.2, 5.0, 1.4, 2.8, this.furMain, 1, 8, 12, -0.15, 0);
      pushEllipsoid(headArr, -1.8, -1.6, 8.0, 2.0, 1.45, 2.1, this.furSec, 1, 8, 10, 0, 0);
      pushEllipsoid(headArr, 1.8, -1.6, 8.0, 2.0, 1.45, 2.1, this.furSec, 1, 8, 10, 0, 0);
      pushEllipsoid(headArr, 0, -1.0, 9.9, 1.1, 0.85, 0.85, [0.20, 0.19, 0.22], 2, 6, 8, 0, 1);
      pushCylinder(headArr, 0, 4.8, 0.2, 0, 5.4, 0.4, 11.2, 10.9, [0.07, 0.07, 0.08], 0, 18, true, true, 2);
      pushCylinder(headArr, 0, 5.4, 0.0, 0, 10.4, -0.4, 7.2, 5.8, [0.10, 0.10, 0.11], 0, 16, true, true, 2);
      pushCylinder(headArr, 0, 5.5, 0.0, 0, 6.9, -0.1, 7.35, 7.15, [0.04, 0.04, 0.05], 2, 16, true, true, 1);
      pushHollowEar(headArr, [-5.4, 4.4, -0.4], [-7.2, 12.0, 0.1], 2.2, this.furMain);
      pushHollowEar(headArr, [5.4, 4.4, -0.4], [7.2, 12.0, 0.1], 2.2, this.furMain);
      pushEllipsoid(jawArr, 0, -3.2, 7.4, 2.4, 1.2, 2.8, this.furMain, 1, 8, 10, 0, 0);
    },
    buildOutfit(torsoArr) {
      pushBox(torsoArr, -6.0, 28.8, 1.2, 1.4, 6.4, 6.8, [0.12, 0.12, 0.14], 2, 1);
      pushBox(torsoArr, 6.0, 28.8, 1.2, 1.4, 6.4, 6.8, [0.12, 0.12, 0.14], 2, 1);
    }
  }
};

// ===== WEBGL SHADERS =====
const VERT_3D = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec2 aUv;
  attribute vec3 aCol;
  attribute float aMat;

  uniform mat4 uModel;
  uniform mat4 uViewProj;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vMat;

  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNorm = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm;
    vUv = aUv;
    vCol = aCol;
    vMat = aMat;
    gl_Position = uViewProj * wp;
  }
`;

const FRAG_3D = `
  precision mediump float;

  uniform sampler2D uTex;
  uniform float uUseTex;
  uniform vec3 uCamPos;
  uniform vec3 uLampPos;
  uniform vec3 uFlashPos;
  uniform vec3 uFlashCol;
  uniform float uFlashPow;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vMat;

  void main() {
    vec3 tex = uUseTex > 0.5 ? texture2D(uTex, vUv).rgb : vec3(1.0);
    vec3 base = tex * vCol;

    if (vMat > 4.5) {
      gl_FragColor = vec4(clamp(base * 1.45, 0.0, 1.0), 1.0);
      return;
    }

    vec3 N = normalize(vNorm);
    vec3 V = normalize(uCamPos - vWorldPos);
    float flicker = 0.96 + 0.04 * sin(uTime * 0.0045) + 0.02 * sin(uTime * 0.011);

    // 1. Main Overhead Brass Pendant Spotlight
    vec3 L1 = uLampPos - vWorldPos;
    float d1 = length(L1);
    vec3 l1 = L1 / max(d1, 0.001);
    float att1 = pow(clamp(1.0 - d1 / 310.0, 0.0, 1.0), 1.5) * flicker;
    float ndl1 = max(dot(N, l1), 0.0);

    // 2. Soft Fill Bounce from table center / player card bounce
    vec3 L2 = vec3(0.0, 42.0, 48.0) - vWorldPos;
    float d2 = length(L2);
    vec3 l2 = L2 / max(d2, 0.001);
    float att2 = pow(clamp(1.0 - d2 / 240.0, 0.0, 1.0), 1.6);
    float ndl2 = max(dot(N, l2), 0.0);

    // 3. Backbar & Side Sconce Warm Rim Lights
    vec3 L3 = vec3(0.0, 62.0, -155.0) - vWorldPos;
    float att3 = pow(clamp(1.0 - length(L3) / 310.0, 0.0, 1.0), 1.7);
    float ndl3 = max(dot(N, normalize(L3)), 0.0);

    // 4. Dynamic Event Flash
    vec3 Lf = uFlashPos - vWorldPos;
    float attF = pow(clamp(1.0 - length(Lf) / 180.0, 0.0, 1.0), 1.5) * uFlashPow;
    float ndlF = max(dot(N, normalize(Lf)), 0.0);

    vec3 diff = vec3(0.20, 0.15, 0.12)
      + vec3(1.05, 0.80, 0.48) * att1 * (0.30 + 0.85 * ndl1)
      + vec3(0.55, 0.46, 0.36) * att2 * (0.24 + 0.65 * ndl2)
      + vec3(0.95, 0.56, 0.24) * att3 * (0.22 + 0.72 * ndl3)
      + uFlashCol * attF * (0.35 + 0.85 * ndlF);

    vec3 H1 = normalize(l1 + V);
    vec3 H2 = normalize(l2 + V);
    float spec = 0.0;
    vec3 specCol = vec3(1.0, 0.88, 0.68);
    vec3 rimCol = vec3(0.0);

    if (vMat > 3.5) {
      diff = max(diff, vec3(0.55, 0.48, 0.40));
      float gl1 = pow(max(dot(N, H1), 0.0), 185.0) * 1.45;
      float gl2 = pow(max(dot(N, H2), 0.0), 120.0) * 0.5;
      spec = gl1 + gl2;
      specCol = vec3(1.0, 0.96, 0.86);
    } else if (vMat > 2.5) {
      spec = pow(max(dot(N, H1), 0.0), 72.0) * 1.15 * att1
           + pow(max(dot(N, H2), 0.0), 42.0) * 0.45 * att2;
      specCol = mix(base, vec3(1.0, 0.93, 0.78), 0.65);
    } else if (vMat > 1.5) {
      spec = pow(max(dot(N, H1), 0.0), 28.0) * 0.46 * att1
           + pow(max(dot(N, H2), 0.0), 18.0) * 0.16 * att2;
    } else if (vMat > 0.5) {
      float grain = fract(sin(dot(floor(vWorldPos * 4.5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      base *= 0.90 + 0.20 * grain;
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.7);
      rimCol = vec3(0.95, 0.64, 0.28) * fres * (0.24 + 0.22 * att3);
    }

    vec3 lit = base * diff + specCol * spec + rimCol + uFlashCol * attF * 0.35;
    float camDist = length(vWorldPos - uCamPos);
    float fog = clamp((camDist - 155.0) / 340.0, 0.0, 0.62);
    lit = mix(lit, vec3(0.035, 0.020, 0.016), fog);
    lit = lit / (lit + vec3(0.58)) * 1.38;
    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
  }
`;

const VERT_BEAM = `
  attribute vec3 aPos;
  attribute vec2 aUv;
  uniform mat4 uModel;
  uniform mat4 uViewProj;
  varying vec2 vUv;
  void main() {
    vUv = aUv;
    gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
  }
`;

const FRAG_BEAM = `
  precision mediump float;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float vFade = pow(1.0 - clamp(vUv.y, 0.0, 1.0), 1.6);
    float wisp = 0.72 + 0.28 * sin(vUv.x * 18.85 + uTime * 0.0007 + vUv.y * 5.0);
    float alpha = vFade * wisp * 0.10;
    gl_FragColor = vec4(vec3(1.0, 0.80, 0.45) * alpha, alpha);
  }
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(err || "WebGL shader error");
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "WebGL link error");
  }
  return p;
}

export function createLiarsStage3D({ canvasEl, onFrame, onStareChange, onCardToggle } = {}) {
  const noopApi = {
    isWebGL: false,
    start() {}, stop() {}, resize() {}, syncState() {}, setSelectedCards() {},
    setLiarHover() {}, toggleStare() {}, toggleLookDown() {}, isLookingDown: () => false,
    resetLook() {}, triggerSpeak() {}, triggerPenaltyImpact() {}, dispose() {}
  };
  if (!canvasEl) return noopApi;

  let gl = null;
  try {
    gl = canvasEl.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" })
      || canvasEl.getContext("experimental-webgl", { alpha: false, antialias: true });
  } catch {
    gl = null;
  }
  if (!gl) return noopApi;

  const prog3d = createProgram(gl, VERT_3D, FRAG_3D);
  const progBeam = createProgram(gl, VERT_BEAM, FRAG_BEAM);

  const loc = {
    aPos: gl.getAttribLocation(prog3d, "aPos"),
    aNorm: gl.getAttribLocation(prog3d, "aNorm"),
    aUv: gl.getAttribLocation(prog3d, "aUv"),
    aCol: gl.getAttribLocation(prog3d, "aCol"),
    aMat: gl.getAttribLocation(prog3d, "aMat"),
    uModel: gl.getUniformLocation(prog3d, "uModel"),
    uViewProj: gl.getUniformLocation(prog3d, "uViewProj"),
    uTex: gl.getUniformLocation(prog3d, "uTex"),
    uUseTex: gl.getUniformLocation(prog3d, "uUseTex"),
    uCamPos: gl.getUniformLocation(prog3d, "uCamPos"),
    uLampPos: gl.getUniformLocation(prog3d, "uLampPos"),
    uFlashPos: gl.getUniformLocation(prog3d, "uFlashPos"),
    uFlashCol: gl.getUniformLocation(prog3d, "uFlashCol"),
    uFlashPow: gl.getUniformLocation(prog3d, "uFlashPow"),
    uTime: gl.getUniformLocation(prog3d, "uTime")
  };

  const bLoc = {
    aPos: gl.getAttribLocation(progBeam, "aPos"),
    aUv: gl.getAttribLocation(progBeam, "aUv"),
    uModel: gl.getUniformLocation(progBeam, "uModel"),
    uViewProj: gl.getUniformLocation(progBeam, "uViewProj"),
    uTime: gl.getUniformLocation(progBeam, "uTime")
  };

  function makeTexture(canvas, repeat = false) {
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

  function makeWhiteTex() {
    const c = makeCanvas(4, 4);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 4, 4);
    return makeTexture(c, false);
  }

  const texWhite = makeWhiteTex();
  const texBack = makeTexture(buildBackWallCanvas());
  const texLeft = makeTexture(buildSideWallCanvas(true));
  const texRight = makeTexture(buildSideWallCanvas(false));
  const texWood = makeTexture(buildWoodCanvas(), true);
  const texMat = makeTexture(buildMaterialAtlasCanvas());
  const texEye = makeTexture(buildEyeAtlasCanvas());
  let texCards = makeTexture(buildCardAtlasCanvas());

  document.fonts?.ready?.then(() => {
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, texCards);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, buildCardAtlasCanvas());
  }).catch(() => {});

  function createMesh(verts) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    return { buf, count: verts.length / 12 };
  }

  function bindMesh(m, useTex = 0, tex = texWhite) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
    const stride = 12 * 4;
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.aNorm);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, stride, 6 * 4);
    gl.enableVertexAttribArray(loc.aCol);
    gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, stride, 8 * 4);
    gl.enableVertexAttribArray(loc.aMat);
    gl.vertexAttribPointer(loc.aMat, 1, gl.FLOAT, false, stride, 11 * 4);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1f(loc.uUseTex, useTex);
  }

  function drawMesh(m, modelMat, useTex = 0, tex = texWhite) {
    if (!m || m.count <= 0) return;
    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    bindMesh(m, useTex, tex);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }

  // ===== BUILD STATIC TAVERN ROOM & TABLE =====
  const wallBackMesh = createMesh((() => {
    const a = [];
    pushQuad(a, [-320, 175, -240], [320, 175, -240], [320, -76, -240], [-320, -76, -240], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1], 0);
    return a;
  })());
  const wallLeftMesh = createMesh((() => {
    const a = [];
    pushQuad(a, [-320, 175, 220], [-320, 175, -240], [-320, -76, -240], [-320, -76, 220], [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1], 0);
    return a;
  })());
  const wallRightMesh = createMesh((() => {
    const a = [];
    pushQuad(a, [320, 175, -240], [320, 175, 220], [320, -76, 220], [320, -76, -240], [-1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1], 0);
    return a;
  })());
  const floorCeilMesh = createMesh((() => {
    const a = [];
    pushQuad(a, [-320, -76, -240], [320, -76, -240], [320, -76, 220], [-320, -76, 220], [0, 1, 0], [[0, 0], [6, 0], [6, 6], [0, 6]], [0.55, 0.50, 0.45], 0);
    pushQuad(a, [-320, 175, 220], [320, 175, 220], [320, 175, -240], [-320, 175, -240], [0, -1, 0], [[0, 0], [4, 0], [4, 4], [0, 4]], [0.22, 0.16, 0.13], 0);
    return a;
  })());

  const TABLE_Z = -6;
  const tableTopMesh = createMesh((() => {
    const a = [];
    pushCylinder(a, 0, -4.5, TABLE_Z, 0, 0, TABLE_Z, 58, 58, [0.95, 0.90, 0.84], 2, 36, true, true);
    pushCylinder(a, 0, -4.8, TABLE_Z, 0, -0.4, TABLE_Z, 58.6, 58.6, [0.18, 0.14, 0.11], 3, 36, false, false);
    pushCylinder(a, 0, -76, TABLE_Z, 0, -4.8, TABLE_Z, 12, 8.5, [0.26, 0.15, 0.08], 2, 16, true, true);
    pushCylinder(a, 0, -76, TABLE_Z, 0, -71, TABLE_Z, 28, 20, [0.22, 0.12, 0.07], 2, 16, true, true);
    return a;
  })());

  const chairMesh = createMesh((() => {
    const a = [];
    const oak = [0.20, 0.11, 0.06], leather = [0.24, 0.09, 0.07];
    pushBox(a, 0, 14, -4, 24, 3.2, 22, leather, 2, 1);
    pushBox(a, -10.5, 29, -14, 2.6, 29, 2.6, oak, 2, 3);
    pushBox(a, 10.5, 29, -14, 2.6, 29, 2.6, oak, 2, 3);
    pushBox(a, 0, 39, -14, 22, 6, 2.8, oak, 2, 3);
    pushBox(a, 0, 29, -13.5, 19, 10, 2.2, leather, 2, 1);
    return a;
  })());

  const lampShadeMesh = createMesh((() => {
    const a = [];
    pushCylinder(a, 0, 0, 0, 0, -82, 0, 0.85, 0.85, [0.12, 0.11, 0.10], 3, 8, false, false, 3);
    pushCylinder(a, 0, -82, 0, 0, -90, 0, 3.6, 17.5, [0.76, 0.54, 0.22], 3, 20, true, false, 3);
    return a;
  })());
  const lampBulbMesh = createMesh((() => {
    const a = [];
    pushEllipsoid(a, 0, -88, 0, 4.4, 3.2, 4.4, [1.0, 0.89, 0.62], 5, 8, 12);
    return a;
  })());

  const beamBuf = (() => {
    const v = [];
    const segs = 22, rTop = 16, rBot = 62, yTop = -88, yBot = -175;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const u0 = i / segs, u1 = (i + 1) / segs;
      const p00 = [Math.cos(a0) * rTop, yTop, Math.sin(a0) * rTop];
      const p01 = [Math.cos(a1) * rTop, yTop, Math.sin(a1) * rTop];
      const p10 = [Math.cos(a0) * rBot, yBot, Math.sin(a0) * rBot];
      const p11 = [Math.cos(a1) * rBot, yBot, Math.sin(a1) * rBot];
      v.push(...p00, u0, 0, ...p10, u0, 1, ...p11, u1, 1);
      v.push(...p00, u0, 0, ...p11, u1, 1, ...p01, u1, 0);
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    return { buf, count: v.length / 5 };
  })();

  const standMesh = createMesh((() => {
    const a = [];
    pushCylinder(a, 0, 0, 0, 0, 1.2, 0, 4.2, 3.6, [0.74, 0.54, 0.22], 3, 14, true, true, 3);
    pushBox(a, 0, 2.2, 0, 5.8, 2.4, 1.4, [0.68, 0.49, 0.20], 3, 3);
    return a;
  })());
  const propBottleMesh = createMesh((() => {
    const a = [];
    pushCylinder(a, 0, 0, 0, 0, 6.2, 0, 2.1, 2.0, [0.46, 0.22, 0.05], 2, 12, true, true, 3);
    pushCylinder(a, 0, 6.2, 0, 0, 9.0, 0, 0.72, 0.68, [0.35, 0.16, 0.04], 2, 10, false, true, 3);
    pushCylinder(a, 0, 9.0, 0, 0, 9.9, 0, 0.78, 0.78, [0.85, 0.68, 0.30], 3, 10, false, true, 3);
    return a;
  })());
  const propGlassMesh = createMesh((() => {
    const a = [];
    pushCylinder(a, 0, 0, 0, 0, 2.6, 0, 1.25, 1.45, [0.65, 0.45, 0.18], 2, 12, true, true, 3);
    return a;
  })());

  const uprightCardMeshes = {
    BACK: createMesh(buildUprightCardMesh("BACK")),
    A: createMesh(buildUprightCardMesh("A")),
    K: createMesh(buildUprightCardMesh("K")),
    Q: createMesh(buildUprightCardMesh("Q")),
    JOKER: createMesh(buildUprightCardMesh("JOKER")),
    DEVIL: createMesh(buildUprightCardMesh("DEVIL"))
  };
  const flatCardMeshes = {
    BACK: createMesh(buildFlatCardMesh("BACK")),
    A: createMesh(buildFlatCardMesh("A")),
    K: createMesh(buildFlatCardMesh("K")),
    Q: createMesh(buildFlatCardMesh("Q")),
    JOKER: createMesh(buildFlatCardMesh("JOKER")),
    DEVIL: createMesh(buildFlatCardMesh("DEVIL"))
  };

  // Golden highlight rim for selected / hovered first-person 3D card
  const cardSelectGlowMesh = createMesh((() => {
    const a = [];
    const col = [0.98, 0.80, 0.20];
    const w = 2.55, h = 3.65, th = 0.22;
    pushBox(a, 0, h, -0.02, w * 2, th, 0.16, col, 5);
    pushBox(a, 0, -h, -0.02, w * 2, th, 0.16, col, 5);
    pushBox(a, -w, 0, -0.02, th, h * 2, 0.16, col, 5);
    pushBox(a, w, 0, -0.02, th, h * 2, 0.16, col, 5);
    return a;
  })());

  const dieMesh = createMesh(buildDieMesh());
  const diceCupMesh = createMesh(buildDiceCupMesh());
  const vialReadyMesh = createMesh(buildPoisonVialMesh(false));
  const vialDrunkMesh = createMesh(buildPoisonVialMesh(true));

  const revParts = buildRevolverParts();
  const revBodyMesh = createMesh(revParts.body);
  const revCylMesh = createMesh(revParts.cyl);
  const revHammerMesh = createMesh(revParts.hammer);

  // ===== PREBUILD ALL 6 SPECIES ARTICULATED MESHES (WITH 2-BONE ARM IK SEGMENTS) =====
  const L_UPPER = 14.0;
  const L_FORE = 13.5;
  const characterAssetCache = {};

  function getSpeciesAssets(charId) {
    if (characterAssetCache[charId]) return characterAssetCache[charId];
    const sp = SPECIES_SPECS[charId] ?? SPECIES_SPECS.dog;

    // 1. Torso
    const torsoArr = [];
    pushEllipsoid(torsoArr, 0, 17, 0, 11.8, 13.5, 7.2, sp.coatCol, 0, 10, 16, 0, 2);
    pushEllipsoid(torsoArr, 0, 21.5, 2.2, 8.6, 10.2, 5.8, sp.shirtCol, 0, 10, 14, 0, 2);
    pushCylinder(torsoArr, 0, 28, 0, 0, 34, 0, 4.2, 3.4, sp.furMain, 1, 12, false, true, 0);
    sp.buildOutfit(torsoArr);

    // 2. Exact fixed-length 2-Bone IK Upper Arm & Forearm along +Z (z=0..L)
    const upperArr = [];
    pushCylinder(upperArr, 0, 0, 0, 0, 0, L_UPPER, 3.2, 2.6, sp.coatCol, sp.armMat, 10, true, true, sp.armMat === 2 ? 1 : 2);
    const foreArr = [];
    pushCylinder(foreArr, 0, 0, 0, 0, 0, L_FORE, 2.5, 1.9, sp.shirtCol, 0, 10, true, true, 2);

    const handR = [], handL = [];
    pushHandMesh(handR, sp.pawCol, true, 1);
    pushHandMesh(handL, sp.pawCol, false, 1);

    // 3. Head + Eye Sockets
    const headArr = [];
    const jawArr = [];
    pushEllipsoid(headArr, 0, 0, 0, sp.headRx, sp.headRy, sp.headRz, sp.furMain, 1, 14, 20, 0, 0);
    sp.buildExtraHead(headArr, jawArr);
    pushEllipsoid(headArr, -sp.eyeX, sp.eyeY, sp.eyeZ - 0.5, sp.eyeR * 1.24, sp.eyeR * 1.05, 1.1, [0.02, 0.015, 0.015], 2, 8, 10, 0, 1);
    pushEllipsoid(headArr, sp.eyeX, sp.eyeY, sp.eyeZ - 0.5, sp.eyeR * 1.24, sp.eyeR * 1.05, 1.1, [0.02, 0.015, 0.015], 2, 8, 10, 0, 1);

    // 4. Recessed Eye + Upper/Lower Almond Eyelids + Brow
    const eyeArr = [];
    pushEyeball(eyeArr, sp.eyeR, sp.eyeQuad);
    const upperLidArr = [];
    pushEyelidShell(upperLidArr, sp.eyeR * 1.10, sp.lidCol, true);
    const lowerLidArr = [];
    pushEyelidShell(lowerLidArr, sp.eyeR * 1.09, sp.lidCol, false);
    const browArr = [];
    pushEllipsoid(browArr, 0, 0, 0, sp.eyeR * 1.22, 0.42, 0.60, sp.browCol, 1, 6, 10, 0, 0);

    const built = {
      spec: sp,
      torso: createMesh(torsoArr),
      upperArm: createMesh(upperArr),
      forearm: createMesh(foreArr),
      handR: createMesh(handR),
      handL: createMesh(handL),
      head: createMesh(headArr),
      jaw: createMesh(jawArr),
      eye: createMesh(eyeArr),
      upperLid: createMesh(upperLidArr),
      lowerLid: createMesh(lowerLidArr),
      brow: createMesh(browArr)
    };
    characterAssetCache[charId] = built;
    return built;
  }

  for (const id of Object.keys(SPECIES_SPECS)) getSpeciesAssets(id);

  // ===== SEAT GEOMETRY & SEATED CAMERA STATE =====
  const SEAT_COORDS = {
    left: { x: -58, y: 0, z: -26, baseYaw: Math.atan2(58, 102) },
    top: { x: 0, y: 0, z: -72, baseYaw: 0 },
    right: { x: 58, y: 0, z: -26, baseYaw: -Math.atan2(58, 102) }
  };

  const DEFAULT_EYE = [0, 41, 75];
  const DEFAULT_FOV = (50 * Math.PI) / 180;
  const FOCUS_FOV = (43 * Math.PI) / 180;

  let width = 1280, height = 800;
  let running = false, rafId = 0;
  let camEye = [...DEFAULT_EYE];
  let camYaw = 0, camPitch = -0.10, camFov = DEFAULT_FOV;
  let dragYaw = 0, dragPitch = -0.10;
  let pointerYaw = 0, pointerPitch = 0;
  let pointerHoverZone = false;
  let lookDownLocked = false;
  let stareSlot = null;
  let liarHover = false;

  let flashPos = [0, 35, 0], flashCol = [1, 0.75, 0.3], flashPow = 0;
  let latestState = null;
  let selectedCardIds = new Set();
  let hoveredCardId = null;
  let myCardQuads = []; // [{ id, quad: [{x,y} x 4] }]
  const cardLiftState = new Map();

  const speakUntil = { left: 0, top: 0, right: 0 };
  const impactAnim = { left: { kind: "", until: 0 }, top: { kind: "", until: 0 }, right: { kind: "", until: 0 } };

  const rigAnim = {};
  for (const slot of ["left", "top", "right"]) {
    rigAnim[slot] = {
      charId: "dog",
      playerId: "",
      alive: true,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      jawOpen: 0,
      armRaise: 0,
      cylAngle: 0,
      lean: 0,
      squint: 0.24,
      browAnger: 0,
      eyeContact: false,
      nextBlinkAt: performance.now() + 900 + Math.random() * 2400,
      blinkProg: 0,
      gazePos: [0, 41, 75],
      headScreen: { x: -999, y: -999, visible: false }
    };
  }

  let lastKnownStareNotify = "";

  function pickMyCardAt(clientX, clientY) {
    const rect = canvasEl.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    // Iterate front-to-back (last drawn has highest Z overlap priority)
    for (let i = myCardQuads.length - 1; i >= 0; i--) {
      if (pointInConvexQuad(px, py, myCardQuads[i].quad)) {
        return myCardQuads[i].id;
      }
    }
    return null;
  }

  // ===== POINTER INTERACTION (NATURAL SEATED LOOK + 3D CARD PICK + SEAT FOCUS) =====
  let dragging = false, movedDist = 0, lastPx = 0, lastPy = 0, downOnCardId = null;

  canvasEl.addEventListener("pointerdown", e => {
    downOnCardId = pickMyCardAt(e.clientX, e.clientY);
    dragging = true;
    movedDist = 0;
    lastPx = e.clientX;
    lastPy = e.clientY;
    canvasEl.classList.add("is-dragging");
    try { canvasEl.setPointerCapture(e.pointerId); } catch {}
  });

  window.addEventListener("pointermove", e => {
    const rect = canvasEl.getBoundingClientRect();
    if (dragging) {
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      lastPx = e.clientX;
      lastPy = e.clientY;
      movedDist += Math.hypot(dx, dy);
      if (movedDist > 6 && stareSlot) stareSlot = null;
      if (movedDist > 6 && lookDownLocked && dy < 0) lookDownLocked = false;
      dragYaw = clamp(dragYaw + dx * 0.0045, -1.12, 1.12);
      dragPitch = clamp(dragPitch - dy * 0.0040, -0.66, 0.24);
      return;
    }

    if (rect.width > 0 && rect.height > 0 && e.target === canvasEl) {
      const cardId = pickMyCardAt(e.clientX, e.clientY);
      hoveredCardId = cardId;
      canvasEl.style.cursor = cardId ? "pointer" : "";

      // Natural head follow with cursor: gentle vertical tilt (freezes while hovering a 3D card so cards never drift under cursor)
      const nx = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      const ny = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      pointerHoverZone = true;
      pointerYaw = -nx * 0.42;
      if (!cardId) {
        pointerPitch = ny > 0.34 ? lerp(-0.10, -0.52, (ny - 0.34) / 0.66) : lerp(0.06, -0.10, (ny + 1) / 1.34);
      }
    } else if (e.target !== canvasEl) {
      hoveredCardId = null;
      canvasEl.style.cursor = "";
    }
  });

  window.addEventListener("pointerup", e => {
    if (!dragging) return;
    dragging = false;
    canvasEl.classList.remove("is-dragging");
    if (movedDist < 6) {
      const cardId = pickMyCardAt(e.clientX, e.clientY) ?? downOnCardId;
      if (cardId) {
        onCardToggle?.(cardId);
        return;
      }
      const rect = canvasEl.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      let hitSlot = null;
      let bestDist = 115;
      for (const slot of ["left", "top", "right"]) {
        const ra = rigAnim[slot];
        if (!ra.playerId || !ra.headScreen.visible) continue;
        const d = Math.hypot(cx - ra.headScreen.x, cy - ra.headScreen.y);
        if (d < bestDist) {
          bestDist = d;
          hitSlot = slot;
        }
      }
      if (hitSlot) toggleStare(hitSlot);
      else if (stareSlot) stareSlot = null;
    }
    downOnCardId = null;
  });

  function mapOpponents(st) {
    if (!st?.players) return { left: null, top: null, right: null };
    const meIdx = Math.max(0, st.players.findIndex(p => p.id === st.me?.id));
    const others = [];
    for (let i = 1; i < st.players.length; i++) {
      others.push(st.players[(meIdx + i) % st.players.length]);
    }
    if (others.length === 1) return { left: null, top: others[0], right: null };
    if (others.length === 2) return { left: others[0], top: null, right: others[1] };
    return { left: others[0] ?? null, top: others[1] ?? null, right: others[2] ?? null };
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvasEl.clientWidth || window.innerWidth || 1280;
    height = canvasEl.clientHeight || window.innerHeight || 800;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    gl.viewport(0, 0, canvasEl.width, canvasEl.height);
  }

  function syncState(st) { latestState = st; }
  function setSelectedCards(ids) { selectedCardIds = new Set(ids ?? []); }
  function setLiarHover(active) { liarHover = !!active; }

  function toggleStare(slot) {
    if (!slot || !rigAnim[slot]?.playerId) { stareSlot = null; return; }
    lookDownLocked = false;
    stareSlot = stareSlot === slot ? null : slot;
  }

  function toggleLookDown(force) {
    lookDownLocked = typeof force === "boolean" ? force : !lookDownLocked;
    if (lookDownLocked) {
      stareSlot = null;
      dragYaw = 0;
      dragPitch = -0.54;
    } else {
      dragPitch = -0.10;
    }
    return lookDownLocked;
  }

  function isLookingDown() {
    return lookDownLocked || camPitch < -0.34;
  }

  function resetLook() {
    stareSlot = null;
    lookDownLocked = false;
    dragYaw = 0;
    dragPitch = -0.10;
    pointerHoverZone = false;
  }

  function triggerSpeak(slot, durationMs = 1100) {
    if (slot && speakUntil[slot] !== undefined) speakUntil[slot] = performance.now() + durationMs;
  }

  function triggerPenaltyImpact(slot, kind = "blank") {
    const now = performance.now();
    if (slot && impactAnim[slot]) impactAnim[slot] = { kind, until: now + 1500 };
    if (kind === "bang") {
      const sc = slot ? SEAT_COORDS[slot] : null;
      flashPos = sc ? [sc.x * 0.8, 38, sc.z * 0.8] : [0, 38, 42];
      flashCol = [1.0, 0.72, 0.25];
      flashPow = 3.2;
    } else if (kind === "fatal") {
      flashPos = [0, 34, 0];
      flashCol = [0.22, 0.95, 0.45];
      flashPow = 1.6;
    }
  }

  function renderFrame(now) {
    if (!running) return;
    rafId = requestAnimationFrame(renderFrame);
    if (document.hidden) return;

    const opps = mapOpponents(latestState);
    const st = latestState;
    const isPenalty = st?.phase === "penalty";
    const penTargetId = st?.penaltyTargetId;
    const turnId = st?.turnId;
    const accusedId = st?.mode === "deck" ? st?.lastPlay?.playerId : st?.currentBid?.playerId;

    if (stareSlot && !opps[stareSlot]) stareSlot = null;

    // 1. Natural Seated Camera Goals (NO creepy across-the-table teleport!)
    let goalEye = [...DEFAULT_EYE];
    let goalYaw = dragYaw + (pointerHoverZone && !stareSlot && !lookDownLocked ? pointerYaw * 0.45 : 0);
    let goalPitch = lookDownLocked ? -0.55 : (pointerHoverZone && !stareSlot ? lerp(dragPitch, pointerPitch, 0.65) : dragPitch);
    let goalFov = DEFAULT_FOV;

    const aspect = width / Math.max(1, height);
    if (aspect < 1.35) {
      goalFov *= Math.min(1.24, 1.35 / Math.max(0.75, aspect));
    }

    if (stareSlot && opps[stareSlot]) {
      const sc = SEAT_COORDS[stareSlot];
      const hw = [sc.x, (SPECIES_SPECS[opps[stareSlot].char]?.headY ?? 40), sc.z];
      // Subtle forward lean in YOUR seat (Z=66) + FOV 43° focus onto the opponent
      goalEye = [DEFAULT_EYE[0] + sc.x * 0.08, 40.5, 66];
      goalYaw = Math.atan2(-(hw[0] - goalEye[0]), -(hw[2] - goalEye[2]));
      const flatD = Math.hypot(hw[0] - goalEye[0], hw[2] - goalEye[2]) || 1;
      goalPitch = Math.atan2(hw[1] - goalEye[1], flatD);
      goalFov = FOCUS_FOV;
    } else if (isPenalty && penTargetId && penTargetId !== st?.me?.id) {
      const pSlot = ["left", "top", "right"].find(s => opps[s]?.id === penTargetId);
      if (pSlot) {
        const sc = SEAT_COORDS[pSlot];
        const hw = [sc.x, (SPECIES_SPECS[opps[pSlot].char]?.headY ?? 40), sc.z];
        goalYaw = Math.atan2(-(hw[0] - DEFAULT_EYE[0]), -(hw[2] - DEFAULT_EYE[2])) * 0.85;
        goalPitch = -0.06;
        goalFov = (45 * Math.PI) / 180;
      }
    }

    camEye[0] = lerp(camEye[0], goalEye[0], 0.12);
    camEye[1] = lerp(camEye[1], goalEye[1], 0.12);
    camEye[2] = lerp(camEye[2], goalEye[2], 0.12);
    camYaw = lerp(camYaw, clamp(goalYaw, -1.16, 1.16), 0.14);
    camPitch = lerp(camPitch, clamp(goalPitch, -0.68, 0.25), 0.14);
    camFov = lerp(camFov, goalFov, 0.12);

    const lookFwd = [
      -Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      -Math.cos(camYaw) * Math.cos(camPitch)
    ];
    const camTarget = [camEye[0] + lookFwd[0] * 100, camEye[1] + lookFwd[1] * 100, camEye[2] + lookFwd[2] * 100];
    const vp = mat4Mul(mat4Perspective(camFov, aspect, 1.5, 900.0), mat4LookAt(camEye, camTarget, [0, 1, 0]));

    const swayZ = Math.sin(now * 0.0011) * 0.04;
    const swayX = Math.cos(now * 0.00085) * 0.03;
    const lampModel = mat4Mul(mat4Translate(0, 175, TABLE_Z), mat4Mul(mat4RotateZ(swayZ), mat4RotateX(swayX)));
    const lampWorld = transformPoint(lampModel, [0, -88, 0]);

    flashPow *= 0.85;
    if (flashPow < 0.02) flashPow = 0;

    gl.clearColor(0.03, 0.018, 0.014, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(prog3d);
    gl.uniformMatrix4fv(loc.uViewProj, false, vp);
    gl.uniform3fv(loc.uCamPos, camEye);
    gl.uniform3fv(loc.uLampPos, lampWorld);
    gl.uniform3fv(loc.uFlashPos, flashPos);
    gl.uniform3fv(loc.uFlashCol, flashCol);
    gl.uniform1f(loc.uFlashPow, flashPow);
    gl.uniform1f(loc.uTime, now);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(loc.uTex, 0);

    const ident = mat4Identity();
    drawMesh(wallBackMesh, ident, 1, texBack);
    drawMesh(wallLeftMesh, ident, 1, texLeft);
    drawMesh(wallRightMesh, ident, 1, texRight);
    drawMesh(floorCeilMesh, ident, 1, texWood);
    drawMesh(tableTopMesh, ident, 1, texWood);
    drawMesh(propBottleMesh, mat4Translate(-32, 0, 14), 1, texMat);
    drawMesh(propGlassMesh, mat4Translate(-26, 0, 18), 1, texMat);
    drawMesh(lampShadeMesh, lampModel, 1, texMat);
    drawMesh(lampBulbMesh, lampModel, 0, texWhite);

    // 2. Mode-Aware Center Table Props
    if (st?.mode === "deck") {
      drawMesh(standMesh, mat4Translate(-13, 0, -9), 1, texMat);
      const tMesh = uprightCardMeshes[st.tableCard] ?? uprightCardMeshes.A;
      drawMesh(tMesh, mat4Mul(mat4Translate(-13, 5.4, -9), mat4Mul(mat4RotateY(0.18), mat4RotateX(-0.18))), 1, texCards);

      const pCount = Math.min(12, Math.max(0, st.pileCount ?? 0));
      for (let i = 0; i < pCount; i++) {
        const yaw = Math.sin(i * 2.13) * 0.42;
        const ox = Math.cos(i * 1.7) * 1.5;
        const oz = Math.sin(i * 2.4) * 1.5;
        drawMesh(flatCardMeshes.BACK, mat4Mul(mat4Translate(3 + ox, 0.22 + i * 0.22, -4 + oz), mat4RotateY(yaw)), 1, texCards);
      }

      if (st.phase === "reveal" && st.showdown?.cards?.length) {
        const cards = st.showdown.cards;
        cards.forEach((c, idx) => {
          const offsetX = (idx - (cards.length - 1) / 2) * 6.8;
          const flipT = clamp(((now * 0.001) % 3) * 1.6, 0, 1);
          const m = mat4Mul(
            mat4Translate(offsetX, 12 + Math.sin(now * 0.004 + idx) * 0.6, 2),
            mat4RotateY(flipT * Math.PI)
          );
          drawMesh(uprightCardMeshes[c.rank] ?? uprightCardMeshes.A, m, 1, texCards);
        });
      }
    } else if (st?.mode === "dice") {
      drawMesh(diceCupMesh, mat4Translate(0, 0, -6), 1, texMat);
      if (st.phase === "reveal" && st.showdown?.playersDice?.length) {
        let dIdx = 0;
        for (const pd of st.showdown.playersDice) {
          for (const face of (pd.dice ?? []).slice(0, 5)) {
            const ang = (dIdx / 20) * Math.PI * 2;
            const rad = 11 + (dIdx % 3) * 4.2;
            drawMesh(dieMesh, mat4Mul(mat4Translate(Math.cos(ang) * rad, 0.1, -4 + Math.sin(ang) * rad), mat4RotateY(face * 0.8 + dIdx)), 1, texMat);
            dIdx++;
          }
        }
      }
    }

    // 3. First-Person Player Hand (3D Fanned Cards Held in 3D Hands, or Dice Cup/Vials, or Penalty Gun!)
    myCardQuads = [];
    const meAssets = getSpeciesAssets(st?.me?.char || "dog");
    const meAlive = st?.me?.alive !== false;
    if (st?.mode === "deck") {
      const hand = meAlive ? (st?.me?.hand ?? []) : [];
      if (hand.length > 0 && !(isPenalty && penTargetId === st?.me?.id)) {
        const mid = (hand.length - 1) * 0.5;
        // Anchor hand cleanly in chest-level 3D space (0, 25.0, 49.5) facing camera eye (0, 41, 75)
        const baseM = mat4Mul(mat4Translate(0, 25.0, 49.5), mat4RotateX(-0.46));
        hand.forEach((c, idx) => {
          const d = idx - mid;
          const isSel = selectedCardIds.has(c.id);
          const isHov = hoveredCardId === c.id;
          const targetLift = isSel ? 2.6 : isHov ? 1.15 : 0;
          const curLift = lerp(cardLiftState.get(c.id) ?? 0, targetLift, 0.24);
          cardLiftState.set(c.id, curLift);

          const cardLocal = mat4Mul(
            mat4Translate(d * 3.1, curLift - Math.abs(d) * Math.abs(d) * 0.28, idx * 0.18),
            mat4RotateZ(-d * 0.12)
          );
          const cardModel = mat4Mul(baseM, cardLocal);
          if (isSel || isHov) drawMesh(cardSelectGlowMesh, cardModel, 0, texWhite);
          drawMesh(uprightCardMeshes[c.rank] ?? uprightCardMeshes.A, cardModel, 1, texCards);

          // Exact 3D screen quad for card picking
          const pBL = projectToScreen(vp, transformPoint(cardModel, [-2.4, -3.5, 0.08]), width, height);
          const pBR = projectToScreen(vp, transformPoint(cardModel, [2.4, -3.5, 0.08]), width, height);
          const pTR = projectToScreen(vp, transformPoint(cardModel, [2.4, 3.5, 0.08]), width, height);
          const pTL = projectToScreen(vp, transformPoint(cardModel, [-2.4, 3.5, 0.08]), width, height);
          if (pBL.visible || pTR.visible) {
            myCardQuads.push({ id: c.id, quad: [pBL, pBR, pTR, pTL] });
          }
        });

        // Player's own 3D Forearms + Hands gripping bottom rim of cards (oriented -Z toward card fan)
        drawMesh(meAssets.forearm, lookAxisMatrix([-14, 13.5, 65], [-5.2, 20.8, 51.2]), 1, texMat);
        drawMesh(meAssets.handL, mat4Mul(mat4Translate(-5.2, 20.8, 51.2), mat4Mul(mat4RotateY(Math.PI - 0.32), mat4RotateX(-0.35))), 1, texMat);
        drawMesh(meAssets.forearm, lookAxisMatrix([14, 13.5, 65], [5.2, 20.8, 51.2]), 1, texMat);
        drawMesh(meAssets.handR, mat4Mul(mat4Translate(5.2, 20.8, 51.2), mat4Mul(mat4RotateY(Math.PI + 0.32), mat4RotateX(-0.35))), 1, texMat);
      }

      // First-Person Penalty Revolver (2-bone raised forearm gripping gun)
      if (isPenalty && penTargetId === st?.me?.id) {
        const jitter = st.penaltyStage === "shot" ? Math.sin(now * 0.085) * 0.35 : Math.sin(now * 0.005) * 0.14;
        const wristPos = [10.5 + jitter, 34.5, 59];
        drawMesh(meAssets.forearm, lookAxisMatrix([17, 17, 68], wristPos), 1, texMat);
        drawMesh(meAssets.handR, mat4Mul(mat4Translate(wristPos[0], wristPos[1], wristPos[2]), mat4RotateY(-1.45)), 1, texMat);
        const revFp = mat4Mul(mat4Translate(wristPos[0], wristPos[1], wristPos[2]), mat4Mul(mat4RotateY(-1.45), mat4RotateZ(0.18)));
        drawMesh(revBodyMesh, revFp, 1, texMat);
        const cylSpin = st.penaltyStage === "shot" ? (now * 0.014) : (st.me?.shotsFired ?? 0) * (Math.PI / 3);
        const cylFp = mat4Mul(revFp, mat4Mul(mat4Translate(0, 2.65, 1.4), mat4RotateZ(cylSpin)));
        drawMesh(revCylMesh, cylFp, 1, texMat);
      }
    } else if (st?.mode === "dice" && meAlive) {
      // First-person dice peeking under slightly tilted leather cup + your 2 emerald poison vials
      const cupMat = mat4Mul(mat4Translate(0, 2.2, 40), mat4RotateX(0.32));
      drawMesh(diceCupMesh, cupMat, 1, texMat);
      const dice = st.me?.dice ?? [];
      dice.forEach((_, idx) => {
        drawMesh(dieMesh, mat4Translate((idx - 2) * 3.4, 0.05, 42 + (idx % 2) * 1.4), 1, texMat);
      });
      const pDrunk = st.me?.poisonDrunk ?? 0;
      for (let vi = 0; vi < 2; vi++) {
        drawMesh(pDrunk > vi ? vialDrunkMesh : vialReadyMesh, mat4Translate(12 + vi * 3.8, 0, 38), 1, texMat);
      }
    }

    // 4. Draw 3 Opponent 3D Rigs (Camera-Synced Head Rotation, Upright 3D Card Fan, 2-Bone IK Gun Raise)
    const frameSeats = [];
    let activeEyeContactInfo = null;
    const lookAngleDegMap = { left: 42, top: 0, right: -42 };
    const camYawDeg = camYaw * RAD2DEG;

    for (const slot of ["left", "top", "right"]) {
      const player = opps[slot];
      const sc = SEAT_COORDS[slot];
      const ra = rigAnim[slot];
      const chairWorld = mat4Mul(mat4Translate(sc.x, 0, sc.z), mat4RotateY(sc.baseYaw));
      drawMesh(chairMesh, chairWorld, 1, texMat);

      if (!player) {
        ra.playerId = "";
        ra.eyeContact = false;
        ra.headScreen = { x: -999, y: -999, visible: false };
        continue;
      }

      ra.playerId = player.id;
      ra.charId = player.char || "dog";
      ra.alive = player.alive !== false;
      const assets = getSpeciesAssets(ra.charId);
      const sp = assets.spec;
      const seatWorldHead = [sc.x, sp.headY, sc.z];

      // Determine whether viewer camera is oriented toward this opponent
      const viewerLooking = ra.alive && camPitch > -0.32 && (
        stareSlot === slot || Math.abs(camYawDeg - lookAngleDegMap[slot]) < 19
      );

      // Sync character head & eye orientation directly from player.lookYaw / player.lookPitch!
      // Positive lookPitch (looking down at -32°) rotates head DOWN (+0.52 rad) toward their 3D cards!
      let targetYawDeg = Number.isFinite(player.lookYaw) ? player.lookYaw : 0;
      let targetPitchDeg = Number.isFinite(player.lookPitch) ? player.lookPitch : -4;
      const amAccused = liarHover && accusedId === player.id;
      const amPenalty = isPenalty && penTargetId === player.id;

      // In live mode if accused while looking elsewhere, snap glance at player
      if (amAccused && ra.alive) {
        targetPitchDeg = -2;
      }

      const imp = impactAnim[slot];
      const inBang = imp.until > now && (imp.kind === "bang" || imp.kind === "fatal");

      const goalHeadYaw = !ra.alive
        ? (slot === "left" ? 0.35 : -0.35)
        : clamp(targetYawDeg * DEG2RAD * 0.72, -0.78, 0.78);
      const goalHeadPitch = !ra.alive
        ? 0.56
        : clamp(-targetPitchDeg * DEG2RAD * 0.78, -0.32, 0.58) + (inBang ? -0.35 : 0);
      const goalLean = !ra.alive ? 0.24 : amAccused ? -0.04 : 0;
      const goalArm = amPenalty ? (st?.mode === "deck" ? 1.0 : 0.78) : 0;

      ra.headYaw = lerp(ra.headYaw, goalHeadYaw, 0.11);
      ra.headPitch = lerp(ra.headPitch, goalHeadPitch, 0.11);
      ra.headRoll = lerp(ra.headRoll, amPenalty ? -0.14 : (amAccused ? 0.06 : (!ra.alive ? 0.22 : 0)), 0.09);
      ra.lean = lerp(ra.lean, goalLean, 0.09);
      ra.armRaise = lerp(ra.armRaise, goalArm, 0.10);

      // Compute exact world gaze target from character's camera orientation
      const localLookPitchRad = targetPitchDeg * DEG2RAD;
      const localLookYawRad = targetYawDeg * DEG2RAD;
      const worldGazeYaw = sc.baseYaw + localLookYawRad;
      const gazeDist = 60;
      const calcGaze = [
        seatWorldHead[0] + Math.sin(worldGazeYaw) * Math.cos(localLookPitchRad) * gazeDist,
        seatWorldHead[1] + Math.sin(localLookPitchRad) * gazeDist,
        seatWorldHead[2] + Math.cos(worldGazeYaw) * Math.cos(localLookPitchRad) * gazeDist
      ];
      ra.gazePos[0] = lerp(ra.gazePos[0], calcGaze[0], 0.20);
      ra.gazePos[1] = lerp(ra.gazePos[1], calcGaze[1], 0.20);
      ra.gazePos[2] = lerp(ra.gazePos[2], calcGaze[2], 0.20);

      // Detect genuine mutual eye contact (viewer looks at opponent & opponent's camera looks back above cards at player)
      const dxC = camEye[0] - seatWorldHead[0], dzC = camEye[2] - seatWorldHead[2];
      const angToCam = Math.atan2(dxC, dzC);
      const diffGazeCam = Math.atan2(Math.sin(worldGazeYaw - angToCam), Math.cos(worldGazeYaw - angToCam));
      const opponentLookingBack = ra.alive && targetPitchDeg > -14 && Math.abs(diffGazeCam) < 0.36;
      ra.eyeContact = viewerLooking && opponentLookingBack;

      if (viewerLooking && (!activeEyeContactInfo || stareSlot === slot)) {
        activeEyeContactInfo = {
          slot, playerId: player.id, name: player.name,
          staring: stareSlot === slot, mutual: ra.eyeContact
        };
      }

      const speaking = speakUntil[slot] > now;
      ra.jawOpen = lerp(ra.jawOpen, speaking ? (0.14 + 0.14 * Math.abs(Math.sin(now * 0.022))) : 0, 0.28);

      if (!ra.alive) {
        ra.blinkProg = 1;
      } else {
        if (now > ra.nextBlinkAt) ra.nextBlinkAt = now + 2600 + Math.random() * 2900;
        const dtB = ra.nextBlinkAt - now;
        const blinkPulse = dtB < 165 ? Math.sin((1 - dtB / 165) * Math.PI) : 0;
        const baseSquint = amAccused ? 0.42 : amPenalty ? 0.06 : 0.24;
        ra.squint = lerp(ra.squint, baseSquint, 0.14);
        ra.blinkProg = clamp(ra.squint + blinkPulse * 0.76, 0, 1);
      }

      ra.browAnger = lerp(ra.browAnger, amAccused ? 0.26 : amPenalty ? -0.14 : (ra.eyeContact ? 0.14 : 0.06), 0.12);

      const trembleX = amPenalty && st?.penaltyStage !== "blank" ? Math.sin(now * 0.09) * 0.28 : 0;
      const trembleY = amPenalty && st?.penaltyStage !== "blank" ? Math.cos(now * 0.11) * 0.20 : 0;
      const breathY = ra.alive ? Math.sin(now * 0.0021 + (slot === "left" ? 0 : slot === "top" ? 2 : 4)) * 0.40 : -5.5;

      // Compose Torso & Head Matrices
      const torsoMat = mat4Mul(
        mat4Translate(sc.x + trembleX * 0.3, breathY, sc.z),
        mat4Mul(mat4RotateY(sc.baseYaw), mat4RotateX(ra.lean))
      );
      drawMesh(assets.torso, torsoMat, 1, texMat);

      const headMat = mat4Mul(
        torsoMat,
        mat4Mul(
          mat4Translate(trembleX, sp.headY, trembleY),
          mat4Mul(mat4RotateY(ra.headYaw), mat4Mul(mat4RotateX(ra.headPitch), mat4RotateZ(ra.headRoll)))
        )
      );
      drawMesh(assets.head, headMat, 1, texMat);
      drawMesh(assets.jaw, mat4Mul(headMat, mat4RotateX(ra.jawOpen)), 1, texMat);

      // Recessed Eyeballs + Intense Almond Upper/Lower Eyelids
      const eyeLWorld = transformPoint(headMat, [-sp.eyeX, sp.eyeY, sp.eyeZ]);
      const eyeRWorld = transformPoint(headMat, [sp.eyeX, sp.eyeY, sp.eyeZ]);
      drawMesh(assets.eye, lookAxisMatrix(eyeLWorld, ra.gazePos), 1, texEye);
      drawMesh(assets.eye, lookAxisMatrix(eyeRWorld, ra.gazePos), 1, texEye);

      const upperAngle = lerp(-0.48, 0.74, ra.blinkProg);
      drawMesh(assets.upperLid, mat4Mul(headMat, mat4Mul(mat4Translate(-sp.eyeX, sp.eyeY, sp.eyeZ), mat4RotateX(upperAngle))), 1, texMat);
      drawMesh(assets.upperLid, mat4Mul(headMat, mat4Mul(mat4Translate(sp.eyeX, sp.eyeY, sp.eyeZ), mat4RotateX(upperAngle))), 1, texMat);
      // Lower eyelid frames bottom iris arc cleanly (fierce squint!)
      const lowerAngle = lerp(0.56, -0.10, ra.blinkProg);
      drawMesh(assets.lowerLid, mat4Mul(headMat, mat4Mul(mat4Translate(-sp.eyeX, sp.eyeY, sp.eyeZ), mat4RotateX(lowerAngle))), 1, texMat);
      drawMesh(assets.lowerLid, mat4Mul(headMat, mat4Mul(mat4Translate(sp.eyeX, sp.eyeY, sp.eyeZ), mat4RotateX(lowerAngle))), 1, texMat);

      const browYOff = sp.eyeY + sp.eyeR * 1.15 - ra.browAnger * 0.85;
      drawMesh(assets.brow, mat4Mul(headMat, mat4Mul(mat4Translate(-sp.eyeX, browYOff, sp.eyeZ + 0.3), mat4RotateZ(-ra.browAnger))), 1, texMat);
      drawMesh(assets.brow, mat4Mul(headMat, mat4Mul(mat4Translate(sp.eyeX, browYOff, sp.eyeZ + 0.3), mat4RotateZ(ra.browAnger))), 1, texMat);

      // ===== 2-BONE ANALYTICAL ARM IK & HAND-HELD CARDS / REVOLVER =====
      const shoulderL = transformPoint(torsoMat, [-10.8, 25.5, 0.5]);
      const shoulderR = transformPoint(torsoMat, [10.8, 25.5, 0.5]);

      // Left arm grips cards (deck mode) or rests by dice cup (dice mode)
      const idleWristL = st?.mode === "deck" && ra.alive && (player.handCount ?? 0) > 0
        ? transformPoint(torsoMat, [-3.0, 14.5, 19.5])
        : transformPoint(torsoMat, [-9.0, 2.2, 22.0]);
      const poleL = transformPoint(torsoMat, [-22.0, 12.0, 3.0]);
      const ikL = solveTwoBoneIK(shoulderL, idleWristL, poleL, L_UPPER, L_FORE);
      drawMesh(assets.upperArm, ikL.upperMat, 1, texMat);
      drawMesh(assets.forearm, ikL.foreMat, 1, texMat);
      const handLMat = lookAxisMatrix(ikL.wrist, transformPoint(torsoMat, [0, 15.5, 22.0]));
      drawMesh(assets.handL, handLMat, 1, texMat);

      // Right arm: rests on table -> reaches for pistol -> raises with natural bent elbow to temple!
      const restWristR = transformPoint(torsoMat, [10.5, 2.0, 21.0]);
      const templeWristR = transformPoint(headMat, [11.8, -1.6, 2.5]);
      const tArm = ra.armRaise;
      const curWristR = [
        lerp(restWristR[0], templeWristR[0], tArm),
        lerp(restWristR[1], templeWristR[1], tArm) + Math.sin(tArm * Math.PI) * 5.0,
        lerp(restWristR[2], templeWristR[2], tArm)
      ];
      const poleR = transformPoint(torsoMat, [26.0, 14.0, 1.0]);
      const ikR = solveTwoBoneIK(shoulderR, curWristR, poleR, L_UPPER, L_FORE);
      drawMesh(assets.upperArm, ikR.upperMat, 1, texMat);
      drawMesh(assets.forearm, ikR.foreMat, 1, texMat);

      if (st?.mode === "deck") {
        // Upright 3D Cards Held in Opponent's Left Hand (ornate backs facing table!)
        if (ra.alive && (player.handCount ?? 0) > 0) {
          const cnt = Math.min(5, player.handCount);
          const fanRoot = mat4Mul(
            torsoMat,
            mat4Mul(mat4Translate(-0.5, 17.8, 20.5), mat4RotateY(Math.PI))
          );
          for (let ci = 0; ci < cnt; ci++) {
            const d = ci - (cnt - 1) * 0.5;
            const cardMat = mat4Mul(
              fanRoot,
              mat4Mul(mat4Translate(d * 1.9, -Math.abs(d) * 0.25, ci * 0.14), mat4Mul(mat4RotateX(0.24), mat4RotateZ(-d * 0.13)))
            );
            drawMesh(uprightCardMeshes.BACK, mat4Mul(cardMat, mat4Scale(0.85, 0.85, 0.85)), 1, texCards);
          }
        }

        // Articulated 3D Steel Revolver: either gripped cleanly in ikR.wrist aiming at temple, or lying on table!
        if (amPenalty || tArm > 0.15) {
          const gunMat = mat4Mul(
            headMat,
            mat4Mul(mat4Translate(lerp(8.0, 11.8, tArm), lerp(-18.0, -1.6, tArm), lerp(16.0, 2.5, tArm)), mat4RotateY(-Math.PI * 0.50))
          );
          const wristAim = amPenalty ? gunMat : lookAxisMatrix(ikR.wrist, transformPoint(torsoMat, [0, 3.0, 23.0]));
          drawMesh(assets.handR, wristAim, 1, texMat);
          drawMesh(revBodyMesh, wristAim, 1, texMat);

          ra.cylAngle = st?.penaltyStage === "shot" ? ra.cylAngle + 0.42 : (player.shotsFired ?? 0) * (Math.PI / 3);
          const cylMat = mat4Mul(wristAim, mat4Mul(mat4Translate(0, 2.65, 1.4), mat4RotateZ(ra.cylAngle)));
          drawMesh(revCylMesh, cylMat, 1, texMat);
          const hamAngle = amPenalty ? -0.58 : 0;
          const hamMat = mat4Mul(wristAim, mat4Mul(mat4Translate(0, 3.0, 0.5), mat4RotateX(hamAngle)));
          drawMesh(revHammerMesh, hamMat, 1, texMat);
        } else {
          drawMesh(assets.handR, lookAxisMatrix(ikR.wrist, transformPoint(torsoMat, [6.0, 2.0, 26.0])), 1, texMat);
          const inFrontX = sc.x * 0.60, inFrontZ = TABLE_Z + (sc.z - TABLE_Z) * 0.60;
          const revTable = mat4Mul(
            mat4Translate(inFrontX + Math.cos(sc.baseYaw) * 9, 1.35, inFrontZ - Math.sin(sc.baseYaw) * 9),
            mat4Mul(mat4RotateY(sc.baseYaw + 1.1), mat4RotateZ(Math.PI * 0.5))
          );
          drawMesh(revBodyMesh, revTable, 1, texMat);
          drawMesh(revCylMesh, mat4Mul(revTable, mat4Mul(mat4Translate(0, 2.65, 1.4), mat4RotateZ((player.shotsFired ?? 0) * (Math.PI / 3)))), 1, texMat);
        }
      } else if (st?.mode === "dice") {
        drawMesh(assets.handR, lookAxisMatrix(ikR.wrist, transformPoint(torsoMat, [6.0, 2.0, 26.0])), 1, texMat);
        const inFrontX = sc.x * 0.62, inFrontZ = TABLE_Z + (sc.z - TABLE_Z) * 0.62;
        const cupY = st.phase === "reveal" ? 6.5 : 0;
        drawMesh(diceCupMesh, mat4Mul(mat4Translate(inFrontX, cupY, inFrontZ), mat4RotateZ(st.phase === "reveal" ? 0.45 : 0)), 1, texMat);
        const pDrunk = player.poisonDrunk ?? 0;
        for (let vi = 0; vi < 2; vi++) {
          const vx = inFrontX + Math.cos(sc.baseYaw) * (7.5 + vi * 3.8);
          const vz = inFrontZ - Math.sin(sc.baseYaw) * (7.5 + vi * 3.8);
          drawMesh(pDrunk > vi ? vialDrunkMesh : vialReadyMesh, mat4Translate(vx, 0, vz), 1, texMat);
        }
      }

      // Project screen anchors cleanly
      const headScr = projectToScreen(vp, [sc.x, sp.headY + 2, sc.z], width, height);
      const anchorWorld = transformPoint(torsoMat, stareSlot === slot ? [0, 25.0, 8] : [0, 2.0, 19]);
      const anchorScr = projectToScreen(vp, anchorWorld, width, height);
      ra.headScreen = headScr;

      const onScreen = anchorScr.visible && anchorScr.x > 64 && anchorScr.x < width - 64 && anchorScr.y > 70 && anchorScr.y < height - 40;
      const showPlate = (stareSlot === slot) || (!stareSlot && onScreen);
      frameSeats.push({
        slot,
        playerId: player.id,
        x: clamp(anchorScr.x, 96, width - 96),
        y: clamp(anchorScr.y, 82, height - 120),
        visible: showPlate,
        eyeContact: ra.eyeContact,
        staring: stareSlot === slot
      });
    }

    // 5. Additive Volumetric Lamp Beam
    gl.useProgram(progBeam);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    gl.uniformMatrix4fv(bLoc.uModel, false, lampModel);
    gl.uniformMatrix4fv(bLoc.uViewProj, false, vp);
    gl.uniform1f(bLoc.uTime, now);
    gl.bindBuffer(gl.ARRAY_BUFFER, beamBuf.buf);
    gl.enableVertexAttribArray(bLoc.aPos);
    gl.vertexAttribPointer(bLoc.aPos, 3, gl.FLOAT, false, 5 * 4, 0);
    gl.enableVertexAttribArray(bLoc.aUv);
    gl.vertexAttribPointer(bLoc.aUv, 2, gl.FLOAT, false, 5 * 4, 3 * 4);
    gl.drawArrays(gl.TRIANGLES, 0, beamBuf.count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    onFrame?.({
      seats: frameSeats,
      eyeContactInfo: activeEyeContactInfo,
      stareSlot,
      yawDeg: Math.round(camYaw * RAD2DEG),
      pitchDeg: Math.round(camPitch * RAD2DEG),
      lookingDown: isLookingDown()
    });
    const stareKey = activeEyeContactInfo
      ? `${activeEyeContactInfo.slot}:${activeEyeContactInfo.staring}:${activeEyeContactInfo.mutual}`
      : "";
    if (stareKey !== lastKnownStareNotify) {
      lastKnownStareNotify = stareKey;
      onStareChange?.(activeEyeContactInfo);
    }
  }

  function start() {
    if (running) return;
    resize();
    running = true;
    rafId = requestAnimationFrame(renderFrame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function dispose() {
    stop();
    [
      wallBackMesh, wallLeftMesh, wallRightMesh, floorCeilMesh, tableTopMesh,
      chairMesh, lampShadeMesh, lampBulbMesh, standMesh, propBottleMesh, propGlassMesh,
      cardSelectGlowMesh, dieMesh, diceCupMesh, vialReadyMesh, vialDrunkMesh,
      revBodyMesh, revCylMesh, revHammerMesh,
      ...Object.values(uprightCardMeshes), ...Object.values(flatCardMeshes)
    ].forEach(m => m?.buf && gl.deleteBuffer(m.buf));
    gl.deleteBuffer(beamBuf.buf);
    [texWhite, texBack, texLeft, texRight, texWood, texMat, texEye, texCards].forEach(t => gl.deleteTexture(t));
    gl.deleteProgram(prog3d);
    gl.deleteProgram(progBeam);
  }

  window.addEventListener("resize", resize);

  return {
    isWebGL: true,
    start,
    stop,
    resize,
    syncState,
    setSelectedCards,
    setLiarHover,
    toggleStare,
    toggleLookDown,
    isLookingDown,
    resetLook,
    triggerSpeak,
    triggerPenaltyImpact,
    dispose
  };
}
