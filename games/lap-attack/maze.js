// Building mazes, running through them and solving them. No drawing here, so the tests can use it all.
// Cells are numbered left to right, top to bottom. Directions are 0 up, 1 right, 2 down, 3 left.

export const SPEED = 8; // cells Scout covers in a second
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const back = (d) => (d + 2) % 4;

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function neighbour(m, c, d) {
  const x = (c % m.w) + DX[d];
  const y = Math.floor(c / m.w) + DY[d];
  return x < 0 || y < 0 || x >= m.w || y >= m.h ? -1 : y * m.w + x;
}

export const isOpen = (m, c, d) => Boolean(m.open[c] & (1 << d));
const exits = (m, c) => [0, 1, 2, 3].filter((d) => isOpen(m, c, d));

function knock(m, c, d) {
  m.open[c] |= 1 << d;
  m.open[neighbour(m, c, d)] |= 1 << back(d);
}

// --- Moving -------------------------------------------------------------------

// The cells Scout runs through after setting off from c: along the hall and round its corners,
// up to the next choice, dead end or spray bottle. On wax Scout slides straight until a wall.
export function run(m, c, d) {
  const cells = [];
  while (isOpen(m, c, d) && cells.length < m.w * m.h) {
    c = neighbour(m, c, d);
    cells.push(c);
    if (c === m.goal) break;
    if (m.wax[c]) continue;
    const on = exits(m, c).filter((e) => e !== back(d));
    if (on.length !== 1) break;
    d = on[0];
    if (m.spray[neighbour(m, c, d)]) break;
  }
  return cells;
}

const runs = (m, c) => exits(m, c).map((dir) => ({ from: c, dir, cells: run(m, c, dir) }));

// Shortest way to Naomi if nothing were in the way, as a list of runs. Null if there is none.
export function route(m, from = m.start) {
  const dist = new Map([[from, 0]]);
  const via = new Map();
  const done = new Set();
  for (;;) {
    let c = -1;
    for (const [k, v] of dist) if (!done.has(k) && (c < 0 || v < dist.get(c))) c = k;
    if (c < 0) return null;
    if (c === m.goal) break;
    done.add(c);
    for (const r of runs(m, c)) {
      const end = r.cells.at(-1);
      const far = dist.get(c) + r.cells.length;
      if (far < (dist.get(end) ?? Infinity)) {
        dist.set(end, far);
        via.set(end, r);
      }
    }
  }
  const out = [];
  for (let c = m.goal; c !== from; c = out[0].from) out.unshift(via.get(c));
  return out;
}

// Every place Scout can come to rest, and whether each one still leads to Naomi.
export function neverStuck(m) {
  const seen = new Set([m.start]);
  const into = new Map();
  for (const c of seen) {
    if (c === m.goal) continue;
    for (const r of runs(m, c)) {
      const end = r.cells.at(-1);
      seen.add(end);
      into.set(end, [...(into.get(end) || []), c]);
    }
  }
  const good = new Set([m.goal]);
  for (const c of good) for (const p of into.get(c) || []) good.add(p);
  return [...seen].every((c) => good.has(c));
}

// --- Hazards ------------------------------------------------------------------

export const VAC_HIT = 0.6; // how close, in cells, is caught

// A vacuum goes up and down its path. Returns where it is and which way it faces.
export function vacuumAt(m, v, t) {
  const n = v.path.length - 1;
  let u = (t * v.speed + v.phase) % (n * 2);
  const homeward = u >= n;
  if (homeward) u = n * 2 - u;
  const i = Math.min(n - 1, Math.floor(u));
  const [a, b] = [v.path[i], v.path[i + 1]];
  const [ax, ay] = [a % m.w, Math.floor(a / m.w)];
  const [bx, by] = [b % m.w, Math.floor(b / m.w)];
  const f = u - i;
  const s = homeward ? -1 : 1;
  return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, dx: (bx - ax) * s, dy: (by - ay) * s };
}

// 0 is dry, up to 1 as the warning drips build, 2 is spraying.
export function sprayAt(s, t) {
  const u = (t + s.phase) % (s.dry + s.wet);
  if (u >= s.dry) return 2;
  return Math.max(0, 1 - (s.dry - u) / 0.4);
}

function safe(m, c, next, f, t, margin) {
  const x = (c % m.w) + ((next % m.w) - (c % m.w)) * f;
  const y = Math.floor(c / m.w) + (Math.floor(next / m.w) - Math.floor(c / m.w)) * f;
  for (const v of m.vacs) {
    const p = vacuumAt(m, v, t);
    if (Math.hypot(p.x - x, p.y - y) < VAC_HIT + margin) return false;
  }
  for (const s of m.sprays) {
    if (s.cell !== (f < 0.5 ? c : next)) continue;
    if (sprayAt(s, t) === 2 || sprayAt(s, t + margin * 0.5) === 2 || sprayAt(s, t - margin * 0.5) === 2) return false;
  }
  return true;
}
export const caughtAt = (m, c, next, f, t) => !safe(m, c, next, f, t, 0);

// The quickest way home past everything that moves, pausing only where Scout stops anyway.
// `margin` keeps a gap from every hazard, so a person has room to react.
export function solve(m, margin = 0.25, longest = 90) {
  const ticks = longest * SPEED;
  const steps = Array.from({ length: ticks + m.w * m.h + 2 }, () => new Map());
  steps[0].set(m.start, null);
  const clear = (a, b, k) => [0, 0.25, 0.5, 0.75].every((f) => safe(m, a, b, f, (k + f) / SPEED, margin));
  for (let k = 0; k < ticks; k++) {
    if (steps[k].has(m.goal)) {
      let moves = 0;
      for (let at = [k, m.goal]; at; at = steps[at[0]].get(at[1])) {
        const from = steps[at[0]].get(at[1]);
        if (from && from[1] !== at[1]) moves++;
      }
      return { time: k / SPEED, moves };
    }
    for (const c of steps[k].keys()) {
      if (!steps[k + 1].has(c) && clear(c, c, k)) steps[k + 1].set(c, [k, c]);
      for (const { cells } of runs(m, c)) {
        const end = cells.at(-1);
        if (steps[k + cells.length].has(end)) continue;
        if (cells.every((to, i) => clear(i ? cells[i - 1] : c, to, k + i))) steps[k + cells.length].set(end, [k, c]);
      }
    }
  }
  return null;
}

// --- Building -----------------------------------------------------------------

// Builds the maze a recipe in levels.js describes, the same way every time. Null if the seed doesn't suit it.
export function build({ seed, w, h, twist = 0.6, loops = 0, wax = 0, vacs = 0, sprays = 0, dark = false, clock = 0 }) {
  const rnd = random(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const n = w * h;
  const m = {
    w, h, dark, open: new Uint8Array(n), wax: new Uint8Array(n), spray: new Uint8Array(n),
    goal: Math.floor(w / 2), start: (h - 1) * w + Math.floor(rnd() * w), vacs: [], sprays: [], limit: 0,
  };

  // Grow halls from one cell. A high twist makes them long and winding, a low one makes more side turnings.
  const live = [Math.floor(rnd() * n)];
  const used = new Set(live);
  while (live.length) {
    const i = rnd() < twist ? live.length - 1 : Math.floor(rnd() * live.length);
    const ways = [0, 1, 2, 3].filter((d) => {
      const to = neighbour(m, live[i], d);
      return to >= 0 && !used.has(to);
    });
    if (!ways.length) {
      live.splice(i, 1);
      continue;
    }
    const d = pick(ways);
    const to = neighbour(m, live[i], d);
    knock(m, live[i], d);
    used.add(to);
    live.push(to);
  }

  for (let i = 0; i < loops; i++) {
    const c = Math.floor(rnd() * n);
    const d = Math.floor(rnd() * 4);
    if (neighbour(m, c, d) >= 0 && !isOpen(m, c, d)) knock(m, c, d);
  }

  // Waxed rooms: open floor with a few walls left standing to slide into.
  for (let i = 0; i < wax; i++) {
    const rw = 4 + Math.floor(rnd() * 3);
    const rh = 4 + Math.floor(rnd() * 3);
    const rx = Math.floor(rnd() * (w - rw + 1));
    const ry = 1 + Math.floor(rnd() * (h - rh - 1));
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        const c = y * w + x;
        m.wax[c] = 1;
        if (x < rx + rw - 1 && rnd() < 0.72) knock(m, c, 1);
        if (y < ry + rh - 1 && rnd() < 0.72) knock(m, c, 2);
      }
    }
  }
  if (m.wax[m.start] || !neverStuck(m)) return null;

  const way = route(m).flatMap((r) => r.cells);
  const far = (c, from) => Math.abs((c % w) - (from % w)) + Math.abs(Math.floor(c / w) - Math.floor(from / w));
  const taken = new Set();
  for (let tries = 0; m.vacs.length < vacs && tries < 80; tries++) {
    const path = [pick(way)];
    const long = 5 + Math.floor(rnd() * 4);
    for (let stuck = 0; path.length < long && stuck < 12; stuck++) {
      const end = rnd() < 0.5;
      const c = end ? path.at(-1) : path[0];
      const to = neighbour(m, c, pick(exits(m, c)));
      if (path.includes(to)) continue;
      if (end) path.push(to);
      else path.unshift(to);
    }
    const fits = path.length >= 5 && path.filter((c) => way.includes(c)).length >= 3
      && path.every((c) => !taken.has(c) && !m.wax[c] && far(c, m.start) > 2 && far(c, m.goal) > 1);
    if (!fits) continue;
    path.forEach((c) => taken.add(c));
    m.vacs.push({ path, speed: 2.4 + rnd() * 1.2, phase: rnd() * 8 });
  }
  if (m.vacs.length < vacs) return null;

  const halls = way.filter((c) => {
    const ways = exits(m, c);
    return ways.length === 2 && !m.wax[c] && !taken.has(c) && far(c, m.start) > 1 && far(c, m.goal) > 1
      && ways.every((d) => !m.wax[neighbour(m, c, d)] && !taken.has(neighbour(m, c, d)));
  });
  while (m.sprays.length < sprays && halls.length) {
    const [cell] = halls.splice(Math.floor(rnd() * halls.length), 1);
    if (exits(m, cell).some((d) => m.spray[neighbour(m, cell, d)])) continue;
    m.spray[cell] = 1;
    m.sprays.push({ cell, dry: 0.95 + rnd() * 0.35, wet: 0.9 + rnd() * 0.7, phase: rnd() * 3 });
  }
  if (m.sprays.length < sprays) return null;

  if (clock) {
    const best = solve(m);
    if (!best) return null;
    m.limit = Math.ceil((best.time + best.moves * 0.45) * clock + 2);
  }
  return m;
}

// How many wrong turns the way home offers, and how deep they go. Used to choose seeds.
export function trickiness(m) {
  const steps = route(m);
  const way = new Set([m.start, ...steps.flatMap((r) => r.cells)]);
  let score = 0;
  let turns = 0;
  for (const c of way) {
    for (const d of exits(m, c)) {
      const side = neighbour(m, c, d);
      if (way.has(side)) continue;
      const seen = new Set([side]);
      for (const s of seen) for (const e of exits(m, s)) if (!way.has(neighbour(m, s, e))) seen.add(neighbour(m, s, e));
      score += Math.min(25, seen.size) / 25;
      if (seen.size > 2) turns++;
    }
  }
  return { score: score * 4 + way.size * 0.45 + turns, turns, length: way.size };
}
