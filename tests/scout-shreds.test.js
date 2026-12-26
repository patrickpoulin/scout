import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, press, release, snowY, TUNE } from '../games/scout-shreds/sim.js';

const DT = 1 / 60;

// Advance one decision (0.1 s), optionally tapping first.
function advance(run, tap) {
  const next = structuredClone(run);
  next.events = [];
  if (tap) press(next);
  for (let i = 0; i < 6; i++) {
    step(next, DT);
    if (i === 2) release(next);
  }
  return next;
}

// Depth-first search over "tap or wait". Finding a path proves that the course can be survived.
function survives(seed, metres) {
  const stack = [{ run: createRun(seed), tried: 0 }];
  let budget = 40000;
  while (stack.length && budget-- > 0) {
    const top = stack[stack.length - 1];
    if (top.run.metres >= metres) return top.run;
    const choices = top.run.ground ? 2 : 1;
    if (top.tried >= choices) {
      stack.pop();
      continue;
    }
    const next = advance(top.run, top.tried++ === 1);
    if (!next.dead) stack.push({ run: next, tried: 0 });
  }
  return null;
}

test('every course can be survived past top speed', () => {
  const metres = TUNE.rampDistance / TUNE.unitsPerMetre + 300;
  for (let seed = 1; seed <= 12; seed++) {
    assert.ok(survives(seed, metres), `seed ${seed} has an impossible stretch`);
  }
});

test('never tapping ends the run at the first obstacle', () => {
  const run = createRun(7);
  for (let i = 0; i < 60 * 20 && !run.dead; i++) step(run, DT);
  assert.ok(run.dead);
  assert.ok(run.x < 1300);
});

test('the same seed builds the same course', () => {
  assert.deepEqual(createRun(42), createRun(42));
  assert.notDeepEqual(createRun(42).things, createRun(43).things);
});

test('a held leap can land a scored backflip on flat ground', () => {
  const run = createRun(3);
  run.things = [];
  press(run);
  let flipped = false;
  for (let i = 0; i < 120 && !run.dead; i++) {
    if (Math.abs(run.turn) > 5.2) release(run);
    step(run, DT);
    flipped ||= run.events.some((e) => e.type === 'trick' && e.name === 'Backflip');
  }
  assert.equal(run.dead, null);
  assert.ok(flipped);
});

test('landing upside down is a wipeout', () => {
  const run = createRun(3);
  run.things = [];
  press(run);
  run.held = 0;
  for (let i = 0; i < 200 && !run.dead; i++) {
    if (Math.abs(run.turn) > 2.6) run.angle = -2.7;
    step(run, DT);
  }
  assert.equal(run.dead, 'flip');
});

test('zoomies smash obstacles instead of crashing', () => {
  const run = createRun(5);
  run.zoom = 10;
  run.gaps = [];
  while (run.x < 1400 && !run.dead) step(run, DT);
  assert.equal(run.dead, null);
  assert.ok(run.events.some((e) => e.type === 'smash'));
});

test('downhill builds speed and uphill loses it', () => {
  const at = (from, to) => {
    const run = createRun(1);
    Object.assign(run, { things: [], gaps: [], kickers: [], rails: [], drops: [], cursor: 1e9, x: from });
    run.y = snowY(run, from);
    const v = run.speed;
    while (run.x < to) step(run, DT);
    return run.speed - v;
  };
  assert.ok(at(3300, 3700) > 20, 'steep stretch');
  assert.ok(at(1500, 2000) < 0, 'flat stretch');
});

test('landing a flip makes Scout faster and grows the scarf', () => {
  const run = createRun(3);
  run.things = [];
  press(run);
  let before = 0;
  for (let i = 0; i < 120 && !run.flips; i++) {
    if (Math.abs(run.turn) > 5.2) release(run);
    before = run.speed;
    step(run, DT);
  }
  assert.ok(run.speed > before + TUNE.flipBoost * 0.8);
  assert.ok(run.flow > 0.2);
});

test('the vacuum gives up if Scout keeps moving, and catches a stalled Scout', () => {
  const chase = (speed) => {
    const run = createRun(9);
    Object.assign(run, { cursor: 1e9, x: TUNE.chaseEvery * 0.6 });
    for (let i = 0; i < 60 * 25 && !run.dead && !run.escapes; i++) {
      Object.assign(run, { things: [], gaps: [], kickers: [], rails: [], drops: [] });
      if (speed) run.x -= run.speed * speed * DT;
      run.y = snowY(run, run.x);
      step(run, DT);
    }
    return run;
  };
  assert.equal(chase(0).escapes, 1);
  assert.equal(chase(0.3).dead, 'vacuum');
});
