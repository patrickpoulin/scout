// Draws the maze, everything in it and Naomi waiting at the door.
// On a sideways phone the maze is turned on its side, so Naomi sits on the left.
import { COAT, drawCurl, drawHead } from '../../shared/scout.js';
import { isOpen, neighbour, sprayAt, vacuumAt } from './maze.js';
import { LAP, drawNaomi } from './naomi.js';
import { darkness, moving, place } from './sim.js';

const TAU = Math.PI * 2;
const PINK = '#ff3f7f';
const JUMP = 0.45; // seconds to leap into the lap

export const createView = () => ({ t: 0, bits: [], bump: null, shake: 0, home: 0, board: null, drips: [] });

// Fits the maze below Naomi, or beside her in landscape.
export function resize(v, g, w, h, dpr, safe, color) {
  const { m } = g;
  v.w = w;
  v.h = h;
  v.dpr = dpr;
  v.color = color;
  v.flip = w > h;
  const [cols, rows] = v.flip ? [m.h, m.w] : [m.w, m.h];
  if (v.flip) {
    const left = Math.max(safe.left, 0) + 8;
    const strip = Math.max(150, Math.min(w * 0.24, 230));
    v.cell = Math.min((w - left - strip - safe.right - 14) / cols, (h - safe.top - safe.bottom - 20) / rows, 48);
    v.ox = left + strip + Math.max(0, (w - left - strip - safe.right - 14 - v.cell * cols) / 2);
    v.oy = safe.top + (h - safe.top - safe.bottom - v.cell * rows) / 2;
    v.scale = Math.min(strip / 128, h / 150);
    v.naomi = { x: v.ox - 6 - 62 * v.scale, y: v.oy + (m.goal % m.w + 0.5) * v.cell - LAP.y * v.scale };
  } else {
    const top = safe.top + 6;
    const strip = Math.max(88, Math.min(h * 0.17, 150));
    const room = h - top - safe.bottom - 14;
    v.cell = Math.min((w - 20) / cols, (room - strip) / rows, 48);
    // Spare height makes Naomi bigger.
    v.scale = Math.min(room - v.cell * rows, 190, w * 0.42) / 124;
    v.ox = (w - v.cell * cols) / 2;
    v.oy = top + 124 * v.scale + Math.max(0, (room - 124 * v.scale - v.cell * rows) / 2);
    v.naomi = { x: v.ox + ((m.goal % m.w) + 0.5) * v.cell, y: v.oy - 1 };
  }
  v.bw = v.cell * cols;
  v.bh = v.cell * rows;
  v.board = paintBoard(v, m);
}

const spot = (v, x, y) => (v.flip ? [v.ox + (y + 0.5) * v.cell, v.oy + (x + 0.5) * v.cell] : [v.ox + (x + 0.5) * v.cell, v.oy + (y + 0.5) * v.cell]);
const cellSpot = (v, m, c) => spot(v, c % m.w, Math.floor(c / m.w));
export const along = (v, x, y) => (v.flip ? [y, x] : [x, y]);

// Floor and walls never change, so they are drawn once.
function paintBoard(v, m) {
  const el = document.createElement('canvas');
  el.width = Math.round(v.w * v.dpr);
  el.height = Math.round(v.h * v.dpr);
  const c = el.getContext('2d');
  c.scale(v.dpr, v.dpr);
  const q = v.cell;
  c.fillStyle = v.color;
  c.fillRect(0, 0, v.w, v.h);
  c.fillStyle = 'rgb(0 0 0 / .22)';
  c.beginPath();
  c.roundRect(v.ox - 5, v.oy - 1, v.bw + 10, v.bh + 11, 9);
  c.fill();
  c.fillStyle = '#fff3dc';
  c.fillRect(v.ox, v.oy, v.bw, v.bh);
  const box = (i) => {
    const [x, y] = cellSpot(v, m, i);
    return [x - q / 2, y - q / 2, q + 0.5, q + 0.5];
  };
  for (let i = 0; i < m.w * m.h; i++) {
    if (!m.wax[i]) continue;
    c.fillStyle = '#ffd061';
    c.fillRect(...box(i));
  }
  // Shine on the wax.
  c.lineCap = 'round';
  c.strokeStyle = 'rgb(255 255 255 / .75)';
  c.lineWidth = q * 0.09;
  for (let i = 0; i < m.w * m.h; i++) {
    if (!m.wax[i]) continue;
    const [x, y] = cellSpot(v, m, i);
    c.beginPath();
    c.moveTo(x - q * 0.2, y + q * 0.12);
    c.lineTo(x + q * 0.12, y - q * 0.2);
    c.moveTo(x + q * 0.06, y + q * 0.16);
    c.lineTo(x + q * 0.18, y + q * 0.04);
    c.stroke();
  }
  const walls = () => {
    c.beginPath();
    for (let i = 0; i < m.w * m.h; i++) {
      const x = i % m.w;
      const y = Math.floor(i / m.w);
      for (let d = 0; d < 4; d++) {
        // Each wall once, and a gap for the door to Naomi.
        if (isOpen(m, i, d) || (i === m.goal && d === 0) || ((d === 1 || d === 2) && neighbour(m, i, d) >= 0)) continue;
        const h = 0.5;
        const [a, b] = [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[-h, h], [h, h]], [[-h, -h], [-h, h]]][d];
        c.moveTo(...spot(v, x + a[0], y + a[1]));
        c.lineTo(...spot(v, x + b[0], y + b[1]));
      }
    }
    c.stroke();
  };
  c.lineWidth = Math.max(3, q * 0.15);
  c.save();
  c.translate(0, Math.max(1.5, q * 0.07));
  c.strokeStyle = 'rgb(46 28 20 / .28)';
  walls();
  c.restore();
  c.strokeStyle = COAT.ink;
  walls();
  return el;
}

function disc(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function ribbon(c, v, g, alpha) {
  if (g.trail.length < 2 && !moving(g)) return;
  c.beginPath();
  g.trail.forEach((i, k) => c[k ? 'lineTo' : 'moveTo'](...cellSpot(v, g.m, i)));
  const p = place(g);
  c.lineTo(...spot(v, p.x, p.y));
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = v.cell * 0.17;
  c.globalAlpha = alpha;
  c.strokeStyle = PINK;
  c.stroke();
  c.globalAlpha = 1;
}

function vacuum(c, v, g, vac) {
  const { m, t } = g;
  // Its beat, so a gap can be judged.
  c.beginPath();
  vac.path.forEach((i, k) => c[k ? 'lineTo' : 'moveTo'](...cellSpot(v, m, i)));
  c.setLineDash([v.cell * 0.12, v.cell * 0.2]);
  c.lineWidth = v.cell * 0.09;
  c.lineCap = 'butt';
  c.strokeStyle = 'rgb(207 56 40 / .55)';
  c.stroke();
  c.setLineDash([]);

  const at = vacuumAt(m, vac, t);
  const [x, y] = spot(v, at.x, at.y);
  const [dx, dy] = along(v, at.dx, at.dy);
  const r = v.cell * 0.42;
  c.save();
  c.translate(x, y);
  disc(c, 0, r * 0.18, r, 'rgb(46 28 20 / .3)');
  c.rotate(Math.atan2(dy, dx));
  disc(c, 0, 0, r, COAT.ink);
  disc(c, 0, 0, r * 0.84, '#4d5566');
  c.beginPath();
  c.arc(0, 0, r * 0.84, -1.1, 1.1);
  c.lineWidth = r * 0.24;
  c.strokeStyle = '#e8473a';
  c.stroke();
  // Two cross eyes facing the way it's going.
  for (const s of [-1, 1]) {
    disc(c, r * 0.28, s * r * 0.34, r * 0.24, '#fff');
    disc(c, r * 0.36, s * r * 0.3, r * 0.11, COAT.ink);
  }
  disc(c, -r * 0.42, 0, r * 0.15, Math.sin(t * 9) > 0 ? '#7dff9a' : '#2e6b3f');
  c.restore();
}

function spray(c, v, g, s) {
  const [x, y] = cellSpot(v, g.m, s.cell);
  const q = v.cell;
  const now = sprayAt(s, g.t);
  c.save();
  c.translate(x, y);
  disc(c, 0, 0, q * 0.4, 'rgb(63 140 220 / .2)');
  if (now === 2) {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + g.t * 3;
      const r = q * (0.12 + 0.22 * ((i * 0.37 + g.t * 3) % 1));
      disc(c, Math.cos(a) * r, Math.sin(a) * r, q * 0.17, 'rgb(63 150 235 / .75)');
    }
    for (let i = 0; i < 6; i++) {
      const u = (i / 6 + g.t * 2.4) % 1;
      disc(c, Math.cos(i * 1.05) * q * 0.42 * u, Math.sin(i * 1.05) * q * 0.42 * u, q * 0.06, '#fff');
    }
  }
  // The bottle, which jiggles before it goes off.
  if (now > 0 && now < 2) c.rotate(Math.sin(g.t * 45) * 0.14);
  const u = q / 40;
  c.scale(u, u);
  c.globalAlpha = now === 2 ? 0.9 : 1;
  c.lineWidth = 2.6;
  c.lineJoin = 'round';
  c.strokeStyle = COAT.ink;
  c.beginPath();
  c.roundRect(-7, -3, 14, 16, 4);
  c.fillStyle = '#8fd0ff';
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(-3, -3);
  c.lineTo(-3, -8);
  c.lineTo(-10, -8);
  c.lineTo(-10, -13);
  c.lineTo(6, -13);
  c.lineTo(4, -3);
  c.closePath();
  c.fillStyle = '#ff6a4d';
  c.fill();
  c.stroke();
  if (now > 0 && now < 2) for (let i = 0; i < 3; i++) disc(c, -13 - i * 1.5, -10 + i * 4 * now, 2, '#2f78bd');
  c.restore();
}

function paw(c, x, y, s) {
  disc(c, x, y + s * 0.25, s * 0.55, '#ffb300');
  for (const a of [-0.55, 0, 0.55]) disc(c, x + Math.sin(a) * s * 0.85, y - Math.cos(a) * s * 0.6, s * 0.26, '#ffb300');
}

function swipeHere(c, v, g) {
  // Chevrons streaming the way to go.
  const { m } = g;
  const next = [0, 1, 2, 3].map((d) => (isOpen(m, m.start, d) ? d : -1)).filter((d) => d >= 0);
  const [x, y] = cellSpot(v, m, m.start);
  for (const d of next) {
    const [tx, ty] = cellSpot(v, m, neighbour(m, m.start, d));
    const a = Math.atan2(ty - y, tx - x);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const u = (i / 3 + v.t * 0.7) % 1;
      const at = v.cell * (0.65 + u * 0.8);
      c.globalAlpha = Math.sin(u * Math.PI);
      c.beginPath();
      c.moveTo(at - v.cell * 0.1, -v.cell * 0.2);
      c.lineTo(at + v.cell * 0.1, 0);
      c.lineTo(at - v.cell * 0.1, v.cell * 0.2);
      c.lineWidth = v.cell * 0.12;
      c.strokeStyle = PINK;
      c.stroke();
    }
    c.restore();
  }
}

export const lapSpot = (v) => [v.naomi.x + LAP.x * v.scale, v.naomi.y + LAP.y * v.scale];

function scout(c, v, g) {
  const p = place(g);
  let [x, y] = spot(v, p.x, p.y);
  let size = v.cell / 66;
  if (g.phase === 'home') {
    const u = Math.min(1, v.home / JUMP);
    const [lx, ly] = lapSpot(v);
    const r = LAP.r * v.scale;
    if (u >= 1) {
      const breath = 1 + Math.sin(v.t * 2.6) * 0.025;
      c.save();
      c.translate(lx, ly);
      c.scale(breath, breath);
      drawCurl(c, r, v.home > 1.4 ? 'blink' : 'joy');
      c.restore();
      return;
    }
    x += (lx - x) * u;
    y += (ly - y) * u - Math.sin(u * Math.PI) * 26 * v.scale;
    size += (r / 40 - size) * u;
  }
  const [dx, dy] = along(v, [0, 1, 0, -1][g.scout.dir], [-1, 0, 1, 0][g.scout.dir]);
  if (v.bump) {
    const u = Math.sin((v.bump.left / 0.16) * Math.PI) * v.cell * 0.16;
    x += v.bump.x * u;
    y += v.bump.y * u;
  }
  const go = moving(g);
  const slide = go && g.m.wax[g.scout.cell];
  if (g.phase !== 'home') disc(c, x, y + v.cell * 0.14, v.cell * 0.4, 'rgb(46 28 20 / .22)');
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  if (go && !slide) {
    // White mittens pattering underneath.
    for (const s of [-1, 1]) {
      const beat = Math.sin(g.t * 34) * s;
      c.beginPath();
      c.ellipse(s * 15 + dx * beat * 9, 27 + dy * beat * 6, 9, 7, 0, 0, TAU);
      c.fillStyle = COAT.white;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = COAT.ink;
      c.stroke();
    }
  }
  const caught = g.phase === 'caught';
  c.rotate(caught ? Math.sin(v.t * 40) * 0.12 : slide ? Math.sin(v.t * 18) * 0.25 : go ? dx * 0.16 + Math.sin(g.t * 34) * 0.05 : 0);
  c.translate(0, 6);
  drawHead(c, { mood: caught ? 'yell' : v.t % 3.4 < 0.12 ? 'blink' : 'happy', look: dx });
  c.restore();
}

export function hearts(v, x, y, n) {
  for (let i = 0; i < n; i++) {
    v.bits.push({ x: x + (Math.random() - 0.5) * 70 * v.scale, y, vy: -26 - Math.random() * 34, s: 5 + Math.random() * 6, left: 1.2 + Math.random() * 0.8, sway: Math.random() * TAU });
  }
}

function heart(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s);
  c.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.3, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s);
  c.fillStyle = PINK;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = COAT.ink;
  c.stroke();
}

export function animate(v, g, dt) {
  v.t += dt;
  v.home = g.phase === 'home' ? v.home + dt : 0;
  if (v.bump && (v.bump.left -= dt) <= 0) v.bump = null;
  v.shake = Math.max(0, v.shake - dt * 3);
  for (const b of v.bits) {
    b.y += b.vy * dt;
    b.left -= dt;
  }
  v.bits = v.bits.filter((b) => b.left > 0);
}

export function draw(c, v, g, { teach = false } = {}) {
  const { m } = g;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(v.board, 0, 0);
  c.setTransform(v.dpr, 0, 0, v.dpr, v.shake ? Math.sin(v.t * 70) * v.shake * 5 * v.dpr : 0, 0);

  ribbon(c, v, g, 0.5);
  for (const s of m.sprays) spray(c, v, g, s);
  for (const vac of m.vacs) vacuum(c, v, g, vac);

  const p = place(g);
  const [x, y] = spot(v, p.x, p.y);
  const dim = darkness(g);
  if (dim > 0) {
    const q = v.cell;
    const wide = q * (2.7 + (1 - dim) * 14);
    const hole = c.createRadialGradient(x, y, q * 1.1, x, y, wide);
    hole.addColorStop(0, 'rgb(18 16 44 / 0)');
    hole.addColorStop(1, `rgb(18 16 44 / ${dim})`);
    c.fillStyle = hole;
    c.fillRect(v.ox - 5, v.oy - 3, v.bw + 10, v.bh + 13);
    ribbon(c, v, g, 0.3 * dim);
    // Lamplight from Naomi's room.
    const [gx, gy] = cellSpot(v, m, m.goal);
    const glow = c.createRadialGradient(gx, gy, 0, gx, gy, q * 1.6);
    glow.addColorStop(0, `rgb(255 208 97 / ${0.6 * dim})`);
    glow.addColorStop(1, 'rgb(255 208 97 / 0)');
    c.fillStyle = glow;
    c.fillRect(v.ox, v.oy, v.bw, v.bh);
  }

  if (g.hint) {
    c.globalAlpha = Math.min(1, g.hint.left * 2);
    g.hint.cells.forEach((i, k) => {
      if (k) paw(c, ...cellSpot(v, m, i), v.cell * (0.24 + Math.max(0, Math.sin(v.t * 6 - k * 0.7)) * 0.07));
    });
    c.globalAlpha = 1;
  }
  if (teach) swipeHere(c, v, g);

  c.save();
  c.translate(v.naomi.x, v.naomi.y);
  c.scale(v.scale, v.scale);
  const sad = g.phase === 'caught' && g.late;
  drawNaomi(c, { t: v.t, mood: g.phase === 'home' && v.home > JUMP ? 'joy' : sad ? 'oh' : 'wait', pat: g.phase === 'play' });
  c.restore();

  scout(c, v, g);
  for (const b of v.bits) {
    c.globalAlpha = Math.min(1, b.left * 2);
    heart(c, b.x + Math.sin(v.t * 3 + b.sway) * 5, b.y, b.s);
  }
  c.globalAlpha = 1;
}
