import * as THREE from 'three';
import { Figure } from './figure.js';
import { makeGear } from './gear.js';
import { GROUPS, EXERCISES, MUSCLE_NAMES, byId, listFor, inKind, GOALS, goalItems } from './exercises.js';

const $ = (s) => document.querySelector(s);
const D = Math.PI / 180;
const params = new URLSearchParams(location.search);
const SHEET = params.get('sheet');
const G = Object.fromEntries(GROUPS.map((g) => [g.id, g]));
const GOAL = Object.fromEntries(GOALS.map((g) => [g.id, g]));
let homeTab = 'muscles';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const app = $('#app'), panel = $('#panel'), canvas = $('#gl'), stage = $('.stage');
const controls = $('#controls');

// ------------------------------------------------------------ scene
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!SHEET });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3f4a, 1.15));
const key = new THREE.DirectionalLight(0xfff4e6, 2.4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -2.6; key.shadow.camera.right = 2.6;
key.shadow.camera.top = 2.8; key.shadow.camera.bottom = -2.2;
key.shadow.camera.near = 0.5; key.shadow.camera.far = 14;
key.shadow.bias = -0.0015; key.shadow.normalBias = 0.02;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xa9c4ff, 1.0);
scene.add(rim, rim.target);

{
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(78,86,98,0.95)');
  g.addColorStop(0.55, 'rgba(48,53,61,0.6)');
  g.addColorStop(1, 'rgba(30,33,38,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.002;
  scene.add(disc);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.ShadowMaterial({ opacity: 0.42 }));
  sh.rotation.x = -Math.PI / 2;
  sh.receiveShadow = true;
  scene.add(sh);
}

let sex = params.get('sex') || 'm';
try { sex = params.get('sex') || localStorage.getItem('mm-sex') || 'm'; } catch (e) { /* private mode */ }
if (sex !== 'f') sex = 'm';
const figs = { m: new Figure('m'), f: new Figure('f') };
scene.add(figs.m.group, figs.f.group);
let fig = figs[sex];
figs[sex === 'm' ? 'f' : 'm'].group.visible = false;
let lastHL = [[], []];
function hl(primary, secondary) { lastHL = [primary, secondary]; fig.highlight(primary, secondary); }
const KINDS = [['w', 'Weights'], ['c', 'Calisthenics'], ['s', 'Stretches']];
const KIND_NOUN = { w: 'weight exercises', c: 'calisthenics exercises', s: 'stretches' };
let kind = 'w';
try { kind = localStorage.getItem('mm-kind') || 'w'; } catch (e) { /* private mode */ }
if (params.get('kind')) kind = params.get('kind');
if (!KIND_NOUN[kind]) kind = 'w';
const list = (gid, region) => listFor(gid, region, sex, kind);
const gearGroup = new THREE.Group();
scene.add(gearGroup);
let gear = [];

const IDLE = { h: { s: [0.19, -0.5, 0.04], e: [0.3, -0.3, -1] }, f: { w: [0.13, 0.07, 0] } };

// ------------------------------------------------------------ camera
const cam = { az: 0.45, el: 0.12, dist: 6, t: new THREE.Vector3(0, 0.9, 0), zoom: 1 };
const goal = { az: 0.45, el: 0.12, t: new THREE.Vector3(0, 0.9, 0), radius: 1 };

function fitDist() {
  const v = camera.fov * D / 2, h = Math.atan(Math.tan(v) * camera.aspect);
  return goal.radius / Math.sin(Math.min(v, h));
}
function placeCamera() {
  const d = cam.dist * cam.zoom, ce = Math.cos(cam.el);
  camera.position.set(cam.t.x + d * Math.sin(cam.az) * ce, cam.t.y + d * Math.sin(cam.el), cam.t.z + d * Math.cos(cam.az) * ce);
  camera.lookAt(cam.t);
  const ka = cam.az + 0.7;
  key.position.set(cam.t.x + 4 * Math.sin(ka), 5.5, cam.t.z + 4 * Math.cos(ka));
  key.target.position.copy(cam.t);
  rim.position.set(cam.t.x - 4 * Math.sin(cam.az + 0.4), 3, cam.t.z - 4 * Math.cos(cam.az + 0.4));
  rim.target.position.copy(cam.t);
}
function snapCamera() {
  cam.az = goal.az; cam.el = goal.el; cam.t.copy(goal.t); cam.dist = fitDist(); cam.zoom = 1;
  placeCamera();
}
// Bring az to within half a turn of the goal so the camera takes the short way round.
function unwrap() {
  while (cam.az - goal.az > Math.PI) cam.az -= 2 * Math.PI;
  while (goal.az - cam.az > Math.PI) cam.az += 2 * Math.PI;
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  // Resizing clears the canvas, so repaint straight away instead of waiting a frame.
  if (cam.dist) { placeCamera(); renderer.render(scene, camera); }
}
if (!SHEET) new ResizeObserver(resize).observe(stage);

// ------------------------------------------------------------ exercise playback
const state = { ex: null, time: 0, playing: true, speed: 1 };
const ease = (x) => x * x * (3 - 2 * x);
function phase(ex, time) {
  if (ex.loop) return (time / (ex.dur || 2.4)) % 1;
  const [a, h1, b, h2] = ex.tempo || (ex.kind === 's' ? [1.6, 3, 1.4, 0.6] : [1.15, 0.25, 1.4, 0.3]);
  let x = time % (a + h1 + b + h2);
  if (x < a) return ease(x / a);
  x -= a; if (x < h1) return 1;
  x -= h1; if (x < b) return 1 - ease(x / b);
  return 0;
}
function applyPose(ex, t) {
  fig.setPose(ex ? ex.pose(t) : IDLE);
  for (const g of gear) if (g.update) g.update(fig, t);
}
function setGear(ex) {
  gearGroup.clear();
  gear = [];
  if (!ex) return;
  for (const [type, opt] of ex.gear || []) {
    const g = makeGear(type, opt);
    gear.push(g);
    gearGroup.add(g.obj);
  }
}
const _box = new THREE.Box3(), _b2 = new THREE.Box3(), _sph = new THREE.Sphere();
function frame(ex) {
  _box.makeEmpty();
  for (const t of ex ? [0, 0.25, 0.5, 0.75, 1] : [0]) {
    applyPose(ex, t);
    gearGroup.updateMatrixWorld(true);
    _box.union(_b2.setFromObject(fig.group));
  }
  // Equipment may widen the view a little, but tall machines must not shrink the figure.
  if (gear.length) {
    const lim = _box.clone().expandByScalar(0.4);
    _b2.setFromObject(gearGroup);
    if (!_b2.isEmpty()) _box.union(_b2.intersect(lim));
  }
  _box.min.y = Math.max(_box.min.y, 0);
  _box.getBoundingSphere(_sph);
  goal.t.copy(_sph.center);
  goal.t.y -= _sph.radius * 0.07; // leave room for the controls along the bottom
  goal.radius = _sph.radius * 1.06;
}
function setExercise(ex) {
  state.ex = ex; state.time = 0; state.playing = true;
  setGear(ex);
  frame(ex);
}

// ------------------------------------------------------------ input
const pointers = new Map();
let drag = null, pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: 0 };
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 1 && drag) {
    drag.moved += Math.abs(dx) + Math.abs(dy);
    goal.az -= dx * 0.011; cam.az -= dx * 0.011;
    goal.el = cam.el = Math.min(1.25, Math.max(-0.08, cam.el + dy * 0.007));
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) cam.zoom = Math.min(1.7, Math.max(0.55, cam.zoom * pinch / d));
    pinch = d;
  }
});
const up = (e) => {
  pointers.delete(e.pointerId);
  if (drag && pointers.size === 0) {
    if (drag.moved < 8 && e.type === 'pointerup') tap(e);
    drag = null;
  }
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.zoom = Math.min(1.7, Math.max(0.55, cam.zoom * (1 + e.deltaY * 0.001)));
}, { passive: false });

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), _wp = new THREE.Vector3();
let keepView = false, lastGroup = null;
// Find the muscle under a tap. A tap that lands just beside a small muscle still counts.
function muscleAt(e) {
  const r = canvas.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  ndc.set((px / r.width) * 2 - 1, -(py / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(fig.group, true)[0];
  if (hit && hit.object.userData.id) return hit.object.userData.id;
  const limit = hit ? hit.distance + 0.14 : Infinity;
  let best = null, bd = 26;
  for (const m of fig.pick) {
    m.getWorldPosition(_wp);
    if (_wp.distanceTo(camera.position) > limit) continue;
    _wp.project(camera);
    const d = Math.hypot((_wp.x * 0.5 + 0.5) * r.width - px, (-_wp.y * 0.5 + 0.5) * r.height - py);
    if (d < bd) { bd = d; best = m.userData.id; }
  }
  return best;
}
function tap(e) {
  const id = muscleAt(e);
  if (!id) return;
  const g = id.split('.')[0];
  const [, scr, curG, curR] = location.hash.split('/');
  let to = '#/m/' + g;
  if (scr === 'm' && curG === g) {
    // Already on this group: a tap now picks the specific muscle (tap it again to show all).
    const r = id.split('.')[1];
    if (!r) return;
    if (r !== curR) to += '/' + r;
    hl([r !== curR ? id : g], []);
  } else hl([g], []);
  keepView = true;
  setTimeout(() => { location.hash = to; }, 140);
}

function setSex(next) {
  if (next === sex) return;
  fig.group.visible = false;
  sex = next;
  fig = figs[sex];
  fig.group.visible = true;
  try { localStorage.setItem('mm-sex', sex); } catch (e) { /* private mode */ }
  const az = goal.az, el = goal.el;
  keepView = true;
  route();
  goal.az = az; goal.el = el;
}

// ------------------------------------------------------------ screens
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const LEVEL = ['', 'Beginner', 'Intermediate', 'Advanced'];

function head(title, eyebrow, back) {
  $('#title').textContent = title;
  $('#eyebrow').textContent = eyebrow || '';
  $('#back').setAttribute('href', back || '#/');
  document.title = title === 'Muscle Map' ? title : title + ' · Muscle Map';
  const b = $('#sex');
  b.querySelector('span').textContent = sex === 'f' ? 'Woman' : 'Man';
  b.setAttribute('aria-label', 'Figure: ' + (sex === 'f' ? 'woman' : 'man') + '. Tap to switch.');
}
$('#sex').addEventListener('click', () => setSex(sex === 'f' ? 'm' : 'f'));
const kindSel = $('#kind');
kindSel.innerHTML = KINDS.map(([id, nm]) => `<option value="${id}">${nm}</option>`).join('');
kindSel.value = kind;
function setKind(next, quiet) {
  kind = next;
  kindSel.value = kind;
  try { localStorage.setItem('mm-kind', kind); } catch (e) { /* private mode */ }
  if (quiet) return;
  // On an exercise that is not part of the new type, fall back to that muscle's list.
  const h = location.hash.split('/');
  if (h[1] === 'x' && byId[h[2]] && !inKind(byId[h[2]], kind)) {
    location.hash = '#/m/' + (G[h[3]] ? h[3] : byId[h[2]].t[0].split('.')[0]);
    return;
  }
  keepView = true;
  route();
}
kindSel.addEventListener('change', () => setKind(kindSel.value));

function showHome() {
  app.dataset.screen = 'home';
  lastGroup = null;
  head('Muscle Map', '', '#/');
  setExercise(null);
  hl([], []);
  if (!keepView) { goal.az = 0.35; goal.el = 0.1; unwrap(); }
  keepView = false;
  controls.innerHTML = '<div class="seg" role="group" aria-label="View"><button data-v="0" aria-pressed="true">Front</button><button data-v="180" aria-pressed="false">Back</button></div>';
  controls.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    goal.az = +b.dataset.v * D + (b.dataset.v === '0' ? 0.35 : -0.35); unwrap();
    controls.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', o === b));
  }));
  app.dataset.tab = homeTab;
  const tabs = '<nav class="chips tabs" aria-label="Browse by">' + [['muscles', 'Muscles'], ['goals', 'Goals']].map(([id, nm]) =>
    `<button class="chip" data-tab="${id}" aria-current="${id === homeTab}">${nm}</button>`).join('') + '</nav>';
  panel.innerHTML = tabs + (homeTab === 'goals'
    ? '<p class="label">Pick what you are training for</p><ul class="list">' +
      GOALS.map((g) => `<li><a class="row" href="#/g/${g.id}"><div><b>${esc(g.name)}</b><span>${esc(g.blurb)} · ${goalItems(g, sex).length} moves</span></div>${ICON.chev}</a></li>`).join('') + '</ul>'
    : '<p class="label">Tap a muscle on the figure or pick a group</p><div class="grid">' +
      GROUPS.map((g) => { const n = list(g.id).length; return `<a class="tile${n ? '' : ' empty'}" href="#/m/${g.id}">${esc(g.name)}<small>${n}</small></a>`; }).join('') + '</div>');
  panel.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { homeTab = b.dataset.tab; keepView = true; showHome(); }));
  panel.scrollTop = 0;
}

function showGoal(id) {
  const g = GOAL[id];
  app.dataset.screen = 'muscle';
  app.dataset.tab = 'goals';
  homeTab = 'goals';
  lastGroup = null;
  head(g.name, 'Training goal', '#/');
  setExercise(null);
  hl(g.muscles, []);
  if (!keepView) { goal.az = g.view * D; goal.el = 0.1; unwrap(); cam.zoom = 1; }
  keepView = false;
  controls.innerHTML = '';
  const row = (e) => `<li><a class="row" href="#/x/${e.id}/goal/${id}"><div><b>${esc(e.name)}</b><span>${e.kind === 's' ? 'Stretch · hold ' + esc(e.rx) : esc(e.rx) + ' · ' + esc(e.eq)}</span></div>${ICON.chev}</a></li>`;
  panel.innerHTML = `<p class="count">${esc(g.blurb)}. Tap a muscle on the figure to browse it on its own.</p>` +
    g.parts.map(([title, ids]) => { const items = ids.map((x) => byId[x]).filter((e) => !e.only || e.only === sex); return items.length ? `<p class="label part">${esc(title)}</p><ul class="list">${items.map(row).join('')}</ul>` : ''; }).join('');
  panel.scrollTop = 0;
}

function showMuscle(gid, region) {
  const g = G[gid];
  if (region && !g.regions.some((r) => r[0] === region)) region = undefined;
  app.dataset.screen = 'muscle';
  app.dataset.tab = 'muscles';
  homeTab = 'muscles';
  head(g.name, '', '#/');
  setExercise(null);
  hl([region ? gid + '.' + region : gid], []);
  if (!keepView && lastGroup !== gid) { goal.az = g.view * D + (g.view === 180 ? -0.3 : 0.3); goal.el = 0.1; unwrap(); }
  keepView = false;
  // Zoom in on the group, leaving its neighbours in view so they can still be tapped.
  const full = goal.radius;
  _box.makeEmpty();
  fig.group.updateMatrixWorld(true);
  for (const m of fig.pick) if (m.userData.id.split('.')[0] === gid) _box.union(_b2.setFromObject(m));
  _box.getBoundingSphere(_sph);
  goal.t.copy(_sph.center);
  goal.radius = Math.min(full, Math.max(0.3, _sph.radius * 1.5));
  if (lastGroup !== gid) cam.zoom = 1;
  lastGroup = gid;
  controls.innerHTML = '';
  const items = list(gid, region);
  const chips = g.regions.length
    ? '<nav class="chips" aria-label="Area">' + [['', 'All'], ...g.regions].map(([id, nm]) =>
      `<a class="chip" href="#/m/${gid}${id ? '/' + id : ''}" aria-current="${(id || undefined) === region}">${esc(nm)}</a>`).join('') + '</nav>'
    : '';
  panel.innerHTML = chips +
    (items.length
      ? `<p class="count">${items.length} ${kind === 's' ? 'stretch' + (items.length === 1 ? '' : 'es') : 'exercise' + (items.length === 1 ? '' : 's')}</p><ul class="list">`
      : `<p class="count">No ${KIND_NOUN[kind]} for this ${region ? 'area' : 'muscle'} yet. Try another type from the menu at the top.</p><ul class="list">`) +
    items.map((e) => `<li><a class="row" href="#/x/${e.id}/${gid}${region ? '/' + region : ''}"><div><b>${esc(e.name)}</b><span>${e.kind === 's' ? 'Hold ' + esc(e.rx) : esc(e.eq) + ' · ' + LEVEL[e.lvl]}</span></div>${ICON.chev}</a></li>`).join('') +
    '</ul>';
  panel.scrollTop = 0;
  const cur = panel.querySelector('.chip[aria-current="true"]'), nav = panel.querySelector('.chips');
  if (cur && nav) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
}

function showExercise(id, gid, region) {
  const ex = byId[id];
  const tg = gid === 'goal' ? GOAL[region] : null; // opened from a training goal
  const g = G[gid] || G[ex.t[0].split('.')[0]];
  if (ex.only && ex.only !== sex) { location.replace(tg ? '#/g/' + tg.id : '#/m/' + g.id); return; }
  if (!tg && !inKind(ex, kind)) setKind(ex.kind || 'w', true);
  if (tg || (region && !g.regions.some((r) => r[0] === region))) region = undefined;
  const ctx = tg ? 'goal/' + tg.id : `${g.id}${region ? '/' + region : ''}`;
  app.dataset.screen = 'exercise';
  app.dataset.tab = tg ? 'goals' : 'muscles';
  lastGroup = null;
  const rname = tg ? tg.name : region ? g.name + ' · ' + g.regions.find((r) => r[0] === region)[1] : g.name;
  head(ex.name, rname, tg ? '#/g/' + tg.id : '#/m/' + ctx);
  setExercise(ex);
  hl(ex.t, ex.a || []);
  if (!keepView) { goal.az = (ex.cam ? ex.cam[0] : 35) * D; goal.el = (ex.cam ? ex.cam[1] : 8) * D; unwrap(); cam.zoom = 1; }
  keepView = false;

  controls.innerHTML = `<div class="cgroup"><button class="pill" id="pp" aria-label="Pause">${ICON.pause}</button><button class="pill" id="spd" aria-label="Playback speed">1×</button></div><button class="pill" id="rv">Reset view</button>`;
  $('#pp').addEventListener('click', () => {
    state.playing = !state.playing;
    $('#pp').innerHTML = state.playing ? ICON.pause : ICON.play;
    $('#pp').setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
  });
  state.speed = 1;
  $('#spd').addEventListener('click', () => {
    state.speed = state.speed === 1 ? 0.5 : state.speed === 0.5 ? 0.25 : 1;
    $('#spd').textContent = state.speed === 1 ? '1×' : state.speed === 0.5 ? '½×' : '¼×';
  });
  $('#rv').addEventListener('click', () => { goal.az = (ex.cam ? ex.cam[0] : 35) * D; goal.el = (ex.cam ? ex.cam[1] : 8) * D; unwrap(); cam.zoom = 1; });

  const all = tg ? goalItems(tg, sex) : list(g.id, region), i = all.indexOf(ex);
  const prev = all[i - 1], next = all[i + 1];
  const tag = (m, sec) => `<span class="tag${sec ? ' sec' : ''}"><i></i>${esc(MUSCLE_NAMES[m] || m)}</span>`;
  panel.innerHTML =
    `<div class="tags">${ex.t.map((m) => tag(m)).join('')}${(ex.a || []).map((m) => tag(m, true)).join('')}</div>` +
    `<div class="facts"><div class="fact"><span>${ex.kind === 's' ? 'Hold' : 'Sets × reps'}</span><b>${esc(ex.rx)}</b></div><div class="fact"><span>Equipment</span><b>${esc(ex.eq)}</b></div></div>` +
    `<p class="label">How to do it</p><ol class="steps">${ex.steps.map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol>` +
    `<div class="tip"><b>Tip</b>${esc(ex.tip)}</div>` +
    `<nav class="pn"><a class="prev" ${prev ? `href="#/x/${prev.id}/${ctx}"` : 'aria-disabled="true"'}><span>Previous</span><b>${prev ? esc(prev.name) : ''}</b></a>` +
    `<a class="next" ${next ? `href="#/x/${next.id}/${ctx}"` : 'aria-disabled="true"'}><span>Next</span><b>${next ? esc(next.name) : ''}</b></a></nav>`;
  panel.scrollTop = 0;
}

function route() {
  const h = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (h[0] === 'm' && G[h[1]]) showMuscle(h[1], h[2]);
  else if (h[0] === 'g' && GOAL[h[1]]) showGoal(h[1]);
  else if (h[0] === 'x' && byId[h[1]]) showExercise(h[1], h[2], h[3]);
  else showHome();
}

// ------------------------------------------------------------ loop
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.ex) {
    if (state.playing) state.time += dt * state.speed;
    applyPose(state.ex, phase(state.ex, state.time));
  }
  const k = 1 - Math.exp(-dt * 7);
  if (!drag) { cam.az += (goal.az - cam.az) * k; cam.el += (goal.el - cam.el) * k; }
  cam.t.lerp(goal.t, k);
  cam.dist += (fitDist() - cam.dist) * k;
  placeCamera();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ------------------------------------------------------------ contact sheet (development aid)
function sheet(which) {
  document.body.classList.add('sheet');
  const S = 300;
  renderer.setPixelRatio(1);
  renderer.setSize(S, S, false);
  camera.aspect = 1; camera.updateProjectionMatrix();
  const grid = document.createElement('div');
  grid.className = 'sheetgrid';
  document.body.appendChild(grid);
  const shot = (label) => {
    renderer.render(scene, camera);
    const f = document.createElement('figure');
    f.innerHTML = `<img src="${canvas.toDataURL('image/jpeg', 0.8)}"><figcaption>${esc(label)}</figcaption>`;
    grid.appendChild(f);
  };
  if (which === 'body') {
    setExercise(null);
    const sets = [[], ['chest.inner'], ['back'], ['shoulders'], ['core'], ['biceps', 'triceps', 'forearms'], ['glutes', 'hamstrings', 'calves'], ['quads']];
    for (const set of sets) for (const az of [20, 160, 90]) {
      hl(set, []);
      goal.az = az * D; goal.el = 0.1; snapCamera(); shot(set.join(',') + ' ' + az);
    }
    return;
  }
  const from = +(params.get('from') || 0), n = +(params.get('n') || 99);
  const shots = (G[which] ? listFor(which) : EXERCISES).filter((e) => !params.get('kind') || (e.kind || 'w') === params.get('kind')).slice(from, from + n);
  const alt = params.get('alt');
  for (const ex of shots) {
    setExercise(ex);
    hl(ex.t, ex.a || []);
    goal.az = (alt ? +alt : ex.cam ? ex.cam[0] : 35) * D; goal.el = (ex.cam ? ex.cam[1] : 8) * D;
    for (const t of ex.loop ? [0, 0.25, 0.6] : [0, 0.5, 1]) {
      applyPose(ex, t); snapCamera(); shot(`${ex.id} ${t}`);
    }
  }
  document.title = 'sheet-ready';
}

if (SHEET) {
  sheet(SHEET);
} else {
  resize();
  route();
  snapCamera();
  window.addEventListener('hashchange', route);
  requestAnimationFrame(tick);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
