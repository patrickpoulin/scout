// Draws the Scout Jams table. The court is painted once per size and theme, then moving parts go on top.
import { COAT, drawHead } from '../../shared/scout.js';
import {
  ARCH, BALL, BUMPERS, FLIP, GATE, H, HOOP, LANE, LINE, MID, RAILS, SLINGS, TARGETS, TUNE, W, WORD, aimAt,
} from './sim.js';

const INK = COAT.ink;
const CREAM = '#fff3d9';
const TAU = Math.PI * 2;
const FACE = "'Bowlby One', 'Arial Black', Impact, sans-serif";

const THEMES = {
  court: {
    floor: '#eab067', plank: '#d99a4e', key: '#17868d', keyDark: '#0f6a72', line: CREAM,
    stripes: ['#d8412f', '#ff8a3c', '#ffd23f', CREAM], lane: '#7c2740', rail: '#d8412f', title: '#d8412f',
    lampOff: '#0d555c', lampOn: '#ffd23f',
  },
  mamba: {
    floor: '#47207a', plank: '#3b1868', key: '#2a0f4e', keyDark: '#220b40', line: '#ffc928',
    stripes: ['#ffc928', '#8f4fd6', '#ffc928', '#6a33a8'], lane: '#1c0933', rail: '#ffc928', title: '#ffc928',
    lampOff: '#5a2f91', lampOn: '#ffc928',
  },
};
const YARN = [['#ff3f7f', '#c81f5c'], ['#2f5bea', '#1c3aa8'], ['#ffd23f', '#d99b12']];
const MIRROR = 2 * MID;

export function createView() {
  return {
    scale: 1, ox: 0, oy: 0, dpr: 1, w: 0, h: 0, courts: {},
    pops: [0, 0, 0], slings: [0, 0], net: 0, shake: 0, bits: [], notes: [], trail: [],
    mood: 'happy', moodFor: 0,
  };
}

export function resize(view, w, h, dpr) {
  const scale = Math.min(w / W, h / H);
  Object.assign(view, { w, h, dpr, scale, ox: (w - W * scale) / 2, oy: (h - H * scale) / 2, courts: {} });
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
  view.notes.push({ x: Math.max(50, Math.min(318, x)), y, text, color, size, life: 1.1 });
}

export function animate(view, g, dt) {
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
  view.trail.push([g.ball.x, g.ball.y]);
  while (view.trail.length > 12) view.trail.shift();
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

// --- The painted court -----------------------------------------------------------

const OUTLINE = [[8, H], [8, 180], ...ARCH, [394, 180], [394, H]];

function paintCourt(view, name) {
  const p = THEMES[name];
  const canvas = document.createElement('canvas');
  const k = view.scale * view.dpr;
  canvas.width = Math.ceil(W * k);
  canvas.height = Math.ceil(H * k);
  const c = canvas.getContext('2d');
  c.scale(k, k);
  c.lineCap = c.lineJoin = 'round';

  // Cabinet edge, then everything inside it is clipped to the playfield.
  path(c, OUTLINE, true);
  c.lineWidth = 14;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 7;
  c.strokeStyle = p.rail;
  c.stroke();
  c.save();
  path(c, OUTLINE, true);
  c.clip();
  c.fillStyle = p.floor;
  c.fillRect(0, 0, W, H);
  if (name === 'mamba') {
    // Snakeskin.
    c.fillStyle = p.plank;
    for (let y = 0, row = 0; y < H + 20; y += 13, row++) {
      for (let x = (row % 2) * 12; x < W + 20; x += 24) path(c, [[x, y - 11], [x + 10, y], [x, y + 11], [x - 10, y]], true), c.fill();
    }
  } else {
    for (let x = 8, i = 0; x < W; x += 16, i++) {
      stroke(c, x, 0, x, H, 1.2, p.plank);
      for (let y = (i * 97) % 150; y < H; y += 150) stroke(c, x, y, x + 16, y, 1.2, p.plank);
    }
  }

  // Seventies stripes that run up the sides and over the top.
  c.lineCap = 'butt';
  p.stripes.forEach((color, i) => {
    const r = 172 - i * 8;
    c.beginPath();
    c.moveTo(MID - r, H);
    c.lineTo(MID - r, 180);
    c.ellipse(MID, 180, r, r * 0.94, 0, Math.PI, TAU);
    c.lineTo(MID + r, H);
    c.lineWidth = 8.5;
    c.strokeStyle = color;
    c.stroke();
  });
  c.lineCap = 'round';

  // Court markings.
  c.fillStyle = p.key;
  c.fillRect(MID - 58, HOOP.y - 66, 116, LINE.y - HOOP.y + 66);
  c.beginPath();
  c.arc(LINE.x, LINE.y, 58, 0, Math.PI);
  c.fillStyle = p.keyDark;
  c.fill();
  c.strokeStyle = p.line;
  c.lineWidth = 4;
  c.strokeRect(MID - 58, HOOP.y - 66, 116, LINE.y - HOOP.y + 66);
  c.beginPath();
  c.arc(LINE.x, LINE.y, 58, 0, Math.PI);
  c.stroke();
  c.beginPath();
  c.moveTo(MID - 124, 262);
  c.lineTo(MID - 124, 380);
  c.bezierCurveTo(MID - 110, 524, MID + 110, 524, MID + 124, 380);
  c.lineTo(MID + 124, 262);
  c.stroke();

  lettering(c, 'SCOUT', MID, 527, 31, p.title, 6);
  lettering(c, 'JAMS', MID, 560, 36, name === 'mamba' ? '#fff' : '#ffd23f', 6);

  // Corner pockets and their arrows.
  for (const x of [26, MIRROR - 26]) {
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(x - 17, 294, 34, 40, 12);
    c.fill();
    c.beginPath();
    c.ellipse(x, 331, 13, 4.5, 0, 0, TAU);
    c.lineWidth = 3.5;
    c.strokeStyle = '#ff5a1f';
    c.stroke();
    c.fillStyle = p.stripes[1];
    path(c, [[x, 346], [x + 13, 362], [x - 13, 362]], true);
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = INK;
    c.stroke();
    lettering(c, '3', x, 377, 22, CREAM, 5);
  }

  // Launch lane.
  c.fillStyle = p.lane;
  c.fillRect(366, 190, 30, H);
  for (let y = 250; y < 620; y += 46) {
    path(c, [[374, y + 8], [380, y], [386, y + 8]]);
    c.lineWidth = 3;
    c.strokeStyle = p.stripes[1];
    c.stroke();
  }
  c.restore();

  // Rails.
  const rails = [...RAILS, { x0: 363, y0: 188, x1: 363, y1: H }, GATE];
  for (const r of rails) stroke(c, r.x0, r.y0, r.x1, r.y1, 8.5, INK);
  for (const r of rails) stroke(c, r.x0, r.y0, r.x1, r.y1, 4, r === GATE ? CREAM : p.rail);

  // Backboard.
  c.beginPath();
  c.roundRect(MID - 46, 146, 92, 58, 5);
  c.fillStyle = CREAM;
  c.fill();
  c.lineWidth = 3.5;
  c.strokeStyle = INK;
  c.stroke();
  c.strokeStyle = p.stripes[0];
  c.strokeRect(MID - 19, 168, 38, 28);
  c.fillStyle = INK;
  c.fillRect(MID - 6, 200, 12, 10);
  return canvas;
}

// --- Moving parts -----------------------------------------------------------------

function bumper(c, i, pop) {
  const { x, y, r } = BUMPERS[i];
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
    c.ellipse(k * 7 - 4, k * 2, 9, r * 1.1, 0.7, 0, TAU);
    c.stroke();
  }
  for (let k = -1; k <= 1; k++) {
    c.beginPath();
    c.ellipse(k * 6, 9 + k * 5, r * 1.1, 6, -0.4, 0, TAU);
    c.stroke();
  }
  c.restore();
}

function sling(c, i, glow, p) {
  path(c, SLINGS[i], true);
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

function net(c, kick) {
  const { x, y, half } = HOOP;
  const sway = Math.sin(kick * 14) * 5 * kick;
  const deep = 34 + kick * 8;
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

function rim(c, front) {
  c.beginPath();
  c.ellipse(HOOP.x, HOOP.y, HOOP.half + 2, 7, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
  c.lineWidth = 8;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = 4;
  c.strokeStyle = '#ff5a1f';
  c.stroke();
}

function meter(c, g) {
  const w = 78;
  const y = 484;
  c.beginPath();
  c.roundRect(MID - w - 12, y - 19, 2 * w + 24, 38, 12);
  c.fillStyle = INK;
  c.fill();
  c.fillStyle = '#7c2740';
  c.fillRect(MID - w, y - 9, 2 * w, 18);
  c.fillStyle = '#ffd23f';
  c.fillRect(MID - w * TUNE.sweetSpot, y - 9, 2 * w * TUNE.sweetSpot, 18);
  const x = MID + aimAt(g.shot) * w;
  stroke(c, x, y - 13, x, y + 13, 8, INK);
  stroke(c, x, y - 13, x, y + 13, 4.5, '#fff');
}

export function draw(ctx, view, g, clock, calm) {
  const name = g.mamba > 0 ? 'mamba' : 'court';
  const p = THEMES[name];
  const { dpr, scale } = view;
  const court = (view.courts[name] ||= paintCourt(view, name));
  const shake = calm ? 0 : view.shake;
  const ox = view.ox + Math.sin(clock * 71) * shake * 5;
  const oy = view.oy + Math.cos(clock * 83) * shake * 5;
  const c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, view.w, view.h);
  c.drawImage(court, ox, oy, W * scale, H * scale);
  c.translate(ox, oy);
  c.scale(scale, scale);
  c.lineCap = c.lineJoin = 'round';

  // MAMBA lamps around the free throw circle.
  [...WORD].forEach((ch, i) => {
    const a = Math.PI * (0.86 - i * 0.18);
    const x = LINE.x + Math.cos(a) * 82;
    const y = LINE.y - 6 + Math.sin(a) * 76;
    const on = g.mamba > 0 ? calm || Math.floor(clock * 8) % 5 !== i : i < g.letters;
    disc(c, x, y, 13, on ? p.lampOn : p.lampOff, 3);
    lettering(c, ch, x, y + 0.5, 14, on ? INK : CREAM, 0);
  });

  // FOUL targets.
  TARGETS.forEach((t, i) => {
    const on = g.fouls[i];
    c.beginPath();
    c.roundRect(t.side > 0 ? t.x - 3 : t.x - 5, t.y - t.half, 8, t.half * 2, 3);
    c.fillStyle = on ? '#ffd23f' : CREAM;
    c.fill();
    c.lineWidth = 2.6;
    c.strokeStyle = INK;
    c.stroke();
    const x = t.x + t.side * 23;
    disc(c, x, t.y, 11, on ? '#ffd23f' : '#7c2740', 2.6);
    lettering(c, 'FOUL'[i], x, t.y + 0.5, 13, on ? INK : CREAM, 0);
  });

  BUMPERS.forEach((_, i) => bumper(c, i, view.pops[i]));
  SLINGS.forEach((_, i) => sling(c, i, view.slings[i], p));

  // Plunger.
  const pull = g.charge * 34;
  stroke(c, LANE.x, LANE.y + 18 + pull, LANE.x, H, 6, '#b9b2c4');
  stroke(c, LANE.x - 8, LANE.y + 15 + pull, LANE.x + 8, LANE.y + 15 + pull, 9, INK);
  stroke(c, LANE.x - 8, LANE.y + 15 + pull, LANE.x + 8, LANE.y + 15 + pull, 4, '#ffd23f');

  // Scout watches from the end of the table.
  c.save();
  c.translate(MID, 706);
  c.scale(0.86, 0.86);
  drawHead(c, { mood: view.mood, look: Math.max(-1, Math.min(1, (g.ball.x - MID) / 110)) });
  c.restore();

  for (const f of g.flippers) paw(c, f);

  // A falling ball goes through the net; a rising one passes in front of it.
  const b = g.ball;
  const flying = g.shot && (g.phase === 'three' ? g.shot.t > 0.4 : g.shot.stage !== 'aim');
  const inNet = !flying && b.vy > 0 && b.y > HOOP.y - 4 && b.y < HOOP.y + 50 && Math.abs(b.x - HOOP.x) < HOOP.half + 6;
  rim(c, false);
  const ball = () => {
    if (g.mamba > 0 && g.phase !== 'lane') {
      view.trail.forEach(([x, y], i) => {
        c.globalAlpha = i / 24;
        disc(c, x, y, 3 + i * 0.55, '#ffc928');
      });
      c.globalAlpha = 1;
    }
    disc(c, b.x + 3, b.y + (flying ? 22 : 5), BALL * 0.9, 'rgb(46 28 20 / .3)');
    basketball(c, { ...b, y: b.y + (g.pulling ? pull : 0) }, flying ? 1.25 : 1);
  };
  if (inNet) ball();
  net(c, view.net);
  rim(c, true);
  if (!inNet) ball();

  if (g.phase === 'foul' && g.shot.stage === 'aim') meter(c, g);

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
