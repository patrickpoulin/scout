// Scout Jams rules and physics, modelled on how the 1997 pinball machine NBA Fastbreak plays.
// No drawing and no DOM, so tests can run it in Node. The table's shape is in table.js.
import { BALL, FLIP, MID, SHOTS, W, along, makeTable } from './table.js';
import { TRIVIA } from './trivia.js';

export const TUNE = {
  gravity: 900,
  bounce: 0.42,
  topSpeed: 1500,
  flipSpeed: 19, // radians per second
  bumperKick: 330,
  slingKick: 380,
  quarters: 4, // balls per game
  saveTime: 10, // a ball lost this soon after tip-off comes back, once per quarter
  comboTime: 6, // seconds to finish a combo
  threesTime: 25,
  paintLit: 12, // how long an inlane keeps In the Paint lit
  paintTime: 14,
  guardSpeed: 1.35, // saucers per second
  hoopsPops: 25, // bumper hits for the first Power Hoops round, and 10 more for each one after
  hoopsTime: 24,
  hotDogClock: 12, // shot clock, which resets a second shorter after each basket
  sodaTime: 20,
  pizzaTime: 8,
  triviaTime: 12,
  sweetSpot: 0.34, // half-width of the pizza meter's target; the marker sweeps -1 to 1
  lastChanceTime: 12,
  mambaTime: 24,
  rivalPace: 2.4, // seconds between the other team's baskets in Mamba Mode
  ring: 24, // bonus for winning Mamba Mode
};

export const SNACKS = ['PIZZA', 'HOT DOG', 'TRIVIA', 'CATNIP SODA'];
export const HOOPS = ['HALF COURT', 'HOOK SHOT', 'RUN + SHOOT', 'MULTIBALL HOOPS'];
// Each pair is the shot before and the shot that finishes the combo.
export const COMBOS = [
  { name: 'TIP-OFF', pairs: [['tip', 'center']] },
  { name: 'SLAM DUNK', pairs: [['left', 'right'], ['right', 'left']] },
  { name: 'ALLEY-OOP', pairs: [['left', 'center']] },
  { name: 'FAST BREAK', pairs: [['right', 'center']] },
];
// Finish all five jobs to light M-A-M-B-A.
export const JOBS = [
  { name: 'FIELD GOALS', help: 'a 1, a 2 and a 3' },
  { name: 'COMBOS', help: 'any two' },
  { name: 'MULTIBALL', help: 'start one' },
  { name: 'POWER HOOPS', help: 'finish a round' },
  { name: 'SNACK BAR', help: 'try one' },
];

const newBall = (x, y) => ({ x, y, vx: 0, vy: 0, roll: 0, on: null, held: false, fly: 0 });

export function createGame(seed = Date.now(), height) {
  const g = {
    rng: seed >>> 0 || 1,
    t: 0,
    table: makeTable(height),
    phase: 'serve', // serve, play, done
    balls: [],
    toServe: 0,
    serveIn: 0,
    quarter: 1,
    extra: 0,
    score: 0,
    made: [0, 0, 0], // ones, twos, threes
    rings: 0,
    saver: 0,
    combo: null, // { from, t }
    combos: [false, false, false, false],
    comboPrize: false,
    jam: [false, false, false],
    jams: 0,
    shootPrize: false,
    threeLit: [false, false],
    chute: 'left',
    threes: 0,
    passLit: [false, false],
    inbound: false,
    paintLit: [0, 0],
    saucers: [false, false, false, false],
    paint: null,
    guard: 1.5,
    pops: 0,
    hoops: 0,
    mode: null, // { kind, t, lit }
    multi: null, // shoot, world, hoops, mamba
    worldLit: 1,
    snacks: 0,
    mini: null, // pizza or trivia, played while the ball is held
    lastChance: null,
    usedChance: false,
    mamba: null, // { t, us, them, next }
    jobs: { goals: [false, false, false], combos: 0, multi: false, hoops: false, snack: false },
    stuck: 0,
    events: [],
  };
  g.flippers = g.table.flippers.map((f) => ({ ...f, angle: FLIP.rest, spin: 0, up: false }));
  return g;
}

// A phone can change shape mid-game, so everything moves with the table.
export function resizeTable(g, height) {
  const old = g.table;
  const next = makeTable(height);
  if (next.H === old.H) return;
  g.table = next;
  for (const b of g.balls) {
    if (b.on) b.on.d *= next.paths[b.on.name].length / old.paths[b.on.name].length;
    else b.y = b.y <= old.front ? (b.y / old.front) * next.front : b.y + next.D - old.D;
  }
  g.flippers.forEach((f, i) => (f.y = next.flippers[i].y));
}

function random(g) {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const emit = (g, type, more) => g.events.push({ type, x: MID, y: g.table.hoop.y, ...more });
const inPlay = (g) => g.balls.length + g.toServe;
const calmPlay = (g) => !g.multi && !g.mode && !g.mini && !g.paint && !g.lastChance;

export function jobsDone(g) {
  const j = g.jobs;
  return [j.goals.every(Boolean), j.combos >= 2, j.multi, j.hoops, j.snack];
}

// --- Controls ------------------------------------------------------------------

export function flip(g, side, up) {
  const f = g.flippers[side < 0 ? 0 : 1];
  const pressed = up && !f.up;
  f.up = up;
  if (!pressed) return;
  if (g.mini?.kind === 'trivia') answer(g, side);
  else if (g.mini) throwPizza(g);
  else if (g.paint) pass(g, side);
  else emit(g, 'flip');
}

// The Shoot button: tips off, and shoots from the paint.
export function shoot(g) {
  if (g.phase === 'serve') {
    g.phase = 'play';
    g.saver = TUNE.saveTime;
    g.combo = { from: 'tip', t: TUNE.comboTime + 4 }; // Tip-Off is lit at the start of a ball
    toss(g);
  } else if (g.mini?.kind === 'pizza') throwPizza(g);
  else if (g.paint?.stage === 'hold') {
    Object.assign(g.paint, { stage: 'shoot', t: 0 });
    emit(g, 'shoot');
  }
}

function toss(g) {
  const b = newBall(g.table.serve.x, g.table.serve.y);
  g.balls.push(b);
  send(b, 'tipOff');
  emit(g, 'launch');
}

function send(b, name) {
  b.on = { name, d: 0 };
  b.vx = b.vy = 0;
}

// --- Scoring ---------------------------------------------------------------------

function add(g, base, label, at = {}) {
  const points = base * (g.mamba ? 2 : 1);
  g.score += points;
  if (g.mamba) g.mamba.us += points;
  if (base <= 3) {
    g.made[base - 1]++;
    g.jobs.goals[base - 1] = true;
  }
  emit(g, 'score', { points, base, label, ...at });
  startMamba(g);
}

function extraBall(g, why) {
  g.extra++;
  emit(g, 'extra', { why });
}

// What a shot is worth right now. The lamps on the table show the same thing.
export function worth(g, k) {
  const { id } = SHOTS[k];
  const side = id !== 'center';
  const best = { points: 0, label: '' };
  const offer = (points, label) => {
    if (points > best.points) Object.assign(best, { points, label });
  };
  if (id === 'center') offer(1, 'FREE THROW');
  if (g.lastChance) offer(id === 'center' ? 3 : 0, 'CLUTCH SHOT');
  if (g.threes > 0 && side) offer(3, 'THREE POINTER');
  if (g.mode?.kind === 'hoops' && g.mode.lit === k) offer(3, HOOPS[g.mode.round]);
  if (g.mode?.kind === 'hotdog') offer(3, 'HOT DOG');
  if (g.mode?.kind === 'soda' && side) offer(3, 'CATNIP SODA');
  if (g.multi === 'shoot' && !g.jam[k]) offer(2, 'SHOOT AROUND');
  if (g.multi === 'world' && g.worldLit === k) offer(Math.min(3, Math.max(1, inPlay(g))), 'AROUND THE WORLD');
  if (g.mamba) offer(2, 'MAMBA');
  if (comboFor(g, k)) offer(2, comboFor(g, k).name);
  return best;
}

function comboFor(g, k) {
  if (!g.combo || g.multi || g.mode || g.lastChance) return null;
  return COMBOS.find((c) => c.pairs.some(([from, to]) => from === g.combo.from && to === SHOTS[k].id));
}

export const paintReady = (g, k) => calmPlay(g) && ((k === 0 && g.paintLit[0] > 0) || (k === 2 && g.paintLit[1] > 0));

function hitShot(g, b, k) {
  const { id } = SHOTS[k];
  const prize = worth(g, k);
  const combo = comboFor(g, k);
  emit(g, 'shot', { k, x: b.x, y: b.y });

  if (combo) {
    const i = COMBOS.indexOf(combo);
    if (!g.combos[i]) g.jobs.combos++;
    g.combos[i] = true;
    if (g.combos.every(Boolean) && !g.comboPrize) {
      g.comboPrize = true;
      extraBall(g, 'ALL COMBOS');
    }
  }
  g.combo = { from: id, t: TUNE.comboTime };
  if (g.lastChance && id === 'center') {
    g.lastChance = null;
    emit(g, 'clutch');
  }
  if (g.mode?.kind === 'hoops' && g.mode.lit === k && g.mode.round >= 2) g.mode.lit = k === 0 ? 1 : 0;
  if (g.mode?.kind === 'hotdog') {
    g.mode.clock = Math.max(5, g.mode.clock - 1);
    g.mode.t = g.mode.clock;
  }
  if (g.multi === 'world' && g.worldLit === k) g.worldLit = (k + 1 + Math.floor(random(g) * 2)) % 3;
  const fresh = !g.jam[k];

  // A shot worth points flies to the basket and scores as it drops in.
  const basket = id === 'center' || prize.points > 0;
  if (basket) {
    b.prize = prize;
    send(b, `${id}Hoop`);
  } else if (paintReady(g, k)) {
    send(b, `${id}Paint`);
    g.paint = { slot: k === 0 ? 0 : 3, stage: 'arrive', t: 0, left: TUNE.paintTime, from: 0 };
    g.guard = 1.5;
    g.paintLit = [0, 0];
    emit(g, 'paint');
  } else send(b, `${id}Wire`);

  if (fresh && (!g.multi || g.multi === 'shoot') && !g.paint) {
    g.jam[k] = true;
    emit(g, 'letter', { k });
    if (g.multi === 'shoot' && g.jam.every(Boolean)) {
      g.jam.fill(false);
      if (!g.shootPrize) {
        g.shootPrize = true;
        extraBall(g, 'SHOOT AROUND');
      }
    }
  }
}

function startMulti(g, name, balls) {
  g.multi = name;
  g.combo = null;
  g.saver = Math.max(g.saver, 9);
  g.jobs.multi = true;
  if (name === 'shoot') g.jam.fill(false);
  if (name === 'world') g.worldLit = 1;
  g.toServe += balls - inPlay(g);
  g.serveIn = 0.8;
  emit(g, 'multi', { name, balls });
}

function endMulti(g) {
  const name = g.multi;
  g.multi = null;
  if (name === 'shoot') g.jam.fill(false);
  if (name === 'hoops') endMode(g);
  emit(g, 'multiOver', { name });
  startMamba(g);
}

function endMode(g) {
  const { kind } = g.mode || {};
  if (!kind) return;
  g.mode = null;
  if (kind === 'hoops') {
    g.jobs.hoops = true;
    g.hoops++;
    g.pops = 0;
  }
  emit(g, 'modeOver', { kind });
  startMamba(g);
}

function startMamba(g) {
  if (g.mamba || !calmPlay(g) || !jobsDone(g).every(Boolean) || g.phase !== 'play') return;
  g.mamba = { t: TUNE.mambaTime, us: 0, them: 0, next: TUNE.rivalPace };
  g.multi = 'mamba';
  g.combo = null;
  g.toServe += 3 - inPlay(g);
  g.serveIn = 0.8;
  emit(g, 'mamba');
}

function endMamba(g) {
  const { us, them } = g.mamba;
  const won = us > them;
  g.mamba = null;
  g.jobs = { goals: [false, false, false], combos: 0, multi: false, hoops: false, snack: false };
  g.combos.fill(false);
  g.toServe = 0;
  g.saver = 4;
  if (won) {
    g.rings++;
    g.score += TUNE.ring;
  }
  emit(g, 'mambaOver', { us, them, won });
  if (inPlay(g) <= 1) g.multi = null;
}

export const popsNeeded = (g) => Math.max(0, TUNE.hoopsPops + g.hoops * 10 - g.pops);

function startHoops(g) {
  const round = g.hoops % 4;
  g.mode = { kind: 'hoops', round, t: TUNE.hoopsTime, lit: round === 0 ? 1 : 0 };
  g.combo = null;
  emit(g, 'mode', { name: HOOPS[round] });
  if (round === 3) startMulti(g, 'hoops', 2);
}

// --- Snack bar -----------------------------------------------------------------------

// Spelling JAM opens the snack bar, then a multiball, turn and turn about.
function finishJam(g, b) {
  g.jam.fill(false);
  if (g.jams++ % 2) startMulti(g, 'shoot', 2);
  else snackBar(g, b);
}

function snackBar(g, b) {
  const n = g.snacks % 4;
  g.snacks++;
  g.jobs.snack = true;
  g.combo = null;
  if (n === 0) g.mini = { kind: 'pizza', left: TUNE.pizzaTime, stage: 'aim', t: 0, ball: b };
  else if (n === 2) {
    const [question, right, wrong] = TRIVIA[Math.floor(random(g) * TRIVIA.length)];
    const side = random(g) < 0.5 ? -1 : 1;
    // The short wait stops a flip that was already on its way from answering.
    g.mini = { kind: 'trivia', left: TUNE.triviaTime, wait: 0.7, question, side, answers: side < 0 ? [right, wrong] : [wrong, right], picked: 0, ball: b };
  } else {
    g.mode = n === 1 ? { kind: 'hotdog', t: TUNE.hotDogClock, clock: TUNE.hotDogClock } : { kind: 'soda', t: TUNE.sodaTime };
  }
  b.held = Boolean(g.mini);
  emit(g, 'mode', { name: SNACKS[n] });
}

export const pizzaAim = (mini) => Math.sin(mini.t * 3 - Math.PI / 2);
export const pizzaValue = (mini) => (Math.floor(mini.left / 0.7) % 3) + 1;

function throwPizza(g) {
  const m = g.mini;
  if (m.stage !== 'aim' || m.t < 0.15) return;
  const aim = pizzaAim(m);
  Object.assign(m, { stage: 'fly', good: Math.abs(aim) <= TUNE.sweetSpot, lean: Math.sign(aim) || 1, value: pizzaValue(m), fly: 0 });
  emit(g, 'shoot');
}

function answer(g, side) {
  const m = g.mini;
  if (m.picked || m.wait > 0) return;
  m.picked = side;
  m.left = 1.3;
  if (side === m.side) {
    g.score += 10;
    emit(g, 'score', { points: 10, base: 10, label: 'CORRECT!' });
  } else add(g, 1, 'WRONG');
}

function stepMini(g, dt) {
  const m = g.mini;
  m.left -= dt;
  if (m.wait > 0) m.wait -= dt;
  if (m.kind === 'pizza') {
    if (m.stage === 'aim') m.t += dt;
    else if ((m.fly += dt / 0.55) >= 1) {
      if (m.good) add(g, m.value, 'PIZZA');
      else emit(g, 'miss');
      Object.assign(m, { stage: 'aim', t: 0 });
    } else return; // let the last shot land before time is called
  }
  if (m.left > 0) return;
  g.mini = null;
  m.ball.held = false;
  startMamba(g);
}

// --- In the Paint ----------------------------------------------------------------------

function pass(g, side) {
  const p = g.paint;
  const to = p.slot + side;
  if (p.stage !== 'hold' || to < 0 || to > 3) return;
  Object.assign(p, { from: p.slot, slot: to, stage: 'pass', t: 0 });
  emit(g, 'pass');
}

function stepPaint(g, dt) {
  const p = g.paint;
  const b = g.balls[0];
  const { saucers, hoop } = g.table;
  if (p.stage === 'arrive') return;
  p.t += dt;
  if (p.stage !== 'shoot') {
    p.left -= dt;
    const reach = TUNE.guardSpeed * dt;
    g.guard += Math.max(-reach, Math.min(reach, p.slot - g.guard));
  }
  const spot = saucers[p.slot];
  if (p.stage === 'hold') {
    b.x = spot.x;
    b.y = spot.y;
    if (p.left <= 0) endPaint(g, 'TIME OUT');
  } else if (p.stage === 'pass') {
    const u = Math.min(1, p.t / 0.2);
    const from = saucers[p.from];
    b.x = from.x + (spot.x - from.x) * u;
    b.y = from.y + (spot.y - from.y) * u - Math.sin(u * Math.PI) * 14;
    b.roll += 0.2;
    if (u === 1) p.stage = 'hold';
  } else {
    const u = Math.min(1, p.t / 0.45);
    if (u > 0.3 && !p.clear) {
      if (Math.abs(g.guard - p.slot) < 0.5) {
        endPaint(g, 'BLOCKED');
        return;
      }
      p.clear = true;
    }
    b.fly = Math.sin(u * Math.PI);
    b.x = spot.x + (hoop.x - spot.x) * u;
    b.y = (1 - u) ** 2 * spot.y + 2 * (1 - u) * u * (hoop.y - 90) + u * u * hoop.y;
    b.roll += 0.12;
    if (u < 1) return;
    b.fly = 0;
    p.clear = false;
    g.saucers[p.slot] = true;
    const outside = p.slot === 0 || p.slot === 3;
    if (g.saucers.every(Boolean)) {
      g.saucers.fill(false);
      g.paint = null;
      send(b, 'net');
      add(g, outside ? 3 : 2, 'IN THE PAINT');
      startMulti(g, 'world', 3);
      return;
    }
    add(g, outside ? 3 : 2, 'IN THE PAINT');
    const next = [1, 2, 0, 3].filter((i) => !g.saucers[i]).sort((a, c) => Math.abs(c - g.guard) - Math.abs(a - g.guard))[0];
    Object.assign(p, { slot: next, stage: 'hold', t: 0 });
  }
}

function endPaint(g, why) {
  const b = g.balls[0];
  g.paint = null;
  b.fly = 0;
  send(b, 'net');
  emit(g, 'paintOver', { why });
  startMamba(g);
}

// --- Physics --------------------------------------------------------------------------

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

function moveBall(g, b, dt) {
  const T = g.table;
  const oldX = b.x;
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

  // Shots: climbing fast enough past the mouth of a ramp or lane.
  if (oldY >= T.line && b.y < T.line) {
    const k = SHOTS.findIndex((s) => b.x > s.x0 && b.x < s.x1);
    if (k >= 0 && -b.vy > SHOTS[k].need) {
      hitShot(g, b, k);
      return;
    }
  }

  // The chute at the bottom of the bumper box, which takes sides in turn.
  if (b.y < T.box.floor && b.y > T.box.floor - BALL - 6 && Math.abs(b.x - MID) < 22) {
    send(b, `${g.chute}Chute`);
    g.chute = g.chute === 'left' ? 'right' : 'left';
    return;
  }

  for (const w of T.walls) {
    if (b.y < w.top || b.y > w.bottom) continue;
    const [px, py, u] = nearest(b, w.x0, w.y0, w.x1, w.y1);
    const force = hit(b, px, py, BALL + w.r, TUNE.bounce);
    // Only the face kicks. A kick off the bottom corners could rally between the two slings for ever.
    if (w.sling !== undefined && force > 60 && u > 0.08 && u < 0.88) {
      kick(b, px, py, TUNE.slingKick);
      emit(g, 'sling', { side: w.sling, x: b.x, y: b.y });
    } else if (force > 220) emit(g, 'wall', { force });
  }

  for (const f of g.flippers) {
    const [tx, ty] = tip(f);
    const [px, py] = nearest(b, f.x, f.y, tx, ty);
    // Speed of the paw at the point of contact.
    const sx = (py - f.y) * f.side * f.spin;
    const sy = Math.abs(px - f.x) * f.spin;
    hit(b, px, py, BALL + FLIP.r, 0.25, sx, sy);
  }

  T.bumpers.forEach((p, i) => {
    if (!hit(b, p.x, p.y, BALL + p.r, 0.6)) return;
    kick(b, p.x, p.y, TUNE.bumperKick);
    b.vx += (random(g) - 0.5) * 60;
    emit(g, 'pop', { index: i, x: p.x, y: p.y });
    if (!g.multi && !g.mode) g.pops++;
  });

  T.threes.forEach((t, i) => {
    if (g.threeLit[i] || b.y > t.y + BALL + 3 || b.y < t.y || Math.abs(b.x - t.x) > t.half + 5) return;
    g.threeLit[i] = true;
    emit(g, 'target', { x: t.x, y: t.y, text: '3PT'[i], n: i });
    if (g.threeLit.every(Boolean)) {
      g.threeLit.fill(false);
      g.threes = TUNE.threesTime;
      emit(g, 'threes');
    }
  });
  T.passes.forEach((t, i) => {
    if (g.passLit[i] || g.inbound || b.x < t.x - BALL - 3 || Math.abs(b.y - t.y) > t.half + 5) return;
    g.passLit[i] = true;
    emit(g, 'target', { x: t.x, y: t.y, text: 'IN', n: i });
    if (g.passLit.every(Boolean)) {
      g.passLit.fill(false);
      g.inbound = true;
      emit(g, 'inboundLit');
    }
  });

  // Each inlane lights In the Paint on the far side.
  if (oldY < T.inlane && b.y >= T.inlane && calmPlay(g)) {
    const side = b.x > 36 && b.x < 74 ? 1 : b.x > W - 74 && b.x < W - 36 ? 0 : -1;
    if (side >= 0) {
      g.paintLit[side] = TUNE.paintLit;
      emit(g, 'paintLit', { side });
    }
  }
  if (oldY < T.outlane && b.y >= T.outlane) {
    if (oldX < 36 && g.inbound) {
      g.inbound = false;
      send(b, 'inbound');
      emit(g, 'inbound');
    } else if (oldX > W - 36 && lastBall(g) && !g.usedChance && g.saver <= 0) {
      g.usedChance = true;
      g.mode = null;
      g.lastChance = { t: TUNE.lastChanceTime };
      send(b, 'lastChance');
      emit(g, 'lastChance');
    }
  }
}

const lastBall = (g) => g.quarter === TUNE.quarters && !g.extra && inPlay(g) === 1 && !g.multi;

// Travel along a ramp, wire or arc, then hand over to whatever is at its end.
function ride(g, b, dt) {
  const path = g.table.paths[b.on.name];
  b.on.d += path.speed * dt;
  const [x, y] = along(path, b.on.d);
  b.roll += (x - b.x) / BALL;
  b.x = x;
  b.y = y;
  b.fly = path.air ? Math.sin(Math.PI * Math.min(1, b.on.d / path.length)) : 0;
  if (b.on.d < path.length) return;
  const { name } = b.on;
  b.on = null;
  b.fly = 0;
  if (name.endsWith('Hoop')) {
    send(b, 'net');
    const { prize } = b;
    b.prize = null;
    add(g, prize.points, prize.label);
  } else if (name.endsWith('Paint')) {
    if (g.paint) Object.assign(g.paint, { stage: 'hold', t: 0 });
    else send(b, 'net');
  } else if (name === 'net' || name === 'tipOff') {
    b.vx = (random(g) - 0.5) * 260;
    b.vy = 90;
  } else if (name.endsWith('Chute')) {
    // Unlike the wires, a chute gives the ball no safe ride to a paw.
    b.vx = (name === 'leftChute' ? 1 : -1) * (80 + random(g) * 170);
    b.vy = 60;
  } else b.vy = 200;
}

function drain(g, b) {
  g.balls.splice(g.balls.indexOf(b), 1);
  if (g.mamba || g.saver > 0) {
    g.toServe++;
    g.serveIn = 0.5;
    if (!g.mamba) {
      if (!g.multi) g.saver = 0;
      emit(g, 'saved');
    }
    return;
  }
  if (inPlay(g) > 0) {
    if (inPlay(g) === 1 && g.multi) endMulti(g);
    return;
  }
  endMode(g);
  Object.assign(g, { multi: null, combo: null, lastChance: null, threes: 0, paintLit: [0, 0], stuck: 0 });
  if (g.extra) {
    g.extra--;
    g.phase = 'serve';
    emit(g, 'again');
  } else if (g.quarter < TUNE.quarters) {
    g.quarter++;
    g.phase = 'serve';
    emit(g, 'lost');
  } else {
    g.phase = 'done';
    emit(g, 'done');
  }
}

const SUB = 1 / 600;

function micro(g, dt) {
  moveFlippers(g, dt);
  for (const b of g.balls) if (!b.on && !b.held && !g.paint) moveBall(g, b, dt);
  for (let i = 1; i < g.balls.length; i++) {
    for (let j = 0; j < i; j++) {
      const [a, b] = [g.balls[i], g.balls[j]];
      if (a.on || b.on || a.held || b.held) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= 2 * BALL || !d) continue;
      const nx = dx / d;
      const ny = dy / d;
      // Part them gently: two balls can arrive on the same spot, and a big shove would clear a wall.
      const push = Math.min(0.6, BALL - d / 2);
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (into <= 0) continue;
      a.vx -= into * nx * 0.9;
      a.vy -= into * ny * 0.9;
      b.vx += into * nx * 0.9;
      b.vy += into * ny * 0.9;
    }
  }
}

export function step(g, dt) {
  if (g.phase === 'done') return;
  g.t += dt;
  if (g.phase === 'serve') {
    moveFlippers(g, dt);
    return;
  }
  for (const b of [...g.balls]) if (b.on && !b.held) ride(g, b, dt);
  if (g.paint) stepPaint(g, dt);
  if (g.mini) stepMini(g, dt);
  for (let left = dt; left > 1e-9; left -= SUB) micro(g, Math.min(SUB, left));
  for (const b of [...g.balls]) if (!b.on && b.y > g.table.H + 25) drain(g, b);
  if (g.phase !== 'play') return;

  if (g.toServe > 0 && (g.serveIn -= dt) <= 0) {
    g.toServe--;
    g.serveIn = 0.9;
    toss(g);
  }

  // Clocks stop while the ball is in the paint or at the snack bar.
  if (!g.paint && !g.mini) {
    g.saver = Math.max(0, g.saver - dt);
    g.threes = Math.max(0, g.threes - dt);
    g.paintLit = g.paintLit.map((t) => Math.max(0, t - dt));
    if (g.combo && (g.combo.t -= dt) <= 0) g.combo = null;
    // A shot already on its way to the basket still counts.
    const waiting = g.balls.some((b) => b.prize);
    if (g.mode && (g.mode.t -= dt) <= 0 && !waiting) endMode(g);
    if (g.lastChance && !waiting && (g.lastChance.t -= dt) <= 0) {
      g.lastChance = null;
      g.balls = [];
      g.phase = 'done';
      emit(g, 'done');
      return;
    }
    if (g.mamba) {
      const m = g.mamba;
      m.t -= dt;
      if ((m.next -= dt) <= 0 && m.t > 0) {
        m.next = TUNE.rivalPace;
        m.them += 2;
        emit(g, 'rival', { them: m.them });
      }
      if (m.t <= 0 && !waiting) endMamba(g);
    }
    // JAM pays off once the ball is on its way back to a paw, so nothing else is happening.
    if (calmPlay(g) && g.jam.every(Boolean) && /Wire|Chute/.test(g.balls[0]?.on?.name)) finishJam(g, g.balls[0]);
    if (calmPlay(g) && popsNeeded(g) === 0 && !waiting) startHoops(g);
  }

  // Safety net: a loose ball can only be on the court or in the bumper box.
  const { box, back } = g.table;
  for (const b of g.balls) {
    if (!b.on && !b.held && !g.paint && b.y < back - BALL && (b.x < box.x0 || b.x > box.x1 || b.y < box.top)) send(b, 'net');
  }

  // Free a ball that has come to rest anywhere but on a raised paw.
  const resting = g.balls.find((b) => !b.on && !b.held && !g.paint && Math.hypot(b.vx, b.vy) < 25);
  g.stuck = resting && !g.flippers.some((f) => f.up) ? g.stuck + dt : 0;
  if (g.stuck > 1.2) {
    resting.vx = (random(g) - 0.5) * 300;
    resting.vy = -300;
    g.stuck = 0;
  }
}

// A simple player for the title screen and the tests. Call it before every step.
export function autoplay(g, dt) {
  if (g.phase === 'serve') {
    g.wait = (g.wait || 0) + dt;
    if (g.wait > 0.6) {
      g.wait = 0;
      shoot(g);
    }
    return;
  }
  if (g.paint?.stage === 'hold') {
    const open = Math.abs(g.guard - g.paint.slot) > 0.7;
    if (open && !g.saucers[g.paint.slot] && g.paint.t > 0.15) shoot(g);
    else if (random(g) < dt * 3) flip(g, g.paint.slot === 0 ? 1 : g.paint.slot === 3 ? -1 : random(g) < 0.5 ? 1 : -1, true);
  }
  if (g.mini?.kind === 'pizza' && g.mini.t > 0.3 && Math.abs(pizzaAim(g.mini)) < 0.2 + random(g) * 0.4) shoot(g);
  if (g.mini?.kind === 'trivia' && g.mini.left < 9 && !g.mini.picked) flip(g, random(g) < 0.5 ? 1 : -1, true);
  for (const f of g.flippers) {
    f.hold = Math.max(0, (f.hold || 0) - dt);
    if (!f.hold && f.up) {
      flip(g, f.side, false);
      f.hold = 0.12;
      continue;
    }
    if (f.hold || f.up || g.paint || g.mini) continue;
    for (const b of g.balls) {
      const along = (f.x - b.x) * f.side;
      if (b.on || b.held || b.vy < -20 || b.y < f.y - 24 || b.y > f.y + 44 || along < 14 || along > 78) continue;
      if (random(g) < dt * 14 || along > 64) {
        flip(g, f.side, true);
        f.hold = 0.2;
        break;
      }
    }
  }
}
