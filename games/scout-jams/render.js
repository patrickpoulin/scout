// Draws the Scout Jams table. The court is painted once per size and theme, then moving parts go on top.
import { COAT, drawHead } from '../../shared/scout.js';
import { BALL, FLIP, MID, SHOTS, SNACK, W } from './table.js';
import { TUNE, jobsDone, paintReady, pizzaAim, pizzaValue, worth } from './sim.js';

const INK = COAT.ink;
const CREAM = '#fff3d9';
const GOLD = '#ffd23f';
const TAU = Math.PI * 2;
const FACE = "'Bowlby One', 'Arial Black', Impact, sans-serif";

const THEMES = {
  court: {
    floor: '#eab067', plank: '#d99a4e', key: '#17868d', keyDark: '#0f6a72', line: CREAM, lane: '#7c2740', box: '#0f5a61',
    stripes: ['#d8412f', '#ff8a3c', '#ffd23f', CREAM], rail: '#d8412f', title: '#d8412f', off: '#a9713a', lampOff: '#0d555c',
  },
  mamba: {
    floor: '#47207a', plank: '#3b1868', key: '#2a0f4e', keyDark: '#220b40', line: '#ffc928', lane: '#1c0933', box: '#1c0933',
    stripes: ['#ffc928', '#8f4fd6', '#ffc928', '#6a33a8'], rail: '#ffc928', title: '#ffc928', off: '#34145c', lampOff: '#5a2f91',
  },
};
const YARN = [['#ff3f7f', '#c81f5c'], ['#2f5bea', '#1c3aa8'], ['#ffd23f', '#d99b12']];
const RAMPS = { left: '#ff3f7f', center: '#d8412f', right: '#2f5bea' };

export function createView() {
  return {
    scale: 1, ox: 0, oy: 0, dpr: 1, w: 0, h: 0, courts: {},
    pops: [0, 0, 0], slings: [0, 0], net: 0, shake: 0, bits: [], notes: [],
    mood: 'happy', moodFor: 0,
  };
}

export function resize(view, w, h, dpr, tableH) {
  const scale = Math.min(w / W, h / tableH);
  Object.assign(view, { w, h, dpr, scale, ox: (w - W * scale) / 2, oy: (h - tableH * scale) / 2, courts: {} });
}

export function mood(view, name, seconds) {
  view.mood = name;
  view.moodFor = seconds;
}

export function burst(view, x, y, n, colors, speed = 160) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const v = speed * (0.4 + Math.random() * 0.8);
    view.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.7, color: colors[i % colors.length] });
  }
}

export function note(view, x, y, text, color = '#ffd23f', size = 34) {
  view.notes.push({ x: Math.max(60, Math.min(340, x)), y, text, color, size, life: 1.1 });
}

export function animate(view, dt) {
  const ease = (v, rate) => Math.max(0, v - dt * rate);
  view.pops = view.pops.map((v) => ease(v, 6));
  view.slings = view.slings.map((v) => ease(v, 6));
  view.net = ease(view.net, 2);
  view.shake = ease(view.shake, 3);
  if (view.moodFor > 0 && (view.moodFor -= dt) <= 0) view.mood = 'happy';
  for (const p of view.bits) {
    p.life -= dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (const n of view.notes) {
    n.life -= dt;
    n.y -= 45 * dt;
  }
  view.bits = view.bits.filter((p) => p.life > 0);
  view.notes = view.notes.filter((n) => n.life > 0);
}

// --- Helpers ------------------------------------------------------------------

function path(c, pts, close) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}

function disc(c, x, y, r, fill, width = 0) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = INK;
    c.stroke();
  }
}

function stroke(c, x0, y0, x1, y1, width, color) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function lettering(c, text, x, y, size, fill, outline = 5) {
  c.font = `${size}px ${FACE}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (outline) {
    c.lineWidth = outline;
    c.strokeStyle = INK;
    c.strokeText(text, x, y);
  }
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

function panel(c, x, y, w, h, fill, r = 12, width = 4) {
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, r);
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = INK;
  c.stroke();
}

// --- The painted court -----------------------------------------------------------

function edge(c, T, inset = 0) {
  const top = T.Y(108);
  c.beginPath();
  c.moveTo(6 + inset, T.H + 4);
  c.lineTo(6 + inset, top);
  c.ellipse(MID, top, 194 - inset, top - 5 - inset, 0, Math.PI, TAU);
  c.lineTo(394 - inset, T.H + 4);
}

function track(c, pts, width, color) {
  path(c, pts);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function paintCourt(view, T, name) {
  const p = THEMES[name];
  const canvas = document.createElement('canvas');
  const k = view.scale * view.dpr;
  canvas.width = Math.ceil(W * k);
  canvas.height = Math.ceil(T.H * k);
  const c = canvas.getContext('2d');
  c.scale(k, k);
  c.lineCap = c.lineJoin = 'round';

  edge(c, T);
  c.lineWidth = 11;
  c.strokeStyle = INK;
  c.stroke();
  c.save();
  edge(c, T);
  c.clip();
  c.fillStyle = p.floor;
  c.fillRect(0, 0, W, T.H);
  if (name === 'mamba') {
    // Snakeskin.
    c.fillStyle = p.plank;
    for (let y = 0, row = 0; y < T.H + 20; y += 13, row++) {
      for (let x = (row % 2) * 12; x < W + 20; x += 24) path(c, [[x, y - 11], [x + 10, y], [x, y + 11], [x - 10, y]], true), c.fill();
    }
  } else {
    for (let x = 8, i = 0; x < W; x += 16, i++) {
      stroke(c, x, 0, x, T.H, 1.2, p.plank);
      for (let y = (i * 97) % 150; y < T.H; y += 150) stroke(c, x, y, x + 16, y, 1.2, p.plank);
    }
  }

  // The orbit lane, then seventies stripes inside it.
  edge(c, T, 19);
  c.lineWidth = 38;
  c.strokeStyle = p.lane;
  c.save();
  c.beginPath();
  c.rect(0, 0, W, T.front);
  c.clip();
  edge(c, T, 18);
  c.stroke();
  p.stripes.forEach((color, i) => {
    edge(c, T, 40 + i * 6);
    c.lineWidth = 6.5;
    c.strokeStyle = color;
    c.stroke();
  });
  edge(c, T, 37);
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();

  // The paint: hoop, key and an arc through the four saucers.
  const { hoop, box } = T;
  const base = box.top - 6;
  c.fillStyle = p.key;
  c.beginPath();
  c.moveTo(MID - 62, T.Y(28));
  c.lineTo(MID + 62, T.Y(28));
  c.lineTo(MID + 62, base);
  c.lineTo(MID - 62, base);
  c.fill();
  c.lineWidth = 3.5;
  c.strokeStyle = p.line;
  c.stroke();
  c.beginPath();
  c.moveTo(T.saucers[0].x - 4, T.Y(76));
  c.quadraticCurveTo(T.saucers[0].x - 6, T.Y(136), T.saucers[1].x, T.saucers[1].y);
  c.quadraticCurveTo(MID, T.Y(168), T.saucers[2].x, T.saucers[2].y);
  c.quadraticCurveTo(T.saucers[3].x + 6, T.Y(136), T.saucers[3].x + 4, T.Y(76));
  c.stroke();
  for (const s of T.saucers) {
    disc(c, s.x, s.y, 16, p.stripes[1], 3);
    disc(c, s.x, s.y, 11, INK);
  }

  // Lower court markings.
  c.beginPath();
  c.arc(MID, T.H + 4, 128, Math.PI, 0);
  c.fillStyle = p.key;
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = p.line;
  c.stroke();
  const titleY = T.H - 196;
  lettering(c, 'SCOUT', MID, titleY, 30, p.title, 6);
  lettering(c, 'JAMS', MID, titleY + 32, 35, name === 'mamba' ? '#fff' : GOLD, 6);

  // The bumper box.
  const { blocks } = T;
  path(c, [
    [box.x0, box.top], [box.x1, box.top], [box.x1, box.side], [254, box.floor], [254, T.front], [214, T.front], [214, box.floor], [box.x0, box.side],
  ], true);
  c.fillStyle = p.box;
  c.fill();
  c.save();
  c.clip();
  // Sunburst behind the yarn.
  c.fillStyle = p.key;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    path(c, [[228, T.Y(232)], [228 + Math.cos(a) * 200, T.Y(232) + Math.sin(a) * 200], [228 + Math.cos(a + 0.26) * 200, T.Y(232) + Math.sin(a + 0.26) * 200]], true);
    c.fill();
  }
  c.restore();

  // Mouths of the ramps and lanes.
  for (const s of SHOTS) {
    if (!RAMPS[s.id]) continue;
    c.fillStyle = name === 'mamba' ? '#6a33a8' : RAMPS[s.id];
    path(c, [[s.x0, T.front], [s.x1, T.front], [s.x1 - 4, T.back - 6], [s.x0 + 4, T.back - 6]], true);
    c.fill();
    const mid = (s.x0 + s.x1) / 2;
    for (let i = 0; i < 3; i++) {
      const y = T.back + 10 + i * 13;
      path(c, [[mid - 9, y + 5], [mid, y - 3], [mid + 9, y + 5]]);
      c.lineWidth = 4;
      c.strokeStyle = 'rgb(255 255 255 / .85)';
      c.stroke();
    }
    stroke(c, s.x0 + 3, T.back - 6, s.x1 - 3, T.back - 6, 6, INK);
    stroke(c, s.x0 + 4, T.back - 6, s.x1 - 4, T.back - 6, 2.5, CREAM);
  }

  // The snack bar and its awning.
  const sx = T.snack.x;
  c.fillStyle = INK;
  c.fillRect(SNACK.x0, T.back, SNACK.x1 - SNACK.x0, T.front - T.back);
  disc(c, sx, T.snack.y, 13, '#5b3424');
  const aw = SNACK.x1 - SNACK.x0 + 12;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.roundRect(sx - aw / 2 + (i * aw) / 5, T.back - 22, aw / 5, 25, [0, 0, 5, 5]);
    c.fillStyle = i % 2 ? CREAM : '#d8412f';
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
  }
  c.restore();

  // Wire ramps that carry the ball back to the inlanes.
  for (const key of ['leftWire', 'rightWire']) {
    const pts = T.paths[key].pts.slice(T.paths[key].pts.findIndex(([, y]) => y < T.back - 4));
    track(c, pts, 17, 'rgb(46 28 20 / .55)');
    track(c, pts, 13, name === 'mamba' ? '#8f4fd6' : '#d9d3e6');
    track(c, pts, 8, name === 'mamba' ? '#3b1868' : '#8f86a3');
  }

  // Solid edges.
  const rails = [
    ...T.rails,
    ...blocks.map(([x0, x1]) => ({ x0: x0 + 2.5, y0: T.front - 3, x1: x1 - 2.5, y1: T.front - 3 })),
    ...blocks.flatMap(([x0, x1]) => [x0 + 2.5, x1 - 2.5].map((x) => ({ x0: x, x1: x, y0: T.back + 6, y1: T.front - 3 }))),
  ];
  for (const r of rails) stroke(c, r.x0, r.y0, r.x1, r.y1, 8.5, INK);
  for (const r of rails) stroke(c, r.x0, r.y0, r.x1, r.y1, 4, p.rail);
  path(c, [[214, box.floor], [box.x0, box.side], [box.x0, box.top], [box.x1, box.top], [box.x1, box.side], [254, box.floor]]);
  c.lineWidth = 8;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 3.5;
  c.strokeStyle = p.rail;
  c.stroke();

  // Backboard.
  c.beginPath();
  c.roundRect(MID - 42, hoop.y - 50, 84, 48, 5);
  c.fillStyle = CREAM;
  c.fill();
  c.lineWidth = 3.5;
  c.strokeStyle = INK;
  c.stroke();
  c.strokeStyle = p.stripes[0];
  c.strokeRect(MID - 16, hoop.y - 32, 32, 22);
  return canvas;
}

// --- Moving parts -----------------------------------------------------------------

function bumper(c, { x, y, r }, i, pop) {
  const [light, dark] = YARN[i];
  c.save();
  c.translate(x, y);
  c.scale(1 + pop * 0.16, 1 + pop * 0.16);
  disc(c, 2, 5, r, 'rgb(46 28 20 / .35)');
  disc(c, 0, 0, r, pop > 0.4 ? '#fff' : light, 3.5);
  c.clip();
  c.strokeStyle = dark;
  c.lineWidth = 2.4;
  for (let k = -2; k <= 2; k++) {
    c.beginPath();
    c.ellipse(k * 6 - 3, k * 2, 9, r * 1.1, 0.7, 0, TAU);
    c.stroke();
  }
  for (let k = -1; k <= 1; k++) {
    c.beginPath();
    c.ellipse(k * 6, 9 + k * 5, r * 1.1, 6, -0.4, 0, TAU);
    c.stroke();
  }
  c.restore();
}

function sling(c, pts, glow, p) {
  path(c, pts, true);
  c.lineWidth = 11;
  c.strokeStyle = INK;
  c.stroke();
  c.fillStyle = glow > 0.3 ? '#fff' : p.stripes[2];
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = glow > 0.3 ? '#fff' : p.stripes[0];
  c.stroke();
}

// Scout's front legs: tabby fur, dark bands and a white mitten.
function paw(c, f) {
  const n = FLIP.length;
  const fur = f.side < 0 ? COAT.brown : COAT.orange;
  c.save();
  c.translate(f.x, f.y);
  c.scale(-f.side, 1);
  c.rotate(f.angle);
  const leg = (grow) => {
    c.beginPath();
    c.arc(0, 0, 11 + grow, Math.PI / 2, Math.PI * 1.5);
    c.lineTo(n - 6, -8.5 - grow);
    c.lineTo(n - 6, 8.5 + grow);
    c.closePath();
  };
  c.fillStyle = 'rgb(46 28 20 / .3)';
  c.beginPath();
  c.roundRect(-10, -4, n + 20, 20, 10);
  c.fill();
  leg(1.5);
  c.fillStyle = INK;
  c.fill();
  leg(-1.5);
  c.fillStyle = fur;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = f.side < 0 ? COAT.orange : COAT.brown;
  c.beginPath();
  c.ellipse(10, 6, 13, 6, 0.2, 0, TAU);
  c.fill();
  c.lineCap = 'butt';
  for (const [x, w] of [[-3, 4], [9, 4.5], [21, 5], [33, 6]]) {
    c.beginPath();
    c.moveTo(x - 1, -11);
    c.quadraticCurveTo(x + 4, 0, x - 1, 11);
    c.lineWidth = w;
    c.strokeStyle = COAT.dark;
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.ellipse(n - 4, 0, 14.5, 10.8, 0, 0, TAU);
  c.fillStyle = COAT.white;
  c.fill();
  c.lineWidth = 2.8;
  c.strokeStyle = INK;
  c.stroke();
  c.lineCap = 'round';
  stroke(c, n + 3, -3.6, n + 9, -3.2, 2, INK);
  stroke(c, n + 3, 3.6, n + 9, 3.2, 2, INK);
  c.restore();
}

function basketball(c, b, size = 1) {
  c.save();
  c.translate(b.x, b.y);
  c.scale(size, size);
  c.rotate(b.roll);
  disc(c, 0, 0, BALL - 1, '#f47b20', 2.6);
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-9, 0);
  c.lineTo(9, 0);
  c.moveTo(0, -9);
  c.lineTo(0, 9);
  c.moveTo(-6, -6.5);
  c.quadraticCurveTo(-1.5, 0, -6, 6.5);
  c.moveTo(6, -6.5);
  c.quadraticCurveTo(1.5, 0, 6, 6.5);
  c.stroke();
  c.restore();
}

function net(c, { x, y, half }, kick) {
  const sway = Math.sin(kick * 14) * 5 * kick;
  const deep = 28 + kick * 8;
  c.beginPath();
  for (let i = 0; i <= 5; i++) {
    const u = i / 5;
    const top = x - half + u * half * 2;
    c.moveTo(top, y);
    c.quadraticCurveTo(x + (top - x) * 0.6 + sway, y + deep * 0.5, x + (0.7 - ((i + 1) % 6) / 5) * -34 + sway, y + deep);
    c.moveTo(top, y);
    c.quadraticCurveTo(x + (top - x) * 0.6 - sway, y + deep * 0.5, x + (0.5 - u) * -34 + sway, y + deep);
  }
  for (const v of [0.35, 0.7]) {
    const r = half * (1 - v * 0.5);
    c.moveTo(x - r + sway * v, y + deep * v);
    c.lineTo(x + r + sway * v, y + deep * v);
  }
  c.lineWidth = 2;
  c.strokeStyle = '#fff';
  c.stroke();
}

function rim(c, hoop, front) {
  c.beginPath();
  c.ellipse(hoop.x, hoop.y, hoop.half + 2, 7, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
  c.lineWidth = 8;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 4;
  c.strokeStyle = '#ff5a1f';
  c.stroke();
}

// The other team: a vacuum cleaner on defence.
function guard(c, T, at, clock, calm) {
  const i = Math.min(2, Math.floor(at));
  const u = at - i;
  const [a, b] = [T.saucers[i], T.saucers[i + 1]];
  const x = a.x + (b.x - a.x) * u;
  const y = a.y + (b.y - a.y) * u;
  c.save();
  c.translate(x + (MID - x) * 0.2, y - 24 + (calm ? 0 : Math.sin(clock * 14) * 1.5));
  stroke(c, 0, -8, 12, -34, 8, INK);
  stroke(c, 0, -8, 12, -34, 4, '#b9b2c4');
  panel(c, 0, -6, 28, 28, '#8a3fd0', 10, 3);
  panel(c, 0, 9, 42, 12, '#5f2596', 6, 3);
  disc(c, -6, -9, 4.5, '#fff');
  disc(c, 6, -9, 4.5, '#fff');
  disc(c, -5, -8, 2.2, INK);
  disc(c, 7, -8, 2.2, INK);
  stroke(c, -11, -17, -3, -14, 2.6, INK);
  stroke(c, 11, -17, 3, -14, 2.6, INK);
  c.restore();
}

function lamps(c, g, p, clock, calm) {
  const T = g.table;
  const blink = calm || clock % 0.5 < 0.32;
  const done = jobsDone(g);
  SHOTS.forEach((s, k) => {
    const x = (s.x0 + s.x1) / 2;
    const y = T.front + 20;
    const paint = paintReady(g, k);
    const { points } = worth(g, k);
    const hot = paint || points > 1;
    const on = hot && blink;
    path(c, [[x, y - 15], [x + 15, y + 11], [x - 15, y + 11]], true);
    c.fillStyle = on ? (paint ? '#ff3f7f' : GOLD) : p.off;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    if (points || paint) lettering(c, paint ? 'P' : String(points * (g.mamba ? 2 : 1)), x, y + 3, 14, on && !paint ? INK : CREAM, 0);
    disc(c, x, y + 26, 9.5, g.shoot[k] ? GOLD : p.lampOff, 2.6);
    lettering(c, 'SHOOT'[k], x, y + 26.5, 11, g.shoot[k] ? INK : CREAM, 0);
  });

  // MAMBA: one lamp for each finished job.
  [...'MAMBA'].forEach((ch, i) => {
    const on = done[i] || (g.mamba && (calm || Math.floor(clock * 8) % 5 !== i));
    const x = MID + (i - 2) * 29;
    const y = (T.front + T.H - 240) / 2 + 42 - Math.abs(i - 2) ** 2 * 3;
    disc(c, x, y, 13, on ? GOLD : p.lampOff, 3);
    lettering(c, ch, x, y + 0.5, 15, on ? INK : CREAM, 0);
  });

  // A paw-sized sign for the snack bar.
  panel(c, T.snack.x + 2, T.front + 16, 44, 17, '#7c2740', 6, 2.6);
  lettering(c, 'SNACK', T.snack.x + 2, T.front + 16.5, 10, CREAM, 0);

  // Targets.
  T.threes.forEach((t, i) => {
    const on = g.threeLit[i] || (g.threes > 0 && blink);
    panel(c, t.x, t.y + 1, t.half * 2 + 3, 10, on ? GOLD : CREAM, 3, 2.6);
    lettering(c, '3PT'[i], t.x, t.y + 14, 13, on ? GOLD : CREAM, 4);
  });
  T.passes.forEach((t, i) => panel(c, t.x - 1, t.y, 9, t.half * 2, g.passLit[i] || g.inbound ? GOLD : '#fff28a', 3, 2.6));

  // Outlanes: the inbounds pass on the left, the last chance on the right.
  const y = T.H - 178;
  const sign = (x, on, text) => {
    c.save();
    c.translate(x, y);
    c.rotate(-Math.PI / 2);
    panel(c, 0, 0, 52, 17, on && blink ? GOLD : p.lampOff, 6, 2.6);
    lettering(c, text, 0, 0.5, 10, on && blink ? INK : CREAM, 0);
    c.restore();
  };
  sign(19, g.inbound, 'SAFE');
  sign(W - 19, g.quarter === TUNE.quarters && !g.usedChance, 'CLUTCH');

  T.saucers.forEach((s, i) => {
    if (!g.saucers[i]) return;
    disc(c, s.x, s.y, 16, GOLD, 3);
    disc(c, s.x, s.y, 9, INK);
  });
}

function meter(c, mini, x, y) {
  const w = 118;
  c.fillStyle = '#7c2740';
  c.fillRect(x - w, y - 11, 2 * w, 22);
  c.fillStyle = GOLD;
  c.fillRect(x - w * TUNE.sweetSpot, y - 11, 2 * w * TUNE.sweetSpot, 22);
  const at = x + pizzaAim(mini) * w;
  stroke(c, at, y - 16, at, y + 16, 9, INK);
  stroke(c, at, y - 16, at, y + 16, 5, '#fff');
}

function wrap(c, text, size, width) {
  c.font = `${size}px ${FACE}`;
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = `${lines[lines.length - 1]} ${word}`.trim();
    if (c.measureText(next).width > width) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function pizza(c, x, y, size, turn) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  path(c, [[0, 15], [-12, -9], [12, -9]], true);
  c.fillStyle = GOLD;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  stroke(c, -12, -10, 12, -10, 8, INK);
  stroke(c, -12, -10, 12, -10, 4, '#c98650');
  disc(c, -3, -2, 2.8, '#d8412f');
  disc(c, 3, 3, 2.8, '#d8412f');
  c.restore();
}

// Side games are played on a card over the lower court, with the whole left or right half as the button.
function sideGame(c, g) {
  const T = g.table;
  const m = g.mini;
  const y = T.H - 200;
  if (m.kind === 'pizza') {
    panel(c, MID, y, 330, 132, CREAM, 18);
    lettering(c, 'TAP ON GOLD', MID, y - 40, 22, '#d8412f', 0);
    meter(c, m, MID, y);
    lettering(c, `NEXT SLICE: ${m.stage === 'fly' ? m.value : pizzaValue(m)}`, MID, y + 42, 18, INK, 0);
    if (m.stage === 'fly') {
      const u = Math.min(1, m.fly);
      const to = { x: MID + (m.good ? 0 : m.lean * 40), y: T.hoop.y };
      pizza(c, MID + (to.x - MID) * u, (1 - u) ** 2 * (y - 70) + 2 * (1 - u) * u * -40 + u * u * to.y, 1.5 - u * 0.5, u * 7);
    }
    return;
  }
  panel(c, MID, y, 372, 172, CREAM, 18);
  const lines = wrap(c, m.question, 20, 330);
  lines.forEach((text, i) => lettering(c, text, MID, y - 48 + (i - (lines.length - 1) / 2) * 24, 20, INK, 0));
  m.answers.forEach((text, i) => {
    const side = i ? 1 : -1;
    const right = m.side === side;
    const fill = !m.picked ? (i ? '#2f5bea' : '#d8412f') : right ? '#1f7a4d' : '#a49a90';
    panel(c, MID + side * 90, y + 32, 170, 74, fill, 12);
    const words = wrap(c, text, 17, 150);
    words.forEach((w, n) => lettering(c, w, MID + side * 90, y + 32 + (n - (words.length - 1) / 2) * 20, 17, '#fff', 0));
  });
}

function paintControls(c, g) {
  const T = g.table;
  const y = T.H - 200;
  panel(c, MID, y, 372, 78, CREAM, 18);
  lettering(c, 'PASS', 62, y + 13, 16, INK, 0);
  lettering(c, 'PASS', 338, y + 13, 16, INK, 0);
  for (const side of [-1, 1]) {
    const x = MID + side * 138;
    path(c, [[x + side * 16, y - 14], [x - side * 10, y - 25], [x - side * 10, y - 3]], true);
    c.fillStyle = '#2f5bea';
    c.fill();
  }
  panel(c, MID, y, 150, 54, '#d8412f', 27);
  lettering(c, 'SHOOT', MID, y + 1, 26, '#fff', 0);
}

export function draw(ctx, view, g, clock, calm) {
  const T = g.table;
  const name = g.mamba ? 'mamba' : 'court';
  const p = THEMES[name];
  const { dpr, scale } = view;
  const court = (view.courts[name] ||= paintCourt(view, T, name));
  const shake = calm ? 0 : view.shake;
  const ox = view.ox + Math.sin(clock * 71) * shake * 5;
  const oy = view.oy + Math.cos(clock * 83) * shake * 5;
  const c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, view.w, view.h);
  c.drawImage(court, ox, oy, W * scale, T.H * scale);
  c.translate(ox, oy);
  c.scale(scale, scale);
  c.lineCap = c.lineJoin = 'round';

  lamps(c, g, p, clock, calm);
  T.bumpers.forEach((b, i) => bumper(c, b, i, view.pops[i]));
  T.slings.forEach((s, i) => sling(c, s, view.slings[i], p));

  // Scout watches from the end of the table.
  const lead = g.balls[0] || T.serve;
  c.save();
  c.translate(MID, T.H - 31);
  c.scale(0.8, 0.8);
  drawHead(c, { mood: view.mood, look: Math.max(-1, Math.min(1, (lead.x - MID) / 110)) });
  c.restore();
  for (const f of g.flippers) paw(c, f);

  // Balls on the court, then the hoop, then balls in the air on their way to it.
  const ball = (b) => {
    if (g.mamba) disc(c, b.x, b.y, BALL + 5, 'rgb(255 201 40 / .45)');
    disc(c, b.x + 3, b.y + 5 + b.fly * 26, BALL * 0.9, 'rgb(46 28 20 / .3)');
    basketball(c, b, 1 + b.fly * 0.35);
  };
  const above = (b) => b.fly > 0.02 || (b.on && b.on.name !== 'net');
  rim(c, T.hoop, false);
  for (const b of g.balls) if (!above(b)) ball(b);
  net(c, T.hoop, view.net);
  rim(c, T.hoop, true);
  if (g.paint) guard(c, T, g.guard, clock, calm);
  for (const b of g.balls) if (above(b)) ball(b);
  if (g.phase === 'serve') basketball(c, { ...T.serve, roll: Math.sin(clock * 3) * 0.3, y: T.serve.y - (calm ? 0 : Math.abs(Math.sin(clock * 3)) * 6) });

  if (g.mini) sideGame(c, g);
  else if (g.paint) paintControls(c, g);

  for (const q of view.bits) {
    c.globalAlpha = Math.min(1, q.life * 2.5);
    c.fillStyle = q.color;
    c.fillRect(q.x - 3, q.y - 3, 6, 6);
  }
  for (const n of view.notes) {
    c.globalAlpha = Math.min(1, n.life * 2.5);
    lettering(c, n.text, n.x, n.y, n.size, n.color, 8);
  }
  c.globalAlpha = 1;
}
