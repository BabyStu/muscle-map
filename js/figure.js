// Procedural 3D figure: torso by forward kinematics, limbs by two-bone IK.
// Facing +Z, Y up, figure's left is +X. Units are metres.
import * as THREE from 'three';

const D = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const DIM = { thigh: 0.44, shin: 0.44, upper: 0.29, fore: 0.27, hipX: 0.095, shX: 0.2, shY: 0.2 };

const COL = {
  skin: 0xd3cdc4,
  muscle: 0xb7afa5,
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

export class Figure {
  constructor() {
    this.group = new THREE.Group();
    this.mats = {};
    this.pick = [];
    this.skin = new THREE.MeshStandardMaterial({ color: COL.skin, roughness: 0.6 });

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

  _ell(parent, id, p, r, rz = 0) {
    const m = new THREE.Mesh(SPHERE, this._mat(id));
    m.position.set(p[0], p[1], p[2]);
    m.scale.set(r[0], r[1], r[2]);
    m.rotation.z = rz;
    m.castShadow = true;
    if (id) { m.userData.id = id; this.pick.push(m); }
    parent.add(m);
    return m;
  }

  _cap(parent, len, r0, r1) {
    const m = new THREE.Mesh(capsule(len, r0, r1), this.skin);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  _buildTorso() {
    const { root, spine, chest, head } = this;
    this._ell(root, null, [0, 0.03, 0], [0.168, 0.115, 0.108]);
    this._ell(spine, null, [0, 0.1, 0], [0.14, 0.15, 0.095]);
    this._ell(chest, null, [0, 0.09, 0], [0.18, 0.165, 0.115]);
    this._ell(chest, null, [0, 0.19, -0.005], [0.2, 0.07, 0.095]);
    const neck = this._cap(chest, 0.1, 0.05, 0.055);
    neck.position.set(0, 0.335, -0.005);
    this._ell(head, null, [0, 0.12, 0.012], [0.09, 0.115, 0.1]);
    this._ell(head, null, [0, 0.06, 0.03], [0.062, 0.06, 0.07]);

    for (const s of [1, -1]) {
      this._ell(chest, 'chest.upper', [s * 0.092, 0.168, 0.07], [0.09, 0.04, 0.045], -s * 0.17);
      this._ell(chest, 'chest.mid', [s * 0.095, 0.125, 0.082], [0.088, 0.042, 0.046]);
      this._ell(chest, 'chest.lower', [s * 0.092, 0.085, 0.082], [0.082, 0.036, 0.04], s * 0.12);
      this._ell(chest, 'chest.inner', [s * 0.03, 0.125, 0.092], [0.028, 0.075, 0.034]);

      this._ell(chest, 'core.upper', [s * 0.038, -0.02, 0.076], [0.034, 0.028, 0.022]);
      this._ell(spine, 'core.upper', [s * 0.038, 0.125, 0.083], [0.034, 0.028, 0.022]);
      this._ell(spine, 'core.lower', [s * 0.038, 0.065, 0.086], [0.034, 0.028, 0.022]);
      this._ell(spine, 'core.lower', [s * 0.036, 0.004, 0.078], [0.034, 0.03, 0.022]);
      this._ell(spine, 'core.obliques', [s * 0.108, 0.075, 0.018], [0.036, 0.1, 0.07]);

      this._ell(spine, 'back.lower', [s * 0.042, 0.07, -0.075], [0.036, 0.115, 0.03]);
      this._ell(chest, 'back.lats', [s * 0.14, 0.05, -0.06], [0.062, 0.14, 0.058], -s * 0.2);
      this._ell(chest, 'back.upper', [s * 0.078, 0.115, -0.094], [0.062, 0.062, 0.03]);
      this._ell(chest, 'back.traps', [s * 0.078, 0.236, -0.02], [0.078, 0.035, 0.05], -s * 0.35);

      this._ell(root, 'glutes', [s * 0.078, -0.012, -0.052], [0.088, 0.095, 0.07]);
    }
    this._ell(chest, 'back.traps', [0, 0.205, -0.088], [0.058, 0.085, 0.03]);
  }

  _buildLimbs(s) {
    const g = this.group, o = {};
    const grp = () => { const x = new THREE.Group(); g.add(x); return x; };

    o.delt = grp();
    this._ell(o.delt, 'shoulders.front', [s * 0.012, -0.012, 0.03], [0.048, 0.06, 0.044]);
    this._ell(o.delt, 'shoulders.side', [s * 0.038, -0.008, 0], [0.045, 0.062, 0.05]);
    this._ell(o.delt, 'shoulders.rear', [s * 0.012, -0.012, -0.03], [0.048, 0.06, 0.044]);

    o.upper = grp();
    this._cap(o.upper, DIM.upper, 0.054, 0.045);
    this._ell(o.upper, 'biceps', [0, -0.125, 0.024], [0.043, 0.095, 0.042]);
    this._ell(o.upper, 'triceps', [0, -0.12, -0.025], [0.046, 0.105, 0.043]);

    o.fore = grp();
    this._cap(o.fore, DIM.fore, 0.042, 0.03);
    this._ell(o.fore, 'forearms', [0, -0.08, 0.004], [0.046, 0.09, 0.044]);

    o.hand = grp();
    this._ell(o.hand, null, [0, -0.05, 0], [0.036, 0.055, 0.021]);

    o.thigh = grp();
    this._cap(o.thigh, DIM.thigh, 0.09, 0.062);
    this._ell(o.thigh, 'quads', [0, -0.2, 0.034], [0.08, 0.19, 0.066]);
    this._ell(o.thigh, 'hamstrings', [0, -0.21, -0.036], [0.076, 0.18, 0.06]);

    o.shin = grp();
    this._cap(o.shin, DIM.shin, 0.06, 0.038);
    this._ell(o.shin, 'calves', [0, -0.14, -0.028], [0.055, 0.12, 0.05]);

    o.foot = grp();
    this._ell(o.foot, null, [0, -0.034, 0.055], [0.046, 0.036, 0.125]);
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
      j.sh.set(s * DIM.shX, DIM.shY + (p.sh || 0), 0).applyMatrix4(this.chest.matrixWorld);
      let tgt;
      if (a.s) tgt = V(s * a.s[0], a.s[1], a.s[2]).applyQuaternion(cq).add(j.sh);
      else if (a.d) tgt = V(s * a.d[0], a.d[1], a.d[2]).add(j.sh);
      else tgt = own ? V(a.w[0], a.w[1], a.w[2]) : V(s * a.w[0], a.w[1], a.w[2]);
      const e = a.e || DEF_E;
      const perp = ik(j.sh, tgt, DIM.upper, DIM.fore, V(s * e[0], e[1], e[2]).applyQuaternion(cq), j.el, j.wr);
      const front = perp.clone().negate();
      setBasis(lb.upper, j.sh, V().subVectors(j.sh, j.el), front);
      setBasis(lb.fore, j.el, V().subVectors(j.el, j.wr), front);
      j.fdir.subVectors(j.wr, j.el).normalize();
      const ffront = orth(front, j.fdir);
      if (a.hc) j.hdir.set(s * a.hc[0], a.hc[1], a.hc[2]).applyQuaternion(cq).normalize();
      else if (a.wr) j.hdir.copy(j.fdir).multiplyScalar(Math.cos(a.wr * D)).addScaledVector(ffront, Math.sin(a.wr * D)).normalize();
      else j.hdir.copy(j.fdir);
      setBasis(lb.hand, j.wr, j.hdir.clone().negate(), ffront);
      j.grip.copy(j.wr).addScaledVector(j.hdir, 0.05);
      lb.delt.position.copy(j.sh).addScaledVector(V().subVectors(j.el, j.sh).normalize(), 0.012);
      lb.delt.quaternion.copy(cq);

      // ---- leg
      const ownF = p['f' + k];
      const f = ownF || p.f || DEF_F;
      j.hip.set(s * DIM.hipX, 0, 0).applyMatrix4(this.root.matrixWorld);
      let ft;
      if (f.k) ft = V(s * f.k[0], f.k[1], f.k[2]).applyQuaternion(rq).add(j.hip);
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
