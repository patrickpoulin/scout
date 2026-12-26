// Draws Splat Cat: a sheet of paper that keeps every splat, with the cut-out table lying on top of it.
import { COAT, drawHead, drawPaw } from '../../shared/scout.js';
import { drawSplat, makeSplat } from './paint.js';
import { FISH } from './sim.js';
import { BALL, FLIP, MID, W, makeTable } from './tables.js';

const TAU = Math.PI * 2;
const MUD = '#a08468';
const GROW = 0.4; // seconds for a splat to spread

export function createView() {
  return {
    scale: 1, ox: 0, oy: 0, dpr: 1, w: 0, h: 0, paper: null, walls: null,
    splats: [], brush: null, bumps: [], reveal: 0, mood: 'happy', moodFor: 0, look: 0, count: 0,
  };
}

function layer(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return [canvas, canvas.getContext('2d')];
}

function trace(c, pts, close) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}

function dot(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = color;
  c.fill();
}

// The solid parts of the table, cut from one sheet of card.
function card(c, T, wide) {
  c.fillStyle = T.set.wall;
  c.beginPath();
  c.rect(-wide, -wide, W + wide * 2, T.H + wide * 2);
  T.outline.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill('evenodd');
  c.lineCap = 'round';
  c.strokeStyle = T.set.wall;
  for (const [x0, y0, x1, y1, r] of T.bars) {
    trace(c, [[x0, y0], [x1, y1]]);
    c.lineWidth = r * 2;
    c.stroke();
  }
  for (const [x, y, r] of T.pegs) dot(c, x, y, r, T.set.wall);
}

function drawPad(c, p, color) {
  c.save();
  c.translate(p.dx || 0, p.dy || 0);
  if (p.pts.length === 1) dot(c, ...p.pts[0], p.r, color);
  else {
    trace(c, p.pts);
    c.lineCap = 'round';
    c.lineWidth = p.r * 2;
    c.strokeStyle = color;
    c.stroke();
  }
  // White dots count the coats still to go.
  const coats = p.left ?? p.coats;
  if (coats > 1) {
    const mid = p.pts.length >> 1;
    for (let i = 0; i < coats; i++) dot(c, ...p.pts[mid + i * 2 - coats + 1], 3.2, '#fff');
  }
  c.restore();
}

function blankPaper(c, T, w, h) {
  c.fillStyle = T.set.paper;
  c.fillRect(0, 0, w, h);
}

export function newSheet(view, T) {
  const k = view.scale * view.dpr;
  const [canvas, c] = layer(W * k, T.H * k);
  blankPaper(c, T, canvas.width, canvas.height);
  c.scale(k, k);
  view.paper = { canvas, c };
  Object.assign(view, { splats: [], brush: null, reveal: 0, bumps: T.bumpers.map(() => 0) });
}

export function resize(view, w, h, dpr, T) {
  const scale = Math.min(w / W, h / T.H);
  Object.assign(view, { w, h, dpr, scale, ox: (w - W * scale) / 2, oy: (h - T.H * scale) / 2 });
  // The card and its shadow never change, so they are drawn once per size.
  const place = (c) => c.setTransform(scale * dpr, 0, 0, scale * dpr, view.ox * dpr, view.oy * dpr);
  const [cut, a] = layer(w * dpr, h * dpr);
  place(a);
  card(a, T, 2000);
  const [walls, b] = layer(w * dpr, h * dpr);
  b.shadowColor = T.set.dark ? 'rgb(0 0 0 / .5)' : 'rgb(60 40 30 / .28)';
  b.shadowBlur = 7 * scale * dpr;
  b.shadowOffsetY = 4 * scale * dpr;
  b.drawImage(cut, 0, 0);
  view.walls = walls;
  // A painting in progress is carried over to the new size.
  const old = view.paper;
  if (!old) return;
  const { splats, brush, reveal, bumps } = view;
  newSheet(view, T);
  Object.assign(view, { splats, brush, reveal, bumps });
  view.paper.c.drawImage(old.canvas, 0, 0, W, T.H);
}

export function mood(view, name, seconds) {
  view.mood = name;
  view.moodFor = seconds;
}

export function splat(view, T, e, calm) {
  const size = 58 + Math.min(26, e.r) * 0.9;
  view.count++;
  const s = makeSplat(e.x, e.y, size, T.set.paints[e.paint], view.count * 31 + Math.round(e.x + e.y), e.vx, e.vy);
  s.age = calm ? GROW : 0;
  view.splats.push(s);
}

// Paint a line where the ball has rolled. It thins as the paint runs out.
function brush(view, g, muddy) {
  const { c } = view.paper;
  const T = g.table;
  c.lineCap = 'round';
  for (const p of g.trail) {
    const q = view.brush;
    view.brush = p;
    if (!p || !q) continue;
    const wet = p[2] >= 0;
    if (!wet && !muddy) continue;
    c.beginPath();
    c.moveTo(q[0], q[1]);
    c.lineTo(p[0], p[1]);
    c.lineWidth = wet ? (1.2 + 5 * p[3]) * (1.15 - Math.min(0.5, p[4] / 1600)) : 1.4;
    c.strokeStyle = wet ? T.set.paints[p[2]] : MUD;
    c.stroke();
  }
  g.trail.length = 0;
}

export function animate(view, g, dt, muddy) {
  brush(view, g, muddy);
  for (const s of view.splats) s.age += dt;
  for (const s of view.splats.filter((q) => q.age >= GROW)) drawSplat(view.paper.c, s, 1, g.table.set.dark);
  view.splats = view.splats.filter((s) => s.age < GROW);
  view.bumps = view.bumps.map((b) => Math.max(0, b - dt * 5));
  view.moodFor -= dt;
  if (view.moodFor <= 0) view.mood = 'happy';
  const aim = g.phase === 'serve' ? 0 : (g.ball.x - MID) / 130;
  view.look += (Math.max(-1, Math.min(1, aim)) - view.look) * Math.min(1, dt * 10);
  if (g.phase === 'done') view.reveal = Math.min(1, view.reveal + dt * 1.3);
}

function drawBall(c, g, muddy) {
  const b = g.ball;
  const color = b.wet > 0 ? g.table.set.paints[b.paint] : muddy ? MUD : '#fffaf2';
  c.save();
  c.translate(b.x, b.y);
  c.scale((b.size * BALL) / 10, (b.size * BALL) / 10);
  dot(c, 1.5, 3, 10, 'rgb(20 10 30 / .22)');
  c.rotate(b.roll);
  dot(c, 0, 0, 10, COAT.ink);
  dot(c, 0, 0, 8, color);
  // Strands of yarn.
  c.lineWidth = 1.2;
  c.strokeStyle = 'rgb(46 28 20 / .6)';
  for (const [x, y, r] of [[-7, 5, 8], [-7, 5, 11.5], [7, -6, 7.5]]) {
    c.beginPath();
    const a = Math.atan2(-y, -x);
    c.arc(x, y, r, a - 0.62, a + 0.62);
    c.stroke();
  }
  c.restore();
}

function drawHole(c, x, y, t) {
  dot(c, x, y, 19, '#8d7ae0');
  dot(c, x, y, 15, '#0b0c24');
  c.beginPath();
  c.arc(x, y, 9 + Math.sin(t * 3) * 1.5, 0.4, 2.2);
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.strokeStyle = '#8d7ae0';
  c.stroke();
}

function drawBumper(c, [x, y, r], punch, T) {
  const q = r * (1 + punch * 0.16);
  dot(c, x, y + 4, q, 'rgb(60 40 30 / .22)');
  dot(c, x, y, q, '#fff');
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.arc(0, 0, q * 0.74, 0, TAU);
  c.fillStyle = T.set.wall;
  c.fill();
  c.clip();
  c.lineWidth = 3;
  c.strokeStyle = T.set.shade;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.arc(-q, q * 0.6 + i * 1, q * (1.15 + i * 0.28), -1.5, 0.4);
    c.stroke();
  }
  c.restore();
}

// The cardboard box every table ends in.
function drawBox(c, x, y, grown, front) {
  const e = Math.min(1, grown * 4);
  c.save();
  c.translate(x, y);
  c.scale(e, e);
  c.lineJoin = 'round';
  c.lineWidth = 3;
  c.strokeStyle = COAT.ink;
  const shape = (color, ...pts) => {
    trace(c, pts, true);
    c.fillStyle = color;
    c.fill();
    c.stroke();
  };
  if (!front) {
    shape('#7d5232', [-34, -8], [-26, -24], [26, -24], [34, -8]);
    shape('#d9a566', [-26, -24], [-34, -40], [18, -40], [26, -24]);
  } else {
    shape('#c98f4f', [-34, -8], [34, -8], [31, 32], [-31, 32]);
    shape('#e2b478', [-34, -8], [-50, 8], [-44, 14], [-32, 2]);
    shape('#e2b478', [34, -8], [50, 8], [44, 14], [32, 2]);
    c.fillStyle = COAT.ink;
    stampPaw(c, 0, 13, 0.55);
  }
  c.restore();
}

function stampPaw(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.beginPath();
  c.ellipse(0, 7, 12, 9.5, 0, 0, TAU);
  for (const [px, py, r] of [[-15, -5, 5], [-5.5, -12, 5.5], [5.5, -12, 5.5], [15, -5, 5]]) {
    c.moveTo(px + r, py);
    c.ellipse(px, py, r, r * 1.25, 0, 0, TAU);
  }
  c.fill();
  c.restore();
}

function serveArrows(c, T, t, first) {
  const [x, y] = [MID, T.paw - 64 + Math.sin(t * 4) * 3];
  c.save();
  c.strokeStyle = c.fillStyle = T.set.dark ? '#fff' : COAT.ink;
  c.lineWidth = 5;
  c.lineCap = c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + s * 14, y + 14);
    c.lineTo(x + s * 34, y - 20);
    c.moveTo(x + s * 18, y - 14);
    c.lineTo(x + s * 34, y - 20);
    c.lineTo(x + s * 38, y - 3);
    c.stroke();
  }
  if (first) {
    c.font = "800 19px Figtree, sans-serif";
    c.textAlign = 'center';
    c.fillText('Tap left or right', x, y - 62);
    c.fillText('to launch, then to flip', x, y - 38);
  }
  c.restore();
}

export function draw(ctx, view, g, t, { calm, muddy, first }) {
  const T = g.table;
  const k = view.scale * view.dpr;
  const place = () => ctx.setTransform(k, 0, 0, k, view.ox * view.dpr, view.oy * view.dpr);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = T.set.wall;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  place();
  ctx.drawImage(view.paper.canvas, 0, 0, W, T.H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, T.H);
  ctx.clip();
  for (const s of view.splats) drawSplat(ctx, s, s.age / GROW, T.set.dark);
  ctx.restore();

  // At the end the table lifts away to show the whole painting.
  const shown = calm && view.reveal ? 1 : view.reveal;
  ctx.globalAlpha = 1 - shown;
  if (shown < 1) {
    ctx.save();
    ctx.translate(MID, T.H - 3);
    drawHead(ctx, { mood: view.mood, look: view.look });
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(view.walls, 0, 0);
    place();
    for (const [x0, y0, x1, y1] of T.holes) {
      drawHole(ctx, x0, y0, t);
      drawHole(ctx, x1, y1, t + 1);
    }
    T.bumpers.forEach((b, i) => drawBumper(ctx, b, view.bumps[i], T));
    for (const p of g.pads) if (p.left) drawPad(ctx, p, T.set.paints[p.paint]);
    for (const f of g.flippers) drawPaw(ctx, f, FLIP.length);
    if (g.phase === 'serve') serveArrows(ctx, T, calm ? 0 : t, first);
    const ending = g.phase === 'box' || g.phase === 'done';
    if (ending) drawBox(ctx, ...T.box, g.boxT, false);
    drawBall(ctx, g, muddy);
    if (ending) drawBox(ctx, ...T.box, g.boxT, true);
  }
  if (shown) {
    ctx.globalAlpha = shown;
    sign(ctx, T);
  }
  ctx.globalAlpha = 1;
}

// Scout signs every finished painting.
function sign(c, T) {
  c.save();
  c.translate(W - 44, T.H - 42);
  c.rotate(0.25);
  c.fillStyle = T.set.dark ? '#fff' : COAT.ink;
  stampPaw(c, 0, 0, 1);
  c.restore();
}

// --- Pictures of tables, for the gallery and for sharing ----------------------

export function paintingFile(view, T) {
  const [canvas, c] = layer(1080, (1080 * T.H) / W);
  c.scale(1080 / W, 1080 / W);
  c.drawImage(view.paper.canvas, 0, 0, W, T.H);
  sign(c, T);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}

export function thumbnail(view, T) {
  const [canvas, c] = layer(136, 231);
  c.scale(0.34, 0.34);
  c.drawImage(view.paper.canvas, 0, 0, W, T.H * (680 / T.H));
  return canvas.toDataURL('image/jpeg', 0.72);
}

// A table not painted yet, in miniature.
export function drawPreview(canvas, index) {
  const T = makeTable(index);
  const c = canvas.getContext('2d');
  c.setTransform(canvas.width / W, 0, 0, canvas.height / T.H, 0, 0);
  blankPaper(c, T, W, T.H);
  card(c, T, 4);
  T.bumpers.forEach((b) => drawBumper(c, b, 0, T));
  for (const [x0, y0, x1, y1] of T.holes) [[x0, y0], [x1, y1]].forEach((p) => dot(c, ...p, 18, '#8d7ae0'));
  for (const p of T.pads) drawPad(c, { ...p, r: p.r + 2, coats: 1 }, T.set.paints[p.paint]);
}

export const fishIcon = (on) => `<svg viewBox="0 0 34 20" class="${on ? 'on' : ''}"><path d="M2 10C7 1 18 1 24 10l8-7v14l-8-7C18 19 7 19 2 10z"/><circle cx="8.5" cy="8.5" r="1.6"/></svg>`;
export const fishRow = (n) => Array.from({ length: FISH }, (_, i) => fishIcon(i < n)).join('');
