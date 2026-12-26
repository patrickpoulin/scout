// Draws the alley, the hoops and Scout. The camera only climbs.
import { COAT, drawHead } from '../../shared/scout.js';
import { hash } from '../../shared/scenery.js';
import { TUNE, W, ends, preview } from './sim.js';

const TAU = Math.PI * 2;
const DEEP = 34; // how far a resting net hangs
export const VENOM = '#b9f24a';
const RIMS = ['#ff7a5c', '#5fd6c0', '#ffc857'];

// The climb: back alley, rooftops, clouds, then stars. Colours blend between heights.
const SKIES = [
  { at: 0, top: '#24586b', low: '#17394b', wall: '#102a39' },
  { at: 2400, top: '#e58a72', low: '#8c5270', wall: '#4b2f4d' },
  { at: 5200, top: '#8cc9dc', low: '#4a8fb0', wall: '#2c6484' },
  { at: 8200, top: '#101a3a', low: '#26315f', wall: '#0b1230' },
];

function mix(a, b, k) {
  const at = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k)).join(',')})`;
}

export function skyAt(height) {
  let i = 0;
  while (i < SKIES.length - 2 && height > SKIES[i + 1].at) i++;
  const a = SKIES[i];
  const b = SKIES[i + 1];
  const k = Math.min(1, Math.max(0, (height - a.at) / (b.at - a.at)));
  return { top: mix(a.top, b.top, k), low: mix(a.low, b.low, k), wall: mix(a.wall, b.wall, k) };
}

export function createView() {
  return {
    w: 1, h: 1, dpr: 1, scale: 1, tall: 640, cam: 0, t: 0, sag: 0, sagV: 0, pop: 1, shake: 0, face: '', faceFor: 0,
    old: null, oldFor: 0, puffs: [], words: [], trail: [],
  };
}

export function resize(v, w, h, dpr) {
  Object.assign(v, { w, h, dpr });
  v.scale = Math.min(w / W, h / 560);
  v.tall = h / v.scale;
}

const camFor = (v, g) => g.from.y - v.tall * 0.68;

export function reset(v, g) {
  Object.assign(v, { cam: camFor(v, g), sag: 0, sagV: 0, pop: 1, shake: 0, face: '', faceFor: 0, old: null, puffs: [], words: [], trail: [] });
}

export function face(v, mood, seconds) {
  v.face = mood;
  v.faceFor = seconds;
}

export function say(v, text, x, y, color = '#fff') {
  v.words.push({ text, x: Math.min(W - 95, Math.max(95, x)), y, color, age: 0 });
}

export function land(v, hard = 1) {
  v.sagV = 260 * hard;
}

export function nextUp(v, old) {
  v.old = old;
  v.oldFor = 1;
  v.pop = 0;
}

export function burst(v, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Math.random() * 0.5;
    const s = 60 + Math.random() * 130;
    v.puffs.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: 2.5 + Math.random() * 3, color, age: 0 });
  }
}

export function animate(v, g, dt, calm) {
  v.t += dt;
  v.cam += (camFor(v, g) - v.cam) * (1 - Math.exp(-dt * 5));
  // The net springs back after a landing or a shot.
  v.sagV += (-v.sag * 420 - v.sagV * 13) * dt;
  v.sag += v.sagV * dt;
  v.pop = Math.min(1, v.pop + dt * 4);
  v.shake = calm ? 0 : Math.max(0, v.shake - dt * 3);
  v.faceFor -= dt;
  if (v.faceFor <= 0) v.face = '';
  v.oldFor -= dt * 4;
  if (v.oldFor <= 0) v.old = null;
  for (const p of v.puffs) {
    p.age += dt * 1.8;
    p.vy += 300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (const s of v.words) s.age += dt * 0.95;
  v.puffs = v.puffs.filter((p) => p.age < 1);
  v.words = v.words.filter((s) => s.age < 1);
  if (g.phase === 'fly' && g.mamba && !calm) v.trail.push([g.ball.x, g.ball.y]);
  else v.trail.shift();
  if (v.trail.length > 16) v.trail.shift();
}

// --- Scenery -----------------------------------------------------------------

function backdrop(c, v, height) {
  const sky = skyAt(height);
  const fill = c.createLinearGradient(0, 0, 0, v.tall);
  fill.addColorStop(0, sky.top);
  fill.addColorStop(1, sky.low);
  c.fillStyle = fill;
  c.fillRect(-2000, 0, 4000, v.tall);

  // Far things drift past at a third of the speed.
  const off = v.cam * 0.35;
  const row = 150;
  for (let i = Math.floor(off / row) - 1; i <= (off + v.tall) / row + 1; i++) {
    const up = -i * row;
    const y = i * row - off;
    const q = hash(i + 500);
    if (up < 900) window_(c, 60 + Math.floor(q * 3) * 105, y, q > 0.45, i);
    else if (up < 2300) cloud(c, 40 + q * 320, y, 0.7 + hash(i + 40) * 0.6);
    else {
      for (let k = 0; k < 6; k++) {
        c.globalAlpha = 0.35 + 0.25 * Math.sin(v.t * 1.4 + i + k);
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(hash(i * 7 + k) * W, y + hash(i * 11 + k) * row, 1 + hash(i + k) * 1.4, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
  }
  return sky;
}

function window_(c, x, y, lit, i) {
  c.globalAlpha = 0.26;
  c.fillStyle = lit ? '#e9b95f' : '#0f2c3b';
  c.beginPath();
  c.roundRect(x, y, 62, 84, 5);
  c.fill();
  c.fillStyle = '#12313f';
  c.fillRect(x + 29, y, 4, 84);
  c.fillRect(x, y + 38, 62, 4);
  c.fillRect(x - 5, y + 84, 72, 7);
  // Now and then a neighbour's cat looks out.
  if (lit && i % 3 === 0) {
    c.beginPath();
    c.ellipse(x + 17, y + 78, 11, 16, 0, Math.PI, 0);
    c.arc(x + 17, y + 58, 9, 0, TAU);
    c.moveTo(x + 9, y + 55);
    c.lineTo(x + 10, y + 44);
    c.lineTo(x + 24, y + 44);
    c.lineTo(x + 25, y + 55);
    c.lineTo(x + 17, y + 50);
    c.fill();
  }
  c.globalAlpha = 1;
}

function cloud(c, x, y, s) {
  c.globalAlpha = 0.22;
  c.fillStyle = '#fff';
  c.beginPath();
  c.roundRect(x - 80 * s, y, 160 * s, 22 * s, 11 * s);
  c.roundRect(x - 40 * s, y - 16 * s, 95 * s, 24 * s, 12 * s);
  c.fill();
  c.globalAlpha = 1;
}

// Brick edges, so it is plain where a shot will bounce.
function walls(c, v, color) {
  c.fillStyle = color;
  c.fillRect(-2000, 0, 2000, v.tall);
  c.fillRect(W, 0, 2000, v.tall);
  const row = 26;
  const first = Math.floor(v.cam / row);
  for (let i = first; i <= first + v.tall / row + 1; i++) {
    const deep = i % 2 ? 7 : 4;
    c.fillRect(0, i * row - v.cam, deep, row - 3);
    c.fillRect(W - deep, i * row - v.cam, deep, row - 3);
  }
}

// --- Hoops -------------------------------------------------------------------

// Where the bottom of the net is, in the hoop's own space.
function netEnd(v, g, h) {
  if (h !== g.from) return [0, DEEP];
  if (g.phase === 'sit' && g.pull) {
    const size = Math.hypot(g.pull.x, g.pull.y);
    const k = (Math.min(size, TUNE.maxPull) / (size || 1)) * 0.42;
    return [g.pull.x * k, DEEP + g.pull.y * k];
  }
  return [0, DEEP + v.sag];
}

function arm(c, h) {
  const right = h.x > W / 2;
  const wall = right ? W : 0;
  const [l, r] = ends(h);
  const [x, y] = right ? r : l;
  c.lineCap = 'round';
  for (const [w, color] of [[10, COAT.ink], [5, '#8fa3ad']]) {
    c.beginPath();
    c.moveTo(wall, y + 34);
    c.quadraticCurveTo((wall + x) / 2, y + 30, x, y);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  c.fillStyle = COAT.ink;
  c.fillRect(right ? W - 8 : 0, y + 20, 8, 28);
}

function rimCurve(c, half, from, to) {
  c.beginPath();
  c.ellipse(0, 0, half, 9, 0, from, to);
}

export function hoopBack(c, h, size, color) {
  c.save();
  c.translate(h.x, h.y);
  c.rotate(h.tilt);
  c.scale(size, size);
  rimCurve(c, TUNE.half, Math.PI, TAU);
  c.lineWidth = 9;
  c.strokeStyle = COAT.ink;
  c.stroke();
  c.lineWidth = 4;
  c.strokeStyle = color;
  c.stroke();
  c.restore();
}

export function hoopFront(c, h, size, color, [ex, ey]) {
  c.save();
  c.translate(h.x, h.y);
  c.rotate(h.tilt);
  c.scale(size, size);
  const half = TUNE.half;
  const base = 19;
  const cords = 6;
  const at = (i, k) => {
    const u = (i / cords) * 2 - 1;
    const wide = half - 2 + (base - half + 2) * (k * (2 - k));
    return [u * wide + ex * k * k, 8 * Math.sqrt(1 - u * u) * (1 - k * 0.4) + ey * k];
  };
  // A hammock of soft rope, crossed on the diagonal.
  c.beginPath();
  for (let i = 0; i < cords; i++) {
    for (const d of [0, 1]) {
      for (let k = 0; k <= 4; k++) {
        const [x, y] = at(i + ((k + d) % 2), k / 4);
        if (k) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
    }
  }
  c.lineJoin = 'round';
  c.lineWidth = 2.4;
  c.strokeStyle = 'rgb(255 250 242 / .85)';
  c.stroke();
  c.beginPath();
  for (let i = 0; i <= cords; i++) c[i ? 'lineTo' : 'moveTo'](...at(i, 1));
  c.lineWidth = 4;
  c.strokeStyle = color;
  c.stroke();
  rimCurve(c, half, 0, Math.PI);
  c.lineWidth = 12;
  c.strokeStyle = COAT.ink;
  c.stroke();
  c.lineWidth = 6.5;
  c.strokeStyle = color;
  c.stroke();
  c.restore();
}

function awning(c, a) {
  const x = a.x - a.half - a.r;
  const w = (a.half + a.r) * 2;
  c.save();
  c.beginPath();
  c.roundRect(x, a.y - a.r, w, a.r * 2, a.r);
  c.fillStyle = '#fffaf2';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#e2506b';
  for (let i = 0; i < 4; i++) c.fillRect(x + (i * w) / 4, a.y - a.r, w / 8, a.r * 2);
  c.restore();
  c.lineWidth = 3.5;
  c.strokeStyle = COAT.ink;
  c.stroke();
  c.restore();
}

// --- Scout -------------------------------------------------------------------

// Curled into a ball: striped back, white tummy, ringed tail wrapped round, face tucked in.
export function drawCurl(c, r, mood) {
  c.save();
  c.scale(r / 30, r / 30);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, 30, 0, TAU);
  c.fillStyle = COAT.brown;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = COAT.orange;
  c.beginPath();
  c.ellipse(-20, 10, 14, 12, 0.6, 0, TAU);
  c.fill();
  c.strokeStyle = COAT.dark;
  c.lineWidth = 4.5;
  for (const a of [-2.7, -2.25, -1.8, -1.35, -0.9]) {
    c.beginPath();
    c.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
    c.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.arc(0, 0, 30, 0, TAU);
  c.lineWidth = 3.4;
  c.strokeStyle = COAT.ink;
  c.stroke();
  c.save();
  c.translate(3, 1);
  c.scale(0.74, 0.74);
  drawHead(c, { mood });
  c.restore();
  const tail = (from, to, w, color) => {
    c.beginPath();
    c.arc(0, 0, 27, from, to);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  };
  tail(0.35, 2.7, 15, COAT.ink);
  tail(0.35, 2.7, 9.5, COAT.brown);
  c.lineCap = 'butt';
  for (const a of [0.75, 1.2, 1.65, 2.1]) tail(a, a + 0.2, 9.5, COAT.dark);
  c.lineCap = 'round';
  tail(0.35, 0.42, 9.5, COAT.dark);
  c.restore();
}

function sitting(c, v, g, [ex, ey]) {
  // Head over the rim, ducking into the net as it is pulled.
  const deep = Math.max(0, ey - DEEP);
  const x = g.from.x + ex * 0.8;
  const y = g.from.y - 17 + deep * 0.75;
  const look = Math.max(-1, Math.min(1, (g.to.x - g.from.x) / 120));
  c.save();
  c.translate(x, y);
  c.rotate(g.pull ? Math.max(-0.35, Math.min(0.35, -ex * 0.006)) : 0);
  const squash = Math.min(0.14, Math.abs(v.sag) * 0.006);
  c.scale(0.74 * (1 + squash), 0.74 * (1 - squash));
  const blink = v.t % 3.4 < 0.12 ? 'blink' : 'happy';
  drawHead(c, { mood: v.face || blink, look });
  c.restore();
}

function mittens(c, g) {
  for (const s of [-1, 1]) {
    const x = s * 21;
    c.save();
    c.translate(g.from.x, g.from.y);
    c.rotate(g.from.tilt);
    c.beginPath();
    c.ellipse(x, 6, 7.5, 6.5, 0, 0, TAU);
    c.fillStyle = COAT.white;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = COAT.ink;
    c.stroke();
    c.restore();
  }
}

const popped = (k) => (k >= 1 ? 1 : Math.sin(k * 1.9) * 1.057);

export function draw(c, v, g, { hint = false, calm = false } = {}) {
  const { scale, dpr } = v;
  const jolt = v.shake * 5;
  c.setTransform(scale * dpr, 0, 0, scale * dpr, ((v.w - W * scale) / 2) * dpr, 0);
  const sky = backdrop(c, v, Math.max(0, -v.cam - v.tall * 0.68));

  // The score is painted on the back wall, out of the way of every shot.
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = g.mamba ? VENOM : 'rgb(255 255 255 / .9)';
  c.font = "400 62px 'Bowlby One', sans-serif";
  c.fillText(g.score, W / 2, 62);
  for (let i = 0; i < TUNE.streak; i++) {
    paw(c, W / 2 + (i - 1) * 27, 112, g.mamba || g.streak > i ? VENOM : 'rgb(255 255 255 / .25)');
  }

  c.save();
  walls(c, v, sky.wall);
  c.translate(Math.sin(v.t * 70) * jolt, -v.cam + Math.cos(v.t * 57) * jolt);

  const size = popped(v.pop);
  const paint = (h) => (g.mamba ? VENOM : RIMS[h.color]);
  arm(c, g.from);
  if (v.pop > 0.3) arm(c, g.to);
  if (g.awning && v.pop > 0.3) awning(c, g.awning);

  if (v.old) {
    c.globalAlpha = Math.max(0, v.oldFor);
    hoopBack(c, v.old, 1, RIMS[v.old.color]);
    hoopFront(c, v.old, 1, RIMS[v.old.color], [0, DEEP]);
    c.globalAlpha = 1;
  }

  if (g.phase === 'sit' && g.pull) {
    const dots = preview(g, g.pull, g.mamba ? 1.1 : 0.5);
    dots.forEach(([x, y], i) => {
      if (i < 1) return;
      c.globalAlpha = 0.95 - (i / dots.length) * 0.65;
      c.beginPath();
      c.arc(x, y, 5 - (i / dots.length) * 2.4, 0, TAU);
      c.fillStyle = g.mamba ? VENOM : '#fff';
      c.fill();
    });
    c.globalAlpha = 1;
  }

  const end = netEnd(v, g, g.from);
  hoopBack(c, g.from, 1, paint(g.from));
  hoopBack(c, g.to, size, paint(g.to));

  v.trail.forEach(([x, y], i) => {
    c.globalAlpha = (i / v.trail.length) * 0.5;
    c.beginPath();
    c.arc(x, y, 4 + (i / v.trail.length) * 14, 0, TAU);
    c.fillStyle = VENOM;
    c.fill();
  });
  c.globalAlpha = 1;

  if (g.phase === 'sit') sitting(c, v, g, end);
  else {
    c.save();
    c.translate(g.ball.x, g.ball.y);
    if (!calm) c.rotate(g.ball.spin);
    drawCurl(c, TUNE.radius + 2, v.face || (g.phase === 'over' ? 'yell' : 'happy'));
    c.restore();
  }
  hoopFront(c, g.from, 1, paint(g.from), end);
  hoopFront(c, g.to, size, paint(g.to), [0, DEEP]);
  if (g.phase === 'sit') mittens(c, g);

  for (const p of v.puffs) {
    c.globalAlpha = 1 - p.age;
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(p.x, p.y, p.r, 0, TAU);
    c.fill();
  }
  c.lineJoin = 'round';
  for (const s of v.words) {
    c.globalAlpha = Math.min(1, (1 - s.age) * 2.5);
    c.font = "400 25px 'Bowlby One', sans-serif";
    c.lineWidth = 7;
    c.strokeStyle = COAT.ink;
    const y = s.y - (calm ? 0 : s.age * 34);
    c.strokeText(s.text, s.x, y);
    c.fillStyle = s.color;
    c.fillText(s.text, s.x, y);
  }
  c.globalAlpha = 1;
  if (hint && g.phase === 'sit' && !g.pull) teach(c, v, g, calm);
  c.restore();
}

function paw(c, x, y, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y + 3, 6.5, 5.5, 0, 0, TAU);
  for (const [dx, dy] of [[-7, -3], [-2.6, -7], [2.6, -7], [7, -3]]) {
    c.moveTo(x + dx + 2.4, y + dy);
    c.arc(x + dx, y + dy, 2.4, 0, TAU);
  }
  c.fill();
}

// A ghostly finger shows the first pull.
function teach(c, v, g, calm) {
  const k = calm ? 0.8 : Math.min(1, (v.t % 2) / 1.2);
  const x = g.from.x + 30 - k * 42;
  const y = g.from.y + 62 + k * 66;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(g.from.x + 30, g.from.y + 62);
  c.lineTo(x, y);
  c.lineWidth = 7;
  c.strokeStyle = 'rgb(255 255 255 / .4)';
  c.stroke();
  c.beginPath();
  c.arc(x, y, 14, 0, TAU);
  c.fillStyle = 'rgb(255 255 255 / .9)';
  c.fill();
  c.font = '800 19px Figtree, sans-serif';
  c.fillText('Pull back, aim, let go', W / 2 + 40, g.from.y + 168);
}
