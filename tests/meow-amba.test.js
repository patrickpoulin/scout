import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNE, W, aim, createGame, findShot, release, step } from '../games/meow-amba/sim.js';

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function shoot(g, pull) {
  aim(g, pull);
  assert.ok(release(g));
  for (let i = 0; i < 700 && g.phase === 'fly'; i++) step(g, 1 / 60);
  return g.events.splice(0);
}

test('every hoop can be reached on a long climb', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const g = createGame(seeded(seed));
    for (let i = 0; i < 60; i++) {
      g.to.slide = 0; // the finder aims at where the hoop is now
      const pull = findShot(g);
      assert.ok(pull, `seed ${seed}, hoop ${i}`);
      shoot(g, pull);
      assert.equal(g.climbed, i + 1);
      assert.ok(g.to.x - g.to.slide >= TUNE.half && g.to.x + g.to.slide <= W - TUNE.half);
    }
  }
});

test('three clean shots start Mamba Mode, which forgives one miss', () => {
  const g = createGame(seeded(2));
  for (let i = 0; i < 3; i++) shoot(g, findShot(g, true));
  assert.equal(g.mamba, true);
  const { score, from } = g;
  assert.ok(score >= 6);
  shoot(g, { x: 0, y: TUNE.maxPull }); // straight up comes straight back
  assert.equal(g.from, from);
  assert.equal(g.mamba, true);
  const away = { x: g.to.x > from.x ? 40 : -40, y: 20 };
  assert.ok(shoot(g, away).some((e) => e.type === 'saved'));
  assert.equal(g.mamba, false);
  assert.equal(g.score, score);
  assert.ok(shoot(g, away).some((e) => e.type === 'over'));
  assert.equal(g.phase, 'over');
});

test('touching the rim ends a streak', () => {
  const g = createGame(seeded(4));
  shoot(g, findShot(g, true));
  assert.equal(g.streak, 1);
  aim(g, findShot(g, true));
  release(g);
  g.rimmed = true;
  while (g.phase === 'fly') step(g, 1 / 60);
  assert.equal(g.streak, 0);
});

test('a tiny pull is called off', () => {
  const g = createGame(seeded(1));
  aim(g, { x: 5, y: 10 });
  assert.equal(release(g), false);
  assert.equal(g.phase, 'sit');
});
