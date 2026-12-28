// Procedural 3D figure: torso by forward kinematics, limbs by two-bone IK.
// Facing +Z, Y up, figure's left is +X. Units are metres.
import * as THREE from 'three';

const D = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const DIM = { thigh: 0.44, shin: 0.44, upper: 0.29, fore: 0.27, hipX: 0.095, shX: 0.2, shY: 0.2 };

const COL = {
  skin: 0xd3cdc4,
  muscle: 0xc1b9af,
  primary: 0xff3a2a,
  sibling: 0xd9907f,
  secondary: 0xf0a63c,
};

const SPHERE = new THREE.SphereGeometry(1, 28, 18);

function capsule(len, r0, r1) {
  const pts = [], n = 10;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.sin(a) * r1, -len - Math.cos(a) * r1));
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0));
  }
  return new THREE.LatheGeometry(pts, 24);
}

const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4();
// Orient obj so local +Y = y and local +Z is as close to zHint as possible.
function setBasis(obj, pos, y, zHint) {
  _y.copy(y).normalize();
  _z.copy(zHint).addScaledVector(_y, -zHint.dot(_y));
  if (_z.lengthSq() < 1e-6) {
    _z.set(1, 0, 0).addScaledVector(_y, -_y.x);
    if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1);
  }
  _z.normalize();
  _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z);
  obj.quaternion.setFromRotationMatrix(_m);
  obj.position.copy(pos);
}

// Two-bone IK. Writes joint (elbow/knee) and end (wrist/ankle); returns bend direction.
function ik(S, T, l1, l2, pole, J, E) {
  const d = T.clone().sub(S);
  const L = d.length();
  const Lc = Math.min(Math.max(L, Math.abs(l1 - l2) + 0.02), (l1 + l2) * 0.999);
  const dir = L > 1e-6 ? d.multiplyScalar(1 / L) : V(0, -1, 0);
  const cosA = (l1 * l1 + Lc * Lc - l2 * l2) / (2 * l1 * Lc);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const perp = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (perp.lengthSq() < 1e-6) {
    perp.set(0, 0, 1).addScaledVector(dir, -dir.z);
    if (perp.lengthSq() < 1e-6) perp.set(0, 1, 0);
  }
  perp.normalize();
  J.copy(S).addScaledVector(dir, l1 * cosA).addScaledVector(perp, l1 * sinA);
  E.copy(S).addScaledVector(dir, Lc);
  return perp;
}

const orth = (v, axis) => {
  const o = v.clone().addScaledVector(axis, -v.dot(axis));
  return o.lengthSq() < 1e-8 ? o : o.normalize();
};

const DEF_H = { s: [0.05, -0.555, 0.03] };
const DEF_F = { w: [0.12, 0.07, 0] };
const DEF_E = [0.35, -0.8, -0.5];
const DEF_N = [0.08, 0.35, 1];

// ---------- sculpted shapes
// A body part is a stack of cross-sections [y, half-width, half-depth, z-offset],
// lowest first. The surface between them is a smooth curve through all of them.
function secAt(S, y) {
  const n = S.length;
  if (y <= S[0][0]) return S[0];
  if (y >= S[n - 1][0]) return S[n - 1];
  let i = 0;
  while (y > S[i + 1][0]) i++;
  const p0 = S[Math.max(0, i - 1)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(n - 1, i + 2)];
  const u = (y - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u;
  const out = [y, 0, 0, 0];
  for (let k = 1; k < 4; k++) {
    const m1 = (p2[k] - p0[k]) * 0.5, m2 = (p3[k] - p1[k]) * 0.5;
    out[k] = (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2;
  }
  return out;
}
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
function surf(S, y, deg, sq = 2) {
  const c = secAt(S, y), a = deg * D, e = 2 / sq;
  return V(c[1] * spow(Math.cos(a), e), y, c[3] + c[2] * spow(Math.sin(a), e));
}
function loft(S, sq = 2, seg = 28) {
  const rings = [];
  const cap = (c, dir) => {
    const h = Math.min(c[1], c[2]) * 0.85, out = [];
    for (const k of [0.3, 0.58, 0.8, 0.94, 1]) out.push([c[0] + dir * k * h, Math.max(0.02, Math.sqrt(1 - k * k)), c]);
    return out;
  };
  for (const r of cap(S[0], -1).reverse()) rings.push(r);
  const y0 = S[0][0], y1 = S[S.length - 1][0], steps = Math.max(4, Math.round((y1 - y0) / 0.012));
  for (let i = 0; i <= steps; i++) { const y = y0 + ((y1 - y0) * i) / steps; rings.push([y, 1, secAt(S, y)]); }
  for (const r of cap(S[S.length - 1], 1)) rings.push(r);
  const pos = [], idx = [], e = 2 / sq;
  for (const [y, f, c] of rings) {
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(c[1] * f * spow(Math.cos(a), e), y, c[3] + c[2] * f * spow(Math.sin(a), e));
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b2 = i * seg + ((j + 1) % seg), c = a + seg, d = b2 + seg;
      idx.push(a, c, b2, b2, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const scaleS = (S, fx, fz = fx) => S.map(([y, rx, rz, cz]) => [y, rx * fx, rz * fz, cz * fz]);

const MAN = {
  shX: 0.2, hipX: 0.095, hair: 'short',
  chest: [[-0.07, 0.132, 0.094, 0], [0, 0.15, 0.104, 0], [0.08, 0.172, 0.116, 0.004], [0.15, 0.186, 0.118, 0.002], [0.2, 0.18, 0.1, -0.004], [0.245, 0.125, 0.078, -0.008], [0.285, 0.062, 0.058, -0.008]],
  spine: [[-0.05, 0.146, 0.1, 0], [0.03, 0.136, 0.095, 0], [0.11, 0.13, 0.092, 0], [0.19, 0.142, 0.098, 0], [0.25, 0.15, 0.104, 0]],
  pelvis: [[-0.1, 0.09, 0.075, -0.005], [-0.04, 0.155, 0.104, -0.004], [0.04, 0.165, 0.108, 0], [0.11, 0.148, 0.1, 0]],
  upper: [[-0.29, 0.037, 0.038, 0], [-0.24, 0.04, 0.043, 0], [-0.15, 0.047, 0.054, 0], [-0.07, 0.05, 0.054, 0], [0, 0.048, 0.05, 0]],
  fore: [[-0.27, 0.027, 0.021, 0], [-0.21, 0.031, 0.027, 0], [-0.13, 0.04, 0.037, 0], [-0.06, 0.045, 0.043, 0], [0, 0.04, 0.04, 0]],
  thigh: [[-0.44, 0.055, 0.057, 0], [-0.36, 0.062, 0.066, 0], [-0.22, 0.082, 0.088, 0], [-0.09, 0.092, 0.096, -0.004], [0, 0.086, 0.09, -0.004]],
  shin: [[-0.44, 0.032, 0.035, 0], [-0.34, 0.036, 0.04, 0], [-0.2, 0.05, 0.056, -0.008], [-0.1, 0.057, 0.063, -0.01], [0, 0.055, 0.058, 0]],
  neck: [0.056, 0.064], head: 1.05, delt: 1, arm: 1, leg: 1, hand: 1, foot: 1, pecT: 0.026, gluteT: 0.04,
};
const WOMAN = {
  ...MAN,
  shX: 0.178, hipX: 0.102, hair: 'tail',
  chest: scaleS(MAN.chest, 0.84, 0.86),
  spine: [[-0.05, 0.142, 0.094, 0], [0.03, 0.126, 0.086, 0], [0.11, 0.106, 0.078, 0], [0.19, 0.118, 0.084, 0], [0.25, 0.126, 0.09, 0]],
  pelvis: [[-0.1, 0.09, 0.075, -0.005], [-0.04, 0.164, 0.106, -0.006], [0.04, 0.172, 0.108, -0.002], [0.11, 0.138, 0.094, 0]],
  upper: scaleS(MAN.upper, 0.8), fore: scaleS(MAN.fore, 0.82),
  thigh: [[-0.44, 0.051, 0.053, 0], [-0.36, 0.058, 0.062, 0], [-0.22, 0.08, 0.086, 0], [-0.09, 0.094, 0.097, -0.004], [0, 0.088, 0.09, -0.004]],
  shin: scaleS(MAN.shin, 0.9),
  neck: [0.044, 0.05], head: 1, delt: 0.84, arm: 0.8, leg: 0.95, hand: 0.88, foot: 0.9, pecT: 0.04, gluteT: 0.046,
};
const SQ = 2.3; // torso cross-sections are slightly squared off

export class Figure {
  constructor(sex = 'm') {
    const B = (this.body = sex === 'f' ? WOMAN : MAN);
    this.dim = { ...DIM, shX: B.shX, hipX: B.hipX };
    this.group = new THREE.Group();
    this.mats = {};
    this.pick = [];
    this.skin = new THREE.MeshStandardMaterial({ color: COL.skin, roughness: 0.58 });
    this.dark = new THREE.MeshStandardMaterial({ color: 0x3d3531, roughness: 0.8 });

    this.root = new THREE.Group();
    this.spine = new THREE.Group();
    this.chest = new THREE.Group();
    this.head = new THREE.Group();
    this.group.add(this.root);
    this.root.add(this.spine); this.spine.position.set(0, 0.06, 0);
    this.spine.add(this.chest); this.chest.position.set(0, 0.2, 0);
    this.chest.add(this.head); this.head.position.set(0, 0.27, 0);

    this.j = { L: {}, R: {} };
    for (const k of ['L', 'R']) {
      for (const n of ['sh', 'el', 'wr', 'grip', 'fdir', 'hdir', 'hip', 'knee', 'ank', 'sdir', 'sfront']) this.j[k][n] = V();
    }
    this.cq = new THREE.Quaternion();
    this.rq = new THREE.Quaternion();
    this._buildTorso();
    this.limb = { L: this._buildLimbs(1), R: this._buildLimbs(-1) };
    this.setPose({});
  }

  _mat(id) {
    if (!id) return this.skin;
    if (!this.mats[id]) {
      this.mats[id] = new THREE.MeshStandardMaterial({ color: COL.muscle, roughness: 0.5, emissive: 0x000000 });
    }
    return this.mats[id];
  }

  _ell(parent, id, p, r, rz = 0, mat) {
    const m = new THREE.Mesh(SPHERE, mat || this._mat(id));
    m.position.set(p[0], p[1], p[2]);
    m.scale.set(r[0], r[1], r[2]);
    m.rotation.z = rz;
    m.castShadow = true;
    if (id) { m.userData.id = id; this.pick.push(m); }
    parent.add(m);
    return m;
  }

  _loft(parent, S, sq = 2) {
    const m = new THREE.Mesh(loft(S, sq), this.skin);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  // A muscle laid on the surface of a sculpted part: y along the part, deg around it
  // (0 = figure's left, 90 = front, 270 = back), w/h/t = half width, height, thickness.
  _on(parent, S, id, s, y, deg, w, h, t, roll = 0, sq = 2, sink = 0.5) {
    const a = (s > 0 ? deg : 180 - deg), c = secAt(S, y), ar = a * D;
    const n = V(Math.cos(ar) / c[1], 0, Math.sin(ar) / c[2]).normalize();
    const p = surf(S, y, a, sq).addScaledVector(n, -t * sink);
    const m = this._ell(parent, id, [p.x, p.y, p.z], [w, h, t]);
    const up = V(0, 1, 0);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, n), up, n));
    m.rotateZ(roll * s);
    return m;
  }

  _buildTorso() {
    const { root, spine, chest, head, body: B } = this;
    this._loft(root, B.pelvis, SQ);
    this._loft(spine, B.spine, SQ);
    this._loft(chest, B.chest, SQ);
    const neck = new THREE.Mesh(capsule(0.11, B.neck[0], B.neck[1]), this.skin);
    neck.castShadow = true;
    neck.position.set(0, 0.34, -0.006);
    chest.add(neck);

    // head
    const hs = B.head;
    const face = new THREE.Group();
    face.scale.setScalar(hs);
    head.add(face);
    this._loft(face, [[0.03, 0.042, 0.05, 0.032], [0.065, 0.068, 0.08, 0.018], [0.11, 0.083, 0.096, 0.008], [0.17, 0.087, 0.1, 0.004]]);

    const C = B.chest, S = B.spine, P = B.pelvis, k = B.arm > 0.9 ? 1 : 0.86;
    for (const s of [1, -1]) {
      this._on(chest, C, 'chest.upper', s, 0.17, 60, 0.084 * k, 0.036, B.pecT * 0.8, -0.17, SQ);
      this._on(chest, C, 'chest.mid', s, 0.128, 58, 0.086 * k, 0.042, B.pecT, 0, SQ);
      this._on(chest, C, 'chest.lower', s, 0.09, 60, 0.078 * k, 0.034, B.pecT * 0.9, 0.12, SQ);
      this._on(chest, C, 'chest.inner', s, 0.128, 81, 0.026 * k, 0.07, B.pecT * 0.8, 0, SQ);

      this._on(chest, C, 'core.upper', s, -0.02, 75, 0.033 * k, 0.027, 0.016, 0, SQ);
      this._on(spine, S, 'core.upper', s, 0.125, 75, 0.033 * k, 0.027, 0.016, 0, SQ);
      this._on(spine, S, 'core.lower', s, 0.065, 75, 0.033 * k, 0.027, 0.016, 0, SQ);
      this._on(spine, S, 'core.lower', s, 0.004, 76, 0.031 * k, 0.03, 0.016, 0, SQ);
      this._on(spine, S, 'core.obliques', s, 0.075, 30, 0.046 * k, 0.1, 0.028, 0, SQ, 0.62);

      this._on(spine, S, 'back.lower', s, 0.07, 288, 0.034, 0.112, 0.02, 0, SQ);
      this._on(chest, C, 'back.lats', s, 0.045, 322, 0.07 * k, 0.14, 0.026, -0.2, SQ);
      this._on(chest, C, 'back.upper', s, 0.118, 296, 0.06 * k, 0.06, 0.02, 0, SQ);
      this._ell(chest, 'back.traps', [s * 0.074 * k, 0.24, -0.022], [0.076 * k, 0.03, 0.046], -s * 0.38);

      this._on(root, P, 'glutes', s, -0.02, 302, 0.084, 0.094, B.gluteT, 0, SQ, 0.5);
    }
    this._on(chest, C, 'back.traps', 1, 0.2, 270, 0.056 * k, 0.086, 0.02, 0, SQ);
  }

  _buildLimbs(s) {
    const g = this.group, o = {}, B = this.body;
    const grp = () => { const x = new THREE.Group(); g.add(x); return x; };
    const a = B.arm, l = B.leg;

    o.delt = grp();
    const dk = B.delt;
    this._ell(o.delt, 'shoulders.front', [s * 0.012 * dk, -0.012, 0.03 * dk], [0.048 * dk, 0.06 * dk, 0.044 * dk]);
    this._ell(o.delt, 'shoulders.side', [s * 0.038 * dk, -0.008, 0], [0.045 * dk, 0.062 * dk, 0.05 * dk]);
    this._ell(o.delt, 'shoulders.rear', [s * 0.012 * dk, -0.012, -0.03 * dk], [0.048 * dk, 0.06 * dk, 0.044 * dk]);

    o.upper = grp();
    this._loft(o.upper, B.upper);
    this._on(o.upper, B.upper, 'biceps', s, -0.13, 90, 0.036 * a, 0.088, 0.024 * a);
    this._on(o.upper, B.upper, 'triceps', s, -0.105, 315, 0.03 * a, 0.085, 0.022 * a);
    this._on(o.upper, B.upper, 'triceps', s, -0.125, 235, 0.032 * a, 0.1, 0.022 * a);

    o.fore = grp();
    this._loft(o.fore, B.fore);
    this._on(o.fore, B.fore, 'forearms', s, -0.085, 110, 0.03 * a, 0.08, 0.016 * a);
    this._on(o.fore, B.fore, 'forearms', s, -0.075, 15, 0.026 * a, 0.085, 0.016 * a);
    this._on(o.fore, B.fore, 'forearms', s, -0.09, 285, 0.03 * a, 0.08, 0.016 * a);

    o.hand = grp();
    const h = B.hand;
    this._ell(o.hand, null, [0, -0.038, 0], [0.034 * h, 0.044 * h, 0.014 * h]);
    this._ell(o.hand, null, [0, -0.094 * h, 0.006], [0.03 * h, 0.036 * h, 0.011 * h]).rotation.x = -0.25;
    this._ell(o.hand, null, [s * 0.037 * h, -0.05 * h, 0.012], [0.011 * h, 0.03 * h, 0.011 * h], s * 0.45);

    o.thigh = grp();
    this._loft(o.thigh, B.thigh);
    this._on(o.thigh, B.thigh, 'quads', s, -0.2, 92, 0.05 * l, 0.17, 0.024, 0, 2, 0.6);
    this._on(o.thigh, B.thigh, 'quads', s, -0.21, 30, 0.05 * l, 0.16, 0.024, 0, 2, 0.62);
    this._on(o.thigh, B.thigh, 'quads', s, -0.31, 148, 0.042 * l, 0.1, 0.024, 0, 2, 0.6);
    this._on(o.thigh, B.thigh, 'hamstrings', s, -0.22, 305, 0.05 * l, 0.165, 0.026, 0, 2, 0.6);
    this._on(o.thigh, B.thigh, 'hamstrings', s, -0.22, 238, 0.05 * l, 0.165, 0.026, 0, 2, 0.6);

    o.shin = grp();
    this._loft(o.shin, B.shin);
    this._on(o.shin, B.shin, 'calves', s, -0.12, 305, 0.032 * l, 0.092, 0.022);
    this._on(o.shin, B.shin, 'calves', s, -0.135, 238, 0.034 * l, 0.105, 0.024);

    o.foot = grp();
    const f = B.foot;
    this._ell(o.foot, null, [0, -0.038, -0.018], [0.04 * f, 0.033, 0.052 * f]);
    this._ell(o.foot, null, [0, -0.046, 0.072 * f], [0.046 * f, 0.026, 0.104 * f]);
    this._ell(o.foot, null, [0, -0.03, 0.04 * f], [0.04 * f, 0.034, 0.07 * f]);
    return o;
  }

  // primary / secondary are arrays of ids ('chest' matches every 'chest.*').
  highlight(primary = [], secondary = []) {
    const hit = (id, list) => list.some((p) => id === p || id.startsWith(p + '.') || p.startsWith(id + '.'));
    const groups = primary.map((p) => p.split('.')[0]);
    for (const [id, m] of Object.entries(this.mats)) {
      let c = COL.muscle, e = 0;
      if (hit(id, primary)) { c = COL.primary; e = 0.22; }
      else if (groups.includes(id.split('.')[0])) { c = COL.sibling; e = 0.05; }
      else if (hit(id, secondary)) { c = COL.secondary; e = 0.08; }
      m.color.setHex(c);
      m.emissive.setHex(c).multiplyScalar(e);
    }
  }

  setPose(p) {
    const rot = (o, a) => (a ? o.rotation.set(a[0] * D, (a[1] || 0) * D, (a[2] || 0) * D) : o.rotation.set(0, 0, 0));
    const pp = p.p || [0, 0.945, 0];
    this.root.position.set(pp[0], pp[1], pp[2]);
    rot(this.root, p.r); rot(this.spine, p.sp); rot(this.chest, p.ch); rot(this.head, p.hd);
    this.group.updateMatrixWorld(true);
    const cq = this.chest.getWorldQuaternion(this.cq);
    const rq = this.root.getWorldQuaternion(this.rq);

    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R', j = this.j[k], lb = this.limb[k];

      // ---- arm
      const own = p['h' + k];
      const a = own || p.h || DEF_H;
      const sx = DIM.shX - this.dim.shX; // keeps hands where the exercise put them on either build
      j.sh.set(s * this.dim.shX, DIM.shY + (p.sh || 0), 0).applyMatrix4(this.chest.matrixWorld);
      let tgt;
      if (a.s) tgt = V(s * (a.s[0] + sx), a.s[1], a.s[2]).applyQuaternion(cq).add(j.sh);
      else if (a.d) tgt = V(s * (a.d[0] + sx), a.d[1], a.d[2]).add(j.sh);
      else tgt = own ? V(a.w[0], a.w[1], a.w[2]) : V(s * a.w[0], a.w[1], a.w[2]);
      const e = a.e || DEF_E;
      const perp = ik(j.sh, tgt, DIM.upper, DIM.fore, V(s * e[0], e[1], e[2]).applyQuaternion(cq), j.el, j.wr);
      const front = perp.clone().negate();
      setBasis(lb.upper, j.sh, V().subVectors(j.sh, j.el), front);
      setBasis(lb.fore, j.el, V().subVectors(j.el, j.wr), front);
      j.fdir.subVectors(j.wr, j.el).normalize();
      const ffront = orth(front, j.fdir);
      // side-specific arms give world vectors as they are; a shared arm mirrors x for the right side
      const mx = own ? 1 : s;
      if (a.hw) j.hdir.set(mx * a.hw[0], a.hw[1], a.hw[2]).normalize();
      else if (a.hc) j.hdir.set(s * a.hc[0], a.hc[1], a.hc[2]).applyQuaternion(cq).normalize();
      else if (a.wr) j.hdir.copy(j.fdir).multiplyScalar(Math.cos(a.wr * D)).addScaledVector(ffront, Math.sin(a.wr * D)).normalize();
      else j.hdir.copy(j.fdir);
      // A hand resting on a surface keeps its palm on it instead of turning with the elbow.
      // pn (world) says which way the palm faces. A hand on the floor lies flat, palm down,
      // and that eases in as the hand comes down so nothing snaps.
      let palm = ffront;
      if (a.pn) palm = V(mx * a.pn[0], a.pn[1], a.pn[2]);
      else if (a.w && tgt.y < 0.16) {
        const x = Math.min(1, (0.16 - tgt.y) / 0.1), w = x * x * (3 - 2 * x);
        const flat = V(j.hdir.x, 0, j.hdir.z);
        if (flat.lengthSq() < 1e-4) flat.set(0, 0, 1);
        j.hdir.lerp(flat.normalize(), w).normalize();
        palm = ffront.clone().lerp(V(0, -1, 0), w);
      }
      setBasis(lb.hand, j.wr, j.hdir.clone().negate(), palm);
      j.grip.copy(j.wr).addScaledVector(j.hdir, 0.05);
      lb.delt.position.copy(j.sh).addScaledVector(V().subVectors(j.el, j.sh).normalize(), 0.012);
      lb.delt.quaternion.copy(cq);

      // ---- leg
      const ownF = p['f' + k];
      const f = ownF || p.f || DEF_F;
      j.hip.set(s * this.dim.hipX, 0, 0).applyMatrix4(this.root.matrixWorld);
      let ft;
      if (f.k) ft = V(s * (f.k[0] + DIM.hipX - this.dim.hipX), f.k[1], f.k[2]).applyQuaternion(rq).add(j.hip);
      else ft = ownF ? V(f.w[0], f.w[1], f.w[2]) : V(s * f.w[0], f.w[1], f.w[2]);
      const n = f.n || DEF_N;
      const kperp = ik(j.hip, ft, DIM.thigh, DIM.shin, V(s * n[0], n[1], n[2]).applyQuaternion(rq), j.knee, j.ank);
      setBasis(lb.thigh, j.hip, V().subVectors(j.hip, j.knee), kperp);
      setBasis(lb.shin, j.knee, V().subVectors(j.knee, j.ank), kperp);
      j.sdir.subVectors(j.ank, j.knee).normalize();
      j.sfront.copy(orth(kperp, j.sdir));
      if (f.w && f.flat !== false) {
        const pt = (f.pitch || 0) * D;
        setBasis(lb.foot, j.ank, V(0, Math.cos(pt), Math.sin(pt)), V(0, -Math.sin(pt), Math.cos(pt)));
      } else {
        const pt = (f.point === undefined ? 20 : f.point) * D;
        const fwd = j.sfront.clone().multiplyScalar(Math.cos(pt)).addScaledVector(j.sdir, Math.sin(pt));
        const up = j.sdir.clone().multiplyScalar(-Math.cos(pt)).addScaledVector(j.sfront, Math.sin(pt));
        setBasis(lb.foot, j.ank, up, fwd);
      }
    }
    this.group.updateMatrixWorld(true);
  }
}
