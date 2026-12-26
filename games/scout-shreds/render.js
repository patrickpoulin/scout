// Draws one frame of Scout Shreds from the simulation state.
import { COAT, drawBoard, drawRider } from '../../shared/scout.js';
import { drawBackdrop, clear, hash, paletteAt, pine, TIMES } from '../../shared/scenery.js';
import { baseY, inGap, railY, snowY } from './sim.js';

const INK = COAT.ink;
const BOOKS = [
  ['#c8343f', '#f3d9a4'],
  ['#1f3f77', '#ffd23f'],
  ['#1f7a6d', '#f3e6c8'],
  ['#7a3f98', '#ffd1e4'],
  ['#e07b28', '#fff1d6'],
];
const DAY_LENGTH = 7000; // world units from one time of day to the next
const FLAGS = ['#ff3f7f', '#2f9bea', '#ffd23f', '#fffaf2'];
const YARN = [['#ff3f7f', '#c91f5b'], ['#2f9bea', '#1b6fb0'], ['#9b45e0', '#6d25a8']];

export function createView() {
  return {
    cssW: 0, cssH: 0, base: 1, zoom: 1, w: 0, h: 0, lead: 0.27, sit: 0.6, x: 0, y: 0,
    shake: 0, bits: [], trail: [], crouch: 0, air: 0, body: null,
  };
}

export function resize(view, cssW, cssH) {
  view.cssW = cssW;
  view.cssH = cssH;
  // A sideways phone is short, so ride closer in, with Scout mid-screen so the vacuum fits behind.
  view.wide = cssW > cssH && cssH < 560;
  view.base = Math.max(0.36, Math.min(cssW / 640, cssH / (view.wide ? 690 : 860)));
  setZoom(view, view.zoom);
}

function setZoom(view, zoom) {
  view.zoom = zoom;
  view.w = (view.cssW / view.base) * zoom;
  view.h = (view.cssH / view.base) * zoom;
}

export function follow(view, run, dt, snap) {
  // Pull back in big air and at high speed, and look behind when something is chasing.
  const height = Math.max(0, baseY(run, run.x) - run.y - 130);
  const zoom = 1 + Math.min(0.34, Math.max(height / 900, (run.speed - 520) / 1300, 0));
  setZoom(view, view.zoom + (zoom - view.zoom) * Math.min(1, dt * 2.5));
  const lead = run.vacuum?.state === 'chase' ? 0.46 : 0.27;
  view.lead += (lead - view.lead) * Math.min(1, dt * 1.6);
  view.x = run.x - Math.min(view.w * view.lead, 460);
  const goal = run.y * 0.5 + baseY(run, run.x + 60) * 0.5 - view.h * (view.wide ? 0.52 : view.sit);
  view.y = snap ? goal : view.y + (goal - view.y) * Math.min(1, dt * 7);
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
  // The scarf follows the path Scout's neck has taken.
  if (!run.dead) {
    const c = Math.cos(run.angle);
    const n = Math.sin(run.angle);
    view.trail.unshift([run.x + c * -4 + n * 27, run.y - 38 + n * -4 - c * 27]);
    if (view.trail.length > 90) view.trail.pop();
  }
  for (const b of view.bits) {
    b.life -= dt;
    b.vy += 700 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  view.bits = view.bits.filter((b) => b.life > 0);
  const o = view.body;
  if (!o) return;
  const floor = (x) => (run.dead === 'gap' || run.dead === 'cliff' ? Infinity : baseY(run, x));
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

// Giant hardbacks laid end to end: Scout's grind rail. Some show a titled spine, others show their pages.
const TITLES = ['The Great Catsby', 'Moby Lick', 'Purride & Prejudice', 'War and Fleece', 'Great Expectorations'];
const THICK = 42;

function spineSide(ctx, w, cover, foil, title) {
  rounded(ctx, 0, 0, w, THICK, 7, cover);
  // Light along the top and shade underneath make the spine look rounded.
  ctx.fillStyle = 'rgba(255, 255, 255, .22)';
  ctx.fillRect(4, 5, w - 8, 7);
  ctx.fillStyle = 'rgba(0, 0, 0, .2)';
  ctx.fillRect(3, THICK - 11, w - 6, 9);
  ctx.fillStyle = foil;
  for (const x of [12, 19, w - 15, w - 22]) ctx.fillRect(x, 2, 3, THICK - 4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "400 21px 'Bowlby One', 'Arial Black', sans-serif";
  ctx.fillText(title, w / 2, THICK / 2 + 1, w - 60);
}

function pageSide(ctx, w, cover, foil) {
  // Paper block, set in from the covers.
  rounded(ctx, 8, 5, w - 15, THICK - 10, 2, '#f6ead0', 2.5);
  ctx.beginPath();
  for (let y = 12; y < THICK - 8; y += 5) {
    ctx.moveTo(20, y);
    ctx.lineTo(w - 10, y);
  }
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#cdb893';
  ctx.stroke();
  // Two boards joined by a rounded spine at the left.
  rounded(ctx, 6, 0, w - 7, 9, 3, cover, 2.5);
  rounded(ctx, 6, THICK - 9, w - 7, 9, 3, cover, 2.5);
  rounded(ctx, 0, 0, 17, THICK, [9, 3, 3, 9], cover);
  ctx.fillStyle = foil;
  ctx.fillRect(2, 11, 13, 3);
  ctx.fillRect(2, THICK - 14, 13, 3);
  // Bookmark hanging out of the pages.
  ctx.beginPath();
  for (const [x, y] of [[w - 44, 22], [w - 33, 22], [w - 33, 63], [w - 38.5, 56], [w - 44, 63]]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = COAT.scarf;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawBooks(ctx, r) {
  const len = Math.hypot(r.x1 - r.x0, r.y1 - r.y0);
  const n = Math.max(2, Math.round(len / 230));
  const w = len / n;
  ctx.save();
  ctx.translate(r.x0, r.y0);
  ctx.rotate(Math.atan2(r.y1 - r.y0, r.x1 - r.x0));
  for (let i = 0; i < n; i++) {
    const k = r.hue + i;
    const [cover, foil] = BOOKS[k % BOOKS.length];
    if (k % 2) pageSide(ctx, w - 3, cover, foil);
    else spineSide(ctx, w - 3, cover, foil, TITLES[k % TITLES.length]);
    // A dusting of snow on top.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(8, -4, w - 20, 6, 3);
    ctx.fill();
    ctx.translate(w, 0);
  }
  ctx.restore();
}

// Ribbon flags strung between two poles.
function drawRibbon(ctx, run, r, t) {
  ctx.lineCap = 'round';
  for (const x of [r.x0, r.x1]) {
    ctx.beginPath();
    ctx.moveTo(x, railY(r, x) - 14);
    ctx.lineTo(x, baseY(run, x) + 12);
    ctx.lineWidth = 11;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#a4653a';
    ctx.stroke();
  }
  let i = r.hue;
  for (let x = r.x0 + 16; x < r.x1 - 24; x += 30) {
    const y = railY(r, x);
    const y2 = railY(r, x + 22);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 22, y2);
    ctx.lineTo(x + 11 + Math.sin(t * 5 + x / 50) * 4, y + 29);
    ctx.closePath();
    ctx.fillStyle = FLAGS[i++ % FLAGS.length];
    ctx.fill();
  }
  ctx.beginPath();
  for (let x = r.x0; x <= r.x1; x += 20) ctx.lineTo(x, railY(r, x));
  ctx.lineTo(r.x1, r.y1);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawYarn(ctx, b) {
  const [color, dark] = YARN[b.hue];
  ctx.save();
  // Loose end trailing behind.
  ctx.beginPath();
  ctx.moveTo(b.x - 8, b.y - 4);
  ctx.bezierCurveTo(b.x - 40, b.y + 6, b.x - 60, b.y - 22, b.x - 95, b.y - 12 + Math.sin(b.x / 30) * 8);
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.translate(b.x, b.y - 20);
  ctx.rotate(b.x / 20);
  disc(ctx, 0, 0, 20, color);
  ctx.beginPath();
  for (const k of [-9, 0, 9]) {
    ctx.moveTo(-15, k - 4);
    ctx.quadraticCurveTo(0, k + 7, 15, k - 4);
  }
  ctx.moveTo(-6, -17);
  ctx.quadraticCurveTo(-13, 0, -5, 17);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = dark;
  ctx.stroke();
  ctx.restore();
}

function drawVacuum(ctx, run, v, t) {
  const angry = v.state === 'chase';
  ctx.save();
  // Power cord, pulled tight once it runs out.
  ctx.beginPath();
  ctx.moveTo(v.x - 30, v.y - 40);
  const back = v.x - 900;
  if (v.state === 'cord') ctx.lineTo(back, baseY(run, back) - 60);
  else ctx.bezierCurveTo(v.x - 130, v.y + 20, v.x - 220, v.y - 150, v.x - 380, baseY(run, v.x - 380) - 6);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.translate(v.x, v.y);
  const buzz = angry ? Math.sin(t * 60) * 1.6 : 0;
  ctx.rotate(0.33 + (v.state === 'fell' ? v.t * 1.2 : 0) + (v.state === 'cord' ? -0.2 : 0));
  ctx.translate(0, buzz);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Handle, bag, then the snapping floor head.
  ctx.beginPath();
  ctx.moveTo(-20, -60);
  ctx.lineTo(-64, -172);
  ctx.lineTo(-44, -184);
  ctx.lineWidth = 15;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#9aa3b5';
  ctx.stroke();
  ctx.save();
  ctx.rotate(-0.36);
  rounded(ctx, -30, -142, 60, 112, 26, '#c8343f', 4);
  rounded(ctx, -18, -84, 36, 42, 10, '#8f1f2c', 0);
  for (const side of [-1, 1]) {
    disc(ctx, side * 12 + 4, -106, 9.5, angry ? '#ffe45c' : '#fff', 3);
    disc(ctx, side * 12 + 7, -105, 3.4, INK, 0);
    ctx.beginPath();
    ctx.moveTo(side * 22 + 4, angry ? -122 : -118);
    ctx.lineTo(side * 4 + 4, angry ? -113 : -120);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
  rounded(ctx, -34, -34, 92, 32, 10, '#3d4660', 4);
  const bite = angry ? Math.abs(Math.sin(t * 14)) * 8 : 2;
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(4 + i * 13, -12);
    ctx.lineTo(16 + i * 13, -12);
    ctx.lineTo(10 + i * 13, -2 - bite);
    ctx.fill();
  }
  disc(ctx, -22, -4, 10, '#22283a', 3.5);
  disc(ctx, 42, -4, 7, '#22283a', 3.5);
  ctx.restore();
}

// Trees standing along the slope, behind the snow line.
function drawTrees(ctx, view, run, p) {
  for (let i = Math.floor(view.x / 74) - 1; i < (view.x + view.w) / 74 + 1; i++) {
    const q = hash(i + 500);
    if (q > 0.35 + 0.35 * Math.sin(i / 9)) continue;
    const x = i * 74 + q * 60;
    if (inGap(run, x) || inGap(run, x + 30) || inGap(run, x - 30)) continue;
    if (run.drops.some((d) => x > d.x - 30 && x < d.x + 80)) continue;
    pine(ctx, x, baseY(run, x) + 10, 110 + hash(i) * 110, p.r3);
  }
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
    const top = baseY(run, g.x0) + 40;
    const shade = ctx.createLinearGradient(0, top, 0, top + 380);
    shade.addColorStop(0, p.r3);
    shade.addColorStop(1, p.front);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(g.x0 - 5, top);
    ctx.lineTo(g.x1 + 5, baseY(run, g.x1) + 34);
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
      for (let x = a; x <= b + 14; x += 14) ctx.lineTo(x, baseY(run, x) + drop + Math.sin(x / wave) * 9);
      ctx.lineTo(b + 14, bottom);
      ctx.fillStyle = color;
      ctx.fill();
    };
    layer(46, 90, p.under);
    layer(210, 160, p.deep);
    const dark = ctx.createLinearGradient(0, view.y + view.h * 0.66, 0, bottom);
    dark.addColorStop(0, clear(p.r2));
    dark.addColorStop(1, p.r2);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = dark;
    ctx.fillRect(a, view.y + view.h * 0.66, b - a, view.h * 0.4);
    ctx.globalAlpha = 1;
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

function drawFront(ctx, w, h, scroll, p) {
  const f = scroll * 1.5;
  for (let i = Math.floor(f / 260) - 1; i < (f + w) / 260 + 1; i++) {
    const q = hash(i + 900);
    if (q < 0.45) continue;
    pine(ctx, i * 260 + q * 120 - f, h + 60, 170 + q * 130, p.front);
  }
}

// Falling snow, in waves as the run goes on.
function drawWeather(ctx, w, h, scroll, p, t, speed) {
  const heavy = Math.max(0, Math.sin(scroll / 4300 - 0.9));
  if (heavy < 0.05) return;
  ctx.fillStyle = p.haze;
  ctx.globalAlpha = heavy * 0.24;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = 0.85;
  const wrap = (v, n) => ((v % n) + n) % n;
  for (let i = 0; i < heavy * 90; i++) {
    const near = 0.35 + hash(i + 40) * 0.9;
    const x = wrap(hash(i) * w * 1.2 - scroll * near * 0.55 + Math.sin(t + i) * 14, w + 20) - 10;
    const y = wrap(hash(i + 7) * h + t * (60 + near * 110), h + 20) - 10;
    const r = 1.2 + near * 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1 + speed * near), r, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The scarf grows with every trick.
function drawScarf(ctx, view, run, t, color) {
  const want = 46 + run.flow * 210;
  const pts = [];
  let far = 0;
  for (let i = 0; i < view.trail.length - 1 && far < want; i++) {
    const [x, y] = view.trail[i];
    const [nx, ny] = view.trail[i + 1];
    const step = Math.hypot(nx - x, ny - y);
    const wave = Math.sin(t * 13 - far / 17) * Math.min(9, far * 0.09);
    pts.push([x, y + wave]);
    far += step;
  }
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, c] of [[14, INK], [8.5, color]]) {
    ctx.beginPath();
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
}

// Wind streaks during a full send.
function drawStreaks(ctx, w, h, t, strength) {
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const len = 90 + hash(i) * 190;
    const x = w + len - ((t * (1500 + hash(i + 3) * 900) + hash(i + 8) * 2000) % (w + len * 2));
    const y = h * (0.2 + hash(i + 30) * 0.62);
    ctx.globalAlpha = strength * (0.2 + hash(i + 60) * 0.4);
    ctx.lineWidth = 2 + hash(i + 90) * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.32);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function draw(ctx, view, run, dpr, t, calm, scarf) {
  const p = paletteAt((run.x / DAY_LENGTH) % TIMES.length);
  // The backdrop ignores the zoom, so far mountains stay still in big air.
  const still = view.base * dpr;
  const farW = view.cssW / view.base;
  const farH = view.cssH / view.base;
  ctx.setTransform(still, 0, 0, still, 0, 0);
  drawBackdrop(ctx, farW, farH, view.x, p, t);
  const k = still / view.zoom;
  ctx.setTransform(k, 0, 0, k, 0, 0);

  const jolt = calm ? 0 : view.shake * 14;
  const sx = Math.sin(t * 70) * jolt;
  const sy = Math.cos(t * 57) * jolt;
  ctx.save();
  ctx.translate(-view.x + sx, -view.y + sy);
  drawTrees(ctx, view, run, p);
  if (run.vacuum?.state === 'fell') drawVacuum(ctx, run, run.vacuum, t);
  drawSnow(ctx, view, run, p);
  const seen = (x) => x > view.x - 80 && x < view.x + view.w + 80;
  for (const o of run.things) if (seen(o.x) && !(o.hit && !run.dead)) drawObstacle(ctx, o);
  for (const r of run.rails) if (r.x1 > view.x && r.x0 < view.x + view.w) {
    if (r.kind === 'books') drawBooks(ctx, r);
    else drawRibbon(ctx, run, r, t);
  }
  for (const b of run.balls) if (seen(b.x)) drawYarn(ctx, b);
  if (run.vacuum && run.vacuum.state !== 'fell') drawVacuum(ctx, run, run.vacuum, t);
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
    drawRider(ctx, { ...pose, scarf, tail: Boolean(view.body) });
    ctx.restore();
  };
  const o = view.body;
  if (o) {
    ctx.save();
    ctx.translate(o.bx, o.by);
    ctx.rotate(o.ba);
    drawBoard(ctx);
    ctx.restore();
    cat(o.x, o.y, o.a, { mood: 'yell', air: 1, t, board: false });
  } else {
    const turning = Math.abs(run.turn) > 0.7 && !run.ground;
    // The glow means Scout can smash things. It flickers just before it runs out.
    const power = Math.max(run.zoom, run.send);
    const glow = power && (power > 0.8 || Math.sin(t * 24) > 0);
    if (glow) {
      ctx.globalAlpha = 0.45;
      disc(ctx, run.x, run.y - 44, 70, run.send ? '#ff9a3c' : '#c98bff', 0);
      ctx.globalAlpha = 1;
    }
    drawScarf(ctx, view, run, t, scarf);
    const mood = run.zoom || run.send ? 'yell' : turning || run.ground === 'rail' ? 'joy' : 'happy';
    cat(run.x, run.y + 1, run.angle, { mood, crouch: view.crouch, air: view.air, t });
  }
  ctx.restore();
  ctx.setTransform(still, 0, 0, still, 0, 0);
  if (run.send && !calm && !run.dead) drawStreaks(ctx, farW, farH, t, Math.min(1, run.send));
  drawFront(ctx, farW, farH, view.x, p);
  if (p.tintA > 0.005) {
    ctx.globalAlpha = p.tintA;
    ctx.fillStyle = p.tint;
    ctx.fillRect(0, 0, farW, farH);
    ctx.globalAlpha = 1;
  }
  drawWeather(ctx, farW, farH, view.x, p, t, run.speed / 600);
}
