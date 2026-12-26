import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIP, HOOP, TARGETS, TUNE, aimAt, autoplay, createGame, flip, press, release, step } from '../games/scout-jams/sim.js';

const DT = 1 / 120;

function live(ball, more) {
  const g = createGame(1);
  Object.assign(g, { phase: 'live', gated: true }, more);
  Object.assign(g.ball, { vx: 0, vy: 0 }, ball);
  return g;
}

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
const overHoop = { x: HOOP.x, y: HOOP.y - 30, vy: 50 };

test('whole games finish, stay on the table and use every way to score', () => {
  const total = { ones: 0, twos: 0, threes: 0, mambas: 0 };
  for (let seed = 1; seed <= 24; seed++) {
    const g = createGame(seed);
    while (g.phase !== 'done') {
      autoplay(g, DT);
      step(g, DT);
      g.events.length = 0;
      assert.ok(g.t < 900, `seed ${seed} never ends`);
      assert.ok(g.ball.x > 5 && g.ball.x < 397 && g.ball.y > 0, `seed ${seed} lost the ball through a wall`);
    }
    for (const k in total) total[k] += g[k];
  }
  for (const k in total) assert.ok(total[k] > 0, `nobody ever scored ${k}`);
});

test('every full pull reaches the court', () => {
  const g = createGame(2);
  press(g);
  for (let t = 0; t < 1; t += DT) step(g, DT);
  release(g);
  until(g, () => g.phase === 'live', 3);
});

test('a ball through the hoop is worth 2 and lights a letter', () => {
  const g = live(overHoop);
  until(g, saw('score'));
  assert.deepEqual([g.score, g.letters], [2, 1]);
});

test('a corner pocket is worth 3', () => {
  for (const x of [26, 342]) {
    const g = live({ x, y: 360, vy: -400 });
    until(g, saw('score'));
    assert.equal(g.score, 3);
  }
});

test('lighting FOUL gives two free throws worth 1 each', () => {
  const g = live({ x: 340, y: TARGETS[3].y, vx: 300 }, { fouls: [true, true, true, false] });
  until(g, saw('foul'));
  for (let i = 0; i < TUNE.freeThrows; i++) {
    until(g, () => g.shot?.stage === 'aim' && Math.abs(aimAt(g.shot)) < 0.1);
    press(g);
    until(g, saw('score'));
  }
  assert.deepEqual([g.score, g.ones, g.phase], [2, 2, 'live']);
});

test('a badly timed free throw misses', () => {
  const g = live({ x: 340, y: TARGETS[3].y, vx: 300 }, { fouls: [true, true, true, false] });
  until(g, () => g.shot?.stage === 'aim');
  press(g);
  until(g, saw('miss'));
  assert.equal(g.score, 0);
});

test('five letters start Mamba Mode: double points, a bonus and no lost balls', () => {
  const g = live(overHoop, { letters: 4, saver: 0 });
  until(g, saw('mamba'));
  assert.equal(g.score, 2);
  for (let i = 0; i < TUNE.mambaStreak; i++) {
    Object.assign(g.ball, { ...overHoop, vx: 0 });
    until(g, saw('score'));
  }
  assert.equal(g.score, 2 + TUNE.mambaStreak * 4 + TUNE.mambaBonus);
  Object.assign(g.ball, { x: HOOP.x, y: 700, vx: 0, vy: 300 });
  until(g, saw('saved'));
  assert.equal(g.quarter, 1);
});

test('four lost balls end the game', () => {
  const g = createGame(1);
  for (let i = 0; i < TUNE.quarters; i++) {
    Object.assign(g, { phase: 'live', saver: 0 });
    Object.assign(g.ball, { x: HOOP.x, y: 700, vx: 0, vy: 300 });
    until(g, (_, seen) => seen.some((e) => e.type === 'lost' || e.type === 'done'));
  }
  assert.equal(g.phase, 'done');
});

test('both paws can send a ball up to the hoop', () => {
  for (const side of [-1, 1]) {
    const g = live({ x: HOOP.x + side * (FLIP.x - 38), y: 600, vy: 60 });
    let top = g.ball.y;
    flip(g, side, true);
    for (let t = 0; t < 1.2; t += DT) {
      step(g, DT);
      top = Math.min(top, g.ball.y);
    }
    assert.ok(top < HOOP.y - 20, `paw ${side} only reached ${top}`);
  }
});
