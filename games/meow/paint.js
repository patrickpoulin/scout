// Paint splats: a soft blob with fingers and flying droplets, different for every seed.

const TAU = Math.PI * 2;

export function rng(seed) {
  let r = (seed * 7919 + 13) % 2147483647;
  return () => (r = (r * 48271) % 2147483647) / 2147483647;
}

// (vx, vy) throws more of the droplets the way the ball was going.
export function makeSplat(x, y, size, color, seed, vx = 0, vy = 0) {
  const next = rng(seed);
  for (let i = 0; i < 4; i++) next();
  const heading = Math.atan2(vy, vx);
  const pull = Math.min(1, Math.hypot(vx, vy) / 700);
  const n = 22;
  const rim = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const finger = i % 2 && next() < 0.55 ? 0.22 + next() * 0.45 : 0;
    const toward = 1 + 0.22 * pull * Math.cos(a - heading);
    rim.push([a + (next() - 0.5) * 0.12, size * (0.6 + next() * 0.14 + finger) * toward]);
  }
  const drops = [];
  for (let i = 0; i < 20; i++) {
    const a = next() < 0.4 * pull ? heading + (next() - 0.5) * 1.3 : next() * TAU;
    drops.push([a, size * (0.95 + next() * next() * 1.5), size * (0.02 + next() ** 3 * 0.12)]);
  }
  const blots = Array.from({ length: 5 }, () => [next() * TAU, size * next() * 0.3, size * (0.12 + next() * 0.18)]);
  return { x, y, size, color, rim, drops, blots };
}

// grown runs 0 to 1 as the splat lands. `dark` paper takes glowing paint.
export function drawSplat(c, s, grown = 1, dark = false) {
  const e = 1 - (1 - grown) ** 3;
  c.save();
  c.translate(s.x, s.y);
  c.globalCompositeOperation = dark ? 'screen' : 'multiply';
  c.fillStyle = s.color;
  c.globalAlpha = 0.86;
  // Curves through the midpoints keep every finger round.
  const pts = s.rim.map(([a, r]) => [Math.cos(a) * r * e, Math.sin(a) * r * e]);
  const half = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  c.beginPath();
  c.moveTo(...half(pts[pts.length - 1], pts[0]));
  pts.forEach((p, i) => c.quadraticCurveTo(...p, ...half(p, pts[(i + 1) % pts.length])));
  for (const [a, d, r] of s.drops) {
    const x = Math.cos(a) * d * e;
    const y = Math.sin(a) * d * e;
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, TAU);
  }
  c.fill();
  // Pools where the paint sits thicker.
  c.globalAlpha = 0.16;
  for (const [a, d, r] of s.blots) {
    c.beginPath();
    c.arc(Math.cos(a) * d * e, Math.sin(a) * d * e, r * e, 0, TAU);
    c.fill();
  }
  c.restore();
}
