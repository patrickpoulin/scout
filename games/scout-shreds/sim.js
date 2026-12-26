// Scout Shreds: physics and course building. No drawing and no DOM, so tests can run it in Node.
// Distances are world units (Scout is about 95 tall). y grows downwards.

export const TUNE = {
  gravity: 1650,
  jump: 690,
  startSpeed: 300,
  topSpeed: 470,
  rampDistance: 26000, // distance over which speed climbs from start to top
  flipSpeed: 9.6, // radians per second while holding
  holdDelay: 0.17, // a tap shorter than this never starts a flip
  coyote: 0.09, // still allowed to leap this long after leaving an edge
  buffer: 0.13, // a tap this long before landing still counts
  crashTilt: 1.15, // radians away from the slope that count as a wipeout
  zoomTime: 4.5,
  unitsPerMetre: 30,
};

const TAU = Math.PI * 2;
const SIZE = { rock: [46, 34], log: [54, 32], snowman: [40, 62] };

export function createRun(seed = Date.now()) {
  const run = {
    rng: seed >>> 0 || 1,
    t: 0,
    x: 0,
    y: 0,
    vy: 0,
    speed: TUNE.startSpeed,
    angle: 0,
    ground: 'snow', // 'snow', 'rail' or null while airborne
    rail: null,
    airTime: 0,
    turn: 0, // rotation since take-off
    pressed: false,
    held: 0,
    buffered: 0,
    zoom: 0,
    score: 0,
    treats: 0,
    flips: 0,
    chain: 0, // tricks since Scout last touched snow
    chainPoints: 0,
    grind: 0,
    metres: 0,
    dead: null,
    events: [],
    gaps: [],
    kickers: [],
    rails: [],
    things: [], // obstacles
    pickups: [],
    cursor: 900,
    placed: 0,
    lastKind: '',
  };
  run.y = snowY(run, 0);
  run.angle = Math.atan(slopeAt(run, 0));
  build(run);
  return run;
}

function rand(run) {
  // mulberry32
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let n = run.rng;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

export function baseY(x) {
  return 0.4 * x + 62 * Math.sin(x / 430) + 20 * Math.sin(x / 141 + 1);
}

// Snow height including kickers, ignoring gaps.
export function snowY(run, x) {
  let y = baseY(x);
  for (const k of run.kickers) {
    if (x > k.x0 && x <= k.x1) y -= k.h * ((x - k.x0) / (k.x1 - k.x0)) ** 2;
  }
  return y;
}

export function slopeAt(run, x) {
  return (snowY(run, x) - snowY(run, x - 4)) / 4;
}

export function inGap(run, x) {
  return run.gaps.some((g) => x > g.x0 && x < g.x1);
}

export function speedAt(x) {
  const k = Math.min(1, Math.max(0, x) / TUNE.rampDistance);
  return TUNE.startSpeed + (TUNE.topSpeed - TUNE.startSpeed) * k;
}

function railY(r, x) {
  return r.y0 + ((r.y1 - r.y0) * (x - r.x0)) / (r.x1 - r.x0);
}

// --- Course building -------------------------------------------------------

function obstacle(run, x, kind) {
  const [w, h] = SIZE[kind];
  run.things.push({ x, y: baseY(x), w, h, kind, hit: false });
}

function treat(run, x, up, kind = 'fish') {
  run.pickups.push({ x, y: baseY(x) - up, kind, taken: false });
}

function arc(run, mid, span, top, n) {
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    treat(run, mid + (u * span) / 2, 45 + (top - 45) * (1 - u * u));
  }
}

const anyObstacle = (run) => ['rock', 'log', 'snowman'][Math.floor(rand(run) * 3)];

// Each pattern starts at x and returns the x where it ends.
const PATTERNS = {
  treats(run, x) {
    for (let i = 0; i < 5; i++) treat(run, x + i * 48, 38);
    return x + 200;
  },
  single(run, x, v) {
    obstacle(run, x + 60, anyObstacle(run));
    if (rand(run) < 0.6) arc(run, x + 60, v * 0.6, 150, 5);
    return x + 120;
  },
  double(run, x) {
    obstacle(run, x + 40, 'log');
    obstacle(run, x + 110, rand(run) < 0.5 ? 'rock' : 'log');
    return x + 170;
  },
  gap(run, x, v) {
    const w = v * (0.42 + rand(run) * 0.16);
    run.gaps.push({ x0: x, x1: x + w });
    arc(run, x + w / 2, w, 150, 5);
    return x + w + 40;
  },
  kicker(run, x, v) {
    run.kickers.push({ x0: x, x1: x + 150, h: 48 });
    for (let i = 0; i < 5; i++) treat(run, x + 230 + i * 50, 185 - Math.abs(i - 1.5) * 14);
    return x + 150 + v * 0.75;
  },
  canyon(run, x, v) {
    const w = v * (0.62 + rand(run) * 0.16);
    run.kickers.push({ x0: x, x1: x + 150, h: 48 });
    run.gaps.push({ x0: x + 150, x1: x + 150 + w });
    arc(run, x + 150 + w / 2, w, 200, 6);
    return x + 150 + w + v * 0.35;
  },
  books(run, x, v) {
    const len = v * (1.1 + rand(run) * 0.6);
    const x1 = x + len;
    run.rails.push({ x0: x, x1, y0: baseY(x) - 82, y1: baseY(x1) - 82, hue: Math.floor(rand(run) * 5) });
    obstacle(run, x + len * 0.42, anyObstacle(run));
    const r = run.rails[run.rails.length - 1];
    for (let i = 1; i < 6; i++) {
      const tx = x + (len * i) / 6;
      run.pickups.push({ x: tx, y: railY(r, tx) - 38, kind: 'fish', taken: false });
    }
    return x1 + v * 0.3;
  },
  flower(run, x) {
    treat(run, x + 40, 95, 'flower');
    return x + 60;
  },
};

// The first few patterns teach the controls in order.
const LESSONS = ['single', 'treats', 'kicker', 'single', 'gap', 'books', 'flower', 'single'];

function choose(run) {
  const n = run.placed;
  if (n < LESSONS.length) return LESSONS[n];
  if (n % 13 === 0) return 'flower';
  const hard = Math.min(1, run.cursor / TUNE.rampDistance);
  const bag = [
    ['treats', 0.8],
    ['single', 2],
    ['gap', 1.6],
    ['kicker', 1.3],
    ['books', 1.5],
    ['double', hard * 2.4],
    ['canyon', 0.3 + hard * 1.8],
  ].filter(([k]) => k !== run.lastKind);
  let r = rand(run) * bag.reduce((s, b) => s + b[1], 0);
  for (const [k, w] of bag) if ((r -= w) < 0) return k;
  return 'single';
}

export function build(run) {
  while (run.cursor < run.x + 3200) {
    const kind = choose(run);
    const v = speedAt(run.cursor);
    const end = PATTERNS[kind](run, run.cursor, v);
    const hard = Math.min(1, run.cursor / TUNE.rampDistance);
    run.cursor = end + v * (1.35 - hard * 0.35 + rand(run) * 0.4);
    run.lastKind = kind;
    run.placed++;
  }
  const old = run.x - 900;
  for (const key of ['gaps', 'kickers', 'rails']) run[key] = run[key].filter((o) => o.x1 > old);
  for (const key of ['things', 'pickups']) run[key] = run[key].filter((o) => o.x > old);
}

// --- Input -----------------------------------------------------------------

export function press(run) {
  run.pressed = true;
  run.held = 0;
  run.buffered = TUNE.buffer;
}

export function release(run) {
  run.pressed = false;
  run.held = 0;
}

// --- Step ------------------------------------------------------------------

function say(run, type, data = {}) {
  run.events.push({ type, ...data });
}

function leap(run, slope) {
  run.vy = Math.min(slope * run.speed, run.vy) - TUNE.jump;
  run.ground = null;
  run.rail = null;
  run.buffered = 0;
  run.airTime = TUNE.coyote; // no second leap from coyote time
  run.turn = 0;
  say(run, 'leap');
}

function takeOff(run, vy) {
  run.ground = null;
  run.rail = null;
  run.vy = vy;
  run.airTime = 0;
  run.turn = 0;
}

function endChain(run) {
  if (run.chain > 1) {
    const bonus = run.chainPoints * (run.chain - 1);
    run.score += bonus;
    say(run, 'combo', { chain: run.chain, bonus });
  }
  run.chain = 0;
  run.chainPoints = 0;
}

function trick(run, name, points) {
  run.chain++;
  run.chainPoints += points;
  run.score += points;
  say(run, 'trick', { name, points });
}

function die(run, why) {
  run.dead = why;
  run.ground = null;
  say(run, 'crash', { why });
}

function land(run, y, slope, on, rail) {
  const target = Math.atan(slope);
  const tilt = run.angle - target;
  const off = Math.abs(tilt - Math.round(tilt / TAU) * TAU);
  run.y = y;
  if (off > TUNE.crashTilt) return die(run, 'flip');
  const flips = Math.round(Math.abs(run.turn) / TAU);
  if (flips > 0) {
    run.flips += flips;
    const names = ['', 'Backflip', 'Double backflip', 'Triple backflip'];
    trick(run, names[flips] || `${flips}x backflip`, 50 * flips * flips);
    if (off < 0.16) {
      run.score += 25;
      say(run, 'trick', { name: 'Purrfect landing', points: 25 });
    }
  }
  run.ground = on;
  run.rail = rail;
  run.vy = slope * run.speed;
  run.angle = target;
  run.turn = 0;
  run.grind = 0;
  say(run, 'land', { on });
  if (on === 'snow') endChain(run);
}

export function step(run, dt) {
  if (run.dead) return;
  run.t += dt;
  run.buffered = Math.max(0, run.buffered - dt);
  if (run.pressed) run.held += dt;

  const wasZoom = run.zoom > 0;
  run.zoom = Math.max(0, run.zoom - dt);
  if (wasZoom && !run.zoom) say(run, 'zoomEnd');
  const want = speedAt(run.x) * (run.zoom ? 1.3 : 1);
  run.speed += (want - run.speed) * Math.min(1, dt * 3);

  const prevX = run.x;
  const prevY = run.y;
  run.x += run.speed * dt;
  const gap = inGap(run, run.x);
  const snow = snowY(run, run.x);

  if (run.ground === 'snow') {
    const slope = slopeAt(run, run.x);
    if (run.buffered) {
      leap(run, slope);
      run.y += run.vy * dt;
    } else if (gap || snow > prevY + run.vy * dt + 6) {
      takeOff(run, run.vy);
      run.y += run.vy * dt;
    } else {
      run.y = snow;
      run.vy = slope * run.speed;
      run.angle += (Math.atan(slope) - run.angle) * Math.min(1, dt * 18);
    }
  } else if (run.ground === 'rail') {
    const r = run.rail;
    const slope = (r.y1 - r.y0) / (r.x1 - r.x0);
    if (run.grind === 0) run.chain++;
    run.grind += dt;
    if (run.buffered || run.x > r.x1) {
      const points = Math.round(run.grind * 60);
      run.score += points;
      run.chainPoints += points;
      if (points >= 10) say(run, 'trick', { name: 'Book grind', points });
      if (run.buffered) leap(run, slope);
      else takeOff(run, slope * run.speed);
      run.y += run.vy * dt;
    } else {
      run.y = railY(r, run.x);
      run.vy = slope * run.speed;
      run.angle += (Math.atan(slope) - run.angle) * Math.min(1, dt * 18);
    }
  } else {
    if (run.buffered && run.airTime < TUNE.coyote) leap(run, 0.4);
    run.airTime += dt;
    run.vy += TUNE.gravity * dt;
    run.y += run.vy * dt;
    if (run.pressed && run.held > TUNE.holdDelay) {
      run.angle -= TUNE.flipSpeed * dt;
      run.turn -= TUNE.flipSpeed * dt;
    } else {
      // Cats land on their feet: ease towards the nearest upright angle.
      const goal = Math.atan(0.4) + Math.round((run.angle - 0.38) / TAU) * TAU;
      const d = Math.max(-5.5 * dt, Math.min(5.5 * dt, goal - run.angle));
      run.angle += d;
      run.turn += d;
    }
    for (const r of run.rails) {
      if (run.x < r.x0 || run.x > r.x1) continue;
      const now = railY(r, run.x);
      const before = railY(r, prevX);
      if (prevY <= before + 4 && run.y >= now) {
        land(run, now, (r.y1 - r.y0) / (r.x1 - r.x0), 'rail', r);
        break;
      }
    }
    if (!run.ground && !run.dead && !gap && run.y >= snow) {
      if (run.y - snow > 46) die(run, 'cliff');
      else land(run, snow, slopeAt(run, run.x), 'snow', null);
    }
    if (!run.dead && gap && run.y > baseY(run.x) + 330) die(run, 'gap');
  }
  if (run.dead) return;

  for (const o of run.things) {
    if (o.hit || Math.abs(o.x - run.x) > o.w / 2 + 12 || run.y < o.y - o.h + 8) continue;
    o.hit = true;
    if (run.zoom) {
      run.score += 20;
      say(run, 'smash', { x: o.x, y: o.y, kind: o.kind });
    } else {
      say(run, 'bonk', { x: o.x, y: o.y, kind: o.kind });
      return die(run, o.kind);
    }
  }
  const reach = run.zoom ? 95 : 44;
  for (const p of run.pickups) {
    if (p.taken || Math.abs(p.x - run.x) > reach) continue;
    if (Math.abs(p.y - (run.y - 42)) > reach + 12) continue;
    p.taken = true;
    if (p.kind === 'flower') {
      run.zoom = TUNE.zoomTime;
      say(run, 'zoom', { x: p.x, y: p.y });
    } else {
      run.treats++;
      run.score += 10;
      say(run, 'treat', { x: p.x, y: p.y });
    }
  }

  const m = Math.floor(run.x / TUNE.unitsPerMetre);
  run.score += m - run.metres;
  run.metres = m;
  build(run);
}
