import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_H, MID, MIN_H, SHOTS, W } from '../games/scout-jams/table.js';
import {
  TUNE, autoplay, createGame, flip, jobsDone, pizzaAim, popsNeeded, resizeTable, shoot, step, worth,
} from '../games/scout-jams/sim.js';

const DT = 1 / 120;

function until(g, done, seconds = 10) {
  const seen = [];
  for (let t = 0; t < seconds; t += DT) {
    step(g, DT);
    seen.push(...g.events.splice(0));
    if (done(g, seen)) return seen;
  }
  assert.fail('timed out');
}
const saw = (type) => (g, seen) => seen.some((e) => e.type === type);

function place(g, ball) {
  if (!g.balls.length) shoot(g);
  Object.assign(g, { phase: 'play', events: [] });
  Object.assign(g.balls[0], { on: null, held: false, fly: 0, vx: 0, vy: 0, ...ball });
}
const mid = (k) => (SHOTS[k].x0 + SHOTS[k].x1) / 2;
const hitShot = (g, k) => place(g, { x: mid(k), y: g.table.line + 3, vy: -600 });

function playing(more) {
  const g = createGame(1);
  place(g, { x: MID, y: 400 });
  return Object.assign(g, { combo: null, saver: 0 }, more);
}

for (const [name, height, seeds] of [['short', MIN_H, [1, 10]], ['tall', MAX_H, [11, 20]]]) {
  test(`whole games on a ${name} table finish without losing a ball through a wall`, () => {
    const seen = new Set();
    for (let seed = seeds[0]; seed <= seeds[1]; seed++) {
      const g = createGame(seed, height);
      while (g.phase !== 'done') {
        autoplay(g, DT);
        step(g, DT);
        for (const e of g.events.splice(0)) seen.add(e.type === 'shot' ? `shot${e.k}` : e.type);
        assert.ok(g.t < 1200, `seed ${seed} never ends`);
        for (const b of g.balls) assert.ok(b.x > 5 && b.x < W - 5 && b.y > -60, `seed ${seed}: ball at ${b.x},${b.y}`);
      }
    }
    for (const type of ['shot0', 'shot1', 'shot2', 'letter', 'mode', 'threes', 'paint', 'multi']) {
      assert.ok(seen.has(type), `nobody ever reached ${type}`);
    }
  });
}

test('the center ramp is a free throw on its own, a combo is worth 2 and a lit ramp 3', () => {
  const g = playing();
  hitShot(g, 1);
  until(g, saw('score'));
  assert.equal(g.score, 1);
  for (const [from, to] of [[0, 2], [0, 1], [2, 1]]) {
    const before = g.score;
    g.combo = null;
    g.jam.fill(false);
    hitShot(g, from);
    until(g, saw('shot'));
    hitShot(g, to);
    until(g, saw('score'));
    assert.equal(g.score - before, 2, `${SHOTS[from].name} then ${SHOTS[to].name}`);
  }
  Object.assign(g, { combo: { from: 'tip', t: 5 } });
  hitShot(g, 1);
  until(g, saw('score'));
  assert.ok(g.combos.every(Boolean));
  assert.equal(g.extra, 1);
  Object.assign(g, { threes: 10, combo: null });
  assert.deepEqual([worth(g, 0).points, worth(g, 1).points, worth(g, 2).points], [3, 1, 3]);
});

test('spelling JAM opens the snack bar, then a two-ball multiball that ends when one ball is left', () => {
  const g = playing();
  const spell = () => {
    for (let k = 0; k < 3; k++) {
      g.combo = null;
      hitShot(g, k);
      until(g, saw('shot'));
    }
  };
  spell();
  until(g, () => g.mini?.kind === 'pizza');
  assert.ok(g.jobs.snack && g.balls[0].held);
  until(g, () => !g.mini);
  spell();
  until(g, () => g.multi === 'shoot');
  until(g, () => g.balls.length === 2);
  g.saver = 0;
  Object.assign(g.balls[0], { on: null, x: MID, y: g.table.H, vy: 300 });
  until(g, saw('multiOver'));
  assert.deepEqual([g.multi, g.quarter], [null, 1]);
});

test('in the paint: passes move the ball, the guard blocks, and all four saucers start a multiball', () => {
  const g = playing({ paintLit: [5, 0] });
  hitShot(g, 0);
  until(g, () => g.paint?.stage === 'hold');
  flip(g, 1, true);
  until(g, () => g.paint.stage === 'hold' && g.paint.slot === 1);
  for (let i = 0; i < 4; i++) {
    until(g, () => g.paint.stage === 'hold');
    g.guard = g.paint.slot < 2 ? 3 : 0;
    shoot(g);
    until(g, saw('score'));
  }
  assert.equal(g.multi, 'world');

  const h = playing({ paintLit: [5, 0] });
  hitShot(h, 0);
  until(h, () => h.paint?.stage === 'hold');
  h.guard = 0;
  shoot(h);
  until(h, saw('paintOver'));
  assert.equal(h.score, 0);
});

test('bumper hits start Power Hoops, and its lit shot is worth 3', () => {
  const g = playing({ pops: TUNE.hoopsPops });
  assert.equal(popsNeeded(g), 0);
  step(g, DT);
  assert.equal(g.mode.kind, 'hoops');
  assert.equal(worth(g, 1).points, 3);
  place(g, { x: MID, y: 0, held: true });
  until(g, saw('modeOver'), TUNE.hoopsTime + 1);
  assert.ok(g.jobs.hoops);
});

test('the snack bar serves pizza, hot dog, trivia and catnip soda in turn', () => {
  const g = playing();
  const visit = () => {
    Object.assign(g, { jam: [true, true, true], jams: 0, combo: null, threes: 0, paintLit: [0, 0] });
    hitShot(g, 0);
  };
  visit();
  until(g, () => g.mini?.kind === 'pizza' && Math.abs(pizzaAim(g.mini)) < 0.1 && g.mini.t > 0.2);
  shoot(g);
  until(g, saw('score'));
  assert.ok(g.score >= 1 && g.score <= 3);
  until(g, () => !g.mini);
  visit();
  until(g, saw('mode'));
  assert.deepEqual([g.mode.kind, worth(g, 0).points], ['hotdog', 3]);
  g.mode = null;
  visit();
  until(g, () => g.mini?.wait <= 0);
  const before = g.score;
  flip(g, g.mini.side, true);
  assert.equal(g.score - before, 10);
  until(g, () => !g.mini);
  visit();
  until(g, saw('mode'));
  assert.deepEqual([g.mode.kind, worth(g, 2).points], ['soda', 3]);
});

test('all five jobs start Mamba Mode, which doubles points and pays a ring for winning', () => {
  const g = playing({ jobs: { goals: [false, true, true], combos: 2, multi: true, hoops: true, snack: true } });
  hitShot(g, 1);
  until(g, saw('mamba'));
  assert.ok(jobsDone(g).every(Boolean));
  assert.equal(worth(g, 0).points, 2);
  g.mamba.us = 500;
  const before = g.score;
  Object.assign(g.balls[0], { on: null, x: MID, y: g.table.H, vy: 300 });
  until(g, saw('mambaOver'), TUNE.mambaTime + 2);
  assert.ok(g.score - before >= TUNE.ring);
  assert.deepEqual([g.rings, g.quarter, jobsDone(g).some(Boolean)], [1, 1, false]);
});

test('the outlanes can save a ball, and four lost balls end the game', () => {
  const g = playing({ inbound: true });
  place(g, { x: 21, y: g.table.outlane - 5, vy: 100 });
  until(g, saw('inbound'));
  g.quarter = TUNE.quarters;
  place(g, { x: W - 21, y: g.table.outlane - 5, vy: 100 });
  until(g, saw('lastChance'));
  g.balls[0].held = true;
  until(g, saw('done'), TUNE.lastChanceTime + 1);

  const h = playing();
  for (let i = 0; i < TUNE.quarters; i++) {
    place(h, { x: MID, y: h.table.H, vy: 300 });
    h.saver = 0;
    until(h, () => h.phase !== 'play');
  }
  assert.equal(h.phase, 'done');
});

test('turning the phone mid-game keeps the ball on the court', () => {
  const g = playing();
  place(g, { x: 90, y: g.table.H - 200 });
  const gap = g.table.H - g.balls[0].y;
  resizeTable(g, MAX_H);
  assert.equal(g.table.H - g.balls[0].y, gap);
});
