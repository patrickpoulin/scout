import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, PER_ROW, ROWS, level } from '../games/lap-attack/levels.js';
import { SPEED, isOpen, neverStuck, route, run, solve } from '../games/lap-attack/maze.js';
import { TUNE, createGame, darkness, hint, place, step, swipe } from '../games/lap-attack/sim.js';

const settle = (g) => {
  for (let i = 0; i < 900 && g.phase === 'play' && g.scout.path.length; i++) step(g, 1 / 60);
};
const all = LEVELS.map((_, i) => i);
const calm = (i) => ({ ...level(i), vacs: [], sprays: [], limit: 0 });

test('there are five levels in every row', () => assert.equal(LEVELS.length, ROWS.length * PER_ROW));

test('every level can be finished with room to react, and in time', () => {
  for (const i of all) {
    const m = level(i);
    assert.ok(m, `level ${i + 1} builds`);
    assert.ok(neverStuck(m), `level ${i + 1} has no dead state`);
    const way = solve(m, 0.35);
    assert.ok(way, `level ${i + 1} can be solved`);
    if (m.limit) assert.ok(m.limit > way.time * 1.5, `level ${i + 1} has time to spare`);
  }
});

test('only level 1 is simple', () => {
  assert.ok(route(level(0)).length <= 5);
  for (const i of all.slice(1)) assert.ok(route(level(i)).length >= 8, `level ${i + 1}`);
});

test('swiping the way home gets Scout to Naomi on every level', () => {
  for (const i of all) {
    const g = createGame(calm(i));
    for (const r of route(g.m)) {
      assert.equal(g.scout.cell, r.from);
      swipe(g, r.dir);
      settle(g);
    }
    assert.equal(g.phase, 'home', `level ${i + 1}`);
  }
});

test('any mashing of swipes keeps Scout inside the halls', () => {
  for (const i of [4, 9, 29]) {
    const g = createGame(calm(i));
    let s = 7;
    for (let k = 0; k < 6000 && g.phase === 'play'; k++) {
      s = (s * 1103515245 + 12345) % 2147483648;
      if (s % 9 === 0) swipe(g, (s >> 8) % 4);
      const a = g.scout;
      step(g, 1 / 60);
      const to = a.path[a.i];
      if (to !== undefined) assert.ok([0, 1, 2, 3].some((d) => isOpen(g.m, a.cell, d) && run(g.m, a.cell, d)[0] === to));
      const p = place(g);
      assert.ok(p.x >= 0 && p.y >= 0 && p.x <= g.m.w - 1 && p.y <= g.m.h - 1);
    }
  }
});

test('Scout can turn back in a hall, but not on wax', () => {
  const g = createGame(calm(1));
  swipe(g, route(g.m)[0].dir);
  step(g, 0.3 / SPEED);
  swipe(g, (route(g.m)[0].dir + 2) % 4);
  step(g, 0.5 / SPEED);
  assert.equal(g.scout.cell, g.m.start);

  const m = calm(5);
  const slide = route(m).find((r) => m.wax[r.from] && r.cells.length > 1 && m.wax[r.cells[0]]);
  const w = createGame({ ...m, start: slide.from });
  swipe(w, slide.dir);
  step(w, 0.3 / SPEED);
  swipe(w, (slide.dir + 2) % 4);
  step(w, 0.3 / SPEED);
  assert.equal(w.scout.dir, slide.dir);
});

test('a vacuum, a spray and the clock each send Scout back to the start', () => {
  const m = level(15);
  const caught = createGame({ ...m, start: m.vacs[0].path[2] });
  for (let i = 0; i < 1200 && caught.phase === 'play'; i++) step(caught, 1 / 60);
  assert.equal(caught.phase, 'caught');
  step(caught, TUNE.sulk + 0.1);
  assert.equal(caught.phase, 'play');
  assert.equal(caught.tries, 2);

  const wet = level(20);
  const squirted = createGame({ ...wet, start: wet.sprays[0].cell });
  for (let i = 0; i < 300 && squirted.phase === 'play'; i++) step(squirted, 1 / 60);
  assert.equal(squirted.phase, 'caught');

  const late = createGame(level(25));
  step(late, 5);
  assert.equal(late.time, 0); // waits for the first swipe
  swipe(late, route(late.m)[0].dir);
  step(late, late.m.limit + 1);
  assert.ok(late.late);
});

test('a hint shows the way on and costs time', () => {
  const g = createGame(calm(1));
  const [first] = route(g.m);
  swipe(g, first.dir);
  settle(g);
  const before = g.time;
  assert.ok(hint(g));
  assert.equal(g.time, before + TUNE.hint);
  assert.equal(g.hint.cells[0], first.cells.at(-1));
  assert.equal(hint(g), false);
});

test('the lights go out only after a look round', () => {
  const g = createGame(level(10));
  assert.equal(darkness(g), 0);
  step(g, TUNE.look + TUNE.fade + 0.01);
  assert.equal(darkness(g), 1);
});
