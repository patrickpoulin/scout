// Scout Jams: table layout, physics and scoring. No drawing and no DOM, so tests can run it in Node.
// Distances are table units (the ball is 20 wide). y grows downwards.

export const TUNE = {
  gravity: 900,
  bounce: 0.42,
  topSpeed: 1500,
  flipSpeed: 19, // radians per second
  bumperKick: 430,
  slingKick: 400,
  plungeMin: 900,
  plungeMax: 1480,
  plungeTime: 0.9, // seconds of holding for a full pull
  quarters: 4, // balls per game
  saveTime: 10, // a ball lost this soon after launch comes back, once per quarter
  mambaTime: 24,
  popsPerLetter: 10,
  mambaStreak: 3, // buckets in Mamba Mode per bonus
  mambaBonus: 8,
  sweetSpot: 0.3, // half-width of the free throw target; the marker sweeps -1 to 1
  freeThrows: 2,
};

export const W = 400;
export const H = 745;
export const BALL = 10;
export const MID = 184; // middle of the playfield; the launch lane is to the right of it
export const LANE = { x: 380, y: 690 };
export const HOOP = { x: MID, y: 212, half: 31, post: 4 };
export const LINE = { x: MID, y: 400 }; // free throw line
export const FLIP = { x: 80, y: 620, length: 60, r: 10, rest: 0.5, up: -0.5 };
export const BUMPERS = [
  { x: 92, y: 208, r: 22 },
  { x: 276, y: 208, r: 22 },
  { x: MID, y: 92, r: 20 },
];
export const TARGETS = [
  { x: 8, y: 410 }, { x: 8, y: 452 }, { x: 360, y: 410 }, { x: 360, y: 452 },
].map((t) => ({ ...t, half: 16, side: t.x < MID ? 1 : -1 }));
export const WORD = 'MAMBA';

const mirror = (x) => 2 * MID - x;
export const ARCH = Array.from({ length: 49 }, (_, i) => {
  const a = Math.PI * (1 + i / 48);
  return [201 + Math.cos(a) * 193, 180 + Math.sin(a) * 166];
});

const seg = (x0, y0, x1, y1, r = 0, extra) => ({ x0, y0, x1, y1, r, ...extra });
const both = (x0, y0, x1, y1, r, extra) => [
  seg(x0, y0, x1, y1, r, extra),
  seg(mirror(x0), y0, mirror(x1), y1, r, extra),
];

// Rails that are drawn as well as bounced off.
export const RAILS = [
  ...both(11, 284, 45, 300, 3), // roof of a corner pocket
  ...both(45, 300, 45, 340, 3), // lip of a corner pocket
  ...both(34, 522, 34, 574, 3), // between outlane and inlane
  ...both(34, 574, 98, 608, 3),
];
export const SLINGS = [
  [[66, 498], [66, 550], [104, 572]],
  [[mirror(66), 498], [mirror(66), 550], [mirror(104), 572]],
];
export const GATE = seg(363, 186, 391, 140, 2);
const WALLS = [
  ...ARCH.slice(1).map((p, i) => seg(ARCH[i][0], ARCH[i][1], p[0], p[1])),
  seg(8, 180, 8, H + 60),
  seg(394, 180, 394, H + 60),
  seg(363, 188, 363, H + 60, 3),
  ...RAILS,
  ...SLINGS.flatMap(([a, b, c], side) => [
    seg(...a, ...b, 4),
    seg(...b, ...c, 4),
    seg(...a, ...c, 4, { sling: side }),
  ]),
];
for (const w of WALLS) {
  w.top = Math.min(w.y0, w.y1) - 20;
  w.bottom = Math.max(w.y0, w.y1) + 20;
}
const POSTS = [-1, 1].map((s) => ({ x: HOOP.x + s * HOOP.half, y: HOOP.y, r: HOOP.post }));

export function createGame(seed = Date.now()) {
  const g = {
    rng: seed >>> 0 || 1,
    t: 0,
    phase: 'lane', // lane, live, three, foul, done
    quarter: 1,
    score: 0,
    ones: 0,
    twos: 0,
    threes: 0,
    mambas: 0,
    letters: 0,
    pops: 0,
    mamba: 0, // seconds left
    streak: 0,
    fouls: [false, false, false, false],
    ball: { ...LANE, vx: 0, vy: 0, roll: 0 },
    gated: false, // the lane gate shuts once the ball is on the court
    pulling: false,
    charge: 0,
    saver: TUNE.saveTime,
    stuck: 0,
    shot: null,
    flippers: [-1, 1].map((side) => ({
      side, x: MID + side * FLIP.x, y: FLIP.y, angle: FLIP.rest, spin: 0, up: false,
    })),
    events: [],
  };
  return g;
}

function random(g) {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const emit = (g, type, more) => g.events.push({ type, x: g.ball.x, y: g.ball.y, ...more });

// --- Controls ----------------------------------------------------------------

export function flip(g, side, up) {
  const f = g.flippers[side < 0 ? 0 : 1];
  if (up && !f.up) emit(g, 'flip');
  f.up = up;
}

// The one-button action: pull the plunger, or take a free throw.
export function press(g) {
  if (g.phase === 'lane' && resting(g)) g.pulling = true;
  else if (g.phase === 'foul' && g.shot.stage === 'aim') shoot(g);
}

export function release(g) {
  if (!g.pulling) return;
  g.pulling = false;
  g.ball.vy = -(TUNE.plungeMin + (TUNE.plungeMax - TUNE.plungeMin) * g.charge);
  emit(g, 'launch', { power: g.charge });
  g.charge = 0;
}

const resting = (g) => g.ball.y > LANE.y - 3 && Math.abs(g.ball.vy) < 60;
export const ready = (g) => g.phase === 'lane' && resting(g);

// --- Scoring -----------------------------------------------------------------

function points(g, n, kind) {
  const worth = n * (g.mamba > 0 ? 2 : 1);
  g.score += worth;
  emit(g, 'score', { kind, points: worth });
}

function letter(g) {
  if (g.mamba > 0) return;
  g.letters++;
  emit(g, 'letter', { index: g.letters - 1 });
  if (g.letters === WORD.length) {
    g.letters = 0;
    g.pops = 0;
    g.streak = 0;
    g.mamba = TUNE.mambaTime;
    g.mambas++;
    emit(g, 'mamba');
  }
}

function bucket(g, n) {
  if (n === 3) g.threes++;
  else g.twos++;
  points(g, n, n === 3 ? 'three' : 'two');
  if (g.mamba > 0) {
    if (++g.streak % TUNE.mambaStreak === 0) {
      g.score += TUNE.mambaBonus;
      emit(g, 'bonus', { points: TUNE.mambaBonus });
    }
  } else letter(g);
  dropFromNet(g);
}

// The net feeds the ball to one side, so a bucket never drops it straight down the drain.
function dropFromNet(g) {
  const b = g.ball;
  g.phase = 'live';
  b.x = HOOP.x + (b.x - HOOP.x) * 0.4;
  b.y = HOOP.y + 6;
  b.vx = (random(g) < 0.5 ? -1 : 1) * (75 + random(g) * 45);
  b.vy = 130;
}

// --- Free throws and threes ----------------------------------------------------

export function aimAt(shot) {
  return Math.sin(shot.t * (shot.n === 0 ? 2.7 : 3.6) - Math.PI / 2);
}

function startFoul(g) {
  g.fouls.fill(false);
  g.phase = 'foul';
  g.shot = { stage: 'walk', t: 0, n: 0, made: [], from: { x: g.ball.x, y: g.ball.y } };
  emit(g, 'foul');
}

function shoot(g) {
  const s = g.shot;
  s.good = Math.abs(aimAt(s)) <= TUNE.sweetSpot;
  s.lean = Math.sign(aimAt(s)) || 1;
  s.stage = 'fly';
  s.t = 0;
  s.from = { ...LINE };
  emit(g, 'shoot');
}

function glide(g, from, to, u, lift) {
  const v = 1 - u;
  g.ball.x = from.x + (to.x - from.x) * u;
  g.ball.y = v * v * from.y + 2 * v * u * lift + u * u * to.y;
  g.ball.roll += 0.12;
}

function stepShot(g, dt) {
  const s = g.shot;
  s.t += dt;
  if (g.phase === 'three') {
    if (s.t < 0.4) return;
    if (!s.shot) {
      s.shot = true;
      emit(g, 'shoot');
    }
    const u = Math.min(1, (s.t - 0.4) / 0.9);
    glide(g, s.from, { x: HOOP.x, y: HOOP.y }, u, -60);
    if (u === 1) {
      g.shot = null;
      bucket(g, 3);
    }
    return;
  }
  if (s.stage === 'walk') {
    const u = Math.min(1, s.t / 0.7);
    glide(g, s.from, LINE, u, Math.min(s.from.y, LINE.y) - 60);
    if (u === 1) Object.assign(s, { stage: 'aim', t: 0 });
  } else if (s.stage === 'fly') {
    const u = Math.min(1, s.t / 0.75);
    const to = { x: HOOP.x + (s.good ? 0 : s.lean * HOOP.half), y: HOOP.y - (s.good ? 0 : 12) };
    glide(g, s.from, to, u, 0);
    if (u < 1) return;
    if (s.good) {
      g.ones++;
      points(g, 1, 'one');
    } else emit(g, 'miss');
    s.made.push(s.good);
    s.n++;
    if (s.n < TUNE.freeThrows) {
      Object.assign(s, { stage: 'walk', t: 0, from: { x: g.ball.x, y: g.ball.y } });
      return;
    }
    g.shot = null;
    if (s.good) dropFromNet(g);
    else {
      g.phase = 'live';
      g.ball.vx = s.lean * 130;
      g.ball.vy = -220;
    }
  }
}

// --- Physics -------------------------------------------------------------------

// Push the ball out of a surface and bounce it. Returns the impact speed, or 0.
function hit(b, px, py, reach, bounce, sx = 0, sy = 0) {
  let nx = b.x - px;
  let ny = b.y - py;
  const d = Math.hypot(nx, ny);
  if (d >= reach) return 0;
  if (d < 1e-6) {
    nx = 0;
    ny = -1;
  } else {
    nx /= d;
    ny /= d;
  }
  b.x = px + nx * reach;
  b.y = py + ny * reach;
  const into = (b.vx - sx) * nx + (b.vy - sy) * ny;
  if (into >= 0) return 0.001;
  const e = -into < 40 ? 0 : bounce; // settle instead of jittering
  b.vx -= (1 + e) * into * nx;
  b.vy -= (1 + e) * into * ny;
  return -into;
}

function nearest(b, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const u = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.y - y0) * dy) / (dx * dx + dy * dy)));
  return [x0 + dx * u, y0 + dy * u, u];
}

function kick(b, px, py, speed) {
  const d = Math.hypot(b.x - px, b.y - py) || 1;
  const nx = (b.x - px) / d;
  const ny = (b.y - py) / d;
  const out = b.vx * nx + b.vy * ny;
  if (out < speed) {
    b.vx += (speed - out) * nx;
    b.vy += (speed - out) * ny;
  }
}

function moveFlippers(g, dt) {
  for (const f of g.flippers) {
    const goal = f.up ? FLIP.up : FLIP.rest;
    const old = f.angle;
    const most = TUNE.flipSpeed * (f.up ? 1 : 0.6) * dt;
    f.angle += Math.max(-most, Math.min(most, goal - old));
    f.spin = (f.angle - old) / dt;
  }
}

export function tip(f) {
  return [f.x - f.side * Math.cos(f.angle) * FLIP.length, f.y + Math.sin(f.angle) * FLIP.length];
}

function micro(g, dt) {
  moveFlippers(g, dt);
  if (g.phase !== 'live' && g.phase !== 'lane') return;
  const b = g.ball;
  if (g.pulling) {
    g.charge = Math.min(1, g.charge + dt / TUNE.plungeTime);
    b.x = LANE.x;
    b.y = LANE.y;
    b.vx = b.vy = 0;
    return;
  }
  const oldY = b.y;
  b.vy += TUNE.gravity * dt;
  const v = Math.hypot(b.vx, b.vy);
  if (v > TUNE.topSpeed) {
    b.vx *= TUNE.topSpeed / v;
    b.vy *= TUNE.topSpeed / v;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.roll += (b.vx / BALL) * dt;

  for (const w of WALLS) {
    if (b.y < w.top || b.y > w.bottom) continue;
    const [px, py, u] = nearest(b, w.x0, w.y0, w.x1, w.y1);
    const force = hit(b, px, py, BALL + w.r, TUNE.bounce);
    // Only the face kicks. A kick off the bottom corners could rally between the two slings for ever.
    if (w.sling !== undefined && force > 60 && u > 0.08 && u < 0.88) {
      kick(b, px, py, TUNE.slingKick);
      emit(g, 'sling', { side: w.sling });
    } else if (force > 220) emit(g, 'wall', { force });
  }

  if (g.phase === 'lane') {
    if (b.x > 366 && b.y > LANE.y) {
      b.y = LANE.y;
      b.vy = b.vy > 90 ? -b.vy * 0.3 : 0;
    }
    if (b.x < 350) {
      g.phase = 'live';
      g.gated = true;
    }
    return;
  }

  if (g.gated) {
    const [px, py] = nearest(b, GATE.x0, GATE.y0, GATE.x1, GATE.y1);
    hit(b, px, py, BALL + GATE.r, TUNE.bounce);
  }

  for (const f of g.flippers) {
    const [tx, ty] = tip(f);
    const [px, py] = nearest(b, f.x, f.y, tx, ty);
    // Speed of the paw at the point of contact.
    const sx = (py - f.y) * f.side * f.spin;
    const sy = Math.abs(px - f.x) * f.spin;
    hit(b, px, py, BALL + FLIP.r, 0.25, sx, sy);
  }

  BUMPERS.forEach((p, i) => {
    if (!hit(b, p.x, p.y, BALL + p.r, 0.6)) return;
    kick(b, p.x, p.y, TUNE.bumperKick);
    b.vx += (random(g) - 0.5) * 60;
    emit(g, 'pop', { index: i });
    if (g.mamba <= 0 && ++g.pops % TUNE.popsPerLetter === 0) letter(g);
  });

  // The ball flies up past the rim, like a real shot, and only meets it on the way down.
  if (b.vy > 0) {
    for (const p of POSTS) if (hit(b, p.x, p.y, BALL + p.r, 0.5) > 60) emit(g, 'rim');
    if (oldY < HOOP.y && b.y >= HOOP.y && Math.abs(b.x - HOOP.x) < HOOP.half) {
      bucket(g, 2);
      return;
    }
  }

  // Corner pockets.
  if (b.y > 296 && b.y < 326 && (b.x < 42 || b.x > mirror(42))) {
    const left = b.x < MID;
    b.x = left ? 26 : mirror(26);
    b.y = 316;
    b.vx = b.vy = 0;
    g.phase = 'three';
    g.shot = { t: 0, from: { x: b.x, y: b.y } };
    emit(g, 'pocket');
    return;
  }

  for (let i = 0; i < TARGETS.length; i++) {
    const t = TARGETS[i];
    if (g.fouls[i] || Math.abs(b.y - t.y) > t.half + 4 || (b.x - t.x) * t.side > BALL + 3) continue;
    g.fouls[i] = true;
    emit(g, 'target', { index: i });
    if (g.fouls.every(Boolean)) {
      startFoul(g);
      return;
    }
  }

  if (b.y > H + 30) drain(g);
}

function drain(g) {
  const saved = g.saver > 0 || g.mamba > 0;
  if (!saved && g.quarter === TUNE.quarters) {
    g.phase = 'done';
    emit(g, 'done');
    return;
  }
  if (!saved) g.quarter++;
  emit(g, saved ? 'saved' : 'lost');
  Object.assign(g, { phase: 'lane', gated: false, saver: saved ? 0 : TUNE.saveTime, stuck: 0 });
  g.ball = { ...LANE, vx: 0, vy: 0, roll: 0 };
}

const SUB = 1 / 600;

export function step(g, dt) {
  if (g.phase === 'done') return;
  g.t += dt;
  if (g.shot) stepShot(g, dt);
  for (let left = dt; left > 1e-9; left -= SUB) micro(g, Math.min(SUB, left));
  if (g.phase !== 'live') return;

  g.saver = Math.max(0, g.saver - dt);
  if (g.mamba > 0) {
    g.mamba = Math.max(0, g.mamba - dt);
    if (!g.mamba) {
      g.saver = Math.max(g.saver, 3); // a short grace period after the buzzer
      emit(g, 'mambaOver');
    }
  }
  // Free a ball that has come to rest anywhere but on a raised paw.
  const still = Math.hypot(g.ball.vx, g.ball.vy) < 25 && !g.flippers.some((f) => f.up);
  g.stuck = still ? g.stuck + dt : 0;
  if (g.stuck > 1.2) {
    g.ball.vx = (random(g) - 0.5) * 300;
    g.ball.vy = -300;
    g.stuck = 0;
    emit(g, 'nudge');
  }
}

// A simple player for the title screen and the tests. Call it before every step.
export function autoplay(g, dt) {
  if (ready(g)) {
    if (!g.pulling) {
      press(g);
      g.want = 0.35 + random(g) * 0.65;
    }
    if (g.charge >= g.want) release(g);
  } else if (g.phase === 'foul' && g.shot.stage === 'aim') {
    if (g.shot.t > 0.6 && Math.abs(aimAt(g.shot)) < 0.2 + random(g) * 0.4) press(g);
  }
  const b = g.ball;
  for (const f of g.flippers) {
    f.hold = Math.max(0, (f.hold || 0) - dt);
    const along = (f.x - b.x) * f.side;
    if (!f.hold && !f.up && g.phase === 'live' && b.vy > -20 && b.y > 596 && b.y < 660 && along > 14 && along < 72) {
      if (random(g) < dt * 14 || along > 60) {
        flip(g, f.side, true);
        f.hold = 0.2;
      }
    } else if (!f.hold && f.up) {
      flip(g, f.side, false);
      f.hold = 0.12;
    }
  }
}
