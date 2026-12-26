// Cartoon Scout, drawn in code so every game shares one cat.
// drawHead():  origin at the middle of the face, about 60 units wide.
// drawRider(): origin at the middle of the board's base, about 115 units tall, facing right.

export const COAT = {
  ink: '#2e1c14',
  brown: '#a87d56',
  dark: '#4a3224',
  crown: '#86654a',
  orange: '#e8a05a',
  peach: '#f3c794',
  white: '#fffaf2',
  shade: '#e2d3c6',
  ear: '#f0a39a',
  nose: '#cf6f5c',
  eye: '#b5cf4e',
  mouth: '#7c1f2b',
  tongue: '#f08b93',
  scarf: '#ff3f7f',
  scarfDark: '#c81f5c',
};

const TAU = Math.PI * 2;

function oval(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function line(ctx, pts, width, color) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  if (pts.length === 4) ctx.lineTo(pts[2], pts[3]);
  else ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function ear(ctx, side) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.beginPath();
  ctx.moveTo(6, -22);
  ctx.quadraticCurveTo(17, -40, 27, -46);
  ctx.quadraticCurveTo(32, -30, 29, -6);
  ctx.closePath();
  ctx.fillStyle = side > 0 ? COAT.brown : COAT.crown;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(13, -23);
  ctx.quadraticCurveTo(19, -34, 25, -38);
  ctx.quadraticCurveTo(27, -26, 25, -14);
  ctx.closePath();
  ctx.fillStyle = COAT.ear;
  ctx.fill();
  ctx.restore();
}

function facePath(ctx, jaw) {
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.bezierCurveTo(20, -28, 32, -15, 32, 2);
  ctx.bezierCurveTo(32, 17 + jaw * 0.5, 17, 25 + jaw, 0, 25 + jaw);
  ctx.bezierCurveTo(-17, 25 + jaw, -32, 17 + jaw * 0.5, -32, 2);
  ctx.bezierCurveTo(-32, -15, -20, -28, 0, -27);
  ctx.closePath();
}

function eye(ctx, x, mood, look) {
  if (mood === 'joy' || mood === 'blink') {
    line(ctx, [x - 7, 0, x, mood === 'joy' ? -8 : 4, x + 7, 0], 3, COAT.ink);
    return;
  }
  const wide = mood === 'yell' ? 1.12 : 1;
  oval(ctx, x, -2, 9 * wide, 9.4 * wide, COAT.ink);
  oval(ctx, x, -2, 7 * wide, 7.6 * wide, COAT.eye);
  const slit = mood === 'yell' ? 2 : 4.4;
  oval(ctx, x + look * 2, -2, slit, 6, COAT.ink);
  oval(ctx, x + look * 2 + 2, -5, 1.9, 2.1, '#fff');
}

export function drawHead(ctx, { mood = 'happy', look = 0.6 } = {}) {
  const yell = mood === 'yell';
  const jaw = yell ? 15 : 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ear(ctx, -1);
  ear(ctx, 1);

  facePath(ctx, jaw);
  ctx.fillStyle = COAT.brown;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Tortie patches, dark crown and a pale blaze.
  oval(ctx, -14, -24, 24, 15, COAT.crown, -0.2);
  oval(ctx, 27, 8, 15, 20, COAT.orange, 0.25);
  oval(ctx, 11, -21, 8, 11, COAT.orange, 0.3);
  oval(ctx, -28, 14, 10, 12, COAT.orange, -0.3);
  oval(ctx, -13, -2, 12, 12, COAT.peach);
  oval(ctx, 13, -2, 12, 12, COAT.peach);
  // Forehead M.
  line(ctx, [-1, -28, 0, -20, 0, -15], 3.4, COAT.dark);
  line(ctx, [-9, -27, -8, -20, -6, -16], 3.4, COAT.dark);
  line(ctx, [8, -27, 8, -20, 6, -16], 3.4, COAT.dark);
  line(ctx, [-18, -24, -17, -18, -14, -15], 3, COAT.dark);
  line(ctx, [17, -24, 17, -18, 14, -15], 3, COAT.dark);
  // Cheek stripes.
  line(ctx, [-33, 2, -27, 5, -23, 4], 2.8, COAT.dark);
  line(ctx, [-32, 10, -27, 13, -22, 11], 2.8, COAT.dark);
  line(ctx, [33, 2, 27, 5, 23, 4], 2.8, COAT.dark);
  line(ctx, [32, 10, 27, 13, 22, 11], 2.8, COAT.dark);
  // White muzzle and chin.
  oval(ctx, 0, 23 + jaw, 18, 12, COAT.white);
  oval(ctx, -8, 13, 11, 9, COAT.white);
  oval(ctx, 8, 13, 11, 9, COAT.white);
  if (yell) {
    ctx.fillStyle = COAT.white;
    ctx.fillRect(-15, 13, 30, 24);
  }
  ctx.restore();
  facePath(ctx, jaw);
  ctx.lineWidth = 3;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();

  eye(ctx, -13, mood, look);
  eye(ctx, 13, mood, look);

  if (yell) {
    const mouth = () => {
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(6, 17, 13, 16, 16, 14);
      ctx.bezierCurveTo(18, 26, 12, 36, 0, 36);
      ctx.bezierCurveTo(-12, 36, -18, 26, -16, 14);
      ctx.bezierCurveTo(-13, 16, -6, 17, 0, 12);
      ctx.closePath();
    };
    mouth();
    ctx.fillStyle = COAT.mouth;
    ctx.fill();
    ctx.save();
    ctx.clip();
    oval(ctx, 0, 33, 9, 10, COAT.tongue);
    line(ctx, [0, 26, 0, 34], 1.2, '#d06a76');
    ctx.fillStyle = '#fff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 6, 14);
      ctx.lineTo(s * 12, 14);
      ctx.lineTo(s * 9.4, 23);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 8, 37);
      ctx.lineTo(s * 13, 34);
      ctx.lineTo(s * 9.6, 28.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    mouth();
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else {
    line(ctx, [0, 10, 0, 13], 2, COAT.ink);
    line(ctx, [0, 13, -4, 18, -9, 14.5], 2, COAT.ink);
    line(ctx, [0, 13, 4, 18, 9, 14.5], 2, COAT.ink);
  }

  ctx.beginPath();
  ctx.moveTo(-5, 6);
  ctx.quadraticCurveTo(0, 4, 5, 6);
  ctx.quadraticCurveTo(4, 10.5, 0, 12);
  ctx.quadraticCurveTo(-4, 10.5, -5, 6);
  ctx.closePath();
  ctx.fillStyle = COAT.nose;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.stroke();

  for (const s of [-1, 1]) {
    const lift = yell ? -5 : 0;
    line(ctx, [s * 15, 11, s * 30, 6 + lift, s * 45, 7 + lift], 1.3, COAT.white);
    line(ctx, [s * 15, 14, s * 30, 13 + lift, s * 46, 17 + lift], 1.3, COAT.white);
    line(ctx, [s * 14, 17, s * 27, 20 + lift, s * 41, 27 + lift], 1.3, COAT.white);
  }
  ctx.restore();
}

// A tail made of short overlapping strokes, so the rings follow the curve.
export function drawTail(ctx, x, y, t, lift = 0) {
  const sway = Math.sin(t * 5) * 6;
  const p = [x, y, x - 30, y + 6, x - 44, y - 24 - lift + sway, x - 26, y - 50 - lift + sway];
  const at = (u) => {
    const v = 1 - u;
    const k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return [
      k[0] * p[0] + k[1] * p[2] + k[2] * p[4] + k[3] * p[6],
      k[0] * p[1] + k[1] * p[3] + k[2] * p[5] + k[3] * p[7],
    ];
  };
  const whole = (w, color) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  whole(17, COAT.ink);
  whole(12, COAT.brown);
  ctx.lineCap = 'butt';
  for (const [a, b] of [[0.3, 0.4], [0.52, 0.62], [0.74, 0.83]]) {
    const [ax, ay] = at(a);
    const [bx, by] = at(b);
    line(ctx, [ax, ay, bx, by], 12, COAT.dark);
  }
  ctx.lineCap = 'round';
  line(ctx, [...at(0.94), ...at(1)], 12, COAT.dark);
}

function limb(ctx, x0, y0, x1, y1, color, paw = 7.5) {
  line(ctx, [x0, y0, x1, y1], 16, COAT.ink);
  line(ctx, [x0, y0, x1, y1], 11, color);
  // Dark bracelet above each white mitten.
  const a = 0.52;
  const b = 0.66;
  ctx.lineCap = 'butt';
  line(
    ctx,
    [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b],
    11,
    COAT.dark,
  );
  ctx.lineCap = 'round';
  oval(ctx, x1, y1, paw, paw, COAT.white);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();
}

export function drawBoard(ctx) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-50, -13);
    ctx.quadraticCurveTo(-44, -5, -33, -5);
    ctx.lineTo(33, -5);
    ctx.quadraticCurveTo(44, -5, 50, -13);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  ctx.lineWidth = 11;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();
  path();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffd23f';
  ctx.stroke();
  line(ctx, [-20, -5, 20, -5], 6, '#2f5bea');
}

// crouch 0..1, air 0..1 (arms fly up), t in seconds, wind = scarf stretch.
export function drawRider(ctx, { mood = 'happy', crouch = 0, air = 0, t = 0, board = true, wind = 1 } = {}) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dip = crouch * 8;
  const lean = 4 + crouch * 5;

  drawTail(ctx, -15, -27 + dip, t, air * 8);
  if (board) drawBoard(ctx);

  // Back arm.
  limb(ctx, -12 + lean, -52 + dip, -36 + lean, -58 + dip - air * 20 + crouch * 14, COAT.crown);

  // Legs.
  limb(ctx, -10, -28 + dip, -20, -14, COAT.brown);
  limb(ctx, 11, -28 + dip, 21, -14, COAT.orange);

  // Body.
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-14 + lean, -62 + dip);
    ctx.bezierCurveTo(-26, -48 + dip, -29, -22 + dip, -14, -17 + dip);
    ctx.quadraticCurveTo(2, -12 + dip, 16, -17 + dip);
    ctx.bezierCurveTo(28, -24 + dip, 24, -48 + dip, 15 + lean, -62 + dip);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = COAT.brown;
  ctx.fill();
  ctx.save();
  ctx.clip();
  oval(ctx, -20, -26 + dip, 13, 14, COAT.orange);
  oval(ctx, 22, -36 + dip, 12, 16, COAT.orange);
  oval(ctx, 9, -40 + dip, 11, 25, COAT.white, 0.08);
  line(ctx, [-27, -46 + dip, -18, -46 + dip, -11, -42 + dip], 4, COAT.dark);
  line(ctx, [-29, -36 + dip, -20, -37 + dip, -11, -32 + dip], 4, COAT.dark);
  line(ctx, [-29, -25 + dip, -20, -27 + dip, -12, -22 + dip], 4, COAT.dark);
  ctx.restore();
  body();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();

  // Front arm.
  limb(ctx, 14 + lean, -50 + dip, 37 + lean, -46 + dip - air * 24 + crouch * 8, COAT.orange);

  // Scarf: a nod to the pink ribbon.
  const f = Math.sin(t * 11) * 5;
  const nx = -6 + lean;
  const ny = -61 + dip;
  const len = 26 + wind * 20;
  ctx.beginPath();
  ctx.moveTo(nx, ny - 4);
  ctx.bezierCurveTo(nx - len * 0.4, ny - 12 + f, nx - len * 0.7, ny + 4 - f, nx - len, ny - 7 + f);
  ctx.lineTo(nx - len + 3, ny + 5 + f);
  ctx.bezierCurveTo(nx - len * 0.6, ny + 13 - f, nx - len * 0.4, ny + f, nx, ny + 6);
  ctx.closePath();
  ctx.fillStyle = COAT.scarf;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();
  line(ctx, [-14 + lean, -61 + dip, 2 + lean, -53 + dip, 17 + lean, -61 + dip], 13, COAT.ink);
  line(ctx, [-14 + lean, -61 + dip, 2 + lean, -53 + dip, 17 + lean, -61 + dip], 8, COAT.scarf);

  ctx.translate(5 + lean, -84 + dip);
  ctx.rotate(0.06 - air * 0.12);
  drawHead(ctx, { mood });
  ctx.restore();
}
