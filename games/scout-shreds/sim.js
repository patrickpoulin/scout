// Scout Shreds: physics and course building. No drawing and no DOM, so tests can run it in Node.
// Distances are world units (Scout is about 95 tall). y grows downwards.

export const TUNE = {
  gravity: 1280,
  jump: 630,
  startSpeed: 390,
  topSpeed: 520,
  rampDistance: 32000, // distance over which cruising speed climbs from start to top
  hillPull: 620, // how strongly slopes speed Scout up or slow Scout down
  settle: 0.55, // how quickly speed drifts back to cruising, per second
  slowest: 0.84, // speed limits, as a share of cruising speed
  fastest: 1.6,
  flipBoost: 130, // speed gained per flip landed
  flipSpeed: 8.8, // radians per second while holding
  holdDelay: 0.17, // a tap shorter than this never starts a flip
  coyote: 0.09, // still allowed to leap this long after leaving an edge
  buffer: 0.13, // a tap this long before landing still counts
  crashTilt: 1.15, // radians away from the slope that count as a wipeout
  zoomTime: 4.5,
  flowTime: 7, // seconds for a full scarf to shrink away
  sendTime: 2, // seconds of full send for a big landing, plus sendExtra per trick in the combo
  sendExtra: 0.6,
  sendSpeed: 1.75, // share of cruising speed during a full send
  sendLimit: 2.1,
  firstChase: 4500, // 150 metres in, so nearly every run meets the vacuum
  chaseEvery: 9000, // distance between later chases
  chaseTime: 13, // seconds until the vacuum runs out of cord
  chaseGap: 430, // head start
  chaseEntry: 4, // seconds at the start when nothing can shake it off
  chaseNear: 215, // the vacuum hangs back about this far, in view, until Scout slows down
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
    send: 0, // seconds of full send left: very fast, smashes obstacles
    sends: 0,
    score: 0,
    treats: 0,
    flips: 0,
    chain: 0, // tricks since Scout last touched snow
    chainPoints: 0,
    grind: 0,
    grindMetres: 0,
    flow: 0, // 0..1, how long the scarf is
    yarn: 0,
    leaps: 0, // crevasses cleared
    smashed: 0,
    escapes: 0,
    bestChain: 0,
    bestFlip: 0,
    perfect: 0,
    metres: 0,
    dead: null,
    events: [],
    gaps: [],
    kickers: [],
    rails: [],
    things: [], // obstacles
    pickups: [],
    balls: [], // runaway yarn
    drops: [], // cliffs still near the camera
    sunk: 0, // height lost to cliffs further back
    vacuum: null,
    nextChase: TUNE.firstChase,
    nextYarn: 2600,
    cursor: 1000,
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

const DROP_RUN = 46; // a cliff falls over this width

export function baseY(run, x) {
  let y = 0.36 * x + 118 * Math.sin(x / 560) + 24 * Math.sin(x / 173 + 1) + run.sunk;
  for (const d of run.drops) {
    if (x > d.x) y += d.h * Math.min(1, (x - d.x) / DROP_RUN);
  }
  return y;
}

// Snow height including kickers, ignoring gaps.
export function snowY(run, x) {
  let y = baseY(run, x);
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

// Ribbons sag a little between their poles; books are straight.
export function railY(r, x) {
  const u = (x - r.x0) / (r.x1 - r.x0);
  return r.y0 + (r.y1 - r.y0) * u + r.sag * 4 * u * (1 - u);
}

function railSlope(r, x) {
  const u = (x - r.x0) / (r.x1 - r.x0);
  return (r.y1 - r.y0 + r.sag * 4 * (1 - 2 * u)) / (r.x1 - r.x0);
}

// --- Course building -------------------------------------------------------

function obstacle(run, x, kind) {
  const [w, h] = SIZE[kind];
  run.things.push({ x, y: baseY(run, x), w, h, kind, hit: false });
}

function rail(run, x0, x1, up, kind, sag) {
  const r = { x0, x1, y0: baseY(run, x0) - up, y1: baseY(run, x1) - up, sag, kind, hue: Math.floor(rand(run) * 5) };
  run.rails.push(r);
  // Lift the whole rail if a hill would otherwise poke through it.
  let low = 0;
  for (let x = x0; x <= x1; x += 20) low = Math.max(low, railY(r, x) + 62 - baseY(run, x));
  r.y0 -= low;
  r.y1 -= low;
  for (let x = x0 + 60; x < x1 - 30; x += 62) {
    run.pickups.push({ x, y: railY(r, x) - 40, kind: 'fish', taken: false });
  }
  return r;
}

function treat(run, x, up, kind = 'fish') {
  run.pickups.push({ x, y: baseY(run, x) - up, kind, taken: false });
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
    run.gaps.push({ x0: x, x1: x + w, cleared: false });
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
    run.gaps.push({ x0: x + 150, x1: x + 150 + w, cleared: false, big: true });
    arc(run, x + 150 + w / 2, w, 200, 6);
    return x + 150 + w + v * 0.35;
  },
  books(run, x, v) {
    const x1 = x + v * (1.2 + rand(run) * 0.6);
    rail(run, x, x1, 84, 'books', 0);
    obstacle(run, x + (x1 - x) * 0.45, anyObstacle(run));
    return x1 + v * 0.3;
  },
  // A long line of ribbon flags. Sometimes it crosses a crevasse.
  ribbon(run, x, v) {
    const x1 = x + v * (2 + rand(run) * 1.1);
    if (rand(run) < 0.45) {
      const g = x + (x1 - x) * 0.5;
      run.gaps.push({ x0: g, x1: g + v * 0.5, cleared: false });
    } else obstacle(run, x + (x1 - x) * 0.55, anyObstacle(run));
    rail(run, x, x1, 88, 'ribbon', 16);
    return x1 + v * 0.35;
  },
  // A cliff: long air, room for a double.
  drop(run, x, v) {
    const h = 190 + rand(run) * 130;
    run.drops.push({ x, h });
    for (let i = 0; i < 6; i++) {
      const u = (i + 1) / 7;
      run.pickups.push({ x: x + v * 0.75 * u, y: baseY(run, x) - 60 + h * 0.9 * u * u, kind: 'fish', taken: false });
    }
    return x + v * 1.5;
  },
  flower(run, x) {
    treat(run, x + 40, 95, 'flower');
    return x + 60;
  },
};

// The first few patterns teach the controls in order.
const LESSONS = ['single', 'treats', 'kicker', 'single', 'ribbon', 'gap', 'drop', 'books', 'flower'];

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
    ['books', 1],
    ['ribbon', 1.5],
    ['drop', 1.2],
    ['double', hard * 2.4],
    ['canyon', 0.3 + hard * 1.8],
  ].filter(([k]) => k !== run.lastKind);
  let r = rand(run) * bag.reduce((s, b) => s + b[1], 0);
  for (const [k, w] of bag) if ((r -= w) < 0) return k;
  return 'single';
}

export function build(run) {
  while (run.cursor < run.x + 4200) {
    const kind = choose(run);
    const v = speedAt(run.cursor);
    const end = PATTERNS[kind](run, run.cursor, v);
    const hard = Math.min(1, run.cursor / TUNE.rampDistance);
    run.cursor = end + v * (1.45 - hard * 0.35 + rand(run) * 0.5);
    run.lastKind = kind;
    run.placed++;
  }
  const old = run.x - 1200;
  for (const d of run.drops) if (d.x + DROP_RUN < old) run.sunk += d.h;
  run.drops = run.drops.filter((d) => d.x + DROP_RUN >= old);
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
  run.bestChain = Math.max(run.bestChain, run.chain);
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
  run.flow = Math.min(1, run.flow + 0.2 + 0.1 * run.chain);
  say(run, 'trick', { name, points });
}

// A combo, a double flip or a full scarf turns a landing into a full send.
function fullSend(run) {
  run.send = Math.min(5, Math.max(run.send, TUNE.sendTime + TUNE.sendExtra * run.chain));
  run.speed = Math.max(run.speed, speedAt(run.x) * 1.5);
  run.flow = 1;
  run.sends++;
  say(run, 'send');
}

const topSpeed = (run) => speedAt(run.x) * (run.send ? TUNE.sendLimit : TUNE.fastest);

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
    run.bestFlip = Math.max(run.bestFlip, flips);
    run.speed += TUNE.flipBoost * flips;
    if (off < 0.16) {
      run.perfect++;
      run.speed += TUNE.flipBoost * 0.4;
      run.score += 25;
      say(run, 'trick', { name: 'Purrfect landing', points: 25 });
    }
    if (flips > 1 || run.chain > 1 || (run.flow >= 0.95 && !run.send)) fullSend(run);
  }
  run.ground = on;
  run.rail = rail;
  run.speed = Math.min(run.speed, topSpeed(run));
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
  if (!run.send) run.flow = Math.max(0, run.flow - dt / TUNE.flowTime);
  if (run.send) {
    run.send = Math.max(0, run.send - dt);
    if (!run.send) run.flow = 0.3; // the scarf is spent, so the next send has to be earned
  }
  // Momentum: slopes speed Scout up or down, then speed drifts back to cruising.
  // A long scarf and the zoomies both raise the cruising speed.
  const cruise = speedAt(run.x);
  const want = cruise * (run.send ? TUNE.sendSpeed : 1 + 0.14 * run.flow + (run.zoom ? 0.32 : 0));
  if (run.ground) run.speed += (Math.tan(run.angle) - 0.36) * TUNE.hillPull * dt;
  run.speed += (want - run.speed) * Math.min(1, dt * (run.zoom || run.send ? 2.5 : TUNE.settle));
  // A send fades out rather than stopping dead: still fast, but no longer able to smash rocks.
  const cap = run.speed > cruise * TUNE.fastest && !run.send ? run.speed : topSpeed(run);
  run.speed = Math.max(cruise * TUNE.slowest, Math.min(cap, run.speed));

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
    const slope = railSlope(r, Math.min(run.x, r.x1));
    if (run.grind === 0) run.chain++;
    run.flow = Math.min(1, run.flow + dt * 0.35);
    run.grindMetres += (run.speed * dt) / TUNE.unitsPerMetre;
    run.grind += dt;
    if (run.buffered || run.x > r.x1) {
      const points = Math.round(run.grind * 60);
      run.score += points;
      run.chainPoints += points;
      if (points >= 10) say(run, 'trick', { name: r.kind === 'books' ? 'Book grind' : 'Ribbon grind', points });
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
        land(run, now, railSlope(r, run.x), 'rail', r);
        break;
      }
    }
    const face = slopeAt(run, run.x) > 1.5; // the sheer face of a cliff is not for landing on
    if (!run.ground && !run.dead && !gap && !face && run.y >= snow) {
      if (run.y - snow > 46) die(run, 'cliff');
      else land(run, snow, slopeAt(run, run.x), 'snow', null);
    }
    if (!run.dead && gap && run.y > baseY(run, run.x) + 420) die(run, 'gap');
  }
  if (run.dead) return;

  for (const g of run.gaps) {
    if (g.cleared || run.x < g.x1) continue;
    g.cleared = true;
    run.leaps++;
  }
  for (const o of run.things) {
    if (o.hit || Math.abs(o.x - run.x) > o.w / 2 + 12 || run.y < o.y - o.h + 8) continue;
    o.hit = true;
    if (run.zoom || run.send) {
      run.score += 20;
      run.smashed++;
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

  yarnStep(run, dt);
  if (vacuumStep(run, dt)) return;

  const m = Math.floor(run.x / TUNE.unitsPerMetre);
  run.score += m - run.metres;
  run.metres = m;
  build(run);
}

// Runaway balls of yarn bounce downhill. Scout is faster, so catching one means staying low.
function yarnStep(run, dt) {
  if (run.x > run.nextYarn) {
    run.balls.push({ x: run.x + 900, vx: speedAt(run.x) * 0.62, hop: 0, hue: Math.floor(rand(run) * 3), caught: false });
    run.nextYarn = run.x + 3600 + rand(run) * 3600;
  }
  for (const b of run.balls) {
    b.x += b.vx * dt;
    // Hop over whatever is in the way.
    const block = run.things.some((o) => o.x > b.x - 60 && o.x < b.x + 90) || run.gaps.some((g) => b.x > g.x0 - 60 && b.x < g.x1 + 20);
    b.hop += ((block ? 105 : 0) - b.hop) * Math.min(1, dt * 7);
    b.y = baseY(run, b.x) - b.hop - Math.abs(Math.sin(b.x / 46)) * 13;
    if (Math.abs(b.x - run.x) < 48 && Math.abs(b.y - run.y) < 95) {
      b.caught = true;
      run.yarn++;
      run.score += 60;
      run.flow = Math.min(1, run.flow + 0.25);
      say(run, 'yarn', { x: b.x, y: b.y, hue: b.hue });
    }
  }
  run.balls = run.balls.filter((b) => !b.caught && b.x > run.x - 500);
}

// The vacuum wakes up now and then and gives chase until its cord runs out or it meets a crevasse too big to cross.
function vacuumStep(run, dt) {
  if (!run.vacuum && run.x > run.nextChase) {
    run.vacuum = { x: run.x - TUNE.chaseGap, y: 0, t: 0, state: 'chase', fall: 0 };
    say(run, 'chase');
  }
  const v = run.vacuum;
  if (!v) return false;
  v.t += dt;
  if (v.state === 'chase') {
    // It charges into view however fast Scout is going, then hangs there. Only a full send leaves it behind. Closer than that, it gains while Scout is slower than cruising and drops back while Scout is faster.
    const gap = run.x - v.x;
    const cruise = speedAt(run.x);
    const rush = Math.min(cruise * (run.send ? 1.5 : 3), run.speed + (gap - TUNE.chaseNear) * 1.6);
    const creep = run.speed + Math.max(-60, Math.min(40, (cruise - run.speed) * 0.35));
    v.x += (gap > TUNE.chaseNear ? Math.max(rush, cruise) : creep) * dt;
    if (v.t < TUNE.chaseEntry) {
      const u = v.t / TUNE.chaseEntry;
      v.x = Math.max(v.x, run.x - TUNE.chaseGap + (TUNE.chaseGap - TUNE.chaseNear) * Math.min(1, u * 2));
    }
    v.x = Math.max(v.x, run.x - TUNE.chaseGap * 1.5);
    const g = run.gaps.find((q) => v.x > q.x0 && v.x < q.x1);
    v.y = baseY(run, v.x);
    // It hops the first few seconds of crevasses, so it can't vanish as soon as it arrives.
    if (g?.big && v.t > 5 && v.x > (g.x0 + g.x1) / 2) escape(run, 'fell');
    else if (v.t > TUNE.chaseTime) escape(run, 'cord');
    else if (v.x > run.x - 62 && Math.abs(run.y - v.y) < 95) {
      die(run, 'vacuum');
      return true;
    }
  } else {
    if (v.state === 'fell') {
      v.fall += TUNE.gravity * dt;
      v.y += v.fall * dt;
    }
    if (v.t > 4) {
      run.vacuum = null;
      run.nextChase = run.x + TUNE.chaseEvery;
    }
  }
  return false;
}

function escape(run, how) {
  run.vacuum.state = how;
  run.vacuum.t = 0;
  run.escapes++;
  run.score += 150;
  say(run, 'escape', { how });
}
