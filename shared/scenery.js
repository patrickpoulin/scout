// Quiet, hazy mountain scenery shared by Scout Shreds and the landing page poster.

export const TIMES = [
  // Morning
  { skyTop: '#6db7cf', skyMid: '#b4dcda', skyLow: '#fbe6cf', sun: '#fff8dc', sunY: 0.3, r1: '#a9cbd3', r2: '#7eaabb', r3: '#54869c', haze: '#dfece6', pine: '#2f6577', snow: '#ffffff', line: '#c6dcec', under: '#e9f2fa', deep: '#cfe0f0', front: '#1d4659', tint: '#ffffff', tintA: 0, night: 0 },
  // Bright day
  { skyTop: '#3f9fc4', skyMid: '#86cbd8', skyLow: '#d6f0e6', sun: '#fffbe6', sunY: 0.16, r1: '#9accd8', r2: '#6aa9c0', r3: '#45839f', haze: '#d3ebe8', pine: '#265e70', snow: '#ffffff', line: '#bfdaee', under: '#e4f0fb', deep: '#c5dcf1', front: '#17465a', tint: '#ffffff', tintA: 0, night: 0 },
  // Golden hour
  { skyTop: '#d9736a', skyMid: '#f3a978', skyLow: '#ffe0a3', sun: '#fff3c4', sunY: 0.42, r1: '#e6a589', r2: '#c27f7c', r3: '#8d5a6d', haze: '#ffd2a1', pine: '#5e3c56', snow: '#fff3e6', line: '#eec3b0', under: '#fbe0d2', deep: '#eebfb4', front: '#43294a', tint: '#ff9a56', tintA: 0.07, night: 0 },
  // Dusk
  { skyTop: '#453f7c', skyMid: '#97619a', skyLow: '#f0a08f', sun: '#ffd9b8', sunY: 0.52, r1: '#a4709d', r2: '#735487', r3: '#4b3f70', haze: '#d38a99', pine: '#33305c', snow: '#ecdcee', line: '#b79fca', under: '#d3bede', deep: '#ae98c8', front: '#241f48', tint: '#5b3f8a', tintA: 0.15, night: 0.35 },
  // Night
  { skyTop: '#0e1638', skyMid: '#22315f', skyLow: '#4a6390', sun: '#f4f3ff', sunY: 0.2, r1: '#41557f', r2: '#2d3d68', r3: '#1d2a50', haze: '#526b98', pine: '#141e40', snow: '#c3d1ee', line: '#7f93c4', under: '#a3b4dc', deep: '#7588bb', front: '#0a1130', tint: '#17265c', tintA: 0.24, night: 1 },
];

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function mix(a, b, k) {
  if (typeof a === 'number') return a + (b - a) * k;
  const x = rgb(a);
  const y = rgb(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
}

// phase runs 0..TIMES.length, then the day starts again. Light is always slowly changing.
export function paletteAt(phase) {
  const n = TIMES.length;
  const i = Math.floor(phase) % n;
  const f = phase - Math.floor(phase);
  const k = f * f * (3 - 2 * f);
  const p = {};
  for (const key in TIMES[i]) p[key] = mix(TIMES[i][key], TIMES[(i + 1) % n][key], k);
  return p;
}

// The same colour, fully transparent, so gradients fade without going grey.
export function clear(color) {
  const [r, g, b] = color[0] === '#' ? rgb(color) : color.match(/\d+/g);
  return `rgba(${r},${g},${b},0)`;
}

export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

// Pointed peaks: folded sine waves of different lengths.
function peak(x, salt) {
  const fold = (v) => 1 - Math.abs(Math.sin(v));
  return fold(x * 0.0061 + salt) * 0.58 + fold(x * 0.0137 + salt * 2.3) * 0.27 + fold(x * 0.037 + salt) * 0.1 + fold(x * 0.09) * 0.05;
}

function range(ctx, w, h, scroll, base, tall, color, haze, salt) {
  const trace = (dx, dy) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 5; x += 5) ctx.lineTo(x, base - peak(x + scroll + dx, salt) * tall + dy);
    ctx.lineTo(w + 5, h);
    ctx.closePath();
  };
  const mist = ctx.createLinearGradient(0, base - tall * 0.85, 0, base + tall * 0.12);
  mist.addColorStop(0, color);
  mist.addColorStop(1, haze);
  // A pale rim on the sunny side, then the face.
  trace(0, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = haze;
  ctx.fill();
  ctx.globalAlpha = 1;
  trace(5, 4);
  ctx.fillStyle = mist;
  ctx.fill();
}

export function pine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - s * 0.03, y - s * 0.12, s * 0.06, s * 0.16);
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  for (const side of [1, -1]) {
    const steps = side > 0 ? [1, 2, 3, 4] : [4, 3, 2, 1];
    for (const i of steps) {
      const out = side * s * (0.05 + i * 0.05);
      const low = y - s * (1 - i * 0.225);
      if (side > 0) {
        ctx.lineTo(x + out, low);
        ctx.lineTo(x + out * 0.52, low - s * 0.012);
      } else {
        ctx.lineTo(x + out * 0.52, low - s * 0.012);
        ctx.lineTo(x + out, low);
      }
    }
  }
  ctx.closePath();
  ctx.fill();
}

function cabin(ctx, x, y, s, p) {
  ctx.fillStyle = p.pine;
  ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s * 0.6);
  ctx.fillRect(x + s * 0.2, y - s * 1.05, s * 0.14, s * 0.4);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.68, y - s * 0.44);
  ctx.lineTo(x, y - s);
  ctx.lineTo(x + s * 0.68, y - s * 0.44);
  ctx.fillStyle = p.snow;
  ctx.fill();
  ctx.fillStyle = p.night > 0.2 ? '#ffd98a' : p.haze;
  ctx.fillRect(x - s * 0.28, y - s * 0.32, s * 0.18, s * 0.2);
  ctx.fillRect(x + s * 0.1, y - s * 0.32, s * 0.18, s * 0.2);
}

// Sky, sun or moon, three hazy ranges and a wooded valley.
export function drawBackdrop(ctx, w, h, scroll, p, t = 0) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.66);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (p.night > 0.02) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 80; i++) {
      ctx.globalAlpha = p.night * (0.45 + 0.4 * Math.sin(t * 1.3 + i));
      const r = 1 + hash(i + 9) * 1.5;
      ctx.fillRect(hash(i) * w, hash(i + 77) * h * 0.45, r, r);
    }
  }
  const sx = w * 0.72;
  const sy = h * p.sunY;
  const r = Math.min(w, h) * 0.07;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 5.5);
  glow.addColorStop(0, p.sun);
  glow.addColorStop(1, clear(p.sun));
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 6, sy - r * 6, r * 12, r * 12);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // Long thin clouds.
  ctx.fillStyle = p.haze;
  const span = w + 420;
  for (let i = 0; i < 5; i++) {
    const x = span - ((hash(i + 3) * span + scroll * 0.02 + t * 3 * (1 + i * 0.2)) % span) - 210;
    const y = h * (0.09 + i * 0.07);
    const s = 0.7 + hash(i + 5) * 0.7;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.roundRect(x - 95 * s, y, 190 * s, 9 * s, 4.5 * s);
    ctx.roundRect(x - 40 * s, y - 7 * s, 120 * s, 9 * s, 4.5 * s);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  range(ctx, w, h, scroll * 0.035, h * 0.6, h * 0.3, p.r1, p.haze, 1.3);
  range(ctx, w, h, scroll * 0.075, h * 0.645, h * 0.25, p.r2, p.haze, 4.1);
  range(ctx, w, h, scroll * 0.14, h * 0.69, h * 0.19, p.r3, p.haze, 7.7);

  // Wooded valley, fading into mist.
  const f = scroll * 0.3;
  const hill = (x) => h * 0.645 + Math.sin(x / 210) * 15 + Math.sin(x / 91) * 6;
  const ground = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.85);
  ground.addColorStop(0, p.haze);
  ground.addColorStop(1, p.under);
  for (let i = Math.floor(f / 30) - 1; i < (f + w) / 30 + 1; i++) {
    const q = hash(i + 200);
    const x = i * 30 + q * 18;
    if (i % 37 === 0) cabin(ctx, x - f, hill(x) + 4, 24, p);
    else if (q > 0.3) pine(ctx, x - f, hill(x) + 7, 34 + q * 42, p.r3);
  }
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, hill(x + f));
  ctx.lineTo(w + 12, h);
  ctx.fill();
}
