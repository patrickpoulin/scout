// Snowy mountain scenery shared by Scout Shreds and the landing page poster.

export const TIMES = [
  { skyTop: '#1593b8', skyLow: '#b9ece2', sun: '#fff6c9', far: '#7fc3d2', farShade: '#66aec2', mid: '#4b96b4', midShade: '#3a7f9f', hill: '#dff3f2', pine: '#1f6f78', snow: '#ffffff', line: '#b4d5ee', under: '#d9ebfa', deep: '#bcd8f2', front: '#0f4a5e' },
  { skyTop: '#e0486e', skyLow: '#ffc67d', sun: '#fff0b8', far: '#e88b86', farShade: '#d27380', mid: '#a9587f', midShade: '#8c4574', hill: '#f7cfc4', pine: '#6b2f63', snow: '#fff4ec', line: '#e7a9bd', under: '#f6cfd3', deep: '#dfa4bf', front: '#48204f' },
  { skyTop: '#141a4f', skyLow: '#4d5fb0', sun: '#f3f0ff', far: '#4a5aa6', farShade: '#3d4b92', mid: '#303b80', midShade: '#262f6b', hill: '#8494d6', pine: '#1b2257', snow: '#dbe4ff', line: '#8b9ce0', under: '#aebcf0', deep: '#8595d8', front: '#0f1440' },
];

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

const mix = (a, b, k) => {
  const x = rgb(a);
  const y = rgb(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
};

// phase 0 = morning, 1 = sunset, 2 = night, 3 = morning again. Each time of day holds, then blends.
export function paletteAt(phase) {
  const i = Math.floor(phase);
  const k = Math.max(0, (phase - i - 0.7) / 0.3);
  const a = TIMES[i % 3];
  const b = TIMES[(i + 1) % 3];
  const night = (i % 3 === 2 ? 1 - k : 0) + (i % 3 === 1 ? k : 0);
  if (!k) return { ...a, night };
  const p = { night };
  for (const key in a) p[key] = mix(a[key], b[key], k);
  return p;
}

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

function peaks(ctx, w, h, scroll, base, step, tall, fill, shade, cap, salt) {
  const first = Math.floor(scroll / step) - 1;
  const count = Math.ceil(w / step) + 3;
  for (let i = first; i < first + count; i++) {
    const r = hash(i + salt);
    const x = i * step - scroll + step * 0.5 + (r - 0.5) * step * 0.4;
    const top = base - tall * (0.6 + r * 0.4);
    const half = step * (0.75 + r * 0.2);
    const rise = base - top;
    const poly = (color, ...pts) => {
      ctx.beginPath();
      for (let j = 0; j < pts.length; j += 2) ctx.lineTo(x + pts[j] * half, top + pts[j + 1] * rise);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    poly(fill, 0, 0, 0.36, 0.3, 0.5, 0.52, 1, 1, -1, 1, -0.42, 0.44, -0.3, 0.26);
    poly(cap, 0, 0, 0.36, 0.3, 0.24, 0.28, 0.14, 0.4, 0.04, 0.27, -0.1, 0.42, -0.2, 0.28, -0.32, 0.3, -0.3, 0.26);
    ctx.globalAlpha = 0.55;
    poly(shade, 0, 0, -0.3, 0.26, -0.42, 0.44, -1, 1, 0.05, 1, -0.12, 0.62, 0.06, 0.36);
    ctx.globalAlpha = 1;
  }
}

export function pine(ctx, x, y, s, color, snow) {
  ctx.fillStyle = color;
  ctx.fillRect(x - s * 0.05, y - s * 0.12, s * 0.1, s * 0.16);
  for (let i = 0; i < 3; i++) {
    const w = s * (0.34 - i * 0.075);
    const b = y - s * (0.1 + i * 0.25);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, b - s * 0.42);
    ctx.quadraticCurveTo(x + w * 0.4, b - s * 0.12, x + w, b);
    ctx.quadraticCurveTo(x, b + s * 0.07, x - w, b);
    ctx.quadraticCurveTo(x - w * 0.4, b - s * 0.12, x, b - s * 0.42);
    ctx.fill();
    if (!snow) continue;
    ctx.fillStyle = snow;
    ctx.beginPath();
    ctx.moveTo(x, b - s * 0.42);
    ctx.quadraticCurveTo(x + w * 0.4, b - s * 0.12, x + w, b);
    ctx.quadraticCurveTo(x + w * 0.5, b - s * 0.02, x + w * 0.36, b - s * 0.11);
    ctx.quadraticCurveTo(x + w * 0.1, b - s * 0.14, x, b - s * 0.42);
    ctx.fill();
  }
}

// Sky, sun or moon, two mountain ranges and a hill of pines. h is the height the scene fills.
export function drawBackdrop(ctx, w, h, scroll, p, t = 0) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(1, p.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (p.night > 0) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = p.night * (0.45 + 0.4 * Math.sin(t * 1.5 + i));
      const r = 1 + hash(i + 9) * 1.6;
      ctx.fillRect(hash(i) * w, hash(i + 77) * h * 0.42, r, r);
    }
    ctx.globalAlpha = 1;
  }
  const sx = w * 0.74;
  const sy = h * 0.24;
  const r = Math.min(w, h) * 0.085;
  ctx.fillStyle = p.sun;
  for (const [k, a] of [[2.1, 0.13], [1.5, 0.2], [1, 1]]) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(sx, sy, r * k, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = p.snow;
  const span = w + 320;
  for (let i = 0; i < 4; i++) {
    const cx = span - ((hash(i + 3) * span + scroll * 0.02 + t * 4 * (1 + i * 0.2)) % span) - 160;
    const cy = h * (0.1 + i * 0.075);
    const s = 0.7 + hash(i + 5) * 0.6;
    ctx.beginPath();
    ctx.roundRect(cx - 60 * s, cy, 130 * s, 18 * s, 9 * s);
    ctx.roundRect(cx - 28 * s, cy - 13 * s, 66 * s, 26 * s, 13 * s);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  peaks(ctx, w, h, scroll * 0.06, h * 0.62, 210, h * 0.27, p.far, p.farShade, p.snow, 1);
  peaks(ctx, w, h, scroll * 0.13, h * 0.68, 290, h * 0.25, p.mid, p.midShade, p.snow, 50);

  const f = scroll * 0.3;
  const hill = (x) => h * 0.61 + Math.sin(x / 190) * 16 + Math.sin(x / 83) * 6;
  ctx.fillStyle = p.hill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, hill(x + f));
  ctx.lineTo(w + 12, h);
  ctx.fill();
  for (let i = Math.floor(f / 46) - 1; i < (f + w) / 46 + 1; i++) {
    const q = hash(i + 200);
    if (q < 0.35) continue;
    const x = i * 46 + q * 26;
    pine(ctx, x - f, hill(x) + 8, 42 + q * 38, p.pine, null);
  }
}
