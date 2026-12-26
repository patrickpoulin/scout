// Draws the court in simple 3D: every point is pushed through one camera behind Scout.
import { COAT } from '../../shared/scout.js';
import { hash } from '../../shared/scenery.js';
import { BALL, BOARD, HOOP, TUNE, distance, wanted } from './sim.js';
import { drawBall, drawPlayer } from './player.js';

const TAU = Math.PI * 2;
export const VENOM = '#b9f24a';

// The day wears on as the baskets go in: afternoon, sunset, night.
const SKIES = [
  { at: 0, top: '#f7a14a', low: '#ffdf9c', city: '#d97a4e', floor: '#b8463a', court: '#cf5b40', key: '#5b2a86', fence: '#7c3140' },
  { at: 20, top: '#a63f6e', low: '#ff9d6b', city: '#7a2f5c', floor: '#8a2f3f', court: '#a83f48', key: '#46206f', fence: '#4d1d3c' },
  { at: 40, top: '#1b1740', low: '#5a3c86', city: '#2b2358', floor: '#432150', court: '#5b2d68', key: '#2a1a58', fence: '#1d1438' },
];

function mix(a, b, k) {
  const at = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k)).join(',')})`;
}

function paletteAt(baskets) {
  const i = baskets < SKIES[1].at ? 0 : 1;
  const [a, b] = [SKIES[i], SKIES[i + 1]];
  const k = Math.min(1, (baskets - a.at) / (b.at - a.at));
  const p = {};
  for (const name of Object.keys(a)) if (name !== 'at') p[name] = mix(a[name], b[name], k);
  p.night = Math.max(0, Math.min(1, (baskets - 22) / 14));
  return p;
}

export function createView() {
  return {
    w: 1, h: 1, dpr: 1, s: 1, t: 0, cam: null, still: null, stillKey: '', day: 0,
    from: null, to: null, glide: 1, jump: 0, turn: 0, mood: 'joy', net: 0, rimShake: 0, cheer: 0,
    puffs: [], words: [], trail: [],
  };
}

export function resize(v, w, h, dpr) {
  Object.assign(v, { w, h, dpr, s: Math.min(w / 390, h / 640), stillKey: '' });
  v.still ||= document.createElement('canvas');
  v.still.width = Math.round(w * dpr);
  v.still.height = Math.round(h * dpr);
}

// --- Camera ------------------------------------------------------------------

const polar = (s) => ({ a: Math.atan2(s.x, s.z), d: distance(s), turn: s.turn });

export function reset(v, g) {
  Object.assign(v, {
    from: polar(g.spot), to: polar(g.spot), glide: 1, jump: 0, turn: 0, net: 0, rimShake: 0, cheer: 0,
    day: g.baskets, puffs: [], words: [], trail: [],
  });
  aimCamera(v);
}

export function moveTo(v, g, calm) {
  v.from = v.to;
  v.to = polar(g.spot);
  v.glide = calm ? 1 : 0;
}

function aimCamera(v) {
  const k = v.glide * v.glide * (3 - 2 * v.glide);
  const at = (n) => v.from[n] + (v.to[n] - v.from[n]) * k;
  const a = at('a');
  const d = at('d');
  const near = 175 * v.s; // pixels in a metre where Scout stands
  const far = 100 * v.s * Math.min(1, 4.4 / d) ** 0.42; // and at the hoop
  const back = (far * d) / (near - far);
  // Solve for the camera height that puts both the hoop and Scout's feet where they belong.
  const hoopY = 0.345 * v.h;
  const feetY = 0.93 * v.h;
  const up = (feetY - hoopY - HOOP.y * far) / (near - far);
  const shift = Math.min(0.2 * v.w, 95 * v.s) * at('turn');
  const yaw = Math.asin(Math.max(-0.6, Math.min(0.6, shift / far / d)));
  const px = Math.sin(a) * d;
  const pz = Math.cos(a) * d;
  // Forward is towards the hoop, swung aside by the yaw.
  const f = Math.atan2(-px, -pz) + yaw;
  v.cam = { px, pz, fx: Math.sin(f), fz: Math.cos(f), back, up, zoom: near * back, mid: v.w / 2, line: feetY - near * up, face: f };
}

// Camera space: right, up, ahead.
function toCam(k, x, y, z) {
  const dx = x - k.px;
  const dz = z - k.pz;
  return [dz * -k.fx + dx * k.fz, y - k.up, dx * k.fx + dz * k.fz + k.back];
}

function project(k, x, y, z) {
  const [r, u, ahead] = toCam(k, x, y, z);
  const size = k.zoom / Math.max(0.3, ahead);
  return { x: k.mid - r * size, y: k.line - u * size, size, ahead };
}
export const hoopOnScreen = (v) => project(v.cam, 0, HOOP.y, 0);
export const ballOnScreen = (v, b) => project(v.cam, b.x, b.y, b.z);

// Adds a flat or upright shape to the path, trimmed where it passes behind the camera.
function trace(c, k, points, close = true, near = 0.6) {
  const cam = points.map((p) => toCam(k, ...p));
  const out = [];
  const n = cam.length;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const a = cam[i];
    const b = cam[(i + 1) % n];
    if (a[2] >= near) out.push(a);
    if (a[2] >= near !== b[2] >= near) {
      const u = (near - a[2]) / (b[2] - a[2]);
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, near]);
    }
  }
  if (!close && cam[n - 1][2] >= near) out.push(cam[n - 1]);
  out.forEach(([r, u, ahead], i) => {
    const size = k.zoom / ahead;
    c[i ? 'lineTo' : 'moveTo'](k.mid - r * size, k.line - u * size);
  });
  if (close && out.length) c.closePath();
}

// --- The still part of the picture, kept until the camera or the light changes ----

const COURT = { x: 7.6, z0: -1.3, z1: 27 };
const FENCE = { x: 10.5, z0: -4.6, z1: 31 };
const flat = (x0, z0, x1, z1) => [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]];
const ring = (x, z, r, from, to, n = 28) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.sin(a) * r, 0, z + Math.cos(a) * r];
  });

const ARC = Math.acos(0.9 / 7.24);
const LINES = [
  [...flat(-COURT.x, COURT.z0, COURT.x, COURT.z1), [-COURT.x, 0, COURT.z0]],
  [[-6.7, 0, COURT.z0], [-6.7, 0, 0.9], ...ring(0, 0, 6.76, -ARC, ARC), [6.7, 0, 0.9], [6.7, 0, COURT.z0]],
  [[-2.45, 0, COURT.z0], [-2.45, 0, 4.2], [2.45, 0, 4.2], [2.45, 0, COURT.z0]],
  ring(0, 4.2, 1.8, -Math.PI / 2, Math.PI / 2),
  [[-COURT.x, 0, 12.9], [COURT.x, 0, 12.9]],
  ring(0, 12.9, 1.8, 0, TAU),
  [[-2.45, 0, COURT.z1], [-2.45, 0, 21.5], [2.45, 0, 21.5], [2.45, 0, COURT.z1]],
];

function skyline(c, v, k, p) {
  // Far away, so only the way the camera faces matters.
  c.fillStyle = p.city;
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    let off = a - k.face;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(off) > 0.8) continue;
    const x = k.mid - Math.tan(off) * k.zoom * 0.8;
    const wide = (60 + hash(i) * 60) * v.s;
    const tall = (70 + hash(i + 60) * 130) * v.s;
    c.fillRect(x - wide / 2, k.line - tall, wide, tall + 2);
    if (hash(i + 9) > 0.6) c.fillRect(x - 3 * v.s, k.line - tall - 22 * v.s, 5 * v.s, 24 * v.s);
    if (p.night > 0) {
      c.save();
      c.globalAlpha = p.night * 0.7;
      c.fillStyle = '#ffd98a';
      for (let n = 0; n < 9; n++) {
        if (hash(i * 13 + n) < 0.55) continue;
        c.fillRect(x - wide * 0.3 + (n % 3) * wide * 0.24, k.line - tall + (14 + Math.floor(n / 3) * 24) * v.s, 7 * v.s, 10 * v.s);
      }
      c.restore();
    }
  }
}

function fence(c, v, k, p) {
  const { x, z0, z1 } = FENCE;
  const walls = [[[-x, z0], [x, z0]], [[-x, z0], [-x, z1]], [[x, z0], [x, z1]], [[-x, z1], [x, z1]]];
  const near = k.back * 0.8; // never between the camera and Scout
  const high = 2.7;
  c.strokeStyle = p.fence;
  c.fillStyle = p.fence;
  for (const [[ax, az], [bx, bz]] of walls) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 3);
    const at = (i, y) => [ax + ((bx - ax) * i) / n, y, az + ((bz - az) * i) / n];
    c.beginPath();
    trace(c, k, [at(0, 0), at(n, 0), at(n, high), at(0, high)], true, near);
    c.globalAlpha = 0.28;
    c.fill();
    c.beginPath();
    for (let i = 0; i < n; i++) {
      for (let q = 0; q < 4; q++) {
        const u = q / 4;
        trace(c, k, [at(i + u, 0), at(Math.min(n, i + u + 0.9), high)], false, near);
        trace(c, k, [at(i + u, high), at(Math.min(n, i + u + 0.9), 0)], false, near);
      }
    }
    c.globalAlpha = 0.35;
    c.lineWidth = 1.1 * v.s;
    c.stroke();
    c.globalAlpha = 1;
    c.beginPath();
    for (let i = 0; i <= n; i++) trace(c, k, [at(i, 0), at(i, high)], false, near);
    trace(c, k, [at(0, high), at(n, high)], false, near);
    c.lineWidth = 4.5 * v.s;
    c.stroke();
  }
}

function drawStill(v, p) {
  const c = v.still.getContext('2d');
  const k = v.cam;
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  const sky = c.createLinearGradient(0, 0, 0, k.line);
  sky.addColorStop(0, p.top);
  sky.addColorStop(1, p.low);
  c.fillStyle = sky;
  c.fillRect(0, 0, v.w, k.line + 1);
  if (p.night > 0) {
    c.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) {
      c.globalAlpha = p.night * (0.3 + hash(i) * 0.6);
      c.beginPath();
      c.arc(hash(i + 100) * v.w, hash(i + 200) * k.line * 0.7, (0.8 + hash(i + 300)) * v.s, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  skyline(c, v, k, p);

  c.fillStyle = p.floor;
  c.fillRect(0, k.line, v.w, v.h - k.line);
  fence(c, v, k, p);
  const fill = (points, color) => {
    c.beginPath();
    trace(c, k, points);
    c.fillStyle = color;
    c.fill();
  };
  fill(flat(-COURT.x, COURT.z0, COURT.x, COURT.z1), p.court);
  fill(flat(-2.45, COURT.z0, 2.45, 4.2), p.key);
  fill(flat(-2.45, 21.5, 2.45, COURT.z1), p.key);
  c.lineJoin = 'round';
  c.strokeStyle = '#ffeed6';
  for (const l of LINES) {
    // Thinner with distance, a piece at a time.
    for (let i = 0; i + 1 < l.length; i++) {
      const mid = toCam(k, (l[i][0] + l[i + 1][0]) / 2, 0, (l[i][2] + l[i + 1][2]) / 2);
      c.beginPath();
      trace(c, k, [l[i], l[i + 1]], false);
      c.lineWidth = Math.max(1.2 * v.s, Math.min(8 * v.s, (0.06 * k.zoom) / Math.max(1, mid[2])));
      c.lineCap = 'round';
      c.stroke();
    }
  }
}

// --- Hoop --------------------------------------------------------------------

function boardShape(c, k, x, low, high, z = BOARD.front) {
  c.beginPath();
  trace(c, k, [[-x, low, z], [x, low, z], [x, high, z], [-x, high, z]]);
}

function hoopStand(c, v, k) {
  const line = (pts, w, color) => {
    c.beginPath();
    trace(c, k, pts, false);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  };
  const size = hoopOnScreen(v).size;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const pole = [[0, 0, -1.7], [0, 3.1, -1.7], [0, 3.5, BOARD.back]];
  line(pole, 0.24 * size, COAT.ink);
  line(pole, 0.15 * size, '#8d7f93');
  const edge = 0.05 * size;
  c.lineWidth = edge * 1.6;
  c.strokeStyle = COAT.ink;
  // The back face first, which gives the board some thickness from the side.
  boardShape(c, k, BOARD.x, BOARD.low, BOARD.high, BOARD.back - 0.04);
  c.fillStyle = COAT.ink;
  c.fill();
  c.stroke();
  boardShape(c, k, BOARD.x, BOARD.low, BOARD.high);
  c.fillStyle = '#fffaf2';
  c.stroke();
  c.fill();
  // A cat-eared target in place of the usual square.
  const mark = [[-0.3, 3.2], [0.3, 3.2], [0.3, 3.75], [0.18, 3.62], [-0.18, 3.62], [-0.3, 3.75]];
  c.beginPath();
  trace(c, k, mark.map(([x, y]) => [x, y, BOARD.front]));
  c.lineWidth = edge;
  c.strokeStyle = '#e2503a';
  c.stroke();
}

// The rim is drawn rounder than it would look from low down, so it always reads as a hoop.
function rimShape(v) {
  const p = hoopOnScreen(v);
  const rx = HOOP.r * p.size;
  const flatness = (rx * Math.abs(v.cam.up - HOOP.y)) / p.ahead;
  return { x: p.x, y: p.y + v.rimShake * Math.sin(v.t * 60) * 3 * v.s, rx, ry: Math.max(flatness, rx * 0.2), size: p.size };
}

function rimHalf(c, r, back, color) {
  for (const [w, paint] of [[0.105, COAT.ink], [0.06, color]]) {
    c.beginPath();
    c.ellipse(r.x, r.y, r.rx, r.ry, 0, back ? Math.PI : 0, back ? TAU : Math.PI);
    c.lineWidth = w * r.size;
    c.strokeStyle = paint;
    c.stroke();
  }
}

function net(c, v, r, back) {
  const cords = 6;
  const rows = 4;
  const deep = 0.46 * r.size * (1 + v.net * 0.25);
  const at = (i, j) => {
    const a = (back ? Math.PI : 0) + (Math.PI * i) / cords;
    const u = j / rows;
    const wide = 1 - 0.45 * u + Math.sin(u * Math.PI) * v.net * 0.18;
    return [r.x + Math.cos(a) * r.rx * wide, r.y + Math.sin(a) * r.ry * wide + deep * u];
  };
  c.beginPath();
  for (let i = 0; i <= cords; i++) {
    for (const way of [-1, 1]) {
      for (let j = 0; j <= rows; j++) {
        const q = i + (j % 2 ? way * 0.5 : 0);
        c[j ? 'lineTo' : 'moveTo'](...at(Math.max(0, Math.min(cords, q)), j));
      }
    }
  }
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1, 0.02 * r.size);
  c.strokeStyle = back ? 'rgb(255 250 242 / .5)' : 'rgb(255 250 242 / .95)';
  c.stroke();
}

// --- Crowd: neighbourhood cats along the fence -------------------------------

const COATS = ['#3a2b3f', '#e8955a', '#f6ead8', '#8d8794', '#5a4038'];
const CROWD = [];
for (let i = 0; i < 9; i++) CROWD.push([-8.4 + i * 2.1, FENCE.z0 + 0.5]);
for (let i = 0; i < 5; i++) for (const s of [-1, 1]) CROWD.push([s * (FENCE.x - 0.6), -1 + i * 2.4]);

function crowd(c, v, calm) {
  const seen = CROWD.map(([x, z], i) => ({ i, p: project(v.cam, x, 0, z) }))
    .filter(({ p }) => p.ahead > v.cam.back && p.x > -40 && p.x < v.w + 40)
    .sort((a, b) => b.p.ahead - a.p.ahead);
  for (const { i, p } of seen) {
    const hop = calm ? 0 : Math.abs(Math.sin(v.t * 9 + i * 1.7)) * 0.35 * v.cheer;
    c.save();
    c.translate(p.x, p.y - hop * p.size);
    c.scale(p.size / 100, p.size / 100);
    c.fillStyle = COATS[i % COATS.length];
    c.strokeStyle = COAT.ink;
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.beginPath();
    c.ellipse(0, -30, 27, 34, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-26, -78);
    c.lineTo(-25, -108);
    c.lineTo(-8, -96);
    c.lineTo(8, -96);
    c.lineTo(25, -108);
    c.lineTo(26, -78);
    c.bezierCurveTo(26, -50, -26, -50, -26, -78);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = COATS[i % COATS.length] === '#3a2b3f' ? '#ffd98a' : COAT.ink;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(s * 10, -77, 4, 0, TAU);
      c.fill();
    }
    c.restore();
  }
}

// --- Effects -----------------------------------------------------------------

export function say(v, text, x, y, color = '#fff', big = 27) {
  v.words.push({ text, x, y, color, big, age: 0 });
}

export function burst(v, color, n) {
  const p = hoopOnScreen(v);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Math.random() * 0.5;
    const s = (70 + Math.random() * 140) * v.s;
    v.puffs.push({ x: p.x, y: p.y + 14 * v.s, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: (2.5 + Math.random() * 3) * v.s, color, age: 0 });
  }
}

export function animate(v, g, dt, calm) {
  v.t += dt;
  v.glide = Math.min(1, v.glide + dt / 0.65);
  aimCamera(v);
  v.day += Math.max(-dt * 2, Math.min(dt * 2, Math.min(TUNE.goal, g.baskets) - v.day));
  v.net = Math.max(0, v.net - dt * 2.6);
  v.rimShake = calm ? 0 : Math.max(0, v.rimShake - dt * 4);
  v.cheer = Math.max(0, v.cheer - dt * 0.8);
  // Scout hops with the shot, watches it, then turns round when it drops.
  v.jump = g.phase === 'fly' ? Math.min(1, v.jump + dt / 0.5) : 0;
  v.turn = Math.max(0, Math.min(1, v.turn + (g.done && g.phase !== 'ready' ? dt : -dt) * 7));
  for (const p of v.puffs) {
    p.age += dt * 1.6;
    p.vy += 300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (const s of v.words) s.age += dt * 0.95;
  v.puffs = v.puffs.filter((p) => p.age < 1);
  v.words = v.words.filter((s) => s.age < 1);
  if (g.phase === 'fly' && g.mamba && !calm) v.trail.push([g.ball.x, g.ball.y, g.ball.z]);
  else v.trail.shift();
  if (v.trail.length > 22) v.trail.shift();
}

function drawFlight(c, v, g) {
  v.trail.forEach((at, i) => {
    const p = project(v.cam, ...at);
    c.globalAlpha = (i / v.trail.length) * 0.5;
    c.beginPath();
    c.arc(p.x, p.y, BALL * p.size * (0.3 + (i / v.trail.length) * 0.7), 0, TAU);
    c.fillStyle = VENOM;
    c.fill();
  });
  c.globalAlpha = 1;
  const p = ballOnScreen(v, g.ball);
  c.save();
  c.translate(p.x, p.y);
  drawBall(c, BALL * p.size, -g.ball.spin);
  c.restore();
}

function scout(c, v, g, pull) {
  const { x, y } = project(v.cam, v.cam.px, 0, v.cam.pz);
  const size = (175 * v.s) / 118;
  const hop = g.phase === 'fly' ? Math.sin(Math.min(1, v.jump) * Math.PI) * 26 * v.s : 0;
  c.fillStyle = 'rgb(40 14 34 / .32)';
  c.beginPath();
  c.ellipse(x, y - 4 * v.s, 36 * size - hop * 0.4, 8 * size, 0, 0, TAU);
  c.fill();
  const holding = g.phase === 'ready';
  const crouch = holding ? 0.25 + pull * 0.9 : 0;
  c.save();
  c.translate(x, y - 3 * v.s - hop);
  c.scale(size, size);
  if (holding) {
    c.save();
    c.translate(0, -146 + crouch * 9);
    drawBall(c, (BALL * 175 * v.s) / size);
    c.restore();
  }
  // Thin as a card halfway through the turn.
  c.scale(Math.max(0.12, Math.abs(1 - v.turn * 2)), 1);
  drawPlayer(c, { front: v.turn > 0.5, mood: v.mood, reach: v.turn > 0.5 ? (v.mood === 'joy' ? 1 : 0) : 1, crouch, t: v.t });
  c.restore();
}

// --- Swipe gauge -------------------------------------------------------------

// Fills as far as the finger has moved. The gold band is where to let go.
function gaugeAt(v, g) {
  const want = wanted(g);
  const full = Math.min(0.56, want.length * 1.5) * v.h;
  return { x: v.w / 2 + 158 * v.s, y: v.h * 0.93, full, want };
}

function gauge(c, v, g, swipe) {
  const { x, y, full, want } = gaugeAt(v, g);
  const wide = 15 * v.s;
  const mid = want.length * v.h;
  const half = Math.min(0.9 * want.power, 0.4) * mid;
  c.save();
  c.beginPath();
  c.roundRect(x - wide / 2, y - full, wide, full, wide / 2);
  c.fillStyle = 'rgb(46 20 40 / .55)';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#ffd23f';
  c.globalAlpha = 0.95;
  c.fillRect(x - wide, y - mid - half, wide * 2, half * 2);
  c.globalAlpha = 1;
  const fill = Math.min(full, swipe.length * v.h);
  if (fill > 0) {
    c.fillStyle = 'rgb(255 255 255 / .75)';
    c.fillRect(x - wide, y - fill, wide * 2, fill);
  }
  c.restore();
  c.lineWidth = 2.6 * v.s;
  c.strokeStyle = COAT.ink;
  c.stroke();
  if (fill > 0) {
    c.beginPath();
    c.roundRect(x - wide, y - fill - 4 * v.s, wide * 2, 8 * v.s, 4 * v.s);
    c.fillStyle = '#fff';
    c.fill();
    c.stroke();
  }
  c.restore();
}

// --- Whole picture -----------------------------------------------------------

function heart(c, x, y, s, full) {
  c.beginPath();
  c.moveTo(x, y + 8 * s);
  c.bezierCurveTo(x - 17 * s, y - 3 * s, x - 9 * s, y - 14 * s, x, y - 5 * s);
  c.bezierCurveTo(x + 9 * s, y - 14 * s, x + 17 * s, y - 3 * s, x, y + 8 * s);
  c.closePath();
  c.fillStyle = full ? '#ff3f5f' : 'rgb(46 20 40 / .35)';
  c.fill();
  c.lineWidth = 2.6 * s;
  c.strokeStyle = COAT.ink;
  c.stroke();
}

export function draw(c, v, g, { swipe = { length: 0 }, hint = false, calm = false, top = 0 } = {}) {
  const k = v.cam;
  const p = paletteAt(v.day);
  const key = [k.px, k.pz, k.face, v.day].map((n) => n.toFixed(3)).join();
  if (key !== v.stillKey) {
    drawStill(v, p);
    v.stillKey = key;
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(v.still, 0, 0);
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  crowd(c, v, calm);

  const b = g.ball;
  const flying = g.phase === 'fly' || g.phase === 'over';
  const at = ballOnScreen(v, b);
  const hoop = hoopOnScreen(v);
  if (flying) {
    const shade = project(k, b.x, 0, b.z);
    c.fillStyle = 'rgb(40 14 34 / .28)';
    c.beginPath();
    c.ellipse(shade.x, shade.y, BALL * shade.size, BALL * shade.size * 0.25, 0, 0, TAU);
    c.fill();
  }
  const behind = flying && b.z < BOARD.back;
  const inside = flying && !behind && at.ahead > hoop.ahead - HOOP.r;
  if (behind) drawFlight(c, v, g);
  hoopStand(c, v, k);
  const r = rimShape(v);
  const color = g.mamba ? VENOM : '#ff5a36';
  net(c, v, r, true);
  rimHalf(c, r, true, color);
  if (inside) drawFlight(c, v, g);
  net(c, v, r, false);
  rimHalf(c, r, false, color);

  if (g.phase === 'ready' && v.glide > 0.9) gauge(c, v, g, swipe);
  else if (g.phase === 'fly' && !g.done) gauge(c, v, g, swipe);
  scout(c, v, g, Math.min(1, swipe.length / wanted(g).length) * (g.phase === 'ready' ? 1 : 0));
  if (flying && !behind && !inside) drawFlight(c, v, g);

  for (const q of v.puffs) {
    c.globalAlpha = 1 - q.age;
    c.fillStyle = q.color;
    c.beginPath();
    c.arc(q.x, q.y, q.r, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  hud(c, v, g, top);
  c.lineJoin = 'round';
  c.textAlign = 'center';
  for (const w of v.words) {
    c.globalAlpha = Math.min(1, (1 - w.age) * 2.5);
    c.font = `400 ${w.big * v.s}px 'Bowlby One', sans-serif`;
    const half = c.measureText(w.text).width / 2 + 10;
    const x = Math.max(half, Math.min(v.w - half, w.x));
    const y = w.y - (calm ? 0 : w.age * 34 * v.s);
    c.lineWidth = 7 * v.s;
    c.strokeStyle = COAT.ink;
    c.strokeText(w.text, x, y);
    c.fillStyle = w.color;
    c.fillText(w.text, x, y);
  }
  c.globalAlpha = 1;
  if (hint && g.phase === 'ready' && !swipe.length) teach(c, v, g, calm);
}

function hud(c, v, g, top) {
  const { s } = v;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const text = (words, y, size, font, color) => {
    c.font = `${font.replace('$', `${size * s}px`)}`;
    c.lineWidth = Math.max(4, size * 0.17) * s;
    c.strokeStyle = COAT.ink;
    c.strokeText(words, v.w / 2, y);
    c.fillStyle = color;
    c.fillText(words, v.w / 2, y);
  };
  text(`${g.score}`, top + 42 * s, 50, "400 $ 'Bowlby One', sans-serif", g.mamba ? VENOM : '#fff');
  const worth = g.spot.points * (g.mamba ? 2 : 1);
  text(`${g.spot.name}, ${worth} point${worth > 1 ? 's' : ''}`, top + 84 * s, 17, '800 $ Figtree, sans-serif', g.mamba ? VENOM : '#fff');
  for (let i = 0; i < TUNE.lives; i++) heart(c, 30 * s + i * 30 * s, top + 32 * s, s, i < g.lives);
}

// A ghostly finger shows the first swipe, as long as it needs to be.
function teach(c, v, g, calm) {
  const u = calm ? 1 : Math.min(1, (v.t % 1.9) / 0.6);
  const x = v.w / 2 - 92 * v.s;
  const y = v.h * 0.9;
  const up = y - u * wanted(g).length * v.h;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, up);
  c.lineWidth = 9 * v.s;
  c.strokeStyle = 'rgb(255 255 255 / .45)';
  c.stroke();
  c.beginPath();
  c.arc(x, up, 15 * v.s, 0, TAU);
  c.fillStyle = 'rgb(255 255 255 / .95)';
  c.fill();
}
