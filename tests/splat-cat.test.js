import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_H, MID, MIN_H, TABLES, W } from '../games/splat-cat/tables.js';
import { rng } from '../games/splat-cat/paint.js';
import { FISH, autoplay, createGame, fish, flip, inside, launch, muddy, step } from '../games/splat-cat/sim.js';

const DT = 1 / 60;

function playing(ball, index = 0) {
  const g = createGame(index);
  launch(g, 1);
  Object.assign(g, { events: [] });
  Object.assign(g.ball, { rising: false, vx: 0, vy: 0, ...ball });
  return g;
}

for (const height of [MIN_H, MAX_H]) {
  TABLES.forEach((table, i) => {
    test(`${table.name} can be painted at ${height} tall without the ball escaping`, () => {
      const g = createGame(i, height);
      const next = rng(i + 1);
      while (g.phase !== 'done') {
        autoplay(g, DT, next);
        step(g, DT);
        g.events.length = g.trail.length = 0;
        assert.ok(inside(g), `ball at ${g.ball.x},${g.ball.y}`);
        assert.ok(g.t < 900, `${g.left} coats never burst`);
      }
      assert.equal(g.left, 0);
    });
  });
}

test('every pad of paint starts inside the table', () => {
  for (const height of [MIN_H, MAX_H]) {
    TABLES.forEach((_, i) => {
      const { pads, table } = createGame(i, height);
      for (const p of pads) {
        for (const [x, y] of p.pts) {
          for (const [dx, dy] of [[0, 0], p.move || [0, 0]]) {
            assert.ok(x + dx > 10 && x + dx < W - 10 && y + dy > 15 && y + dy < table.paw - 60, `${table.name} pad at ${x},${y}`);
          }
        }
      }
    });
  }
});

test('a burst pad paints the ball and does not deflect it', () => {
  const g = playing({ x: 100, y: 400, vx: 0, vy: 0 }, 3);
  const pad = g.pads[4];
  Object.assign(g.ball, { x: pad.pts[0][0], y: pad.pts[0][1] + pad.r + 14, vy: -500 });
  step(g, DT);
  assert.equal(pad.left, 0);
  assert.equal(g.ball.paint, pad.paint);
  assert.ok(g.ball.vy < -450);
});

test('a pad with several coats needs that many separate hits', () => {
  const g = playing({}, TABLES.findIndex((t) => t.id === 'lives'));
  const pad = g.pads[1];
  const [x, y] = pad.pts[4];
  for (let coats = 3; coats > 0; coats--) {
    assert.equal(pad.left, coats);
    for (let t = 0; t < 0.7; t += DT) {
      Object.assign(g.ball, { x, y: t < 0.05 ? y + 12 : 400, vx: 0, vy: 0 });
      step(g, DT);
    }
  }
  assert.equal(pad.left, 0);
});

test('each lost ball costs a fish, and the paint already down stays', () => {
  const g = createGame(0);
  g.pads[0].left = 0;
  g.left--;
  for (let lost = 1; lost <= FISH + 1; lost++) {
    launch(g, 1);
    Object.assign(g.ball, { x: MID, y: g.table.paw + 60, vx: 0, vy: 300, rising: false });
    step(g, DT);
    assert.equal(g.phase, 'serve');
    assert.equal(fish(g), Math.max(0, FISH - lost));
    assert.equal(muddy(g), lost >= FISH);
  }
  assert.equal(g.left, 4);
});

test('a flip sends a resting ball to the top of the tallest table', () => {
  const g = createGame(0, MAX_H);
  launch(g, 1);
  Object.assign(g.ball, { x: 157, y: g.table.paw + 2, vx: 0, vy: 0, rising: false });
  flip(g, -1, true);
  let top = g.ball.y;
  for (let t = 0; t < 2; t += DT) {
    step(g, DT);
    top = Math.min(top, g.ball.y);
  }
  assert.ok(top < 130, `only reached ${top}`);
});

test('a mouse hole sends the ball to its partner, moving upwards', () => {
  const g = playing({}, TABLES.findIndex((t) => t.id === 'holes'));
  const [x, y, x1, y1] = g.table.holes[0];
  Object.assign(g.ball, { x, y: y + 16, vy: -400 });
  step(g, DT);
  assert.ok(Math.hypot(g.ball.x - x1, g.ball.y - y1) < 20);
  assert.ok(g.ball.vy < 0);
});
