// Draws one frame of Scout Shreds from the simulation state.
import { COAT, drawBoard, drawRider } from '../../shared/scout.js';
import { drawBackdrop, paletteAt, pine } from '../../shared/scenery.js';
import { baseY, snowY } from './sim.js';

const INK = COAT.ink;
const BOOKS = [
  ['#c8343f', '#f3d9a4'],
  ['#1f3f77', '#ffd23f'],
  ['#1f7a6d', '#f3e6c8'],
  ['#7a3f98', '#ffd1e4'],
  ['#e07b28', '#fff1d6'],
];
const DAY_LENGTH = 11000; // world units per time of day

export function createView() {
  return { w: 0, h: 0, scale: 1, x: 0, y: 0, shake: 0, bits: [], crouch: 0, air: 0, body: null };
}

export function resize(view, cssW, cssH) {
  view.scale = Math.max(0.42, Math.min(cssW / 520, cssH / 820));
  view.w = cssW / view.scale;
  view.h = cssH / view.scale;
}

export function follow(view, run, dt, snap) {
  view.x = run.x - Math.min(view.w * 0.27, 300);
  const goal = run.y * 0.3 + baseY(run.x) * 0.7 - view.h * 0.57;
  view.y = snap ? goal : view.y + (goal - view.y) * Math.min(1, dt * 9);
  view.shake = Math.max(0, view.shake - dt * 2.4);
}

export function burst(view, x, y, n, color, power = 160) {
  for (let i = 0; i < n; i++) {
    const a = -Math.random() * Math.PI;
    const v = power * (0.4 + Math.random());
    view.bits.push({ x, y, vx: Math.cos(a) * v + 60, vy: Math.sin(a) * v, r: 2 + Math.random() * 5, life: 0.5 + Math.random() * 0.4, color });
  }
  if (view.bits.length > 160) view.bits.splice(0, view.bits.length - 160);
}

// Scout and the board part ways after a wipeout.
export function tumble(view, run) {
  view.body = { x: run.x, y: run.y, vx: run.speed * 0.35, vy: run.dead === 'gap' ? run.vy : -520, a: run.angle, bx: run.x, by: run.y, bvx: run.speed * 0.8, bvy: -330, ba: run.angle };
}

export function animate(view, run, dt) {
  const ease = Math.min(1, dt * 14);
  const crouching = run.ground ? (run.airTime && run.t - (view.landed || 0) < 0.16 ? 1 : 0.15) : 0;
  view.crouch += (crouching - view.crouch) * ease;
  view.air += ((run.ground ? 0 : 1) - view.air) * ease;
  for (const b of view.bits) {
    b.life -= dt;
    b.vy += 700 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  view.bits = view.bits.filter((b) => b.life > 0);
  const o = view.body;
  if (!o) return;
  const floor = (x) => (run.dead === 'gap' || run.dead === 'cliff' ? Infinity : baseY(x));
  o.vy += 1500 * dt;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  o.a -= 7 * dt * Math.min(1, Math.abs(o.vx) / 60);
  if (o.y > floor(o.x)) {
    o.y = floor(o.x);
    o.vy *= -0.35;
    o.vx *= 0.6;
  }
  o.bvy += 1500 * dt;
  o.bx += o.bvx * dt;
  o.by = Math.min(floor(o.bx), o.by + o.bvy * dt);
  if (o.by === floor(o.bx)) {
    o.bvy = 0;
    o.ba += (0.4 - o.ba) * ease;
  } else o.ba += 6 * dt;
}

function rounded(ctx, x, y, w, h, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
}

function disc(ctx, x, y, r, fill, lw = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
}

function drawObstacle(ctx, o) {
  ctx.save();
  ctx.translate(o.x, o.y + 5);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (o.kind === 'rock') {
    ctx.beginPath();
    for (const [x, y] of [[-29, 6], [-24, -18], [-8, -36], [12, -33], [27, -12], [30, 8]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = '#6d6a80';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#504d63';
    ctx.fillRect(-32, -14, 30, 30);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (const [x, y] of [[-26, -22], [-8, -40], [16, -40], [24, -18], [12, -24], [4, -17], [-6, -25], [-15, -16]]) ctx.lineTo(x, y);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    for (const [x, y] of [[-29, 6], [-24, -18], [-8, -36], [12, -33], [27, -12], [30, 8]]) ctx.lineTo(x, y);
    ctx.stroke();
  } else if (o.kind === 'log') {
    ctx.rotate(0.3);
    rounded(ctx, -30, -31, 58, 30, 12, '#8a5230');
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(-24, -34, 42, 10, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, -13);
    ctx.lineTo(2, -13);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5f351d';
    ctx.stroke();
    disc(ctx, 22, -16, 15, '#e9bd84');
    disc(ctx, 22, -16, 7, '#d29c60', 2);
  } else {
    disc(ctx, 0, -16, 21, '#fff');
    disc(ctx, 0, -46, 15, '#fff');
    rounded(ctx, -11, -76, 22, 18, 3, '#2f5bea');
    rounded(ctx, -17, -61, 34, 5, 2, '#2f5bea', 2.5);
    disc(ctx, -5, -49, 2, INK, 0);
    disc(ctx, 5, -49, 2, INK, 0);
    ctx.beginPath();
    ctx.moveTo(1, -46);
    ctx.lineTo(-17, -42);
    ctx.lineTo(1, -41);
    ctx.fillStyle = '#ff8a2a';
    ctx.fill();
    disc(ctx, 0, -20, 2, INK, 0);
    disc(ctx, 0, -11, 2, INK, 0);
  }
  ctx.restore();
}

function drawFish(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y + Math.sin(t * 5 + p.x / 40) * 3);
  ctx.rotate(-0.25);
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(-17, -9);
  ctx.quadraticCurveTo(-13, 0, -17, 9);
  ctx.closePath();
  ctx.ellipse(2, 0, 13, 9, 0, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  disc(ctx, 8, -2, 1.9, INK, 0);
  ctx.restore();
}

export function drawFlower(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 2) * 0.25);
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -13, 8.5, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? '#9b45e0' : '#b566f2';
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  disc(ctx, 0, 0, 6.5, '#fff', 2.8);
  ctx.restore();
}

// A row of giant books laid end to end: Scout's grind rail.
function drawBooks(ctx, r) {
  const len = Math.hypot(r.x1 - r.x0, r.y1 - r.y0);
  ctx.save();
  ctx.translate(r.x0, r.y0);
  ctx.rotate(Math.atan2(r.y1 - r.y0, r.x1 - r.x0));
  const n = Math.max(2, Math.round(len / 150));
  const w = len / n;
  for (let i = 0; i < n; i++) {
    const [cover, foil] = BOOKS[(r.hue + i) % BOOKS.length];
    const x = i * w;
    rounded(ctx, x + 1, 0, w - 2, 27, 4, cover);
    ctx.fillStyle = foil;
    ctx.fillRect(x + 11, 2, 4, 23);
    ctx.fillRect(x + w - 16, 2, 4, 23);
    ctx.fillRect(x + 28, 9, w * 0.4, 4);
    ctx.fillRect(x + 28, 16, w * 0.24, 3);
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(4, -4, len - 8, 7, 3.5);
  ctx.fill();
  ctx.restore();
}

function drawSnow(ctx, view, run, p) {
  const left = view.x - 20;
  const right = view.x + view.w + 20;
  const bottom = view.y + view.h + 40;
  const spans = [];
  let at = left;
  for (const g of run.gaps) {
    if (g.x1 < left || g.x0 > right) continue;
    if (g.x0 > at) spans.push([at, g.x0]);
    at = g.x1;
  }
  if (at < right) spans.push([at, right]);

  // Inside of each crevasse.
  for (const g of run.gaps) {
    if (g.x1 < left || g.x0 > right) continue;
    const top = baseY(g.x0) + 40;
    const shade = ctx.createLinearGradient(0, top, 0, top + 380);
    shade.addColorStop(0, p.midShade);
    shade.addColorStop(1, p.front);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(g.x0 - 5, top);
    ctx.lineTo(g.x1 + 5, baseY(g.x1) + 34);
    ctx.lineTo(g.x1 + 5, bottom);
    ctx.lineTo(g.x0 - 5, bottom);
    ctx.fill();
  }

  for (const [a, b] of spans) {
    const edge = (drop) => {
      ctx.beginPath();
      ctx.moveTo(a, bottom);
      for (let x = a; x < b; x += 8) ctx.lineTo(x, snowY(run, x + 0.01) + drop);
      ctx.lineTo(b, snowY(run, b) + drop);
      ctx.lineTo(b, bottom);
      ctx.closePath();
    };
    edge(0);
    ctx.fillStyle = p.snow;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const layer = (drop, wave, color) => {
      ctx.beginPath();
      ctx.moveTo(a, bottom);
      for (let x = a; x <= b + 14; x += 14) ctx.lineTo(x, baseY(x) + drop + Math.sin(x / wave) * 9);
      ctx.lineTo(b + 14, bottom);
      ctx.fillStyle = color;
      ctx.fill();
    };
    layer(34, 70, p.under);
    layer(135, 120, p.deep);
    ctx.restore();
    // Crisp top edge so the riding line always reads.
    ctx.beginPath();
    for (let x = a; x < b; x += 8) ctx.lineTo(x, snowY(run, x + 0.01) + 1);
    ctx.lineTo(b, snowY(run, b) + 1);
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = p.line;
    ctx.stroke();
  }
}

function drawFront(ctx, view, p) {
  const f = view.x * 1.4;
  for (let i = Math.floor(f / 170) - 1; i < (f + view.w) / 170 + 1; i++) {
    const s = Math.sin(i * 91.7) * 0.5 + 0.5;
    if (s < 0.25) continue;
    pine(ctx, i * 170 + s * 70 - f, view.h + 46, 120 + s * 85, p.front, null);
  }
}

export function draw(ctx, view, run, dpr, t, calm) {
  const p = paletteAt((run.x / DAY_LENGTH) % 3);
  const k = view.scale * dpr;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  drawBackdrop(ctx, view.w, view.h, view.x, p, t);

  const jolt = calm ? 0 : view.shake * 14;
  const sx = Math.sin(t * 70) * jolt;
  const sy = Math.cos(t * 57) * jolt;
  ctx.save();
  ctx.translate(-view.x + sx, -view.y + sy);
  drawSnow(ctx, view, run, p);
  const seen = (x) => x > view.x - 80 && x < view.x + view.w + 80;
  for (const o of run.things) if (seen(o.x) && !(o.hit && !run.dead)) drawObstacle(ctx, o);
  for (const r of run.rails) if (r.x1 > view.x && r.x0 < view.x + view.w) drawBooks(ctx, r);
  for (const q of run.pickups) {
    if (q.taken || !seen(q.x)) continue;
    if (q.kind === 'flower') drawFlower(ctx, q.x, q.y, 1.35, t);
    else drawFish(ctx, q, t);
  }
  for (const b of view.bits) {
    ctx.globalAlpha = Math.min(1, b.life * 3);
    disc(ctx, b.x, b.y, b.r, b.color, 0);
  }
  ctx.globalAlpha = 1;

  const cat = (x, y, a, pose) => {
    ctx.save();
    ctx.translate(x, y);
    // Spin around the middle of the body, not the board.
    ctx.translate(0, -38);
    ctx.rotate(a);
    ctx.translate(0, 38);
    ctx.scale(0.86, 0.86);
    drawRider(ctx, pose);
    ctx.restore();
  };
  const o = view.body;
  if (o) {
    ctx.save();
    ctx.translate(o.bx, o.by);
    ctx.rotate(o.ba);
    ctx.scale(0.86, 0.86);
    drawBoard(ctx);
    ctx.restore();
    cat(o.x, o.y, o.a, { mood: 'yell', air: 1, t, board: false });
  } else {
    const turning = Math.abs(run.turn) > 0.7 && !run.ground;
    const glow = run.zoom && (run.zoom > 1 || Math.sin(t * 24) > 0);
    if (glow) {
      ctx.globalAlpha = 0.45;
      disc(ctx, run.x, run.y - 44, 66, '#c98bff', 0);
      ctx.globalAlpha = 1;
    }
    const mood = run.zoom ? 'yell' : turning || run.ground === 'rail' ? 'joy' : 'happy';
    cat(run.x, run.y + 1, run.angle, { mood, crouch: view.crouch, air: view.air, t });
  }
  ctx.restore();
  drawFront(ctx, view, p);
}
