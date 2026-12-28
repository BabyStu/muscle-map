// Exercise library. Each pose(t) returns a figure pose; t runs 0 -> 1 -> 0 per rep
// (or 0 -> 1 on repeat when loop is set).
const D = Math.PI / 180;
const sin = Math.sin, cos = Math.cos, PI = Math.PI;

export const GROUPS = [
  { id: 'chest', name: 'Chest', view: 0, regions: [['upper', 'Upper'], ['mid', 'Middle'], ['lower', 'Lower'], ['inner', 'Inner']] },
  { id: 'back', name: 'Back', view: 180, regions: [['lats', 'Lats'], ['upper', 'Upper back'], ['traps', 'Traps'], ['lower', 'Lower back']] },
  { id: 'shoulders', name: 'Shoulders', view: 25, regions: [['front', 'Front'], ['side', 'Side'], ['rear', 'Rear']] },
  { id: 'biceps', name: 'Biceps', view: 20, regions: [] },
  { id: 'triceps', name: 'Triceps', view: 160, regions: [] },
  { id: 'forearms', name: 'Forearms', view: 20, regions: [] },
  { id: 'core', name: 'Abs', view: 0, regions: [['upper', 'Upper'], ['lower', 'Lower'], ['obliques', 'Obliques']] },
  { id: 'glutes', name: 'Glutes', view: 180, regions: [] },
  { id: 'quads', name: 'Quads', view: 0, regions: [] },
  { id: 'hamstrings', name: 'Hamstrings', view: 180, regions: [] },
  { id: 'calves', name: 'Calves', view: 180, regions: [] },
];

export const MUSCLE_NAMES = {
  'chest.upper': 'Upper chest', 'chest.mid': 'Mid chest', 'chest.lower': 'Lower chest', 'chest.inner': 'Inner chest',
  'back.lats': 'Lats', 'back.upper': 'Upper back', 'back.traps': 'Traps', 'back.lower': 'Lower back',
  'shoulders.front': 'Front delts', 'shoulders.side': 'Side delts', 'shoulders.rear': 'Rear delts',
  biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  'core.upper': 'Upper abs', 'core.lower': 'Lower abs', 'core.obliques': 'Obliques', core: 'Abs',
  glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', calves: 'Calves',
};

// ---------- helpers
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
function arc(a, b, t) {
  const la = Math.hypot(...a), lb = Math.hypot(...b);
  const ua = a.map((v) => v / la), ub = b.map((v) => v / lb);
  const th = Math.acos(Math.min(1, Math.max(-1, ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2])));
  if (th < 1e-3) return mix(a, b, t);
  const s = sin(th), wa = sin((1 - t) * th) / s, wb = sin(t * th) / s, l = la + (lb - la) * t;
  return ua.map((v, i) => (v * wa + ub[i] * wb) * l);
}
// Arm by angles: upper arm swung a° forward from hanging, elbow flexed f°. Shoulder space.
const fk = (a, f, x = 0.02) => [x, -(0.29 * cos(a * D) + 0.27 * cos((a + f) * D)) * 0.995, (0.29 * sin(a * D) + 0.27 * sin((a + f) * D)) * 0.995];
// Move through a list of points, one arc per leg.
const path = (pts, t) => { const n = pts.length - 1, x = Math.min(n - 1e-6, Math.max(0, t) * n), i = Math.floor(x); return arc(pts[i], pts[i + 1], x - i); };
const bump = (x) => { x = ((x % 1) + 1) % 1; return x < 0.5 ? sin(PI * x * 2) ** 2 : 0; };
const wave = (u) => 0.5 - 0.5 * cos(2 * PI * u);

// ---------- postures
const stand = (o = {}) => ({ p: [0, 0.945, 0], f: { w: [0.12, 0.07, 0] }, ...o });
const lie = (a, o = {}) => ({ p: [0, 0.56, 0.08], r: [a - 90, 0, 0], f: { w: [0.24, 0.07, 0.6] }, ...o });
const floorLie = (o = {}) => ({ p: [0, 0.115, 0], r: [-90, 0, 0], f: { w: [0.14, 0.07, 0.5] }, ...o });
const sit = (o = {}) => ({ p: [0, 0.555, 0.11], r: [-6, 0, 0], f: { w: [0.17, 0.07, 0.52] }, ...o });
function plank(shY, ankZ = -0.92, ankY = 0.17) {
  const len = 0.875 + 0.46, a = Math.asin((shY - ankY) / len);
  return { p: [0, ankY + 0.875 * sin(a), ankZ + 0.875 * cos(a)], r: [90 - a / D, 0, 0], f: { k: [0, -0.875, 0] }, shZ: ankZ + len * cos(a) };
}
function pushup(t, { x = 0.27, hy = 0.03, top = 0.575, bot = 0.2, e = [0.7, -1, -0.3], hx = {} } = {}) {
  const P = plank(mix(top, bot, t));
  return { ...P, h: { w: [x, hy, plank(top).shZ + 0.01], hc: [0, 1, 0], e, ...hx }, hd: [-18, 0, 0] };
}
const HANG = { w: [0.33, 2.25, 0], e: [1, -1, -0.2], hw: [0, 1, 0], pn: [0, 0, 1] };
const BENT = { p: [0, 0.86, -0.15], r: [62, 0, 0], f: { w: [0.13, 0.07, 0] }, hd: [-30, 0, 0] };
const EARS = { s: [-0.06, 0.2, 0.02], e: [1, 0.2, 0.3] };

// ---------- gear shorthands
const BENCH = (a = 0, o = {}) => ['bench', { a, ...o }];
const DB = (o = {}) => ['db', o];
const BAR = ['barbell', {}];
const EZ = ['barbell', { len: 1.25, pr: 0.12, n: 1 }];
const HANDLE = (len = 0.55) => ['barbell', { len, pr: 0 }];
const MAT = (z = 0, len = 2) => ['mat', { z, len }];
const POSTS = (y) => [['post', { x: 1.1, z: -0.2 }], ['post', { x: -1.1, z: -0.2 }], ['cable', { a: [[1.05, y, -0.2], [-1.05, y, -0.2]] }]];

export const EXERCISES = [];
function ex(id, name, o) { EXERCISES.push({ id, name, ...o }); }

// =============================================================== CHEST
ex('bench-press', 'Barbell Bench Press', {
  t: ['chest.mid'], a: ['chest.inner', 'triceps', 'shoulders.front'], eq: 'Barbell, flat bench', lvl: 2, rx: '4 × 6–10', cam: [62, 14],
  gear: [BENCH(0), BAR],
  pose: (t) => lie(0, { h: { s: mix([0.1, -0.06, 0.1], [0.1, 0, 0.545], t), e: [0.9, -0.5, -0.3] } }),
  steps: ['Lie back with eyes under the bar and feet flat on the floor.', 'Grip just wider than shoulders and pull your shoulder blades together.', 'Lower the bar to mid chest with elbows about 45° from your sides.', 'Press straight up until your arms are extended.'],
  tip: 'Keep your shoulder blades pinned to the bench for the whole set.',
});
ex('incline-db-press', 'Incline Dumbbell Press', {
  t: ['chest.upper'], a: ['shoulders.front', 'triceps'], eq: 'Dumbbells, incline bench', lvl: 1, rx: '3 × 8–12', cam: [58, 12],
  gear: [BENCH(35), DB()],
  pose: (t) => lie(35, { h: { s: mix([0.17, -0.04, 0.06], [0.04, 0, 0.55], t), e: [1, -0.5, -0.3] } }),
  steps: ['Set the bench to about 30–40° and sit back with a dumbbell on each thigh.', 'Bring the dumbbells to chest height, palms facing forward.', 'Press up and slightly in until the arms are straight.', 'Lower slowly until your elbows are just below the bench line.'],
  tip: 'A steeper bench shifts work to the shoulders; stay at 45° or below.',
});
ex('incline-bench-press', 'Incline Barbell Press', {
  t: ['chest.upper'], a: ['shoulders.front', 'triceps'], eq: 'Barbell, incline bench', lvl: 2, rx: '4 × 6–10', cam: [58, 12],
  gear: [BENCH(35), BAR],
  pose: (t) => lie(35, { h: { s: mix([0.1, -0.03, 0.1], [0.1, 0.02, 0.545], t), e: [0.9, -0.5, -0.3] } }),
  steps: ['Lie back on a 30–40° bench and grip the bar just wider than shoulders.', 'Unrack and hold the bar over your upper chest.', 'Lower to just below the collarbone.', 'Press back up without letting the elbows flare fully out.'],
  tip: 'The bar touches higher on the chest than in a flat bench press.',
});
ex('decline-db-press', 'Decline Dumbbell Press', {
  t: ['chest.lower'], a: ['triceps', 'shoulders.front'], eq: 'Dumbbells, decline bench', lvl: 2, rx: '3 × 8–12', cam: [62, 14],
  gear: [BENCH(-15), DB()],
  pose: (t) => lie(-15, { p: [0, 0.57, 0.08], h: { s: mix([0.17, -0.05, 0.06], [0.04, -0.02, 0.55], t), e: [1, -0.5, -0.3] } }),
  steps: ['Lie back on a slight decline with your legs secured.', 'Hold the dumbbells at the sides of your lower chest.', 'Press up until the arms are straight over your lower chest.', 'Lower under control to a deep stretch.'],
  tip: 'A 15–20° decline is enough. More only makes it awkward.',
});
ex('db-fly', 'Dumbbell Fly', {
  t: ['chest.mid', 'chest.inner'], a: ['shoulders.front'], eq: 'Dumbbells, flat bench', lvl: 1, rx: '3 × 10–15', cam: [35, 28],
  gear: [BENCH(0), DB({ grip: 'neutral' })],
  pose: (t) => lie(0, { h: { s: arc([0.5, -0.02, 0.07], [0.03, 0, 0.54], t), e: [0.3, -0.4, -1] } }),
  steps: ['Lie back holding the dumbbells over your chest, palms facing each other.', 'With a soft bend in the elbows, open your arms out wide.', 'Stop when you feel a stretch across the chest.', 'Sweep the arms back together as if hugging a barrel.'],
  tip: 'Keep the same elbow bend all the way. If it changes, it has become a press.',
});
ex('incline-db-fly', 'Incline Dumbbell Fly', {
  t: ['chest.upper'], a: ['chest.inner', 'shoulders.front'], eq: 'Dumbbells, incline bench', lvl: 1, rx: '3 × 10–15', cam: [35, 24],
  gear: [BENCH(35), DB({ grip: 'neutral' })],
  pose: (t) => lie(35, { h: { s: arc([0.5, 0, 0.07], [0.03, 0.02, 0.54], t), e: [0.3, -0.4, -1] } }),
  steps: ['Lie back on a 30° bench with the dumbbells above your upper chest.', 'Open the arms wide with a slight elbow bend.', 'Feel the stretch across the upper chest.', 'Squeeze the dumbbells back together over the collarbone.'],
  tip: 'Go lighter than you think. The stretch does the work.',
});
ex('cable-crossover', 'Cable Crossover (High to Low)', {
  t: ['chest.lower', 'chest.inner'], a: ['shoulders.front'], eq: 'Cable machine', lvl: 1, rx: '3 × 12–15', cam: [28, 10],
  gear: POSTS(2.05),
  pose: (t) => stand({ p: [0, 0.94, -0.03], r: [12, 0, 0], h: { s: arc([0.5, 0.16, -0.03], [-0.15, -0.36, 0.33], t), e: [0.4, -0.2, -1] } }),
  steps: ['Set both pulleys high and take a handle in each hand.', 'Step forward and lean slightly from the hips.', 'Sweep your hands down and together in front of your hips.', 'Squeeze for a second, then let the arms open back up slowly.'],
  tip: 'Cross one hand over the other at the bottom for a stronger inner squeeze.',
});
ex('low-cable-fly', 'Low-to-High Cable Fly', {
  t: ['chest.upper', 'chest.inner'], a: ['shoulders.front'], eq: 'Cable machine', lvl: 1, rx: '3 × 12–15', cam: [28, 10],
  gear: POSTS(0.2),
  pose: (t) => stand({ p: [0, 0.94, -0.03], r: [4, 0, 0], h: { s: arc([0.34, -0.43, -0.02], [-0.15, 0.1, 0.5], t), e: [0.4, -0.6, -1] } }),
  steps: ['Set both pulleys at the lowest position.', 'Stand tall with a handle in each hand, palms forward.', 'Scoop your hands up and together to eye level.', 'Lower slowly back to your sides.'],
  tip: 'Think of lifting with the upper chest, not the front of the shoulders.',
});
ex('cable-mid-fly', 'Cable Middle Fly', {
  t: ['chest.inner', 'chest.mid'], a: ['shoulders.front'], eq: 'Cable machine', lvl: 1, rx: '3 × 12–15', cam: [28, 10],
  gear: POSTS(1.4),
  pose: (t) => stand({ p: [0, 0.94, -0.03], r: [5, 0, 0], h: { s: arc([0.53, 0, -0.04], [-0.16, -0.02, 0.52], t), e: [0.3, -0.5, -1] } }),
  steps: ['Set both pulleys at chest height.', 'Step forward with arms out wide and elbows slightly bent.', 'Bring your hands together straight in front of your chest.', 'Hold the squeeze, then open back up under control.'],
  tip: 'Pause for a full second when your hands meet.',
});
ex('seated-cable-fly', 'Seated Cable Fly', {
  t: ['chest.inner', 'chest.mid'], a: ['shoulders.front'], eq: 'Cable machine, upright bench', lvl: 1, rx: '3 × 12–15', cam: [30, 12],
  gear: [BENCH(80), ['post', { x: 1.1, z: -0.1, h: 1.5 }], ['post', { x: -1.1, z: -0.1, h: 1.5 }], ['cable', { a: [[1.05, 1.1, -0.1], [-1.05, 1.1, -0.1]] }]],
  pose: (t) => sit({ h: { s: arc([0.53, 0, -0.02], [-0.16, -0.02, 0.52], t), e: [0.3, -0.5, -1] } }),
  steps: ['Sit upright with your back against the pad and a handle in each hand.', 'Start with arms wide at chest height.', 'Bring the handles together in front of your chest.', 'Return slowly until you feel the stretch.'],
  tip: 'Sitting removes body sway, so every rep is all chest.',
});
ex('push-up', 'Push-Up', {
  t: ['chest.mid'], a: ['triceps', 'shoulders.front', 'core'], eq: 'Bodyweight', lvl: 1, rx: '3 × 10–20', cam: [70, 14],
  gear: [MAT(-0.2, 2.1)],
  pose: (t) => pushup(t),
  steps: ['Place your hands just wider than shoulders, body in a straight line.', 'Brace your abs and squeeze your glutes.', 'Lower until your chest is just above the floor.', 'Press the floor away to return to the top.'],
  tip: 'Elbows should track about 45° from the body, not straight out.',
});
ex('diamond-push-up', 'Diamond Push-Up', {
  t: ['chest.inner', 'triceps'], a: ['shoulders.front'], eq: 'Bodyweight', lvl: 2, rx: '3 × 8–15', cam: [70, 14],
  gear: [MAT(-0.2, 2.1)],
  pose: (t) => pushup(t, { x: 0.045, bot: 0.22, e: [0.5, -1, -0.5] }),
  steps: ['Put your hands together under your chest so thumbs and index fingers form a diamond.', 'Hold a straight line from head to heels.', 'Lower your chest to your hands with elbows close to your ribs.', 'Press back up and squeeze the chest at the top.'],
  tip: 'Too hard? Drop to your knees and keep the hand position.',
});
ex('deep-db-push-up', 'Dumbbell Deep Push-Up', {
  t: ['chest.inner', 'chest.mid'], a: ['triceps', 'shoulders.front'], eq: 'Two dumbbells', lvl: 2, rx: '3 × 8–15', cam: [70, 14],
  gear: [MAT(-0.2, 2.1), DB({ grip: 'neutral', scale: 1.2 })],
  pose: (t) => pushup(t, { x: 0.25, hy: 0.17, top: 0.685, bot: 0.24, hx: { hw: [0, -1, 0], pn: [-1, 0, 0] } }),
  steps: ['Set two dumbbells on the floor shoulder-width apart and grip the handles.', 'Get into a push-up position with a straight body.', 'Lower your chest below the level of your hands.', 'Press back up and squeeze your chest together.'],
  tip: 'Hex dumbbells are best because they will not roll.',
});
ex('chest-dip', 'Chest Dip', {
  t: ['chest.lower'], a: ['triceps', 'shoulders.front'], eq: 'Dip bars', lvl: 2, rx: '3 × 6–12', cam: [50, 8],
  gear: [['dipbars', {}]],
  pose: (t) => ({ p: mix([0, 1.245, -0.12], [0, 0.955, -0.17], t), r: [mix(15, 26, t), 0, 0], h: { w: [0.29, 1.15, 0], e: [0.2, -0.2, -1], hw: [0, 0, 1], pn: [0, -1, 0] }, f: { k: [0, -0.6, -0.42] }, hd: [-10, 0, 0] }),
  steps: ['Support yourself on the bars with arms straight.', 'Lean your torso forward and tuck your legs behind you.', 'Lower until your shoulders are just below your elbows.', 'Press back up without locking out hard.'],
  tip: 'The forward lean is what makes this a chest exercise instead of triceps.',
});
ex('svend-press', 'Standing Plate Squeeze Press', {
  t: ['chest.inner'], a: ['chest.mid', 'shoulders.front'], eq: 'Weight plate', lvl: 1, rx: '3 × 12–15', cam: [38, 8],
  gear: [['plate', { r: 0.15 }]],
  pose: (t) => stand({ h: { s: mix([-0.165, -0.06, 0.16], [-0.165, -0.02, 0.5], t), e: [1, -0.7, -0.2], hc: [0, 0.2, 1] } }),
  steps: ['Squeeze a plate between your palms at chest height.', 'Press the plate straight out, crushing it the whole way.', 'Hold for a second with your arms extended.', 'Pull it back to your chest without easing off the squeeze.'],
  tip: 'The squeeze is the exercise. A light plate pressed hard beats a heavy one.',
});
ex('incline-svend-press', 'Incline Plate Squeeze Press', {
  t: ['chest.inner', 'chest.upper'], a: ['shoulders.front', 'triceps'], eq: 'Weight plate, incline bench', lvl: 1, rx: '3 × 12–15', cam: [55, 12],
  gear: [BENCH(40), ['plate', { r: 0.17 }]],
  pose: (t) => lie(40, { h: { s: mix([-0.165, -0.05, 0.15], [-0.165, 0.02, 0.5], t), e: [1, -0.6, -0.3], hc: [0, 0.2, 1] } }),
  steps: ['Lie back on an incline bench with a plate squeezed between your palms.', 'Start with the plate just above your upper chest.', 'Press up and away while crushing the plate.', 'Lower slowly back to your chest, still squeezing.'],
  tip: 'Keep your wrists straight and your elbows tucked in.',
});
ex('db-squeeze-press', 'Dumbbell Squeeze Press', {
  t: ['chest.inner'], a: ['chest.mid', 'triceps'], eq: 'Dumbbells, flat bench', lvl: 1, rx: '3 × 10–12', cam: [58, 16],
  gear: [BENCH(0), DB({ grip: 'neutral' })],
  pose: (t) => lie(0, { h: { s: mix([-0.142, -0.06, 0.13], [-0.142, 0, 0.535], t), e: [0.8, -0.8, -0.4] } }),
  steps: ['Lie back and press two dumbbells together over your chest, palms facing in.', 'Push the dumbbells into each other as hard as you can.', 'Lower them to your chest while keeping them in contact.', 'Press back up without letting them separate.'],
  tip: 'If the dumbbells drift apart, the weight is too heavy.',
});
ex('incline-close-db-press', 'Incline Close-Grip Dumbbell Press', {
  t: ['chest.inner', 'chest.upper'], a: ['triceps', 'shoulders.front'], eq: 'Dumbbells, incline bench', lvl: 1, rx: '3 × 10–12', cam: [58, 12],
  gear: [BENCH(35), DB({ grip: 'neutral' })],
  pose: (t) => lie(35, { h: { s: mix([-0.142, -0.04, 0.13], [-0.142, 0.02, 0.535], t), e: [0.8, -0.8, -0.4] } }),
  steps: ['Lie back on an incline holding two dumbbells together, palms in.', 'Start with them touching above your upper chest.', 'Press up while keeping the dumbbells pressed together.', 'Lower slowly to the collarbone line.'],
  tip: 'Keep your elbows tucked so the load stays on the inner and upper chest.',
});

// =============================================================== BACK
ex('pull-up', 'Pull-Up', {
  t: ['back.lats'], a: ['back.upper', 'biceps', 'forearms'], eq: 'Pull-up bar', lvl: 3, rx: '3 × 5–10', cam: [150, 6],
  gear: [['rack', {}]],
  pose: (t) => ({ p: mix([0, 1.25, 0], [0, 1.675, -0.13], t), r: [mix(0, -10, t), 0, 0], h: HANG, f: { k: [0, -0.72, -0.38] }, hd: [mix(0, -12, t), 0, 0] }),
  steps: ['Hang from the bar with an overhand grip a little wider than shoulders.', 'Pull your shoulder blades down and back.', 'Drive your elbows toward your hips until your chin clears the bar.', 'Lower all the way to a full hang.'],
  tip: 'Start every rep from a dead hang. Half reps build half a back.',
});
ex('chin-up', 'Chin-Up', {
  t: ['back.lats', 'biceps'], a: ['back.upper', 'forearms'], eq: 'Pull-up bar', lvl: 2, rx: '3 × 5–10', cam: [35, 6],
  gear: [['rack', {}]],
  pose: (t) => ({ p: mix([0, 1.25, 0], [0, 1.675, -0.14], t), r: [mix(0, -8, t), 0, 0], h: { w: [0.17, 2.25, 0], e: [0.25, -1, 0.5], hw: [0, 1, 0], pn: [0, 0, -1] }, f: { k: [0, -0.72, -0.38] }, hd: [mix(0, -12, t), 0, 0] }),
  steps: ['Grip the bar with palms facing you, shoulder-width apart.', 'Hang with arms straight.', 'Pull up until your chin is over the bar, elbows in front of you.', 'Lower slowly to a full hang.'],
  tip: 'The underhand grip brings the biceps in more than a pull-up does.',
});
ex('lat-pulldown', 'Lat Pulldown', {
  t: ['back.lats'], a: ['back.upper', 'biceps'], eq: 'Cable machine', lvl: 1, rx: '3 × 8–12', cam: [40, 10],
  gear: [['box', { s: [0.4, 0.45, 0.4], p: [0, 0.225, -0.02] }], ['post', { x: 0, z: -0.6, h: 2.5 }], ['box', { s: [0.07, 0.07, 0.8], p: [0, 2.46, -0.22], m: 'frame' }], HANDLE(1.2), ['cable', { a: [0, 2.42, 0.14], to: 'mid' }]],
  pose: (t) => ({ p: [0, 0.555, 0], r: [mix(-3, -10, t), 0, 0], f: { w: [0.17, 0.07, 0.42] }, h: { s: arc([0.24, 0.5, 0.06], [0.17, 0.05, 0.15], t), e: [0.8, -1, -0.3] } }),
  steps: ['Sit down and take a wide overhand grip on the bar.', 'Lean back slightly with your chest up.', 'Pull the bar to your upper chest, driving the elbows down.', 'Let the bar rise slowly until your arms are straight.'],
  tip: 'Lead with your elbows, not your hands.',
});
ex('barbell-row', 'Bent-Over Barbell Row', {
  t: ['back.upper', 'back.lats'], a: ['back.traps', 'biceps', 'back.lower'], eq: 'Barbell', lvl: 2, rx: '4 × 6–10', cam: [125, 10],
  gear: [BAR],
  pose: (t) => ({ ...BENT, h: { d: mix([0.05, -0.55, 0], [0.07, -0.25, -0.2], t), e: [0.3, 0, -1] } }),
  steps: ['Hinge at the hips until your torso is close to parallel with the floor.', 'Let the bar hang at arm’s length, back flat.', 'Row the bar to your lower ribs.', 'Lower it under control without standing up.'],
  tip: 'If your torso bounces up on every rep, take weight off the bar.',
});
ex('one-arm-row', 'One-Arm Dumbbell Row', {
  t: ['back.lats'], a: ['back.upper', 'biceps'], eq: 'Dumbbell, bench', lvl: 1, rx: '3 × 8–12 each', cam: [-125, 12],
  gear: [['benchX', { z: 0.62, len: 0.9 }], DB({ grip: 'neutral', only: 'R', scale: 1.15 })],
  pose: (t) => ({ p: [0, 0.84, -0.16], r: [75, 0, 0], f: { w: [0.14, 0.07, -0.05] }, hd: [-30, 0, 0], hL: { w: [0.16, 0.5, 0.52] }, hR: { d: mix([0.02, -0.55, 0], [0.05, -0.2, -0.17], t), e: [0.2, 0, -1] } }),
  steps: ['Put one hand on a bench and hinge forward with a flat back.', 'Let the dumbbell hang straight down from your shoulder.', 'Pull it to your hip, keeping the elbow close to your body.', 'Lower fully and repeat, then switch sides.'],
  tip: 'Pull toward the hip, not the armpit, to hit the lats.',
});
ex('seated-cable-row', 'Seated Cable Row', {
  t: ['back.upper'], a: ['back.lats', 'back.traps', 'biceps'], eq: 'Cable machine', lvl: 1, rx: '3 × 8–12', cam: [-120, 10],
  gear: [['box', { s: [0.4, 0.45, 0.5], p: [0, 0.225, -0.05] }], ['box', { s: [0.5, 0.06, 0.3], p: [0, 0.3, 0.92], m: 'frame', rx: -65 }], ['post', { x: 0, z: 1.75, h: 1.1 }], ['cable', { a: [0, 0.72, 1.7], to: 'mid' }], HANDLE(0.3)],
  pose: (t) => ({ p: [0, 0.555, 0], r: [mix(10, -6, t), 0, 0], f: { w: [0.13, 0.33, 0.78], flat: false }, h: { s: mix([-0.1, -0.2, 0.5], [-0.07, -0.3, 0.1], t), e: [0.25, -0.3, -1] } }),
  steps: ['Sit with your feet on the plate and knees slightly bent.', 'Hold the handle with arms straight and back tall.', 'Pull the handle to your stomach and squeeze your shoulder blades.', 'Reach forward slowly to return.'],
  tip: 'Keep your torso nearly still. Your arms and shoulder blades do the work.',
});
ex('straight-arm-pulldown', 'Straight-Arm Pulldown', {
  t: ['back.lats'], a: ['triceps', 'core'], eq: 'Cable machine', lvl: 1, rx: '3 × 12–15', cam: [-55, 8],
  gear: [['post', { x: 0, z: 1.05, h: 2.3 }], HANDLE(0.6), ['cable', { a: [0, 2.2, 0.98], to: 'mid' }]],
  pose: (t) => stand({ p: [0, 0.93, -0.05], r: [14, 0, 0], h: { s: arc([0.02, 0.3, 0.46], [0.03, -0.5, 0.2], t), e: [0.4, -0.3, -1] } }),
  steps: ['Face a high pulley and hold the bar with straight arms at eye level.', 'Hinge forward slightly at the hips.', 'Sweep the bar down to your thighs without bending the elbows.', 'Let it rise slowly back to the start.'],
  tip: 'Arms stay straight. If they bend, it turns into a pushdown.',
});
ex('db-shrug', 'Dumbbell Shrug', {
  t: ['back.traps'], a: ['forearms'], eq: 'Dumbbells', lvl: 1, rx: '3 × 12–15', cam: [155, 8],
  gear: [DB({ grip: 'neutral', scale: 1.25 })],
  pose: (t) => stand({ sh: 0.06 * t, h: { s: [0.05, -0.555, 0.02] } }),
  steps: ['Stand tall with a heavy dumbbell in each hand.', 'Lift your shoulders straight up toward your ears.', 'Hold the top for a second.', 'Lower slowly to a full stretch.'],
  tip: 'Straight up and down. Rolling the shoulders adds nothing.',
});
ex('face-pull', 'Face Pull', {
  t: ['shoulders.rear', 'back.traps'], a: ['back.upper'], eq: 'Cable machine, rope', lvl: 1, rx: '3 × 12–20', cam: [-140, 10],
  gear: [['post', { x: 0, z: 1.45, h: 2.1 }], ['cable', { a: [[0, 1.7, 1.4]] }]],
  pose: (t) => stand({ p: [0, 0.93, -0.05], r: [-4, 0, 0], h: { s: mix([-0.12, 0.08, 0.53], [0.13, 0.12, 0.06], t), e: [1, 0.25, -0.2] } }),
  steps: ['Set a rope at face height and step back with arms straight.', 'Pull the rope toward your face, spreading the ends apart.', 'Finish with hands beside your ears and elbows high.', 'Extend your arms slowly.'],
  tip: 'Light weight and a pause at the back works far better than heavy and fast.',
});
ex('reverse-fly', 'Bent-Over Reverse Fly', {
  t: ['shoulders.rear', 'back.upper'], a: ['back.traps'], eq: 'Dumbbells', lvl: 1, rx: '3 × 12–15', cam: [140, 16],
  gear: [DB({ grip: 'neutral', scale: 0.85 })],
  pose: (t) => ({ ...BENT, r: [68, 0, 0], h: { d: arc([-0.04, -0.54, 0.03], [0.52, -0.06, -0.02], t), e: [0.2, 0.2, -1] } }),
  steps: ['Hinge forward with a flat back and let the dumbbells hang.', 'With elbows slightly bent, raise your arms out to the sides.', 'Stop when they are level with your shoulders.', 'Lower slowly.'],
  tip: 'Lead with your elbows and keep your neck relaxed.',
});
ex('deadlift', 'Deadlift', {
  t: ['back.lower', 'glutes', 'hamstrings'], a: ['back.traps', 'quads', 'forearms'], eq: 'Barbell', lvl: 3, rx: '3 × 3–6', cam: [55, 8],
  gear: [BAR],
  pose: (t) => ({ p: mix([0, 0.6, -0.22], [0, 0.945, 0], t), r: [mix(62, 0, t), 0, 0], f: { w: [0.13, 0.07, 0] }, h: { d: mix([0.04, -0.54, -0.03], [0.03, -0.555, 0.1], t) }, hd: [mix(-40, 0, t), 0, 0] }),
  steps: ['Stand with the bar over mid-foot and grip it just outside your legs.', 'Drop your hips, flatten your back and brace hard.', 'Push the floor away and stand up, keeping the bar against your legs.', 'Lock out tall, then hinge back down under control.'],
  tip: 'The bar should travel in a straight vertical line.',
});
ex('superman', 'Superman', {
  t: ['back.lower'], a: ['glutes', 'back.upper'], eq: 'Bodyweight', lvl: 1, rx: '3 × 12–15', cam: [75, 16],
  gear: [MAT(0.15, 2.3)],
  pose: (t) => ({ p: [0, 0.12, 0], r: [90, 0, 0], sp: [-14 * t, 0, 0], ch: [-14 * t, 0, 0], hd: [-8 - 10 * t, 0, 0], h: { s: mix([0.06, 0.54, 0.03], [0.1, 0.52, -0.14], t), e: [1, 0, -0.3] }, f: { k: mix([0.03, -0.875, 0], [0.03, -0.86, -0.17], t) } }),
  steps: ['Lie face down with arms stretched out in front.', 'Lift your arms, chest and legs off the floor together.', 'Hold for two seconds and squeeze your lower back and glutes.', 'Lower slowly.'],
  tip: 'Look at the floor a little ahead of you to keep your neck neutral.',
});
ex('good-morning', 'Good Morning', {
  t: ['hamstrings', 'back.lower'], a: ['glutes'], eq: 'Barbell', lvl: 2, rx: '3 × 8–12', cam: [60, 8],
  gear: [['barbell', { pr: 0.16, n: 1 }]],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.91, -0.19], t), r: [mix(0, 68, t), 0, 0], f: { w: [0.13, 0.07, 0] }, hd: [-30 * t, 0, 0], h: { s: [0.15, -0.02, -0.12], hc: [0, 1, 0], e: [0.2, -1, -0.6] } }),
  steps: ['Rest the bar across your upper back, feet hip-width apart.', 'Soften your knees and push your hips straight back.', 'Lower your chest until it is nearly parallel to the floor.', 'Drive your hips forward to stand up.'],
  tip: 'Start very light. It loads the hamstrings more than it looks.',
});
ex('upright-row', 'Upright Row', {
  t: ['back.traps', 'shoulders.side'], a: ['biceps'], eq: 'EZ bar or barbell', lvl: 2, rx: '3 × 10–12', cam: [32, 8],
  gear: [EZ],
  pose: (t) => stand({ h: { s: mix([-0.05, -0.555, 0.08], [-0.07, -0.07, 0.14], t), e: mix([0.6, -0.5, -0.5], [1, 0.7, 0], t) } }),
  steps: ['Hold the bar in front of your thighs with a shoulder-width grip.', 'Pull it up along your body, leading with the elbows.', 'Stop at chest height with elbows above your wrists.', 'Lower slowly.'],
  tip: 'Stop at chest height. Pulling higher can pinch the shoulders.',
});

// =============================================================== SHOULDERS
ex('overhead-press', 'Overhead Press', {
  t: ['shoulders.front'], a: ['shoulders.side', 'triceps', 'back.traps'], eq: 'Barbell', lvl: 2, rx: '4 × 5–8', cam: [35, 6],
  gear: [['barbell', { pr: 0.18 }]],
  pose: (t) => stand({ h: { s: arc([0.07, -0.05, 0.13], [0.05, 0.55, -0.01], t), e: mix([0.4, -1, 0.5], [1, -0.3, 0], t) }, hd: [-8 * (1 - t), 0, 0] }),
  steps: ['Hold the bar on your upper chest with hands just outside your shoulders.', 'Squeeze your glutes and brace your abs.', 'Press the bar straight up, moving your head back out of its path.', 'Lock out overhead, then lower to your chest.'],
  tip: 'Do not lean back to finish the rep. Keep your ribs down.',
});
ex('seated-db-press', 'Seated Dumbbell Press', {
  t: ['shoulders.front', 'shoulders.side'], a: ['triceps'], eq: 'Dumbbells, upright bench', lvl: 1, rx: '3 × 8–12', cam: [32, 8],
  gear: [BENCH(80), DB()],
  pose: (t) => sit({ h: { s: arc([0.17, 0.05, 0.03], [0.04, 0.55, 0], t), e: [1, -1, 0], hc: [0, 1, 0] } }),
  steps: ['Sit with back support and bring the dumbbells to shoulder height.', 'Palms face forward, elbows under your wrists.', 'Press up until the dumbbells nearly touch overhead.', 'Lower to ear level.'],
  tip: 'Keep your lower back against the pad.',
});
ex('arnold-press', 'Arnold Press', {
  t: ['shoulders.front'], a: ['shoulders.side', 'triceps'], eq: 'Dumbbells, upright bench', lvl: 2, rx: '3 × 8–12', cam: [32, 8],
  gear: [BENCH(80), DB()],
  pose: (t) => sit({ h: { s: arc([-0.06, -0.02, 0.17], [0.05, 0.55, 0], t), e: mix([0.1, -1, 0.5], [1, -0.4, 0], t) } }),
  steps: ['Start with the dumbbells in front of your shoulders, palms facing you.', 'Press up while rotating your palms to face forward.', 'Finish with arms straight overhead.', 'Reverse the rotation on the way down.'],
  tip: 'Rotate smoothly through the whole rep, not all at once.',
});
ex('front-raise', 'Front Raise', {
  t: ['shoulders.front'], a: ['chest.upper'], eq: 'Dumbbells', lvl: 1, rx: '3 × 10–15', cam: [48, 8],
  gear: [DB()],
  pose: (t) => stand({ h: { s: arc([0.02, -0.555, 0.07], [0, 0.04, 0.55], t), e: [0.4, -0.5, -1] } }),
  steps: ['Stand holding dumbbells in front of your thighs.', 'Raise them straight in front of you to shoulder height.', 'Pause briefly at the top.', 'Lower slowly.'],
  tip: 'No swinging. If your body rocks, go lighter.',
});
ex('lateral-raise', 'Lateral Raise', {
  t: ['shoulders.side'], a: ['back.traps'], eq: 'Dumbbells', lvl: 1, rx: '3 × 12–15', cam: [18, 8],
  gear: [DB({ grip: 'neutral', scale: 0.85 })],
  pose: (t) => stand({ r: [4, 0, 0], h: { s: arc([0.07, -0.55, 0.04], [0.535, -0.03, 0.09], t), e: [0, -0.3, -1] } }),
  steps: ['Stand with dumbbells at your sides and a slight forward lean.', 'Raise your arms out to the sides with a small elbow bend.', 'Stop at shoulder height, elbows level with wrists.', 'Lower slowly.'],
  tip: 'Imagine pouring a jug of water at the top so the little finger leads.',
});
ex('cable-lateral-raise', 'Cable Lateral Raise', {
  t: ['shoulders.side'], a: ['back.traps'], eq: 'Cable machine', lvl: 1, rx: '3 × 12–15 each', cam: [15, 8],
  gear: [['post', { x: 1, z: 0.1, h: 1.2 }], ['cable', { a: [[0.95, 0.14, 0.1]], to: 'R' }]],
  pose: (t) => stand({ hR: { s: arc([-0.12, -0.5, 0.17], [0.52, -0.01, 0.06], t), e: [0, -0.3, -1] }, hL: { s: [0.1, -0.3, 0.07], e: [1, -0.3, -0.6] } }),
  steps: ['Stand side-on to a low pulley and hold the handle in your far hand.', 'Start with your hand in front of the opposite hip.', 'Raise your arm out to the side to shoulder height.', 'Lower slowly across your body.'],
  tip: 'The cable keeps tension at the bottom, where dumbbells go slack.',
});
ex('pike-push-up', 'Pike Push-Up', {
  t: ['shoulders.front'], a: ['triceps', 'shoulders.side'], eq: 'Bodyweight', lvl: 2, rx: '3 × 6–12', cam: [72, 10],
  gear: [MAT(0, 1.6)],
  pose: (t) => ({ p: mix([0, 0.83, -0.02], [0, 0.74, 0.08], t), r: [mix(125, 131, t), 0, 0], h: { w: [0.26, 0.03, 0.42], hc: [0, 0.82, -0.57], e: [1, -0.3, -0.3] }, f: { w: [0.1, 0.15, -0.55], flat: false, n: [0, 1, 0.2] }, hd: [10, 0, 0] }),
  steps: ['Start in a push-up position and walk your feet in until your hips are high.', 'Keep your legs and arms straight, body in an upside-down V.', 'Bend your elbows and lower the top of your head toward the floor.', 'Press back up to the V.'],
  tip: 'The closer your feet are to your hands, the harder it gets.',
});

// =============================================================== BICEPS
const CURL = (t, x = 0.03) => ({ s: fk(4 + 8 * t, 6 + 134 * t, x), e: [0.2, -0.3, -1] });
ex('barbell-curl', 'Barbell Curl', {
  t: ['biceps'], a: ['forearms'], eq: 'Barbell or EZ bar', lvl: 1, rx: '3 × 8–12', cam: [40, 6],
  gear: [EZ],
  pose: (t) => stand({ h: CURL(t) }),
  steps: ['Stand holding the bar with palms up, hands shoulder-width apart.', 'Pin your elbows to your sides.', 'Curl the bar up to your shoulders.', 'Lower slowly until your arms are straight.'],
  tip: 'Your elbows should not drift forward as you curl.',
});
ex('db-curl', 'Alternating Dumbbell Curl', {
  t: ['biceps'], a: ['forearms'], eq: 'Dumbbells', lvl: 1, rx: '3 × 10–12 each', cam: [40, 6], loop: true, dur: 4.2,
  gear: [DB()],
  pose: (u) => stand({ hL: CURL(bump(u)), hR: CURL(bump(u + 0.5)) }),
  steps: ['Stand with a dumbbell in each hand, palms facing forward.', 'Curl one dumbbell to your shoulder.', 'Lower it fully, then curl the other side.', 'Keep your upper arms still.'],
  tip: 'Finish each rep before starting the other arm.',
});
ex('hammer-curl', 'Hammer Curl', {
  t: ['biceps', 'forearms'], a: [], eq: 'Dumbbells', lvl: 1, rx: '3 × 10–12', cam: [55, 6],
  gear: [DB({ grip: 'neutral' })],
  pose: (t) => stand({ h: CURL(t, 0.05) }),
  steps: ['Hold the dumbbells at your sides with palms facing each other.', 'Curl both up without turning your wrists.', 'Squeeze at the top.', 'Lower slowly.'],
  tip: 'The thumbs-up grip hits the outer arm and forearm harder.',
});
ex('incline-db-curl', 'Incline Dumbbell Curl', {
  t: ['biceps'], a: ['forearms'], eq: 'Dumbbells, incline bench', lvl: 2, rx: '3 × 10–12', cam: [62, 8],
  gear: [BENCH(55), DB()],
  pose: (t) => lie(55, { f: { w: [0.2, 0.07, 0.55] }, h: { s: fk(-35 + 10 * t, 5 + 130 * t, 0.05), e: [0.2, -0.3, -1] } }),
  steps: ['Lie back on a 45–60° bench and let your arms hang straight down.', 'Keep your shoulders back against the pad.', 'Curl the dumbbells up without moving your upper arms.', 'Lower to a full stretch.'],
  tip: 'The stretch at the bottom is the point. Do not cut it short.',
});
ex('cable-curl', 'Cable Curl', {
  t: ['biceps'], a: ['forearms'], eq: 'Cable machine', lvl: 1, rx: '3 × 10–15', cam: [-50, 6],
  gear: [['post', { x: 0, z: 0.75, h: 0.5 }], HANDLE(0.5), ['cable', { a: [0, 0.12, 0.68], to: 'mid' }]],
  pose: (t) => stand({ p: [0, 0.945, -0.05], h: CURL(t) }),
  steps: ['Attach a straight bar to a low pulley and hold it palms up.', 'Stand tall with elbows at your sides.', 'Curl the bar to your shoulders.', 'Lower slowly against the cable.'],
  tip: 'The cable keeps the biceps loaded through the whole range.',
});

// =============================================================== TRICEPS
ex('triceps-pushdown', 'Triceps Pushdown', {
  t: ['triceps'], a: ['forearms'], eq: 'Cable machine', lvl: 1, rx: '3 × 10–15', cam: [78, 6],
  gear: [['post', { x: 0, z: 0.72, h: 2.3 }], HANDLE(0.5), ['cable', { a: [0, 2.2, 0.64], to: 'mid' }]],
  pose: (t) => stand({ p: [0, 0.94, -0.03], r: [8, 0, 0], h: { s: fk(6, 108 - 100 * t, -0.04), e: [0.2, -0.3, -1] } }),
  steps: ['Face a high pulley and grip the bar with palms down.', 'Tuck your elbows into your sides.', 'Push the bar down until your arms are straight.', 'Let it rise until your forearms pass parallel.'],
  tip: 'Only your forearms move. Elbows stay glued to your ribs.',
});
ex('overhead-db-extension', 'Overhead Dumbbell Extension', {
  t: ['triceps'], a: [], eq: 'Dumbbell', lvl: 1, rx: '3 × 10–12', cam: [140, 6],
  gear: [['db1', { mode: 'fore', drop: 0.05 }]],
  pose: (t) => stand({ h: { s: fk(172, 118 - 108 * t, -0.14), e: [0.3, 1, 0.4] } }),
  steps: ['Hold one dumbbell with both hands and press it overhead.', 'Keep your elbows pointing up and close to your head.', 'Lower the dumbbell behind your head.', 'Extend back to straight arms.'],
  tip: 'Keep your ribs down. Do not arch your back to get the weight up.',
});
ex('skull-crusher', 'Skull Crusher', {
  t: ['triceps'], a: [], eq: 'EZ bar, flat bench', lvl: 2, rx: '3 × 8–12', cam: [62, 14],
  gear: [BENCH(0), EZ],
  pose: (t) => lie(0, { h: { s: fk(98, 112 - 104 * t, -0.04), e: [0.1, -0.5, 1] } }),
  steps: ['Lie back holding the bar over your chest with a narrow grip.', 'Tilt your upper arms slightly toward your head.', 'Bend only at the elbows to lower the bar to your forehead.', 'Extend back to straight arms.'],
  tip: 'Keep your elbows pointing at the ceiling, not flaring out.',
});
ex('close-grip-bench', 'Close-Grip Bench Press', {
  t: ['triceps'], a: ['chest.inner', 'chest.mid', 'shoulders.front'], eq: 'Barbell, flat bench', lvl: 2, rx: '4 × 6–10', cam: [62, 14],
  gear: [BENCH(0), BAR],
  pose: (t) => lie(0, { h: { s: mix([-0.03, -0.08, 0.1], [-0.03, 0, 0.545], t), e: [0.35, -0.9, -0.5] } }),
  steps: ['Lie back and grip the bar at shoulder width.', 'Lower it to your lower chest with elbows tucked close.', 'Press back up to straight arms.', 'Keep your wrists stacked over your elbows.'],
  tip: 'Shoulder-width is close enough. Narrower just strains the wrists.',
});
ex('bench-dip', 'Bench Dip', {
  t: ['triceps'], a: ['chest.lower', 'shoulders.front'], eq: 'Bench', lvl: 1, rx: '3 × 10–15', cam: [65, 10],
  gear: [['benchX', { z: -0.27 }]],
  pose: (t) => ({ p: mix([0, 0.56, 0.06], [0, 0.33, 0.08], t), r: [-8, 0, 0], h: { w: [0.21, 0.47, -0.14], e: [0.1, 0, -1], hw: [0, 0, 1], pn: [0, -1, 0] }, f: { w: [0.1, 0.09, 0.76], flat: false } }),
  steps: ['Sit on the edge of a bench with hands beside your hips.', 'Slide forward so your hips are off the bench, legs out in front.', 'Bend your elbows to lower your hips toward the floor.', 'Press back up until your arms are straight.'],
  tip: 'Keep your back close to the bench and stop at a 90° elbow bend.',
});
ex('db-kickback', 'Dumbbell Kickback', {
  t: ['triceps'], a: ['shoulders.rear'], eq: 'Dumbbells', lvl: 1, rx: '3 × 12–15', cam: [70, 10],
  gear: [DB({ grip: 'neutral', scale: 0.85 })],
  pose: (t) => ({ ...BENT, r: [72, 0, 0], h: { s: fk(-5, 95 - 88 * t, 0.03), e: [0, -0.4, -1] } }),
  steps: ['Hinge forward with a flat back, upper arms beside your torso.', 'Start with elbows bent to 90°.', 'Straighten your arms behind you.', 'Squeeze, then return slowly.'],
  tip: 'Your upper arms stay parallel to the floor throughout.',
});

// =============================================================== FOREARMS
const WRIST = (t) => ({ p: [0, 0.555, 0], r: [28, 0, 0], f: { w: [0.14, 0.07, 0.46] }, hd: [-15, 0, 0], h: { d: [-0.07, -0.32, 0.285], wr: mix(-50, 45, t) } });
ex('wrist-curl', 'Wrist Curl', {
  t: ['forearms'], a: [], eq: 'Barbell, bench', lvl: 1, rx: '3 × 15–20', cam: [48, 14],
  gear: [['benchX', { z: -0.02, len: 0.7, d: 0.4 }], ['barbell', { len: 1.0, pr: 0.1, n: 1 }]],
  pose: WRIST,
  steps: ['Sit and rest your forearms on your thighs, palms up, wrists past your knees.', 'Let the bar roll down toward your fingertips.', 'Curl your wrists up as high as they go.', 'Lower slowly.'],
  tip: 'Forearms stay flat on your thighs. Only the wrists move.',
});
ex('reverse-wrist-curl', 'Reverse Wrist Curl', {
  t: ['forearms'], a: [], eq: 'Barbell, bench', lvl: 1, rx: '3 × 15–20', cam: [48, 14],
  gear: [['benchX', { z: -0.02, len: 0.7, d: 0.4 }], ['barbell', { len: 1.0, pr: 0.08, n: 1 }]],
  pose: (t) => { const p = WRIST(t); p.h.wr = mix(-40, 40, t); return p; },
  steps: ['Sit with forearms on your thighs, palms facing down.', 'Let your wrists bend down.', 'Lift the backs of your hands toward the ceiling.', 'Lower slowly.'],
  tip: 'Use about half the weight of a regular wrist curl.',
});
ex('reverse-curl', 'Reverse Curl', {
  t: ['forearms'], a: ['biceps'], eq: 'EZ bar', lvl: 1, rx: '3 × 10–12', cam: [40, 6],
  gear: [EZ],
  pose: (t) => stand({ h: CURL(t) }),
  steps: ['Hold the bar with palms facing down, hands shoulder-width apart.', 'Keep your elbows at your sides.', 'Curl the bar up to shoulder height.', 'Lower slowly.'],
  tip: 'Keep your wrists straight. Do not let them bend back.',
});
ex('farmers-carry', 'Farmer’s Carry', {
  t: ['forearms'], a: ['back.traps', 'core'], eq: 'Heavy dumbbells', lvl: 1, rx: '3 × 30–40 m', cam: [35, 6], loop: true, dur: 1.5,
  gear: [DB({ grip: 'neutral', scale: 1.35 })],
  pose: (u) => { const l = bump(u), r = bump(u + 0.5); return stand({ p: [0, 0.94 + 0.008 * cos(4 * PI * u), 0], fL: { w: [0.11, 0.07 + 0.13 * l, 0.07 * l], pitch: 25 * l }, fR: { w: [-0.11, 0.07 + 0.13 * r, 0.07 * r], pitch: 25 * r }, h: { d: [0.07, -0.555, 0.02] } }); },
  steps: ['Pick up a heavy dumbbell in each hand.', 'Stand tall with shoulders back and abs braced.', 'Walk with short, steady steps.', 'Set the weights down before your grip gives out.'],
  tip: 'Crush the handles. Your grip should be the limiting factor.',
});
ex('dead-hang', 'Dead Hang', {
  t: ['forearms'], a: ['back.lats'], eq: 'Pull-up bar', lvl: 1, rx: '3 × 20–60 s', cam: [35, 6], loop: true, dur: 4,
  gear: [['rack', {}]],
  pose: (u) => ({ p: [0, 1.25, 0.012 * sin(2 * PI * u)], r: [1.5 * sin(2 * PI * u), 0, 0], h: HANG, f: { k: [0, -0.86, -0.1] } }),
  steps: ['Grip the bar overhand at shoulder width.', 'Lift your feet and hang with arms straight.', 'Keep your shoulders slightly active, not jammed into your ears.', 'Hold for time.'],
  tip: 'Add ten seconds each week.',
});

// =============================================================== ABS
ex('crunch', 'Crunch', {
  t: ['core.upper'], a: ['core.lower'], eq: 'Bodyweight', lvl: 1, rx: '3 × 15–20', cam: [68, 16],
  gear: [MAT(0.05, 1.9)],
  pose: (t) => floorLie({ sp: [32 * t, 0, 0], ch: [22 * t, 0, 0], hd: [8 + 10 * t, 0, 0], h: EARS }),
  steps: ['Lie on your back with knees bent and feet flat.', 'Rest your fingertips lightly behind your ears.', 'Curl your shoulders off the floor by bringing ribs toward hips.', 'Lower slowly without letting your head drop.'],
  tip: 'Do not pull on your neck. Your hands only support your head.',
});
ex('cable-crunch', 'Kneeling Cable Crunch', {
  t: ['core.upper'], a: ['core.lower', 'core.obliques'], eq: 'Cable machine, rope', lvl: 2, rx: '3 × 12–15', cam: [-65, 8],
  gear: [['post', { x: 0, z: 0.95, h: 2.3 }], ['cable', { a: [0, 2.2, 0.88], to: 'mid' }], MAT(-0.2, 1.0)],
  pose: (t) => ({ p: [0, 0.52, 0], r: [mix(8, 26, t), 0, 0], sp: [42 * t, 0, 0], ch: [34 * t, 0, 0], hd: [15 * t, 0, 0], f: { w: [0.1, 0.08, -0.43], flat: false }, h: { s: [-0.12, 0.13, 0.15], e: [1, -0.6, 0.3] } }),
  steps: ['Kneel below a high pulley and hold the rope beside your head.', 'Keep your hips still.', 'Crunch down, bringing your elbows toward your knees.', 'Rise slowly until your abs are stretched.'],
  tip: 'Round your spine. If your hips move back, your hip flexors are doing it.',
});
ex('leg-raise', 'Lying Leg Raise', {
  t: ['core.lower'], a: ['core.upper'], eq: 'Bodyweight', lvl: 1, rx: '3 × 10–15', cam: [68, 16],
  gear: [MAT(0.3, 2.1)],
  pose: (t) => floorLie({ r: [-90 - 8 * t, 0, 0], sp: [8 * t, 0, 0], f: { k: arc([0, -0.875, 0.05], [0, -0.08, 0.87], t) }, h: { s: [0.1, -0.5, -0.07], e: [0.6, 0, -1] } }),
  steps: ['Lie flat with legs straight and hands by your sides.', 'Press your lower back into the floor.', 'Raise your legs until they point at the ceiling.', 'Lower them slowly and stop just above the floor.'],
  tip: 'If your lower back lifts off the floor, bend your knees a little.',
});
ex('hanging-knee-raise', 'Hanging Knee Raise', {
  t: ['core.lower'], a: ['core.upper', 'forearms'], eq: 'Pull-up bar', lvl: 2, rx: '3 × 10–15', cam: [50, 6],
  gear: [['rack', {}]],
  pose: (t) => ({ p: [0, 1.25, 0], r: [-8 * t, 0, 0], sp: [16 * t, 0, 0], h: HANG, f: { k: arc([0, -0.87, 0.04], [0, -0.22, 0.44], t) } }),
  steps: ['Hang from the bar with arms straight.', 'Pull your knees up toward your chest.', 'Tilt your hips up at the top.', 'Lower slowly without swinging.'],
  tip: 'Pause at the bottom of each rep to kill the swing.',
});
ex('reverse-crunch', 'Reverse Crunch', {
  t: ['core.lower'], a: ['core.upper'], eq: 'Bodyweight', lvl: 1, rx: '3 × 12–15', cam: [68, 16],
  gear: [MAT(0.05, 1.9)],
  pose: (t) => ({ p: mix([0, 0.115, 0], [0, 0.19, -0.03], t), r: [-90 - 28 * t, 0, 0], sp: [28 * t, 0, 0], f: { k: mix([0, -0.42, 0.44], [0, -0.3, 0.5], t) }, h: { w: [0.31, 0.04, -0.08], e: [0.6, 0, -1] } }),
  steps: ['Lie on your back with hips and knees bent to 90°.', 'Press your arms into the floor.', 'Curl your hips off the floor, bringing knees toward your chest.', 'Lower your hips slowly.'],
  tip: 'Lift with your abs, not by swinging your legs.',
});
ex('plank', 'Plank', {
  t: ['core.upper', 'core.lower'], a: ['core.obliques', 'shoulders.front'], eq: 'Bodyweight', lvl: 1, rx: '3 × 30–60 s', cam: [72, 12], loop: true, dur: 4,
  gear: [MAT(-0.2, 2.1)],
  pose: (u) => { const P = plank(0.36 + 0.004 * sin(2 * PI * u)); return { ...P, h: { w: [0.17, 0.045, P.shZ + 0.265], e: [0, -1, 0.5], hc: [0, 1, 0] }, hd: [-12, 0, 0] }; },
  steps: ['Set your forearms on the floor with elbows under your shoulders.', 'Step your feet back so your body is one straight line.', 'Brace your abs and squeeze your glutes.', 'Hold and breathe steadily.'],
  tip: 'Stop the set when your hips start to sag.',
});
ex('mountain-climber', 'Mountain Climber', {
  t: ['core.lower'], a: ['core.upper', 'shoulders.front', 'quads'], eq: 'Bodyweight', lvl: 1, rx: '3 × 30 s', cam: [72, 12], loop: true, dur: 1.1,
  gear: [MAT(-0.2, 2.1)],
  pose: (u) => { const P = plank(0.6); return { p: [0, P.p[1] + 0.05, P.p[2]], r: [P.r[0] - 4, 0, 0], h: { w: [0.27, 0.03, P.shZ], hc: [0, 1, 0], e: [0.7, -1, -0.3] }, hd: [-18, 0, 0], fL: { k: arc([0, -0.875, 0], [0, -0.2, 0.27], wave(u)) }, fR: { k: arc([0, -0.875, 0], [0, -0.2, 0.27], wave(u + 0.5)) } }; },
  steps: ['Start at the top of a push-up.', 'Drive one knee toward your chest.', 'Switch legs quickly, as if running in place.', 'Keep your hips level and your shoulders over your hands.'],
  tip: 'Slow it down if your hips start bouncing.',
});
ex('russian-twist', 'Russian Twist', {
  t: ['core.obliques'], a: ['core.upper'], eq: 'Weight plate', lvl: 1, rx: '3 × 20', cam: [40, 18], loop: true, dur: 2.4,
  gear: [MAT(0.2, 1.6), ['plate', { r: 0.12 }]],
  pose: (u) => { const w = sin(2 * PI * u); return { p: [0, 0.115, 0], r: [-38, 0, 0], sp: [18, 14 * w, 0], ch: [8, 34 * w, 0], f: { w: [0.11, 0.09, 0.6], flat: false }, h: { s: [-0.165, -0.2, 0.3], e: [1, -0.6, 0], hc: [0, 0.2, 1] } }; },
  steps: ['Sit with knees bent and lean back until your abs switch on.', 'Hold a plate in front of your chest.', 'Rotate your torso to one side, then the other.', 'Move from your ribs, not just your arms.'],
  tip: 'Lift your feet off the floor to make it harder.',
});
ex('bicycle-crunch', 'Bicycle Crunch', {
  t: ['core.obliques', 'core.upper'], a: ['core.lower'], eq: 'Bodyweight', lvl: 1, rx: '3 × 20', cam: [60, 22], loop: true, dur: 2.2,
  gear: [MAT(0.2, 2.1)],
  pose: (u) => { const w = sin(2 * PI * u), l = 0.5 + 0.5 * w; return floorLie({ sp: [26, 10 * w, 0], ch: [10, 30 * w, 0], hd: [12, 0, 0], h: EARS, fL: { k: arc([0, -0.84, 0.2], [0, -0.1, 0.45], l) }, fR: { k: arc([0, -0.84, 0.2], [0, -0.1, 0.45], 1 - l) } }); },
  steps: ['Lie on your back with hands behind your ears and legs lifted.', 'Bring one knee in as you rotate the opposite elbow toward it.', 'Switch sides in a smooth pedalling motion.', 'Keep your lower back pressed down.'],
  tip: 'Slow reps with a full twist beat fast flailing.',
});
ex('side-bend', 'Dumbbell Side Bend', {
  t: ['core.obliques'], a: [], eq: 'Dumbbell', lvl: 1, rx: '3 × 12–15 each', cam: [8, 6],
  gear: [DB({ grip: 'neutral', only: 'R', scale: 1.15 })],
  pose: (t) => stand({ sp: [0, 0, mix(-13, 14, t)], ch: [0, 0, mix(-9, 10, t)], hR: { d: [0.06, -0.555, 0.02] }, hL: { s: [0.02, 0.2, -0.02], e: [1, 0.3, -0.2] } }),
  steps: ['Stand with a dumbbell in one hand and the other hand behind your head.', 'Bend sideways toward the dumbbell.', 'Pull back up and past centre using your opposite side.', 'Finish the reps, then switch sides.'],
  tip: 'Bend straight to the side. Do not lean forward or back.',
});
ex('woodchopper', 'Cable Woodchopper', {
  t: ['core.obliques'], a: ['core.upper', 'shoulders.front'], eq: 'Cable machine', lvl: 2, rx: '3 × 10–12 each', cam: [-15, 8],
  gear: [['post', { x: 1.15, z: 0.25, h: 2.2 }], ['cable', { a: [1.1, 2.05, 0.25], to: 'mid' }]],
  pose: (t) => stand({ f: { w: [0.2, 0.07, 0] }, sp: [0, mix(18, -18, t), 0], ch: [0, mix(38, -38, t), 0], h: { s: [-0.175, mix(0.3, -0.42, t), mix(0.42, 0.36, t)], e: [1, -0.5, -0.2] } }),
  steps: ['Stand side-on to a high pulley and hold the handle with both hands.', 'Start with your hands up by the pulley.', 'Pull down and across your body to the opposite hip, rotating your torso.', 'Return slowly along the same path.'],
  tip: 'Pivot your back foot and let your hips turn with you.',
});

// =============================================================== GLUTES
ex('hip-thrust', 'Barbell Hip Thrust', {
  t: ['glutes'], a: ['hamstrings', 'quads'], eq: 'Barbell, bench', lvl: 2, rx: '4 × 8–12', cam: [70, 10],
  gear: [['benchX', { z: -0.42 }], ['barbell', { pr: 0.19 }]],
  pose: (t) => {
    const rx = mix(-56, -90, t), p = mix([0, 0.22, 0.12], [0, 0.5, 0.14], t), a = rx * D;
    const by = p[1] + 0.03 * cos(a) - 0.15 * sin(a), bz = p[2] + 0.03 * sin(a) + 0.15 * cos(a);
    return { p, r: [rx, 0, 0], hd: [mix(22, 12, t), 0, 0], f: { w: [0.17, 0.07, 0.64] }, h: { w: [0.33, by + 0.05, bz], e: [1, -0.2, -0.4] } };
  },
  steps: ['Sit with your upper back against a bench and the bar over your hips.', 'Plant your feet flat, about hip-width apart.', 'Drive through your heels and lift your hips until your torso is level.', 'Squeeze your glutes hard, then lower.'],
  tip: 'Tuck your chin and keep your ribs down at the top.',
});
ex('glute-bridge', 'Glute Bridge', {
  t: ['glutes', 'hamstrings'], a: ['back.lower'], eq: 'Bodyweight', lvl: 1, rx: '3 × 15–20', cam: [68, 14],
  gear: [MAT(0.05, 1.9)],
  pose: (t) => ({ p: mix([0, 0.115, 0], [0, 0.3, -0.02], t), r: [mix(-90, -112, t), 0, 0], f: { w: [0.14, 0.07, 0.46] }, h: { w: [0.32, 0.04, -0.05], e: [0.6, 0, -1] } }),
  steps: ['Lie on your back with knees bent and feet close to your hips.', 'Press through your heels.', 'Lift your hips until knees, hips and shoulders line up.', 'Squeeze for a second and lower.'],
  tip: 'Move your feet closer to feel it more in the glutes than the hamstrings.',
});
ex('bulgarian-split-squat', 'Bulgarian Split Squat', {
  t: ['quads', 'glutes'], a: ['hamstrings'], eq: 'Dumbbells, bench', lvl: 2, rx: '3 × 8–12 each', cam: [65, 8],
  gear: [['benchX', { z: -0.74 }], DB({ grip: 'neutral' })],
  pose: (t) => ({ p: mix([0, 0.9, 0], [0, 0.56, -0.06], t), r: [mix(6, 16, t), 0, 0], fL: { w: [0.1, 0.07, 0.3] }, fR: { w: [-0.1, 0.53, -0.62], flat: false, n: [0, -1, 0.25] }, h: { d: [0.07, -0.555, 0.02] } }),
  steps: ['Stand a stride in front of a bench and rest your back foot on it.', 'Hold a dumbbell in each hand.', 'Lower straight down until your front thigh is parallel to the floor.', 'Drive through your front heel to stand.'],
  tip: 'A longer stance hits the glutes; a shorter one hits the quads.',
});
ex('donkey-kick', 'Donkey Kick', {
  t: ['glutes'], a: ['hamstrings', 'core'], eq: 'Bodyweight', lvl: 1, rx: '3 × 15 each', cam: [-70, 12],
  gear: [MAT(0, 1.6)],
  pose: (t) => ({ p: [0, 0.53, 0], r: [86, 0, 0], hd: [-25, 0, 0], h: { w: [0.2, 0.03, 0.46], hc: [0, 1, 0] }, fL: { k: [0, -0.44, 0.44] }, fR: { k: arc([0, -0.44, 0.44], [0, -0.52, -0.3], t), n: mix([0, 0.35, 1], [0, -0.8, 0.6], t) } }),
  steps: ['Start on hands and knees with a flat back.', 'Keeping the knee bent, lift one leg behind you.', 'Push your heel toward the ceiling until your thigh is level with your back.', 'Lower without touching the knee down.'],
  tip: 'Do not arch your lower back to get the leg higher.',
});
ex('step-up', 'Step-Up', {
  t: ['glutes', 'quads'], a: ['hamstrings', 'calves'], eq: 'Box or bench', lvl: 1, rx: '3 × 10 each', cam: [60, 8],
  gear: [['box', { s: [0.7, 0.35, 0.5], p: [0, 0.175, 0.47] }]],
  pose: (t) => ({ p: mix([0, 0.93, 0.06], [0, 1.295, 0.42], t), r: [mix(14, 0, t), 0, 0], fL: { w: [0.1, 0.42, 0.42] }, fR: { w: [-0.1, mix(0.07, 0.42, t) + 0.07 * sin(PI * t), mix(-0.08, 0.4, t)], pitch: 30 * sin(PI * t) }, h: { d: [0.07, -0.555, 0.02] } }),
  steps: ['Place one foot fully on the box.', 'Lean forward slightly and push through that heel.', 'Stand tall on the box, bringing the other foot up.', 'Step down slowly with the same leg.'],
  tip: 'Do not push off the back foot. Make the top leg do the work.',
});

// =============================================================== QUADS
const SQUAT_BAR = { s: [0.15, -0.02, -0.12], hc: [0, 1, 0], e: [0.2, -1, -0.6] };
ex('back-squat', 'Barbell Back Squat', {
  t: ['quads', 'glutes'], a: ['hamstrings', 'back.lower', 'core'], eq: 'Barbell', lvl: 2, rx: '4 × 5–8', cam: [48, 8],
  gear: [BAR],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.5, -0.2], t), r: [mix(4, 36, t), 0, 0], hd: [-22 * t, 0, 0], f: { w: [0.18, 0.07, 0], n: [0.3, 0.35, 1] }, h: SQUAT_BAR }),
  steps: ['Rest the bar on your upper back and stand with feet shoulder-width apart.', 'Brace, then sit your hips back and down.', 'Go until your thighs are at least parallel to the floor.', 'Drive up through your whole foot.'],
  tip: 'Push your knees out in line with your toes all the way down.',
});
ex('goblet-squat', 'Goblet Squat', {
  t: ['quads'], a: ['glutes', 'core'], eq: 'Dumbbell', lvl: 1, rx: '3 × 10–15', cam: [42, 8],
  gear: [['db1', { mode: 'up', scale: 1.3 }]],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.48, -0.2], t), r: [mix(2, 24, t), 0, 0], hd: [-14 * t, 0, 0], f: { w: [0.18, 0.07, 0], n: [0.35, 0.35, 1] }, h: { s: [-0.14, -0.1, 0.17], e: [0.6, -1, -0.1] } }),
  steps: ['Hold one dumbbell upright against your chest.', 'Stand with feet a little wider than your hips.', 'Squat down between your knees, chest tall.', 'Stand back up.'],
  tip: 'The weight in front helps you stay upright. Good for learning the squat.',
});
ex('reverse-lunge', 'Reverse Lunge', {
  t: ['quads', 'glutes'], a: ['hamstrings'], eq: 'Dumbbells', lvl: 1, rx: '3 × 10 each', cam: [62, 8], loop: true, dur: 4.6,
  gear: [DB({ grip: 'neutral' })],
  pose: (u) => {
    const ph = (u * 2) % 1, d = sin(PI * ph) ** 2, right = u < 0.5, s = right ? -1 : 1;
    const back = { w: [s * 0.1, 0.07 + 0.09 * d, -0.74 * d], pitch: 55 * d }, front = { w: [-s * 0.1, 0.07, 0] };
    return { p: [0, 0.945 - 0.4 * d, -0.24 * d], r: [6 * d, 0, 0], fL: right ? front : back, fR: right ? back : front, h: { d: [0.07, -0.555, 0.02] } };
  },
  steps: ['Stand tall with a dumbbell in each hand.', 'Step one foot straight back.', 'Lower until your back knee is just above the floor.', 'Push through the front heel to stand, then switch legs.'],
  tip: 'Stepping back is easier on the knees than stepping forward.',
});
ex('leg-extension', 'Leg Extension', {
  t: ['quads'], a: [], eq: 'Leg extension machine', lvl: 1, rx: '3 × 10–15', cam: [65, 8],
  gear: [BENCH(78, { seat: 0.5 }), ['roller', { side: 1 }]],
  pose: (t) => { const a = mix(-14, 84, t) * D; return { p: [0, 0.56, 0.1], r: [-12, 0, 0], f: { w: [0.1, 0.56 - 0.44 * cos(a), 0.535 + 0.44 * sin(a)], flat: false, point: 5 }, h: { s: [0.07, -0.47, 0.05] } }; },
  steps: ['Sit back with the pad resting on the front of your ankles.', 'Hold the seat handles.', 'Straighten your legs until your knees are nearly locked.', 'Lower slowly.'],
  tip: 'Pause at the top and squeeze your quads on every rep.',
});
ex('wall-sit', 'Wall Sit', {
  t: ['quads'], a: ['glutes', 'calves'], eq: 'Wall', lvl: 1, rx: '3 × 30–60 s', cam: [62, 8], loop: true, dur: 4,
  gear: [['box', { s: [1.5, 2, 0.06], p: [0, 1, -0.15], m: 'wall' }]],
  pose: (u) => ({ p: [0, 0.52 + 0.003 * sin(2 * PI * u), 0], f: { w: [0.13, 0.07, 0.44] }, h: { s: [0, -0.3, 0.3], e: [0.8, -1, 0] } }),
  steps: ['Lean your back flat against a wall.', 'Slide down until your thighs are parallel to the floor.', 'Keep your knees over your ankles.', 'Hold and breathe.'],
  tip: 'Keep your hands off your thighs so your legs take the full load.',
});

// =============================================================== HAMSTRINGS
ex('romanian-deadlift', 'Romanian Deadlift', {
  t: ['hamstrings', 'glutes'], a: ['back.lower', 'forearms'], eq: 'Barbell', lvl: 2, rx: '3 × 8–10', cam: [58, 8],
  gear: [['barbell', { pr: 0.19 }]],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.9, -0.2], t), r: [mix(0, 72, t), 0, 0], f: { w: [0.13, 0.07, 0] }, hd: [-35 * t, 0, 0], h: { d: mix([0.03, -0.555, 0.1], [0.03, -0.555, -0.14], t) } }),
  steps: ['Stand holding the bar at your thighs, knees slightly bent.', 'Push your hips straight back and slide the bar down your legs.', 'Stop when you feel a strong hamstring stretch, about mid-shin.', 'Drive your hips forward to stand.'],
  tip: 'It is a hip hinge, not a squat. Your knees barely bend.',
});
ex('lying-leg-curl', 'Lying Leg Curl', {
  t: ['hamstrings'], a: ['calves'], eq: 'Leg curl machine', lvl: 1, rx: '3 × 10–15', cam: [-68, 12],
  gear: [BENCH(0, { flip: true }), ['roller', { side: -1 }]],
  pose: (t) => { const a = mix(4, 112, t) * D; return { p: [0, 0.565, 0.02], r: [90, 0, 0], hd: [-10, 0, 0], h: { s: [0.07, 0.28, 0.22], e: [1, -0.5, 0] }, f: { k: [0, -0.44 - 0.44 * cos(a), -0.44 * sin(a)], n: [0, -0.3, 1], point: 5 } }; },
  steps: ['Lie face down with the pad just above your heels.', 'Hold the handles and keep your hips pressed down.', 'Curl your heels toward your glutes.', 'Lower slowly to straight legs.'],
  tip: 'Do not let your hips lift off the pad as you curl.',
});
ex('nordic-curl', 'Nordic Curl', {
  t: ['hamstrings'], a: ['glutes', 'calves'], eq: 'Anchor for your ankles', lvl: 3, rx: '3 × 4–8', cam: [68, 8],
  gear: [MAT(-0.1, 1.5), ['box', { s: [0.5, 0.1, 0.12], p: [0, 0.2, -0.47] }]],
  pose: (t) => { const a = mix(0, 52, t), r = a * D; return { p: [0, 0.07 + 0.44 * cos(r), 0.44 * sin(r)], r: [a, 0, 0], f: { w: [0.1, 0.09, -0.44], flat: false }, h: { s: [-0.02, -0.12, 0.24], e: [1, -0.6, 0], hc: [0, 1, 0.3] } }; },
  steps: ['Kneel with your ankles anchored under something solid.', 'Keep a straight line from knees to head.', 'Lower your body forward as slowly as you can.', 'Catch yourself with your hands and push back to the start.'],
  tip: 'Lowering slowly is the whole exercise. Use your hands as much as you need.',
});

// =============================================================== CALVES
ex('calf-raise', 'Standing Calf Raise', {
  t: ['calves'], a: [], eq: 'Dumbbells', lvl: 1, rx: '4 × 12–20', cam: [140, 6],
  gear: [DB({ grip: 'neutral' })],
  pose: (t) => { const a = 36 * t, dy = 0.11 * sin(a * D); return { p: [0, 0.945 + dy, 0], f: { w: [0.1, 0.07 + dy, 0], pitch: a }, h: { d: [0.07, -0.555, 0.02] } }; },
  steps: ['Stand tall with a dumbbell in each hand.', 'Rise onto the balls of your feet as high as you can.', 'Hold the top for a second.', 'Lower your heels slowly.'],
  tip: 'Stand on a step to let your heels drop lower for a deeper stretch.',
});
ex('seated-calf-raise', 'Seated Calf Raise', {
  t: ['calves'], a: [], eq: 'Dumbbells, bench', lvl: 1, rx: '4 × 15–20', cam: [100, 8],
  gear: [['benchX', { z: -0.02, len: 0.7, d: 0.4 }], DB({ scale: 1.2 })],
  pose: (t) => { const a = 34 * t, dy = 0.11 * sin(a * D); return { p: [0, 0.555, 0], r: [16, 0, 0], f: { w: [0.13, 0.07 + dy, 0.42], pitch: a }, h: { w: [0.13, 0.69 + dy * 0.9, 0.36], e: [0.8, -0.3, -1] } }; },
  steps: ['Sit with your feet flat and rest a dumbbell on each knee.', 'Push up onto the balls of your feet.', 'Pause at the top.', 'Lower your heels slowly.'],
  tip: 'Bent knees shift the work to the deeper soleus muscle.',
});
ex('single-leg-calf-raise', 'Single-Leg Calf Raise', {
  t: ['calves'], a: [], eq: 'Step, dumbbell', lvl: 2, rx: '3 × 10–15 each', cam: [-130, 6],
  gear: [['box', { s: [0.8, 0.15, 0.5], p: [0, 0.075, 0.3], m: 'frame' }], ['post', { x: 0.58, z: 0, h: 1.5 }], DB({ grip: 'neutral', only: 'R' })],
  pose: (t) => { const a = mix(-14, 34, t), dy = 0.11 * sin(a * D); return { p: [0, 1.095 + dy, -0.06], fL: { w: [0.1, 0.22 + dy, -0.06], pitch: a }, fR: { k: [0, -0.55, -0.38] }, hR: { d: [0.07, -0.555, 0.02] }, hL: { w: [0.52, 1.32 + dy, 0.02], e: [0.5, -1, -0.3] } }; },
  steps: ['Stand on the edge of a step on one foot, heel hanging off.', 'Hold on to something for balance.', 'Drop your heel below the step, then rise as high as you can.', 'Finish the reps and switch legs.'],
  tip: 'Use the full range. Deep stretch, high squeeze.',
});
ex('jump-rope', 'Jump Rope', {
  t: ['calves'], a: ['forearms', 'shoulders.side'], eq: 'Jump rope', lvl: 1, rx: '5 × 60 s', cam: [35, 6], loop: true, dur: 0.62,
  gear: [['rope', {}]],
  pose: (u) => { const h = Math.max(0, sin(2 * PI * u)), y = 0.085 * h; return { p: [0, 0.93 + y, 0], f: { w: [0.07, 0.07 + y + 0.03 * h, 0], pitch: 32 * h }, h: { d: [0.2, -0.36, 0.14], e: [0.2, -0.5, -1] } }; },
  steps: ['Hold the handles at hip height with elbows close to your sides.', 'Turn the rope with your wrists, not your arms.', 'Jump just high enough to clear the rope.', 'Land softly on the balls of your feet.'],
  tip: 'Small, quick hops. Your heels should barely touch the floor.',
});

// =============================================================== CALISTHENICS (bodyweight only)
const HIPS = { s: [-0.02, -0.38, 0.05], e: [1, -0.2, -0.7] };
const SIDES = { d: [0.07, -0.555, 0.02] };
const cal = (id, name, o) => ex(id, name, { kind: 'c', ...o });

cal('wide-push-up', 'Wide Push-Up', {
  t: ['chest.mid'], a: ['chest.inner', 'shoulders.front', 'triceps'], eq: 'Bodyweight', lvl: 1, rx: '3 × 8–15', cam: [55, 18],
  gear: [MAT(-0.2, 2.1)],
  pose: (t) => pushup(t, { x: 0.42, top: 0.5, bot: 0.19, e: [1, -0.5, -0.1] }),
  steps: ['Start in a high plank with your hands about one and a half shoulder widths apart.', 'Lower your chest between your hands with elbows travelling out to the sides.', 'Stop just above the floor.', 'Press back up without letting your hips sag.'],
  tip: 'The wide hand position shortens the range, so go slowly and pause at the bottom.',
});
cal('decline-push-up', 'Decline Push-Up', {
  t: ['chest.upper'], a: ['shoulders.front', 'triceps'], eq: 'Bench or chair', lvl: 2, rx: '3 × 8–12', cam: [70, 12],
  gear: [['benchX', { z: -0.98 }]],
  pose: (t) => { const P = plank(mix(0.6, 0.24, t), -0.92, 0.55); return { ...P, h: { w: [0.27, 0.03, plank(0.6, -0.92, 0.55).shZ + 0.01], hc: [0, 1, 0], e: [0.7, -1, -0.3] }, hd: [-14, 0, 0] }; },
  steps: ['Put your toes on a bench and your hands on the floor under your shoulders.', 'Brace so your body is one straight line.', 'Lower your chest toward the floor.', 'Press back up to straight arms.'],
  tip: 'The higher your feet, the more the upper chest and shoulders take over.',
});
cal('incline-push-up', 'Incline Push-Up', {
  t: ['chest.lower'], a: ['chest.mid', 'triceps'], eq: 'Bench or chair', lvl: 1, rx: '3 × 10–15', cam: [70, 10],
  gear: [['benchX', { z: 0.2 }]],
  pose: (t) => { const P = plank(mix(0.98, 0.68, t)); return { ...P, h: { w: [0.27, 0.48, plank(0.98).shZ + 0.02], hw: [0, 0, 1], pn: [0, -1, 0], e: [0.7, -1, -0.3] }, hd: [-14, 0, 0] }; },
  steps: ['Place your hands on the edge of a bench, a little wider than your shoulders.', 'Walk your feet back until your body is straight.', 'Lower your chest to the bench.', 'Press back up.'],
  tip: 'The easiest push-up variation. Lower the surface as you get stronger.',
});
cal('inverted-row', 'Inverted Row', {
  t: ['back.upper', 'back.lats'], a: ['biceps', 'shoulders.rear'], eq: 'Low bar or sturdy table', lvl: 1, rx: '3 × 8–12', cam: [60, 10],
  gear: [['rack', { y: 1.02 }]],
  pose: (t) => { const a = mix(17, 36, t) * D; return { p: [0, 0.08 + 0.875 * sin(a), 1.17 - 0.875 * cos(a)], r: [a / D - 90, 0, 0], f: { k: [0, -0.875, 0] }, h: { w: [0.3, 1.02, 0], e: [1, -0.4, -0.5], hw: [0, 1, 0], pn: [0, 0, 1] }, hd: [8, 0, 0] }; },
  steps: ['Lie under a bar set at about hip height and grip it just wider than your shoulders.', 'Straighten your body with your heels on the floor.', 'Pull your chest up to the bar, squeezing your shoulder blades together.', 'Lower until your arms are straight.'],
  tip: 'Bend your knees and plant your feet to make it easier.',
});
cal('shoulder-tap', 'Plank Shoulder Tap', {
  t: ['shoulders.front', 'core.obliques'], a: ['core.upper', 'triceps'], eq: 'Bodyweight', lvl: 1, rx: '3 × 10 each side', cam: [55, 16], loop: true, dur: 3.2,
  gear: [MAT(-0.2, 2.1)],
  pose: (u) => {
    const P = plank(0.575), ph = (u * 2) % 1, d = sin(PI * ph) ** 2, left = u < 0.5;
    const hand = (s) => { const k = (s > 0) === left ? d : 0; return { w: mix([s * 0.27, 0.03, P.shZ + 0.01], [-s * 0.13, 0.5, P.shZ + 0.02], k), hw: mix([0, 0, 1], [-s * 0.8, 0.5, 0.3], k), pn: mix([0, -1, 0], [-s, 0.6, 0], k), e: [0.7, -1, -0.3] }; };
    return { ...P, hL: hand(1), hR: hand(-1), hd: [-18, 0, 0] };
  },
  steps: ['Start in a high plank with your feet a little wider than your hips.', 'Lift one hand and tap the opposite shoulder.', 'Put it back down and repeat with the other hand.', 'Keep your hips from rocking side to side.'],
  tip: 'Wider feet make it easier to stay level.',
});
cal('hollow-hold', 'Hollow Body Hold', {
  t: ['core.upper', 'core.lower'], a: [], eq: 'Bodyweight', lvl: 2, rx: '3 × 20–40 s', cam: [68, 16], loop: true, dur: 4,
  gear: [MAT(0.1, 2.3)],
  pose: (u) => { const w = 0.01 * sin(2 * PI * u); return { p: [0, 0.12, 0], r: [-90, 0, 0], sp: [15, 0, 0], ch: [13, 0, 0], hd: [8, 0, 0], h: { s: [0.04, 0.52, 0.12 + w], e: [1, 0, 0.3] }, f: { k: [0.02, -0.82, 0.3 + w] } }; },
  steps: ['Lie on your back and press your lower back into the floor.', 'Lift your shoulders and legs a little off the floor.', 'Reach your arms past your head.', 'Hold the banana shape without letting your lower back lift.'],
  tip: 'Too hard? Bend your knees or bring your arms to your sides.',
});
cal('flutter-kick', 'Flutter Kicks', {
  t: ['core.lower'], a: ['quads'], eq: 'Bodyweight', lvl: 1, rx: '3 × 30 s', cam: [68, 16], loop: true, dur: 0.9,
  gear: [MAT(0.3, 2.1)],
  pose: (u) => floorLie({ sp: [6, 0, 0], hd: [10, 0, 0], h: { w: [0.2, 0.04, 0.1], e: [0.6, 0, -1] }, fL: { k: arc([0.02, -0.865, 0.12], [0.02, -0.8, 0.36], wave(u)) }, fR: { k: arc([0.02, -0.865, 0.12], [0.02, -0.8, 0.36], wave(u + 0.5)) } }),
  steps: ['Lie on your back with your hands under your hips.', 'Lift both legs a few inches off the floor.', 'Kick them up and down in small, quick alternating beats.', 'Keep your lower back pressed down.'],
  tip: 'Raise your legs higher if your lower back starts to arch.',
});
cal('v-up', 'V-Up', {
  t: ['core.upper', 'core.lower'], a: [], eq: 'Bodyweight', lvl: 3, rx: '3 × 8–12', cam: [68, 14],
  gear: [MAT(0.1, 2.3)],
  pose: (t) => ({ p: [0, 0.115, 0], r: [-90 + 36 * t, 0, 0], sp: [14 * t, 0, 0], ch: [8 * t, 0, 0], hd: [6, 0, 0], h: { s: arc([0.04, 0.54, 0.06], [0.03, -0.02, 0.55], t), e: [1, 0, 0.3] }, f: { k: arc([0.02, -0.875, 0.04], [0.02, -0.38, 0.79], t) } }),
  steps: ['Lie flat with your arms stretched past your head.', 'Lift your legs and upper body at the same time.', 'Reach your hands toward your toes at the top.', 'Lower back down under control.'],
  tip: 'Keep your legs as straight as you can. Bend them slightly if you need to.',
});
cal('side-plank', 'Side Plank', {
  t: ['core.obliques'], a: ['shoulders.side', 'glutes'], eq: 'Bodyweight', lvl: 1, rx: '3 × 20–40 s each side', cam: [10, 12], loop: true, dur: 4,
  pose: (u) => { const y = 0.4 + 0.004 * sin(2 * PI * u); return { p: [0, y, 0], r: [0, 0, 70], f: { k: [0, -0.875, 0] }, hR: { w: [-0.5, 0.04, 0.27], e: [0.94, -0.34, 0], hc: [0, 0, 1] }, hL: { s: [0.03, -0.4, 0.06], e: [1, -0.2, -0.6] } }; },
  steps: ['Lie on your side with your elbow under your shoulder and feet stacked.', 'Lift your hips until your body is a straight line.', 'Hold, keeping your hips from dropping.', 'Switch sides.'],
  tip: 'Drop your bottom knee to the floor for an easier version.',
});
cal('single-leg-bridge', 'Single-Leg Glute Bridge', {
  t: ['glutes'], a: ['hamstrings', 'core.lower'], eq: 'Bodyweight', lvl: 2, rx: '3 × 10–12 each', cam: [-68, 14],
  gear: [MAT(0.05, 1.9)],
  pose: (t) => ({ p: mix([0, 0.115, 0], [0, 0.3, -0.02], t), r: [mix(-90, -112, t), 0, 0], fL: { w: [0.14, 0.07, 0.46] }, fR: { k: mix([0, -0.8, 0.35], [0, -0.86, 0.14], t) }, h: { w: [0.32, 0.04, -0.05], e: [0.6, 0, -1] } }),
  steps: ['Lie on your back with one foot flat and the other leg straight out.', 'Drive through the planted heel to lift your hips.', 'Squeeze your glute at the top with hips level.', 'Lower slowly and repeat, then switch legs.'],
  tip: 'Keep both hip bones pointing at the ceiling.',
});
cal('air-squat', 'Bodyweight Squat', {
  t: ['quads', 'glutes'], a: ['hamstrings', 'core'], eq: 'Bodyweight', lvl: 1, rx: '3 × 15–20', cam: [48, 8],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.5, -0.2], t), r: [mix(2, 32, t), 0, 0], hd: [-20 * t, 0, 0], f: { w: [0.18, 0.07, 0], n: [0.3, 0.35, 1] }, h: { d: arc([0.05, -0.55, 0.03], [0.02, 0.0, 0.54], t), e: [0.3, -1, -0.3] } }),
  steps: ['Stand with your feet shoulder width apart, toes turned out slightly.', 'Sit back and down, reaching your arms forward for balance.', 'Go until your thighs are at least level with the floor.', 'Stand back up by driving through your whole foot.'],
  tip: 'Keep your heels down and your knees tracking over your toes.',
});
cal('jump-squat', 'Jump Squat', {
  t: ['quads', 'glutes'], a: ['calves', 'hamstrings'], eq: 'Bodyweight', lvl: 2, rx: '3 × 8–12', cam: [48, 8], loop: true, dur: 1.7,
  pose: (u) => {
    const d = u < 0.45 ? sin(PI * u / 0.9) ** 2 : u < 0.6 ? cos(((u - 0.45) / 0.15) * PI / 2) ** 2 : u > 0.9 ? 0.18 * sin(PI * (u - 0.9) / 0.1) : 0;
    const j = u > 0.58 && u < 0.9 ? sin(PI * (u - 0.58) / 0.32) : 0, y = 0.17 * j;
    return { p: [0, 0.945 - 0.445 * d + y, -0.2 * d], r: [2 + 30 * d, 0, 0], hd: [-18 * d, 0, 0], f: { w: [0.18, 0.07 + y + 0.03 * j, 0], n: [0.3, 0.35, 1], pitch: 38 * j }, h: { d: arc([0.06, -0.54, -0.1], [0.02, 0.0, 0.54], d), e: [0.3, -1, -0.3] } };
  },
  steps: ['Drop into a squat with your arms reaching forward.', 'Explode upward and leave the floor.', 'Land softly on the balls of your feet.', 'Sink straight into the next squat.'],
  tip: 'A quiet landing means your legs are absorbing the impact properly.',
});
cal('bw-lunge', 'Bodyweight Reverse Lunge', {
  t: ['quads', 'glutes'], a: ['hamstrings'], eq: 'Bodyweight', lvl: 1, rx: '3 × 10 each', cam: [62, 8], loop: true, dur: 4.6,
  pose: (u) => {
    const ph = (u * 2) % 1, d = sin(PI * ph) ** 2, right = u < 0.5, s = right ? -1 : 1;
    const back = { w: [s * 0.1, 0.07 + 0.09 * d, -0.74 * d], pitch: 55 * d }, front = { w: [-s * 0.1, 0.07, 0] };
    return { p: [0, 0.945 - 0.4 * d, -0.24 * d], r: [6 * d, 0, 0], fL: right ? front : back, fR: right ? back : front, h: HIPS };
  },
  steps: ['Stand tall with your hands on your hips.', 'Step one foot back and lower until both knees are at about 90°.', 'Push through the front heel to stand back up.', 'Alternate legs.'],
  tip: 'Keep your torso upright and your front knee over your ankle.',
});
cal('single-leg-rdl', 'Single-Leg Romanian Deadlift', {
  t: ['hamstrings', 'glutes'], a: ['back.lower', 'calves'], eq: 'Bodyweight', lvl: 2, rx: '3 × 8–10 each', cam: [-62, 8],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.91, -0.1], t), r: [78 * t, 0, 0], hd: [-32 * t, 0, 0], fL: { w: [0.07, 0.07, 0] }, fR: { k: [0.025, -0.875, 0], point: mix(0, 25, t) }, h: { d: mix([0.07, -0.555, 0.02], [0.03, -0.555, 0.04], t) } }),
  steps: ['Stand on one leg with a soft bend in that knee.', 'Hinge at the hips, letting the other leg rise behind you.', 'Lower until your body and back leg form a straight line.', 'Squeeze the standing glute to come back up.'],
  tip: 'Keep your hips square to the floor. Do not let the lifted hip open up.',
});
cal('bw-calf-raise', 'Bodyweight Calf Raise', {
  t: ['calves'], a: [], eq: 'Bodyweight', lvl: 1, rx: '3 × 15–25', cam: [140, 6],
  pose: (t) => { const a = 36 * t, dy = 0.11 * sin(a * D); return { p: [0, 0.945 + dy, 0], f: { w: [0.1, 0.07 + dy, 0], pitch: a }, h: HIPS }; },
  steps: ['Stand tall with your feet hip width apart.', 'Rise onto the balls of your feet as high as you can.', 'Pause for a second at the top.', 'Lower your heels slowly.'],
  tip: 'Do them on the edge of a step for a deeper stretch at the bottom.',
});
cal('bird-dog', 'Bird Dog', {
  t: ['back.lower', 'glutes'], a: ['core', 'shoulders.rear'], eq: 'Bodyweight', lvl: 1, rx: '3 × 8–10 each side', cam: [-70, 12],
  gear: [MAT(0.15, 2.2)],
  pose: (t) => ({ p: [0, 0.53, 0], r: [86, 0, 0], hd: [-22, 0, 0], hR: { w: [-0.2, 0.03, 0.46], hc: [0, 1, 0] }, hL: { w: mix([0.2, 0.03, 0.46], [0.2, 0.58, 1.0], t), hw: [0, 0, 1], pn: [0, -1, 0], e: [1, 0, -0.5] }, fL: { k: [0, -0.44, 0.44] }, fR: { k: arc([0, -0.44, 0.44], [0, -0.875, -0.02], t), n: mix([0, 0.35, 1], [0, 0.2, 1], t) } }),
  steps: ['Start on all fours with a flat back.', 'Reach one arm forward and the opposite leg straight back.', 'Hold for a second with your hips level.', 'Return and repeat, then switch sides.'],
  tip: 'Imagine balancing a glass of water on your lower back.',
});

// --------------------------------------------------------------- drills used by the training goals
cal('box-jump', 'Box Jump', {
  t: ['quads', 'glutes'], a: ['calves', 'hamstrings'], eq: 'Sturdy box or bench', lvl: 2, rx: '4 × 5', cam: [62, 10], loop: true, dur: 2.8,
  gear: [['box', { s: [0.75, 0.5, 0.6], p: [0, 0.25, 0.78] }]],
  pose: (u) => {
    let c = 0, y = 0, z = 0, air = 0;
    if (u < 0.3) c = 0.75 * sin(PI * u / 0.3) ** 2;
    else if (u < 0.55) { const f = (u - 0.3) / 0.25, e = f * f * (3 - 2 * f); z = 0.74 * e; y = 0.5 * e + 0.2 * sin(PI * f); air = sin(PI * f); c = 0.45 * air; }
    else if (u < 0.75) { z = 0.74; y = 0.5; c = 0.6 * sin(PI * (u - 0.55) / 0.2) ** 2; }
    else if (u < 0.86) { z = 0.74; y = 0.5; }
    else { const f = (u - 0.86) / 0.14, e = f * f * (3 - 2 * f); z = 0.74 * (1 - e); y = 0.5 * (1 - e) + 0.08 * sin(PI * f); air = 0.4 * sin(PI * f); c = 0.15 * sin(PI * f); }
    return { p: [0, y + 0.945 - 0.4 * c, z - 0.18 * c], r: [2 + 28 * c, 0, 0], hd: [-16 * c, 0, 0], f: { w: [0.15, y + 0.07 + 0.1 * air, z + 0.04 * air], n: [0.3, 0.35, 1], pitch: 30 * air }, h: { d: arc([0.06, -0.54, -0.1], [0.02, 0.0, 0.54], Math.min(1, c * 1.3)), e: [0.3, -1, -0.3] } };
  },
  steps: ['Stand an arm\'s length from the box with feet shoulder width apart.', 'Dip quickly, swing your arms and jump onto the box.', 'Land softly with both feet flat and knees bent.', 'Stand tall, then step back down.'],
  tip: 'Step down instead of jumping down to spare your knees and Achilles.',
});
cal('tuck-jump', 'Tuck Jump', {
  t: ['quads', 'calves'], a: ['glutes', 'core.lower'], eq: 'Bodyweight', lvl: 2, rx: '3 × 6–8', cam: [48, 8], loop: true, dur: 1.5,
  pose: (u) => {
    let c = 0, y = 0, k = 0;
    if (u < 0.35) c = 0.55 * sin(PI * u / 0.35) ** 2;
    else if (u < 0.85) { const f = (u - 0.35) / 0.5; y = 0.34 * sin(PI * f); k = sin(PI * f) ** 2; }
    else c = 0.25 * sin(PI * (u - 0.85) / 0.15);
    return { p: [0, 0.945 - 0.4 * c + y, -0.16 * c], r: [2 + 26 * c + 8 * k, 0, 0], f: { w: [0.12, 0.07 + y + 0.34 * k, 0.14 * k], n: [0.2, 0.35, 1], pitch: 25 * k + (y > 0 ? 20 * (1 - k) : 0) }, h: { d: arc([0.06, -0.54, -0.08], [0.06, -0.22, 0.44], Math.max(k, c)), e: [0.3, -1, -0.3] } };
  },
  steps: ['Stand tall with feet hip width apart.', 'Dip and jump straight up as high as you can.', 'Pull your knees up toward your chest at the top.', 'Land softly and go straight into the next jump.'],
  tip: 'Spend as little time on the ground as you can between jumps.',
});
cal('high-knees', 'High Knees', {
  t: ['quads', 'calves'], a: ['core.lower', 'glutes'], eq: 'Bodyweight', lvl: 1, rx: '4 × 20 s', cam: [55, 8], loop: true, dur: 0.72,
  pose: (u) => {
    const l = wave(u), r = wave(u + 0.5), sw = sin(2 * PI * u);
    return { p: [0, 0.955 + 0.02 * Math.abs(sw), 0], r: [4, 0, 0], fL: { w: [0.1, 0.07 + 0.45 * l, 0.22 * l], pitch: 40 * l }, fR: { w: [-0.1, 0.07 + 0.45 * r, 0.22 * r], pitch: 40 * r }, hL: { s: fk(-28 * sw, 85), e: [0.2, -0.3, -1] }, hR: { s: fk(28 * sw, 85), e: [0.2, -0.3, -1] } };
  },
  steps: ['Stand tall and start running on the spot.', 'Drive each knee up to hip height.', 'Pump your arms in time with your legs.', 'Stay on the balls of your feet and keep the pace quick.'],
  tip: 'Stay tall. Leaning back means your knees are coming up higher than your hips can manage.',
});
cal('prone-y-raise', 'Prone Y Raise', {
  t: ['back.upper', 'back.traps'], a: ['shoulders.rear', 'back.lower'], eq: 'Bodyweight', lvl: 1, rx: '3 × 10–12', cam: [125, 22],
  gear: [MAT(0.15, 2.3)],
  pose: (t) => ({ p: [0, 0.12, 0], r: [90, 0, 0], sp: [-5 * t, 0, 0], ch: [-9 * t, 0, 0], hd: [-6 - 5 * t, 0, 0], h: { s: mix([0.25, 0.49, 0.03], [0.26, 0.47, -0.15], t), e: [1, 0, -0.3], pn: [0, -1, 0] }, f: { k: [0.03, -0.875, 0] } }),
  steps: ['Lie face down with your arms overhead in a Y shape, thumbs up.', 'Squeeze your shoulder blades back and down.', 'Lift your arms a few inches off the floor.', 'Pause, then lower slowly.'],
  tip: 'Keep your neck long and look at the floor.',
});
cal('wall-slide', 'Wall Slide', {
  t: ['back.upper', 'shoulders.rear'], a: ['back.traps', 'shoulders.side'], eq: 'Wall', lvl: 1, rx: '3 × 10–12', cam: [28, 8],
  gear: [['box', { s: [1.5, 2.1, 0.06], p: [0, 1.05, -0.16], m: 'wall' }]],
  pose: (t) => stand({ h: { s: mix([0.3, 0.2, -0.03], [0.17, 0.53, -0.03], t), e: [1, -1, -0.2], hw: [0, 1, 0], pn: [0, 0, 1] } }),
  steps: ['Stand with your back, head and hips against a wall.', 'Raise your arms into a goalpost shape with elbows and wrists on the wall.', 'Slide your arms up overhead without losing contact.', 'Slide back down to the start.'],
  tip: 'Keep your lower back close to the wall. If your wrists lift off, stop there.',
});
cal('dead-bug', 'Dead Bug', {
  t: ['core.lower', 'core.upper'], a: ['core.obliques'], eq: 'Bodyweight', lvl: 1, rx: '3 × 8 each side', cam: [58, 22], loop: true, dur: 4.4,
  gear: [MAT(0.1, 2.3)],
  pose: (u) => {
    const ph = (u * 2) % 1, d = sin(PI * ph) ** 2, first = u < 0.5;
    const arm = (k) => ({ s: arc([0.02, 0, 0.55], [0.05, 0.52, 0.15], k), e: [1, 0, -0.3] });
    const leg = (k) => ({ k: arc([0.01, -0.44, 0.44], [0.02, -0.855, 0.17], k) });
    return floorLie({ sp: [5, 0, 0], hd: [6, 0, 0], hL: arm(first ? d : 0), hR: arm(first ? 0 : d), fL: leg(first ? 0 : d), fR: leg(first ? d : 0) });
  },
  steps: ['Lie on your back with arms straight up and knees bent at 90° over your hips.', 'Press your lower back into the floor.', 'Lower one arm overhead and the opposite leg toward the floor.', 'Return and repeat on the other side.'],
  tip: 'Only lower as far as you can while keeping your lower back flat.',
});

// =============================================================== STRETCHES
const HANG_S = [0.06, -0.555, 0.03];
const st = (id, name, o) => ex(id, name, { kind: 's', lvl: 1, eq: 'None', ...o });

st('chest-opener', 'Behind-the-Back Chest Opener', {
  t: ['chest.mid', 'chest.upper'], a: ['shoulders.front', 'biceps'], rx: '2 × 30 s', cam: [95, 8],
  pose: (t) => stand({ ch: [-9 * t, 0, 0], hd: [-6 * t, 0, 0], h: { s: mix([-0.12, -0.53, -0.09], [-0.165, -0.4, -0.35], t), e: [1, 0, -0.4] } }),
  steps: ['Stand tall and clasp your hands behind your back.', 'Straighten your arms and squeeze your shoulder blades together.', 'Lift your hands away from your body as your chest opens.', 'Hold and breathe.'],
  tip: 'Keep your ribs down. The stretch should be in your chest, not your lower back.',
});
st('biceps-stretch', 'Standing Biceps Stretch', {
  t: ['biceps'], a: ['chest.mid', 'shoulders.front'], rx: '2 × 30 s', cam: [35, 12],
  pose: (t) => stand({ ch: [-6 * t, 0, 0], h: { s: arc(HANG_S, [0.48, -0.08, -0.27], t), e: [0, -0.3, -1], hc: [0.6, -0.5, -0.6] } }),
  steps: ['Stand tall and raise your arms out to your sides.', 'Turn your thumbs down and back.', 'Reach your arms slightly behind you until you feel the front of your arms stretch.', 'Hold and breathe.'],
  tip: 'Keep your arms just below shoulder height and your elbows straight.',
});
st('cross-body-shoulder', 'Cross-Body Shoulder Stretch', {
  t: ['shoulders.rear'], a: ['back.upper'], rx: '2 × 30 s each side', cam: [20, 10],
  pose: (t) => stand({ hR: { s: arc(HANG_S, [-0.42, -0.05, 0.2], t), e: [0.2, -0.4, 1] }, hL: { s: arc(HANG_S, [-0.21, -0.13, 0.29], t), e: [0.5, -1, 0.2] } }),
  steps: ['Bring one arm straight across your chest.', 'Hook the other forearm over it, just above the elbow.', 'Gently pull the arm closer to your chest.', 'Hold, then switch arms.'],
  tip: 'Keep the shoulder you are stretching down, away from your ear.',
});
st('overhead-triceps-stretch', 'Overhead Triceps Stretch', {
  t: ['triceps'], a: ['back.lats', 'shoulders.rear'], rx: '2 × 30 s each side', cam: [150, 10],
  pose: (t) => { const u = Math.min(1, t * 1.5), v = Math.max(0, (t - 0.3) / 0.7); return stand({ hR: { s: path([HANG_S, [0.3, 0.1, 0.25], [0.08, 0.52, 0.08], [-0.12, 0.2, -0.12]], u), e: [0.4, 1, 0.6], pn: mix([1, 0, 0], [0.3, -0.2, 1], u) }, hL: { s: path([HANG_S, [0.2, 0.1, 0.3], [-0.05, 0.45, 0.15], [-0.31, 0.3, -0.02]], v), e: [1, 0.6, 0.4], pn: mix([-1, 0, 0], [0, -1, 0.2], v) } }); },
  steps: ['Raise one arm and bend the elbow so your hand drops behind your head.', 'Take hold of that elbow with your other hand.', 'Gently pull the elbow toward the middle.', 'Hold, then switch arms.'],
  tip: 'Keep your head up and avoid arching your lower back.',
});
st('wrist-flexor-stretch', 'Wrist Flexor Stretch', {
  t: ['forearms'], a: [], rx: '2 × 20–30 s each side', cam: [-35, 10],
  pose: (t) => stand({ hR: { s: arc(HANG_S, [-0.1, -0.04, 0.54], t), e: [0.3, -1, 0], hc: [0, -1, 0.25] }, hL: { s: arc(HANG_S, [-0.27, -0.13, 0.46], t), e: [0.6, -1, 0] } }),
  steps: ['Hold one arm straight out in front of you, palm facing away.', 'Point your fingers down toward the floor.', 'Use your other hand to gently pull the fingers back toward you.', 'Hold, then switch arms.'],
  tip: 'Turn the palm up before pulling back to stretch the same muscles from a different angle.',
});
st('neck-tilt', 'Neck Side Tilt', {
  t: ['back.traps'], a: [], rx: '2 × 20 s each side', cam: [165, 8],
  pose: (t) => stand({ hd: [0, 0, 27 * t], hL: { s: mix(HANG_S, [0.12, -0.545, -0.03], t) } }),
  steps: ['Stand or sit tall with your shoulders relaxed.', 'Let one ear drop toward the same-side shoulder.', 'Reach the opposite hand toward the floor.', 'Hold, then switch sides.'],
  tip: 'Do not lift the shoulder to meet your ear. Let the head do the moving.',
});
st('upper-back-stretch', 'Upper Back Reach', {
  t: ['back.upper'], a: ['back.traps', 'shoulders.rear'], rx: '2 × 30 s', cam: [125, 12],
  pose: (t) => stand({ sp: [6 * t, 0, 0], ch: [18 * t, 0, 0], hd: [20 * t, 0, 0], h: { s: arc(HANG_S, [-0.185, -0.03, 0.5], t), e: [0.8, -0.6, 0] } }),
  steps: ['Clasp your hands and reach them straight out in front of you.', 'Round your upper back and let your shoulder blades spread apart.', 'Drop your chin toward your chest.', 'Hold and breathe into your upper back.'],
  tip: 'Push your hands forward while pulling your chest back.',
});
st('side-reach', 'Overhead Side Reach', {
  t: ['core.obliques', 'back.lats'], a: [], rx: '2 × 20–30 s each side', cam: [12, 8],
  pose: (t) => { const u = Math.min(1, t * 1.7), v = Math.max(0, (t - 0.45) / 0.55); return stand({ sp: [0, 0, 14 * v], ch: [0, 0, 13 * v], hd: [0, 0, 6 * v], h: { s: u < 0.5 ? arc(HANG_S, [0.5, 0, 0.1], u * 2) : arc([0.5, 0, 0.1], [-0.12, 0.535, 0.03], u * 2 - 1), e: [1, 0, -0.3] } }); },
  steps: ['Stand tall and reach both arms overhead, hands together.', 'Lean your upper body to one side without twisting.', 'Feel the stretch down the opposite side of your torso.', 'Hold, then lean the other way.'],
  tip: 'Keep both feet planted and your hips pushing slightly away from the lean.',
});
st('childs-pose', 'Child\'s Pose', {
  t: ['back.lats', 'back.lower'], a: ['shoulders.rear', 'glutes'], rx: '2 × 30–60 s', cam: [70, 16],
  gear: [MAT(0.35, 1.9)],
  pose: (t) => ({ p: mix([0, 0.2, 0], [0, 0.19, 0], t), r: [78 * t, 0, 0], sp: [9 * t, 0, 0], ch: [7 * t, 0, 0], hd: [12 * t, 0, 0], f: { w: [0.1, 0.06, -0.02], flat: false, n: [0, 1, 1], point: 70 }, h: { w: mix([0.15, 0.34, 0.26], [0.16, 0.03, 0.92], t), hw: [0, 0, 1], pn: [0, -1, 0], e: [1, 0, -0.3] } }),
  steps: ['Kneel and sit back on your heels.', 'Fold forward and walk your hands out in front of you.', 'Let your chest sink toward your thighs and your forehead toward the floor.', 'Hold and breathe slowly.'],
  tip: 'Widen your knees to make room for your chest if it feels cramped.',
});
st('cat-cow', 'Cat-Cow', {
  t: ['back.lower'], a: ['core', 'back.upper'], rx: '10 slow rounds', cam: [75, 12], loop: true, dur: 5,
  gear: [MAT(0.15, 2.2)],
  pose: (u) => { const w = -cos(2 * PI * u); return { p: [0, 0.53 + 0.02 * w, 0], r: [86 - 12 * w, 0, 0], sp: [16 * w, 0, 0], ch: [16 * w, 0, 0], hd: [-12 + 30 * w, 0, 0], h: { w: [0.2, 0.03, 0.46], hc: [0, 1, 0] }, f: { w: [0.1, 0.06, -0.44], flat: false, n: [0, -0.3, 1], point: 70 } }; },
  steps: ['Start on all fours with hands under shoulders and knees under hips.', 'Breathe in, drop your belly and lift your chest and tailbone (cow).', 'Breathe out, round your back toward the ceiling and tuck your chin (cat).', 'Flow slowly between the two.'],
  tip: 'Move with your breath and let the motion start from your tailbone.',
});
st('knees-to-chest', 'Knees to Chest', {
  t: ['back.lower'], a: ['glutes'], rx: '2 × 30 s', cam: [62, 18],
  gear: [MAT(0.05, 1.9)],
  pose: (t) => ({ p: [0, 0.115, 0], r: [-90 - 8 * t, 0, 0], sp: [10 * t, 0, 0], hd: [6, 0, 0], f: { k: arc([0.045, -0.5, -0.045], [0.01, -0.22, 0.27], t), n: [0.08, 0.35, 1] }, h: { w: mix([0.3, 0.04, -0.1], [0.12, 0.46, -0.13], t), e: [1, -0.3, -0.3] } }),
  steps: ['Lie on your back with your knees bent.', 'Bring both knees up and take hold of your shins.', 'Gently hug your knees toward your chest.', 'Hold and let your lower back relax into the floor.'],
  tip: 'Rock gently side to side for a light lower-back massage.',
});
st('cobra', 'Cobra Stretch', {
  t: ['core.upper', 'core.lower'], a: ['chest.lower'], rx: '2 × 20–30 s', cam: [82, 6],
  gear: [MAT(0.15, 2.3)],
  pose: (t) => ({ p: [0, 0.125, 0], r: [90 - 24 * t, 0, 0], sp: [-28 * t, 0, 0], ch: [-26 * t, 0, 0], hd: [-10 - 8 * t, 0, 0], f: { k: [0.03, -0.875, mix(0, -0.36, t)] }, h: { w: [0.24, 0.03, 0.4], hc: [0, 1, 0], e: [0.5, -1, -0.3] } }),
  steps: ['Lie face down with your hands under your shoulders.', 'Press through your hands to lift your chest.', 'Keep your hips on the floor and your shoulders away from your ears.', 'Hold where you feel a stretch down your abs.'],
  tip: 'Only go as high as is comfortable for your lower back.',
});
st('figure-four', 'Figure-Four Stretch', {
  t: ['glutes'], a: ['back.lower'], rx: '2 × 30 s each side', cam: [-50, 26],
  gear: [MAT(0.05, 1.9)],
  pose: (t) => floorLie({ hd: [6, 0, 0], fL: { k: arc([0.045, -0.5, -0.045], [0, -0.4, 0.46], t) }, fR: { k: arc([0.045, -0.5, -0.045], [-0.17, -0.02, 0.47], t), n: mix([0.08, 0.35, 1], [1, 0.1, 0.25], t) }, h: { w: mix([0.3, 0.04, -0.1], [0.11, 0.5, -0.06], t), e: [1, -0.3, -0.3] } }),
  steps: ['Lie on your back with both knees bent.', 'Cross one ankle over the opposite knee.', 'Lift the bottom leg and pull it toward your chest.', 'Hold, then switch sides.'],
  tip: 'Flex the crossed foot to protect that knee.',
});
st('standing-quad-stretch', 'Standing Quad Stretch', {
  t: ['quads'], a: [], rx: '2 × 30 s each side', cam: [-65, 8],
  pose: (t) => stand({ fL: { w: [0.07, 0.07, 0] }, fR: { k: arc([0.025, -0.875, 0], [0.025, -0.07, -0.32], t), n: [0, -1, 0.5], point: mix(0, 60, t) }, hR: { w: mix([-0.27, 0.86, 0.03], [-0.13, 0.9, -0.25], t), e: [0.3, 0, -1] }, hL: { s: mix(HANG_S, [0.3, -0.42, 0.1], t) } }),
  steps: ['Stand on one leg, holding something for balance if you need to.', 'Bend the other knee and take hold of that ankle behind you.', 'Pull your heel toward your glute with your knees close together.', 'Hold, then switch legs.'],
  tip: 'Tuck your hips under slightly to deepen the stretch.',
});
st('hip-flexor-lunge', 'Kneeling Hip Flexor Stretch', {
  t: ['quads'], a: ['core.lower'], rx: '2 × 30 s each side', cam: [-65, 8],
  gear: [MAT(-0.1, 1.9)],
  pose: (t) => ({ p: mix([0, 0.47, 0.0], [0, 0.42, 0.12], t), r: [-4 * t, 0, 0], fL: { w: [0.1, 0.07, 0.46] }, fR: { w: [-0.1, 0.06, -0.57], flat: false, n: [0, -1, 0.2], point: 70 }, h: HIPS }),
  steps: ['Kneel on one knee with the other foot planted in front.', 'Put your hands on your hips and keep your torso upright.', 'Push your hips forward until you feel the front of the back hip stretch.', 'Hold, then switch sides.'],
  tip: 'Squeeze the glute of the back leg to increase the stretch.',
});
st('forward-fold', 'Standing Forward Fold', {
  t: ['hamstrings'], a: ['back.lower', 'calves'], rx: '2 × 30 s', cam: [62, 8],
  pose: (t) => ({ p: mix([0, 0.945, 0], [0, 0.93, -0.1], t), r: [98 * t, 0, 0], sp: [16 * t, 0, 0], ch: [12 * t, 0, 0], hd: [12 * t, 0, 0], f: { w: [0.1, 0.07, 0] }, h: { d: mix([0.07, -0.555, 0.02], [0.02, -0.55, 0.03], t) } }),
  steps: ['Stand with your feet hip width apart.', 'Hinge at your hips and fold forward.', 'Let your head and arms hang toward the floor.', 'Hold, bending your knees a little if your hamstrings are tight.'],
  tip: 'Relax your neck and let gravity do the work.',
});
st('seated-forward-fold', 'Seated Forward Fold', {
  t: ['hamstrings'], a: ['back.lower', 'calves'], rx: '2 × 30 s', cam: [65, 14],
  gear: [MAT(0.45, 2.1)],
  pose: (t) => ({ p: [0, 0.115, 0], r: [mix(-4, 36, t), 0, 0], sp: [18 * t, 0, 0], ch: [12 * t, 0, 0], hd: [8 * t, 0, 0], f: { w: [0.1, 0.09, 0.865], flat: false, point: 0 }, h: { w: mix([0.16, 0.2, 0.34], [0.12, 0.2, 0.8], t), e: [1, 0.3, -0.3] } }),
  steps: ['Sit on the floor with your legs straight out in front.', 'Sit tall, then hinge forward from your hips.', 'Reach your hands toward your feet.', 'Hold where you feel the stretch behind your thighs.'],
  tip: 'Lead with your chest instead of rounding your back to reach further.',
});
st('wall-calf-stretch', 'Wall Calf Stretch', {
  t: ['calves'], a: [], eq: 'Wall', rx: '2 × 30 s each side', cam: [-70, 6],
  gear: [['box', { s: [1.5, 2, 0.06], p: [0, 1, 0.8], m: 'wall' }]],
  pose: (t) => ({ p: mix([0, 0.84, 0.04], [0, 0.82, 0.13], t), r: [mix(8, 15, t), 0, 0], hd: [-8, 0, 0], fL: { w: [0.1, 0.07, 0.4] }, fR: { w: [-0.1, 0.07, -0.25] }, h: { w: [0.2, 1.3, 0.76], hw: [0, 1, 0], pn: [0, 0, 1], e: [0.6, -1, -0.2] } }),
  steps: ['Stand facing a wall with your hands on it at chest height.', 'Step one foot back and keep that leg straight.', 'Press the back heel into the floor and lean your hips toward the wall.', 'Hold, then switch legs.'],
  tip: 'Bend the back knee slightly to move the stretch lower in the calf.',
});
st('downward-dog', 'Downward Dog', {
  t: ['calves', 'hamstrings'], a: ['shoulders.front', 'back.lats'], rx: '2 × 30 s', cam: [72, 10],
  gear: [MAT(0, 1.7)],
  pose: (t) => ({ p: mix([0, 0.74, 0.02], [0, 0.85, -0.05], t), r: [mix(116, 128, t), 0, 0], h: { w: [0.26, 0.03, 0.44], hc: [0, 0.82, -0.57], e: [1, -0.3, -0.3] }, f: { w: [0.1, mix(0.16, 0.1, t), -0.55], flat: false, n: [0, 1, 0.2], point: mix(20, 50, t) }, hd: [10, 0, 0] }),
  steps: ['Start on your hands and knees, then lift your hips up and back.', 'Straighten your legs as far as is comfortable.', 'Press your chest toward your thighs and your heels toward the floor.', 'Hold and breathe.'],
  tip: 'Pedal your heels one at a time to ease into the calf stretch.',
});

export const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

// Workout types. kind: 'c' (calisthenics) or 's' (stretch); no kind means weights.
// The bodyweight moves from the weights list also count as calisthenics.
for (const id of ['push-up', 'diamond-push-up', 'chest-dip', 'pull-up', 'chin-up', 'superman', 'pike-push-up', 'bench-dip', 'dead-hang',
  'crunch', 'leg-raise', 'hanging-knee-raise', 'reverse-crunch', 'plank', 'mountain-climber', 'bicycle-crunch', 'glute-bridge',
  'donkey-kick', 'step-up', 'wall-sit', 'nordic-curl', 'jump-rope']) byId[id].cal = true;
export const inKind = (e, kind) => (kind === 'c' ? e.cal || e.kind === 'c' : kind === 's' ? e.kind === 's' : !e.kind);

// Training goals: a curated plan built from the exercises above, across all workout types.
// Each part is [heading, exercise ids]. muscles are lit on the figure.
export const GOALS = [
  { id: 'jump', name: 'Jump Higher', blurb: 'Leg strength plus explosive jump drills', view: 30,
    muscles: ['quads', 'glutes', 'hamstrings', 'calves'],
    parts: [['Build strength', ['back-squat', 'bulgarian-split-squat', 'hip-thrust', 'romanian-deadlift', 'single-leg-calf-raise']],
      ['Train the jump', ['jump-squat', 'box-jump', 'tuck-jump', 'jump-rope']],
      ['Stay loose', ['hip-flexor-lunge', 'wall-calf-stretch']]] },
  { id: 'sprint', name: 'Run Faster', blurb: 'Hip drive, hamstrings and a stiff core', view: 150,
    muscles: ['glutes', 'hamstrings', 'quads', 'calves', 'core'],
    parts: [['Build strength', ['hip-thrust', 'reverse-lunge', 'step-up', 'single-leg-rdl', 'nordic-curl', 'calf-raise']],
      ['Speed drills', ['high-knees', 'mountain-climber', 'jump-rope']],
      ['Stay loose', ['hip-flexor-lunge', 'forward-fold', 'standing-quad-stretch']]] },
  { id: 'core', name: 'Stronger Core', blurb: 'Bracing, rotation and lower-back support', view: 20,
    muscles: ['core', 'back.lower'],
    parts: [['Brace and hold', ['plank', 'side-plank', 'hollow-hold', 'dead-bug', 'bird-dog']],
      ['Move under control', ['leg-raise', 'hanging-knee-raise', 'bicycle-crunch', 'russian-twist', 'woodchopper']],
      ['Stay loose', ['cobra', 'cat-cow']]] },
  { id: 'posture', name: 'Better Posture', blurb: 'Strengthen the upper back, open the chest', view: 160,
    muscles: ['back.upper', 'back.traps', 'shoulders.rear', 'back.lower', 'core'],
    parts: [['Strengthen the back', ['face-pull', 'reverse-fly', 'seated-cable-row', 'inverted-row', 'prone-y-raise', 'wall-slide']],
      ['Support the spine', ['superman', 'bird-dog', 'plank']],
      ['Open up', ['chest-opener', 'upper-back-stretch', 'neck-tilt', 'hip-flexor-lunge']]] },
];
for (const g of GOALS) for (const [, ids] of g.parts) for (const id of ids) if (!byId[id]) throw new Error('Unknown exercise in goal: ' + id);
export const goalItems = (g, sex) => g.parts.flatMap(([, ids]) => ids.map((id) => byId[id])).filter((e) => !sex || !e.only || e.only === sex);

// An exercise marked only: 'f' or only: 'm' is listed for that figure alone.
export function listFor(groupId, region, sex, kind) {
  return EXERCISES.filter((e) => (!kind || inKind(e, kind)) && (!sex || !e.only || e.only === sex) && e.t.some((m) => (region ? m === groupId + '.' + region : m === groupId || m.startsWith(groupId + '.'))));
}
