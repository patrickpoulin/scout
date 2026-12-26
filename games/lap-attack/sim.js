// One try at a level: Scout runs, the vacuums and spray bottles keep time, and the clock ticks.
import { SPEED, back, caughtAt, isOpen, neighbour, route, run } from './maze.js';

export const TUNE = {
  look: 3.5, // seconds before the lights go out
  fade: 0.8, // how long they take to go
  sulk: 1, // pause after being caught
  hint: 5, // seconds a hint costs
  hintFor: 4, // seconds a hint stays up
  hintRuns: 3, // swipes a hint shows, or fewer once it has lit this many cells
  hintCells: 9,
};

export function createGame(m) {
  const g = { m, t: 0, events: [], tries: 0 };
  restart(g);
  return g;
}

function restart(g) {
  g.phase = 'play'; // play, caught, home
  g.wait = 0;
  g.time = 0; // starts with the first swipe
  g.moved = false;
  g.age = 0; // since this try began, for the lights
  g.tries++;
  g.trail = [g.m.start];
  g.hint = null;
  g.scout = { cell: g.m.start, path: [], i: 0, f: 0, dir: 0, want: -1, face: 1 };
}

const say = (g, type, more) => g.events.push({ type, ...more });

export const moving = (g) => g.scout.path.length > 0;

function turnTo(s, d) {
  s.dir = d;
  if (d % 2) s.face = d === 1 ? 1 : -1;
}

function setOff(g, d) {
  const s = g.scout;
  s.want = -1;
  s.path = run(g.m, s.cell, d);
  s.i = 0;
  turnTo(s, d);
  say(g, 'run');
}

const heading = (m, from, to) => [0, 1, 2, 3].find((d) => neighbour(m, from, d) === to);

export function swipe(g, d) {
  if (g.phase !== 'play') return;
  const { m, scout: s } = g;
  if (!moving(g)) {
    if (!isOpen(m, s.cell, d)) {
      turnTo(s, d);
      say(g, 'bump', { d });
      return;
    }
    g.moved = true;
    setOff(g, d);
    return;
  }
  const next = s.path[s.i];
  if (d === back(s.dir) && !m.wax[next] && !m.wax[s.cell]) {
    // Turn round on the spot, part way between two cells.
    const old = s.cell;
    s.cell = next;
    s.f = 1 - s.f;
    setOff(g, d);
    if (s.path[0] !== old) throw new Error('Scout turned into a wall');
    return;
  }
  s.want = d; // remembered until Scout reaches a turning
}

function arrive(g) {
  const { m, scout: s } = g;
  s.cell = s.path[s.i++];
  g.trail.push(s.cell);
  if (s.cell === m.goal) {
    s.path = [];
    g.phase = 'home';
    say(g, 'home');
    return;
  }
  const end = s.i >= s.path.length;
  const sliding = m.wax[s.cell] && !end;
  if (s.want >= 0 && !sliding && isOpen(m, s.cell, s.want)) {
    setOff(g, s.want);
    return;
  }
  if (end) {
    if (m.wax[s.cell]) say(g, 'thud', { d: s.dir });
    s.path = [];
    s.f = 0;
    s.want = -1;
    return;
  }
  turnTo(s, heading(m, s.cell, s.path[s.i]));
}

export function step(g, dt) {
  // Short steps, so nothing slips past between frames.
  for (let left = dt; left > 1e-9; left -= 1 / 60) tick(g, Math.min(left, 1 / 60));
}

function tick(g, dt) {
  const { m, scout: s } = g;
  g.t += dt;
  g.age += dt;
  if (g.hint && (g.hint.left -= dt) <= 0) g.hint = null;
  if (g.phase === 'caught') {
    g.wait -= dt;
    if (g.wait <= 0) {
      restart(g);
      say(g, 'again');
    }
    return;
  }
  if (g.phase !== 'play') return;
  if (g.moved) g.time += dt;
  if (moving(g)) {
    s.f += dt * SPEED;
    while (s.f >= 1 && moving(g)) {
      s.f -= 1;
      arrive(g);
    }
    if (!moving(g)) s.f = 0;
  }
  if (g.phase !== 'play') return;
  if (caughtAt(m, s.cell, moving(g) ? s.path[s.i] : s.cell, s.f, g.t)) lose(g, 'caught');
  else if (m.limit && g.time >= m.limit) lose(g, 'late');
}

function lose(g, type) {
  g.phase = 'caught';
  g.wait = TUNE.sulk;
  g.late = type === 'late';
  say(g, type);
}

// Lights the next few swipes toward Naomi, for a few seconds off the clock.
export function hint(g) {
  if (g.phase !== 'play' || g.hint) return false;
  const from = moving(g) ? g.scout.path.at(-1) : g.scout.cell;
  if (from === g.m.goal) return false;
  const cells = [from];
  for (const r of route(g.m, from).slice(0, TUNE.hintRuns)) if (cells.length <= TUNE.hintCells) cells.push(...r.cells);
  g.hint = { cells, left: TUNE.hintFor };
  if (g.moved) g.time += TUNE.hint;
  return true;
}

// Where Scout is, in cells.
export function place(g) {
  const { m, scout: s } = g;
  const next = moving(g) ? s.path[s.i] : s.cell;
  const [x, y] = [s.cell % m.w, Math.floor(s.cell / m.w)];
  return { x: x + ((next % m.w) - x) * s.f, y: y + (Math.floor(next / m.w) - y) * s.f };
}

// 0 with the lights on, up to 1 in the dark.
export function darkness(g) {
  if (!g.m.dark) return 0;
  const out = Math.min(1, Math.max(0, (g.age - TUNE.look) / TUNE.fade));
  return g.phase === 'home' ? 0 : out;
}
