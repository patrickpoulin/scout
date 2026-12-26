// Rules and physics for Meow-amba Mentality. No drawing here, so it can be tested on its own.
// The alley is W units wide. Up is negative y, and Scout only ever climbs.
export const W = 400;

export const TUNE = {
  gravity: 1500,
  power: 9.4, // launch speed for each unit the net is pulled back
  minPull: 24, // shorter pulls are called off
  maxPull: 132,
  radius: 19, // Scout, curled up
  half: 38, // middle of a hoop to its rim
  rim: 4,
  wallBounce: 0.72,
  rimBounce: 0.5,
  awningBounce: 0.6,
  streak: 3, // clean shots in a row that start Mamba Mode
  tiltFrom: 5, // hoops climbed before each surprise turns up
  slideFrom: 10,
  awningFrom: 16,
  fall: 330, // how far below the hoop counts as a miss
  patience: 9, // seconds in the air before a stuck shot counts as a miss
};

const STEP = 1 / 240;
const { radius: R, half: HALF } = TUNE;

export function createGame(rng = Math.random) {
  const g = {
    rng, time: 0, phase: 'sit', score: 0, climbed: 0, streak: 0, mamba: false,
    ball: { x: 110, y: 0, vx: 0, vy: 0, spin: 0 },
    from: makeHoop(110, 0), to: null, awning: null,
    pull: null, rimmed: false, banked: false, air: 0, left: false, events: [], spare: 0,
  };
  g.to = makeHoop(285, -150);
  return g;
}

function makeHoop(x, y, tilt = 0, slide = 0) {
  return { x, y, home: x, tilt, slide, clock: 0, color: Math.abs(Math.round(y)) % 3 };
}

const between = (g, a, b) => a + (b - a) * g.rng();

function nextHoop(g) {
  const { from, climbed } = g;
  const right = from.x < W / 2;
  const hard = Math.min(1, climbed / 40);
  const x = right ? between(g, 235, 335) : between(g, 65, 165);
  const y = from.y - between(g, 115, 175 + hard * 45);
  const tilt = climbed >= TUNE.tiltFrom && g.rng() < 0.45 ? (right ? -1 : 1) * between(g, 0.15, 0.4) : 0;
  const slide = !tilt && climbed >= TUNE.slideFrom && g.rng() < 0.5 ? between(g, 30, 60 + hard * 25) : 0;
  const home = slide ? Math.min(W - 60 - slide, Math.max(60 + slide, x)) : x;
  g.to = makeHoop(home, y, tilt, slide);
  g.awning = null;
  if (!slide && climbed >= TUNE.awningFrom && g.rng() < 0.45) {
    const mid = (from.x + home) / 2;
    g.awning = { x: mid, y: (from.y + y) / 2 - between(g, 0, 40), half: 30, r: 7 };
    // Never leave an awning that can't be beaten.
    if (!findShot(g)) g.awning = null;
  }
}

// --- Flight ------------------------------------------------------------------

export function velocity(pull) {
  const size = Math.hypot(pull.x, pull.y);
  if (size < TUNE.minPull) return null;
  const k = (Math.min(size, TUNE.maxPull) / size) * TUNE.power;
  return { vx: -pull.x * k, vy: -pull.y * k };
}

// Pushes the ball off a round thing at (x, y). Returns how hard it hit.
function bounce(b, x, y, r, spring) {
  const dx = b.x - x;
  const dy = b.y - y;
  const d = Math.hypot(dx, dy) || 0.001;
  if (d >= r + R) return 0;
  const nx = dx / d;
  const ny = dy / d;
  b.x = x + nx * (r + R);
  b.y = y + ny * (r + R);
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return 0;
  b.vx -= (1 + spring) * into * nx;
  b.vy -= (1 + spring) * into * ny;
  return -into;
}

export function ends(h) {
  const x = Math.cos(h.tilt) * HALF;
  const y = Math.sin(h.tilt) * HALF;
  return [[h.x - x, h.y - y], [h.x + x, h.y + y]];
}

// How far past the hoop's mouth a point is, and how far along it.
function mouth(h, x, y) {
  const c = Math.cos(h.tilt);
  const s = Math.sin(h.tilt);
  return { along: (x - h.x) * c + (y - h.y) * s, past: (y - h.y) * c - (x - h.x) * s };
}

function entered(h, b, x, y) {
  const a = mouth(h, x, y);
  const z = mouth(h, b.x, b.y);
  return a.past < 0 && z.past >= 0 && Math.abs(z.along) < HALF - 4;
}

// Moves the ball one small step. Returns what it touched.
function fly(g, b, left) {
  const x = b.x;
  const y = b.y;
  b.vy += TUNE.gravity * STEP;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  const hit = { wall: 0, rim: 0, awning: 0, into: null };
  if (b.x < R || b.x > W - R) {
    hit.wall = Math.abs(b.vx);
    b.vx = (b.x < R ? 1 : -1) * Math.abs(b.vx) * TUNE.wallBounce;
    b.x = Math.min(W - R, Math.max(R, b.x));
  }
  if (entered(g.to, b, x, y)) hit.into = g.to;
  else if (left && entered(g.from, b, x, y)) hit.into = g.from;
  if (hit.into) return hit;
  for (const h of left ? [g.to, g.from] : [g.to]) {
    for (const [ex, ey] of ends(h)) hit.rim = Math.max(hit.rim, bounce(b, ex, ey, TUNE.rim, TUNE.rimBounce));
  }
  const a = g.awning;
  if (a) hit.awning = bounce(b, Math.min(a.x + a.half, Math.max(a.x - a.half, b.x)), a.y, a.r, TUNE.awningBounce);
  return hit;
}

const clearOf = (h, b) => Math.hypot(b.x - h.x, b.y - h.y) > HALF + R + TUNE.rim + 2;

// The dotted line: where a pull would send Scout, walls included.
export function preview(g, pull, seconds, gap = 0.045) {
  const v = velocity(pull);
  if (!v) return [];
  const b = { x: g.from.x, y: g.from.y, ...v };
  const dots = [];
  for (let t = STEP; t < seconds; t += STEP) {
    b.vy += TUNE.gravity * STEP;
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    if (b.x < R || b.x > W - R) {
      b.vx *= -TUNE.wallBounce;
      b.x = Math.min(W - R, Math.max(R, b.x));
    }
    if (t >= (dots.length + 1) * gap) dots.push([b.x, b.y]);
  }
  return dots;
}

// Looks for a pull that scores with the hoops where they are now.
export function findShot(g, clean = false) {
  for (let size = 60; size <= TUNE.maxPull; size += 6) {
    for (let a = -1.2; a <= 1.2; a += 0.05) {
      const pull = { x: -Math.sin(a) * size, y: Math.cos(a) * size };
      const b = { x: g.from.x, y: g.from.y, ...velocity(pull) };
      let left = false;
      for (let i = 0; i < 480 && b.y < g.from.y + 60; i++) {
        left ||= clearOf(g.from, b);
        const hit = fly(g, b, left);
        if (hit.into === g.to) return pull;
        if (hit.into || (clean && hit.rim)) break;
      }
    }
  }
  return null;
}

// --- Playing -----------------------------------------------------------------

export function aim(g, pull) {
  if (g.phase === 'sit') g.pull = pull;
}

export function release(g) {
  const v = g.phase === 'sit' && g.pull && velocity(g.pull);
  g.pull = null;
  if (!v) return false;
  Object.assign(g.ball, { x: g.from.x, y: g.from.y, ...v });
  Object.assign(g, { phase: 'fly', rimmed: false, banked: false, air: 0, left: false });
  g.events.push({ type: 'launch', force: Math.hypot(v.vx, v.vy) });
  return true;
}

function sitIn(g, hoop) {
  g.phase = 'sit';
  hoop.slide = 0;
  hoop.home = hoop.x;
  Object.assign(g.ball, { x: hoop.x, y: hoop.y, vx: 0, vy: 0, spin: 0 });
}

function scored(g) {
  const clean = !g.rimmed;
  g.streak = clean ? g.streak + 1 : 0;
  const was = g.mamba;
  g.mamba = clean && (was || g.streak >= TUNE.streak);
  const points = (1 + (clean ? 1 : 0) + (g.banked ? 1 : 0)) * (was && clean ? 2 : 1);
  g.score += points;
  g.climbed++;
  const old = g.from;
  g.from = g.to;
  sitIn(g, g.from);
  nextHoop(g);
  g.events.push({ type: 'score', points, clean, bank: g.banked, streak: g.streak, old });
  if (g.mamba && !was) g.events.push({ type: 'mamba' });
}

function missed(g) {
  if (g.mamba) {
    // Cats land on their feet: Mamba Mode is spent to try the shot again.
    g.mamba = false;
    g.streak = 0;
    sitIn(g, g.from);
    g.events.push({ type: 'saved' });
    return;
  }
  g.phase = 'over';
  g.events.push({ type: 'over' });
}

function tick(g) {
  g.time += STEP;
  const h = g.to;
  if (h.slide) {
    h.clock += STEP;
    h.x = h.home + Math.sin(h.clock * 1.5) * h.slide;
  }
  if (g.phase !== 'fly') return;
  const b = g.ball;
  g.air += STEP;
  g.left ||= clearOf(g.from, b);
  const hit = fly(g, b, g.left);
  b.spin += (b.vx / 60) * STEP * 1.6;
  if (hit.into === g.to) return void scored(g);
  if (hit.into) {
    sitIn(g, g.from);
    g.events.push({ type: 'back' });
    return;
  }
  if (hit.wall > 40) {
    g.banked = true;
    g.events.push({ type: 'wall', force: hit.wall });
  }
  if (hit.rim) {
    g.rimmed = true;
    if (hit.rim > 40) g.events.push({ type: 'rim', force: hit.rim });
  }
  if (hit.awning > 40) g.events.push({ type: 'awning', force: hit.awning });
  if (b.y > g.from.y + TUNE.fall || g.air > TUNE.patience) missed(g);
}

export function step(g, dt) {
  g.spare += dt;
  while (g.spare >= STEP) {
    g.spare -= STEP;
    tick(g);
  }
}
