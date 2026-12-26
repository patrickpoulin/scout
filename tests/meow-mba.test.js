import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPOTS, TUNE, createGame, shoot, step, wanted } from '../games/meow-mba/sim.js';

// Swipes `long` and `wide` tolerances away from perfect, then waits for the next shot.
function take(g, long = 0, wide = 0) {
  const want = wanted(g);
  assert.ok(shoot(g, want.length * (1 + long * want.power), wide * want.aim));
  for (let i = 0; i < 900 && g.phase === 'fly'; i++) step(g, 1 / 60);
  assert.notEqual(g.phase, 'fly');
  return g.events.splice(0);
}

const at = (spot) => Object.assign(createGame(), { spot });
const scored = (events) => events.find((e) => e.type === 'score');

test('a perfect swipe swishes from every spot, and a poor one misses', () => {
  for (const spot of SPOTS) {
    assert.equal(scored(take(at(spot)))?.clean, true, spot.name);
    for (const [long, wide] of [[-2, 0], [0, 2], [0, -2]]) assert.equal(scored(take(at(spot), long, wide)), undefined, spot.name);
  }
});

test('letting go anywhere in the gold band scores', () => {
  for (const spot of SPOTS) {
    for (const long of [-0.9, -0.65, -0.4, 0.4, 0.65, 0.9]) {
      for (const wide of [-0.9, 0, 0.9]) assert.ok(scored(take(at(spot), long, wide)), `${spot.name} ${long} ${wide}`);
    }
  }
});

test('the tour is forty baskets, then goes on', () => {
  assert.equal(SPOTS.reduce((n, s) => n + s.shots, 0), TUNE.goal);
  const g = createGame();
  let cheers = 0;
  for (let i = 0; i < 50; i++) {
    if (i < TUNE.goal) assert.ok(SPOTS.includes(g.spot));
    else assert.equal(g.spot.points, 3);
    cheers += take(g).filter((e) => e.type === 'goal').length;
  }
  assert.equal(g.baskets, 50);
  assert.equal(cheers, 1);
});

test('three swishes start Mamba Mode: a heart back and double points', () => {
  const g = createGame();
  take(g, -3);
  assert.equal(g.lives, 2);
  for (let i = 0; i < 3; i++) take(g);
  assert.equal(g.mamba, true);
  assert.equal(g.lives, 3);
  assert.equal(g.score, 3);
  assert.equal(scored(take(g)).points, SPOTS[1].points * 2);
  take(g, 0, 3);
  assert.equal(g.mamba, false);
});

test('three misses end the run', () => {
  const g = createGame();
  assert.ok(take(g, -3).some((e) => e.type === 'miss' && e.why === 'Too short'));
  assert.ok(take(g, 0, 3).some((e) => e.type === 'miss' && e.why === 'Too far right'));
  assert.ok(take(g, 0, -3).some((e) => e.type === 'over'));
  assert.equal(g.phase, 'over');
  assert.equal(shoot(g, 0.2, 0), false);
});
