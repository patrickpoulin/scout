// Rules and physics for Meow-mba Mentality. No drawing here, so it can be tested on its own.
// Metres and seconds. The rim's middle is at x 0, z 0; z grows from the hoop towards the far end.

export const HOOP = { y: 3.05, r: 0.3, tube: 0.022 }; // a touch wider than a real rim
export const BOARD = { x: 0.92, low: 2.92, high: 4.02, front: -0.4, back: -0.46 };
export const BALL = 0.14;

export const TUNE = {
  gravity: 15, // stronger than real life, so shots don't hang about
  lives: 3,
  streak: 3, // clean shots in a row that start Mamba Mode
  goal: 40, // baskets in a full tour of the court
  hand: 1.42, // height the ball leaves Scout's paws
  power: [0.25, 0.125], // how far off a swipe's length can be, first shot and fortieth
  aim: [0.21, 0.11], // the same for its direction, in radians
  rimBounce: 0.42,
  boardBounce: 0.6,
  floorBounce: 0.62,
  cheer: 0.85, // seconds before the next shot
  patience: 7, // seconds before a stuck ball counts as a miss
};

// The tour. `turn` swings the camera, which puts the hoop off to one side.
export const SPOTS = [
  { name: 'Free throw', x: 0, z: 4.3, points: 1, shots: 3, turn: 0 },
  { name: 'Left elbow', x: -2.5, z: 4, points: 2, shots: 2, turn: 0 },
  { name: 'Right elbow', x: 2.5, z: 4, points: 2, shots: 2, turn: 0 },
  { name: 'Left side', x: -4.3, z: 2.4, points: 2, shots: 2, turn: 0.6 },
  { name: 'Right baseline', x: 4.9, z: 0.9, points: 2, shots: 2, turn: -0.6 },
  { name: 'Top of the arc', x: 0, z: 7.6, points: 3, shots: 3, turn: 0 },
  { name: 'Left wing', x: -5.4, z: 5.4, points: 3, shots: 3, turn: -0.8 },
  { name: 'Right wing', x: 5.4, z: 5.4, points: 3, shots: 3, turn: 0.8 },
  { name: 'Free throw', x: 0, z: 4.3, points: 1, shots: 2, turn: 0.5 },
  { name: 'Left corner', x: -7, z: 0.6, points: 3, shots: 2, turn: 0.8 },
  { name: 'Right corner', x: 7, z: 0.6, points: 3, shots: 2, turn: -0.8 },
  { name: 'Way downtown', x: 0, z: 9.8, points: 3, shots: 3, turn: 0 },
  { name: 'Free throw', x: 0, z: 4.3, points: 1, shots: 1, turn: -0.5 },
  { name: 'The logo', x: -3, z: 12, points: 3, shots: 3, turn: 1 },
  { name: 'Half court', x: 0, z: 14, points: 3, shots: 4, turn: -1 },
  { name: 'Full court', x: 0, z: 23.5, points: 3, shots: 3, turn: 0 },
];

const STEP = 1 / 240;
const lerp = (a, b, k) => a + (b - a) * k;
export const distance = (s) => Math.hypot(s.x, s.z);

export function createGame(rng = Math.random) {
  return {
    rng, phase: 'ready', score: 0, baskets: 0, lives: TUNE.lives, streak: 0, mamba: false,
    at: 0, made: 0, spot: SPOTS[0], ball: held(SPOTS[0]),
    touched: false, banked: false, scored: false, done: false, good: false, long: 0, wide: 0, air: 0, wait: 0, events: [], spare: 0,
  };
}

function held(s) {
  return { x: s.x, y: TUNE.hand, z: s.z, vx: 0, vy: 0, vz: 0, spin: 0 };
}

// How long a swipe this shot wants (a share of the screen's height), and how much it forgives.
export function wanted(g) {
  const far = Math.min(1, Math.max(0, (distance(g.spot) - 4.3) / 19.2));
  const hard = Math.min(1.4, g.baskets / TUNE.goal);
  return {
    length: 0.22 + 0.19 * far ** 0.7,
    power: lerp(...TUNE.power, hard),
    aim: lerp(...TUNE.aim, hard),
  };
}

// Small slips stay near the rim. Big ones really sail.
const slip = (u) => 0.1 * u + 0.09 * u * u * u;

// `length` is a share of the screen's height; `angle` is how far right of the hoop it pointed.
export function shoot(g, length, angle) {
  if (g.phase !== 'ready') return false;
  const want = wanted(g);
  const clamp = (u) => Math.max(-3.2, Math.min(3.2, u));
  const long = clamp((length / want.length - 1) / want.power);
  const wide = clamp(angle / want.aim);
  Object.assign(g.ball, held(g.spot), throwAt(g.spot, slip(long), slip(wide)));
  Object.assign(g, { phase: 'fly', touched: false, banked: false, scored: false, done: false, air: 0, long, wide });
  g.good = Math.abs(long) < 0.95 && Math.abs(wide) < 0.95;
  g.events.push({ type: 'launch' });
  return true;
}

// The speed that carries the ball to a point `long` past and `wide` to the right of the rim's middle.
function throwAt(s, long, wide) {
  const d = distance(s);
  const fx = -s.x / d; // towards the hoop
  const fz = -s.z / d;
  const tx = fx * long - fz * wide - s.x;
  const tz = fz * long + fx * wide - s.z;
  const run = Math.hypot(tx, tz);
  const angle = lerp(1.08, 0.81, Math.min(1, (d - 4) / 19)); // flatter from far out, to stay in view
  const rise = HOOP.y - TUNE.hand;
  const flat = Math.sqrt((TUNE.gravity * run * run) / (2 * (run * Math.tan(angle) - rise)));
  return { vx: (tx / run) * flat, vz: (tz / run) * flat, vy: flat * Math.tan(angle) };
}

// --- Flight ------------------------------------------------------------------

// Pushes the ball off the point (x, y, z). Returns how hard it hit.
function bounce(b, x, y, z, gap, spring) {
  const dx = b.x - x;
  const dy = b.y - y;
  const dz = b.z - z;
  const d = Math.hypot(dx, dy, dz) || 0.0001;
  if (d >= gap) return 0;
  const n = [dx / d, dy / d, dz / d];
  b.x = x + n[0] * gap;
  b.y = y + n[1] * gap;
  b.z = z + n[2] * gap;
  const into = b.vx * n[0] + b.vy * n[1] + b.vz * n[2];
  if (into >= 0) return 0;
  const k = -(1 + spring) * into;
  b.vx += k * n[0];
  b.vy += k * n[1];
  b.vz += k * n[2];
  return -into;
}

function hitRim(b) {
  const out = Math.hypot(b.x, b.z) || 0.0001;
  return bounce(b, (b.x / out) * HOOP.r, HOOP.y, (b.z / out) * HOOP.r, BALL + HOOP.tube, TUNE.rimBounce);
}

const within = (v, a, b) => Math.min(b, Math.max(a, v));

function hitBoard(b) {
  const x = within(b.x, -BOARD.x, BOARD.x);
  const y = within(b.y, BOARD.low, BOARD.high);
  const z = within(b.z, BOARD.back, BOARD.front);
  return bounce(b, x, y, z, BALL, TUNE.boardBounce);
}

function tick(g) {
  if (g.phase === 'ready' || g.phase === 'over') return;
  const b = g.ball;
  const wasAbove = b.y >= HOOP.y;
  b.vy -= TUNE.gravity * STEP;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  b.z += b.vz * STEP;
  b.spin += STEP * 5;
  g.air += STEP;

  const board = hitBoard(b);
  if (board > 0.4) {
    if (!g.scored) g.banked = true;
    g.events.push({ type: 'board', force: board });
  }
  if (!g.scored) {
    const rim = hitRim(b);
    if (rim) g.touched = true;
    if (rim > 0.4) g.events.push({ type: 'rim', force: rim });
  }
  // A shot let go in the gold may rattle, but it always drops.
  if (g.good && !g.scored && (g.touched || g.banked) && b.y > HOOP.y - 0.05) {
    b.vx -= (b.x * 90 + b.vx * 9) * STEP;
    b.vz -= (b.z * 90 + b.vz * 9) * STEP;
  }
  if (!g.done && wasAbove && b.y < HOOP.y && Math.hypot(b.x, b.z) < HOOP.r) basket(g);
  // The net takes the pace off.
  if (g.scored && b.y > HOOP.y - 0.45) {
    b.vx *= 1 - 14 * STEP;
    b.vz *= 1 - 14 * STEP;
    b.vy = Math.max(b.vy, -3.2);
  }
  if (b.y < BALL && b.vy < 0) {
    g.events.push({ type: 'floor', force: -b.vy });
    b.y = BALL;
    b.vy *= -TUNE.floorBounce;
  }
  if (!g.done && ((b.vy < 0 && b.y < HOOP.y - 0.5 && g.air > 0.3) || g.air > TUNE.patience)) miss(g);
  if (g.done && (g.wait -= STEP) <= 0) next(g);
}

function basket(g) {
  const clean = !g.touched && !g.banked;
  const was = g.mamba;
  Object.assign(g, { scored: true, done: true, wait: TUNE.cheer });
  g.streak = clean ? g.streak + 1 : 0;
  g.mamba = clean && (was || g.streak >= TUNE.streak);
  const points = g.spot.points * (was ? 2 : 1);
  g.score += points;
  g.baskets++;
  g.made++;
  g.events.push({ type: 'score', points, clean, bank: g.banked, streak: g.streak });
  if (g.mamba && !was) {
    const healed = g.lives < TUNE.lives;
    if (healed) g.lives++;
    g.events.push({ type: 'mamba', healed });
  }
  if (g.baskets === TUNE.goal) g.events.push({ type: 'goal' });
}

function miss(g) {
  g.done = true;
  g.wait = TUNE.cheer;
  g.streak = 0;
  g.mamba = false;
  g.lives--;
  // Say whichever slip was bigger, so the next swipe can fix it.
  const why = Math.abs(g.long) > Math.abs(g.wide) ? (g.long > 0 ? 'Too long' : 'Too short') : g.wide > 0 ? 'Too far right' : 'Too far left';
  g.events.push({ type: 'miss', why });
}

function next(g) {
  if (g.lives <= 0) {
    g.phase = 'over';
    g.events.push({ type: 'over' });
    return;
  }
  if (g.made >= g.spot.shots) {
    g.made = 0;
    // Past the full tour, Scout shoots from anywhere on or beyond the arc.
    if (g.at < SPOTS.length - 1) g.at++;
    else {
      const far = SPOTS.filter((s) => s.points === 3 && s !== g.spot);
      g.spot = { ...far[Math.floor(g.rng() * far.length)], shots: 1 };
    }
    if (g.baskets < TUNE.goal) g.spot = SPOTS[g.at];
    g.events.push({ type: 'move' });
  }
  g.ball = held(g.spot);
  g.phase = 'ready';
}

export function step(g, dt) {
  g.spare += dt;
  while (g.spare >= STEP) {
    g.spare -= STEP;
    tick(g);
  }
}
