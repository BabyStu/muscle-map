// Gym equipment. Each factory returns { obj, update?(fig, t) }.
import * as THREE from 'three';

const D = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const M = {
  steel: std(0xc2c8cf, 0.9, 0.3),
  iron: std(0x2a2e34, 0.5, 0.5),
  frame: std(0x59616c, 0.6, 0.45),
  pad: std(0x3f4a5a, 0, 0.85),
  mat: std(0x2c3a46, 0, 0.95),
  cable: std(0x15171a, 0.2, 0.6),
  wall: std(0x333a44, 0, 0.95),
};
const X = V(1, 0, 0), Y = V(0, 1, 0);

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M[m]);
  b.position.set(x, y, z);
  b.castShadow = true; b.receiveShadow = true;
  return b;
}
// Cylinder along local X.
function cylX(r, len, m, seg = 20) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), M[m]);
  c.rotation.z = Math.PI / 2;
  c.castShadow = true;
  return c;
}
function aim(obj, axis, from = X) {
  obj.quaternion.setFromUnitVectors(from, axis.clone().normalize());
}
function stretch(mesh, a, b) {
  const d = V().subVectors(b, a), L = d.length() || 1e-4;
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.set(1, L, 1);
  mesh.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / L));
}
const chestAxis = (fig, v) => v.clone().applyQuaternion(fig.cq);

function dumbbell(scale = 1) {
  const g = new THREE.Group();
  g.add(cylX(0.014, 0.2, 'steel', 12));
  for (const s of [1, -1]) {
    const h = cylX(0.056, 0.055, 'iron', 6);
    h.position.x = s * 0.092;
    g.add(h);
  }
  g.scale.setScalar(scale);
  return g;
}

const F = {
  bench({ a = 0, z = 0, flip = false, seat = 0.42, back = 0.92, w = 0.3 } = {}) {
    const g = new THREE.Group();
    g.position.z = z;
    if (flip) g.rotation.y = Math.PI;
    const tilt = new THREE.Group();
    tilt.position.y = 0.45;
    g.add(tilt);
    const bk = new THREE.Group();
    tilt.add(bk);
    if (a < 0) tilt.rotation.x = a * D; else bk.rotation.x = a * D;
    bk.add(box(w, 0.07, back, 'pad', 0, -0.035, -back / 2 - 0.005));
    tilt.add(box(w, 0.07, seat, 'pad', 0, -0.035, seat / 2 + 0.005));
    const reach = back * 0.62;
    const rz = -reach * Math.cos(a * D), ry = 0.45 + reach * Math.sin(a * D) - 0.07;
    g.add(box(0.06, 0.05, seat * 0.75 - rz, 'frame', 0, 0.025, (seat * 0.75 + rz) / 2));
    g.add(box(0.06, 0.4, 0.06, 'frame', 0, 0.2, seat * 0.72));
    g.add(box(0.06, Math.max(0.1, ry), 0.06, 'frame', 0, Math.max(0.1, ry) / 2, rz));
    g.add(box(0.44, 0.04, 0.06, 'frame', 0, 0.02, seat * 0.72));
    g.add(box(0.44, 0.04, 0.06, 'frame', 0, 0.02, rz));
    return { obj: g };
  },
  benchX({ z = 0, x = 0, len = 1.15, d = 0.3, h = 0.45 } = {}) {
    const g = new THREE.Group();
    g.add(box(len, 0.07, d, 'pad', x, h - 0.035, z));
    for (const s of [1, -1]) g.add(box(0.05, h - 0.07, d * 0.8, 'frame', x + s * len * 0.38, (h - 0.07) / 2, z));
    return { obj: g };
  },
  box({ s, p, m = 'pad', rx = 0 }) {
    const b = box(s[0], s[1], s[2], m, p[0], p[1], p[2]);
    b.rotation.x = rx * D;
    return { obj: b };
  },
  mat({ z = 0, len = 2 } = {}) {
    return { obj: box(0.78, 0.014, len, 'mat', 0, 0.007, z) };
  },
  rack({ y = 2.3 } = {}) {
    const g = new THREE.Group();
    for (const s of [1, -1]) {
      g.add(box(0.07, y + 0.08, 0.07, 'frame', s * 0.8, (y + 0.08) / 2, 0));
      g.add(box(0.07, 0.05, 0.9, 'frame', s * 0.8, 0.025, 0));
    }
    const bar = cylX(0.017, 1.6, 'steel');
    bar.position.y = y;
    g.add(bar);
    return { obj: g };
  },
  dipbars() {
    const g = new THREE.Group();
    for (const s of [1, -1]) {
      const rail = cylX(0.021, 0.78, 'steel');
      rail.rotation.set(Math.PI / 2, 0, 0);
      rail.position.set(s * 0.29, 1.1, -0.12);
      g.add(rail);
      g.add(box(0.05, 1.1, 0.05, 'frame', s * 0.29, 0.55, -0.48));
      g.add(box(0.05, 0.04, 0.7, 'frame', s * 0.29, 0.02, -0.25));
    }
    g.add(box(0.63, 0.05, 0.05, 'frame', 0, 0.4, -0.48));
    return { obj: g };
  },
  post({ x = 0, z = 0, h = 2.2 } = {}) {
    const g = new THREE.Group();
    g.add(box(0.09, h, 0.09, 'frame', x, h / 2, z));
    g.add(box(0.5, 0.04, 0.5, 'frame', x, 0.02, z));
    return { obj: g };
  },
  // a: anchor(s). to: 'LR' (one cable per hand), 'L', 'R' or 'mid' (single cable to between the hands).
  cable({ a, to = 'LR' }) {
    const g = new THREE.Group();
    const anchors = (Array.isArray(a[0]) ? a : [a]).map((p) => V(...p));
    const ends = to === 'LR' ? ['L', 'R'] : [to];
    const lines = ends.map(() => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8), M.cable);
      g.add(c);
      return c;
    });
    for (const p of anchors) {
      const pul = cylX(0.045, 0.03, 'iron', 16);
      pul.position.copy(p);
      g.add(pul);
    }
    const handles = to === 'mid' ? [] : ends.map(() => { const h = cylX(0.012, 0.12, 'steel', 10); g.add(h); return h; });
    return {
      obj: g,
      update(fig) {
        ends.forEach((e, i) => {
          const from = anchors[Math.min(i, anchors.length - 1)];
          const end = e === 'mid' ? V().addVectors(fig.j.L.grip, fig.j.R.grip).multiplyScalar(0.5) : fig.j[e].grip;
          stretch(lines[i], from, end);
          if (handles[i]) {
            handles[i].position.copy(end);
            const d = V().subVectors(end, from).normalize();
            const ax = V().crossVectors(d, fig.j[e].fdir);
            aim(handles[i], ax.lengthSq() > 0.01 ? ax : chestAxis(fig, Y), Y);
          }
        });
      },
    };
  },
  db({ grip = 'pron', only, scale = 1 } = {}) {
    const g = new THREE.Group();
    const sides = only ? [only] : ['L', 'R'];
    const ds = sides.map(() => { const d = dumbbell(scale); g.add(d); return d; });
    return {
      obj: g,
      update(fig) {
        const cx = chestAxis(fig, X), cy = chestAxis(fig, Y);
        sides.forEach((k, i) => {
          const f = fig.j[k].hdir;
          let ax;
          if (grip === 'neutral') {
            ax = V().crossVectors(f, cx);
            if (ax.lengthSq() < 0.09) ax = cy.clone().addScaledVector(f, -cy.dot(f));
          } else {
            ax = cx.clone().addScaledVector(f, -cx.dot(f));
            if (ax.lengthSq() < 0.09) ax = V().crossVectors(f, cy);
          }
          ds[i].position.copy(fig.j[k].grip);
          aim(ds[i], ax);
        });
      },
    };
  },
  // One dumbbell held in both hands. mode 'fore': along the forearms, 'up': along the torso.
  db1({ mode = 'fore', scale = 1.25, drop = 0 } = {}) {
    const d = dumbbell(scale);
    return {
      obj: d,
      update(fig) {
        const ax = mode === 'up' ? chestAxis(fig, Y) : V().addVectors(fig.j.L.fdir, fig.j.R.fdir).normalize();
        d.position.addVectors(fig.j.L.grip, fig.j.R.grip).multiplyScalar(0.5).addScaledVector(ax, -drop);
        aim(d, ax);
      },
    };
  },
  barbell({ len = 1.9, pr = 0.21, n = 2 } = {}) {
    const g = new THREE.Group();
    g.add(cylX(0.014, len, 'steel', 14));
    if (pr) {
      for (const s of [1, -1]) {
        for (let i = 0; i < n; i++) {
          const p = cylX(pr - i * 0.035, 0.036, 'iron', 36);
          p.position.x = s * (len / 2 - 0.2 + i * 0.042);
          g.add(p);
        }
        const c = cylX(0.03, 0.05, 'steel', 14);
        c.position.x = s * (len / 2 - 0.2 + n * 0.042 + 0.01);
        g.add(c);
      }
    }
    return {
      obj: g,
      update(fig) {
        const L = fig.j.L.grip, R = fig.j.R.grip;
        g.position.addVectors(L, R).multiplyScalar(0.5);
        const ax = V().subVectors(L, R);
        aim(g, ax.lengthSq() > 1e-5 ? ax : chestAxis(fig, X));
      },
    };
  },
  plate({ r = 0.17 } = {}) {
    const g = new THREE.Group();
    g.add(cylX(r, 0.03, 'iron', 40));
    g.add(cylX(r * 0.3, 0.036, 'steel', 24));
    return {
      obj: g,
      update(fig) {
        const L = fig.j.L.grip, R = fig.j.R.grip;
        g.position.addVectors(L, R).multiplyScalar(0.5);
        const ax = V().subVectors(L, R);
        aim(g, ax.lengthSq() > 1e-5 ? ax : chestAxis(fig, X));
      },
    };
  },
  roller({ side = 1 } = {}) {
    const g = new THREE.Group();
    const r = cylX(0.05, 0.46, 'pad', 20);
    g.add(r);
    return {
      obj: g,
      update(fig) {
        const L = fig.j.L, R = fig.j.R;
        r.position.addVectors(L.ank, R.ank).multiplyScalar(0.5)
          .addScaledVector(V().addVectors(L.sfront, R.sfront).normalize(), side * 0.085)
          .addScaledVector(V().addVectors(L.sdir, R.sdir).normalize(), -0.06);
      },
    };
  },
  rope() {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI;
      pts.push(V(-Math.cos(a) * 0.4, -Math.sin(a) * 1.02, 0));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.006, 6), M.cable);
    return {
      obj: m,
      update(fig, t) {
        m.position.addVectors(fig.j.L.grip, fig.j.R.grip).multiplyScalar(0.5);
        m.rotation.x = (t - 0.25) * Math.PI * 2;
      },
    };
  },
};

export function makeGear(type, opt) {
  return F[type](opt || {});
}
