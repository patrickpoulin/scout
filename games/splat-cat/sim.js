// Splat Cat rules and physics. No drawing and no DOM, so tests can run it in Node.
import { BALL, FLIP, MID, W, makeTable } from './tables.js';

export const TUNE = {
  gravity: 640,
  bounce: 0.45,
  topSpeed: 1080,
  flipSpeed: 17, // radians per second
  bumperKick: 300,
  launchAngle: 0.17, // radians either side of straight up
  dry: 5, // seconds before the ball runs out of paint
  recoat: 0.5, // seconds before a pad with several coats can burst again
  boxTime: 1.1, // the ball's hop into the cardboard box at the end
};
export const FISH = 3; // lose none, earn all three
const SUB = 1 / 240;

export function createGame(index, height) {
  const table = makeTable(index, height);
  return {
    table,
    t: 0,
    phase: 'serve', // serve, play, box, done
    lost: 0,
    left: table.pads.reduce((n, p) => n + p.coats, 0),
    pads: table.pads.map((p) => ({ ...p, left: p.coats, wait: 0, dx: 0, dy: 0 })),
    ball: newBall(table),
    flippers: table.flippers.map((f) => ({ ...f, angle: FLIP.rest, spin: 0, up: false })),
    stuck: 0,
    boxT: 0,
    trail: [], // where the ball has been since the last frame, for the paint line
    events: [],
  };
}

const newBall = (table) => ({
  x: table.serve[0], y: table.serve[1], vx: 0, vy: 0, roll: 0, paint: -1, wet: 0, rising: false, hole: 0, size: 1,
});

export const fish = (g) => Math.max(0, FISH - g.lost);
export const muddy = (g) => g.lost >= FISH;
const emit = (g, type, more) => g.events.push({ type, ...more });

export function launch(g, side) {
  if (g.phase !== 'serve') return;
  const speed = Math.sqrt(2 * TUNE.gravity * (g.table.serve[1] - 20)) * 1.04;
  Object.assign(g.ball, { vx: side * Math.sin(TUNE.launchAngle) * speed, vy: -Math.cos(TUNE.launchAngle) * speed, rising: true });
  g.phase = 'play';
  emit(g, 'launch');
}

export function flip(g, side, up) {
  const f = g.flippers[side < 0 ? 0 : 1];
  if (up && !f.up) emit(g, 'flip');
  f.up = up;
}

function nearest(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return [x0 + dx * u, y0 + dy * u];
}

// Pushes the ball out of a solid point and reflects it. The point may itself be moving at sx, sy.
// Returns the speed of the hit, or 0 for a miss.
function hit(b, px, py, reach, bounce, sx = 0, sy = 0) {
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= reach || d === 0) return 0;
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * reach;
  b.y = py + ny * reach;
  const into = (b.vx - sx) * nx + (b.vy - sy) * ny;
  if (into >= 0) return 0;
  b.vx -= (1 + bounce) * into * nx;
  b.vy -= (1 + bounce) * into * ny;
  return -into;
}

function movePads(g, dt) {
  for (const p of g.pads) {
    p.wait = Math.max(0, p.wait - dt);
    if (!p.move) continue;
    const [x, y, time] = p.move;
    const u = 0.5 - 0.5 * Math.cos((g.t / time) * Math.PI * 2);
    p.dx = x * u;
    p.dy = y * u;
  }
}

function moveFlippers(g, dt) {
  for (const f of g.flippers) {
    const old = f.angle;
    const most = TUNE.flipSpeed * (f.up ? 1 : 0.6) * dt;
    f.angle += Math.max(-most, Math.min(most, (f.up ? FLIP.up : FLIP.rest) - old));
    f.spin = (f.angle - old) / dt;
  }
}

function touches(b, p) {
  const x = b.x - p.dx;
  const y = b.y - p.dy;
  for (let i = 0; i < p.pts.length; i++) {
    const [px, py] = nearest(x, y, ...p.pts[Math.max(0, i - 1)], ...p.pts[i]);
    if (Math.hypot(x - px, y - py) < BALL + p.r) return true;
  }
  return false;
}

// Pads never deflect the ball, so one good sweep along a curve can burst several.
function burstPads(g) {
  const b = g.ball;
  for (const p of g.pads) {
    if (!p.left || p.wait || !touches(b, p)) continue;
    p.left--;
    p.wait = TUNE.recoat;
    g.left--;
    b.paint = p.paint;
    b.wet = 1;
    const [x, y] = p.pts[p.pts.length >> 1];
    emit(g, 'burst', { x: x + p.dx, y: y + p.dy, paint: p.paint, r: p.r, vx: b.vx, vy: b.vy, left: g.left });
  }
  if (g.left) return;
  g.phase = 'box';
  g.boxT = 0;
  g.from = [b.x, b.y];
  emit(g, 'clear');
}

function moveBall(g, dt) {
  const b = g.ball;
  const T = g.table;
  b.vy += TUNE.gravity * dt;
  const v = Math.hypot(b.vx, b.vy);
  if (v > TUNE.topSpeed) {
    b.vx *= TUNE.topSpeed / v;
    b.vy *= TUNE.topSpeed / v;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.roll += (b.vx / BALL) * dt;
  b.wet = Math.max(0, b.wet - dt / TUNE.dry);
  b.hole = Math.max(0, b.hole - dt);

  for (const [x0, y0, x1, y1, r] of T.walls) {
    const [px, py] = nearest(b.x, b.y, x0, y0, x1, y1);
    const force = hit(b, px, py, BALL + r, TUNE.bounce);
    if (force > 160) emit(g, 'wall', { force });
  }
  for (const [x, y, r] of T.pegs) {
    const force = hit(b, x, y, BALL + r, 0.6);
    if (force > 120) emit(g, 'wall', { force });
  }
  T.bumpers.forEach(([x, y, r], index) => {
    if (!hit(b, x, y, BALL + r, 0.6)) return;
    const d = Math.hypot(b.x - x, b.y - y);
    const out = (b.vx * (b.x - x) + b.vy * (b.y - y)) / d;
    const more = Math.max(0, TUNE.bumperKick - out) / d;
    b.vx += (b.x - x) * more;
    b.vy += (b.y - y) * more;
    emit(g, 'bump', { index });
  });

  // A fresh ball passes between the paws before they can touch it.
  if (b.rising && (b.y < T.paw - 40 || b.vy > 0)) b.rising = false;
  if (!b.rising) {
    for (const f of g.flippers) {
      const tx = f.x - f.side * Math.cos(f.angle) * FLIP.length;
      const ty = f.y + Math.sin(f.angle) * FLIP.length;
      const [px, py] = nearest(b.x, b.y, f.x, f.y, tx, ty);
      hit(b, px, py, BALL + FLIP.r, 0.25, (py - f.y) * f.side * f.spin, Math.abs(px - f.x) * f.spin);
    }
  }

  for (const [x0, y0, x1, y1] of T.holes) {
    if (b.hole || Math.hypot(b.x - x0, b.y - y0) > 15) continue;
    const speed = Math.max(260, Math.min(520, Math.hypot(b.vx, b.vy)));
    g.trail.push(null); // lift the brush between the two holes
    Object.assign(b, { x: x1, y: y1, vx: Math.max(-220, Math.min(220, b.vx * 0.6)), vy: -speed * 0.8, hole: 0.6 });
    emit(g, 'hole');
  }
}

function step1(g, dt) {
  g.t += dt;
  movePads(g, dt);
  moveFlippers(g, dt);
  const b = g.ball;
  if (g.phase === 'box') {
    g.boxT += dt;
    const u = Math.min(1, g.boxT / TUNE.boxTime);
    const e = u * u * (3 - 2 * u);
    b.x = g.from[0] + (g.table.box[0] - g.from[0]) * e;
    b.y = g.from[1] + (g.table.box[1] - g.from[1]) * e - Math.sin(u * Math.PI) * 70;
    b.roll += dt * 9;
    b.size = 1 - 0.45 * e;
    if (u === 1) {
      g.phase = 'done';
      emit(g, 'boxed');
    }
    return;
  }
  if (g.phase !== 'play') return;
  moveBall(g, dt);
  g.trail.push([b.x, b.y, b.wet > 0 ? b.paint : -1, b.wet, Math.hypot(b.vx, b.vy)]);
  burstPads(g);
  if (g.phase !== 'play') return;

  if (b.y > g.table.paw + 62) {
    g.lost++;
    g.phase = 'serve';
    g.ball = newBall(g.table);
    g.trail.push(null);
    emit(g, 'lost');
    return;
  }
  // Give a ball that has come to rest a nudge, unless the player is holding it on a paw.
  const resting = Math.hypot(b.vx, b.vy) < 14 && !g.flippers.some((f) => f.up);
  g.stuck = resting ? g.stuck + dt : 0;
  if (g.stuck > 1.5) {
    b.vx = b.x < MID ? 90 : -90;
    b.vy = -160;
    g.stuck = 0;
  }
}

export function step(g, dt) {
  const n = Math.max(1, Math.round(dt / SUB));
  for (let i = 0; i < n; i++) step1(g, dt / n);
}

// A steady but unambitious player, for tests.
export function autoplay(g, dt, random = Math.random) {
  if (g.phase === 'serve') {
    launch(g, random() < 0.5 ? -1 : 1);
    return;
  }
  const b = g.ball;
  for (const f of g.flippers) {
    f.hold = Math.max(0, (f.hold || 0) - dt);
    if (f.up) {
      if (!f.hold) {
        flip(g, f.side, false);
        f.hold = 0.1;
      }
      continue;
    }
    const along = (f.x - b.x) * f.side;
    if (f.hold || b.vy < -20 || b.y < f.y - 26 || b.y > f.y + 44 || along < 12 || along > 80) continue;
    if (random() < dt * 14 || along > 62) {
      flip(g, f.side, true);
      f.hold = 0.18;
    }
  }
}

export const inside = (g) => g.ball.x > 4 && g.ball.x < W - 4 && g.ball.y > 4;
