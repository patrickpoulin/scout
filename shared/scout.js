// Cartoon Scout, drawn in code so every game shares one cat.
// drawHead():  origin at the middle of the face, about 60 units wide.
// drawCurl():  origin at the middle of the ball, r is its radius.
// drawRider(): origin at the middle of the board's base, about 115 units tall, facing right.

export const COAT = {
  ink: '#2e1c14',
  brown: '#9a8068',
  dark: '#3f332c',
  crown: '#7b6857',
  orange: '#dfa873',
  peach: '#f0dcc0',
  white: '#fffaf2',
  shade: '#e2d3c6',
  ear: '#dfa49b',
  nose: '#c86f5e',
  eye: '#c3d07c',
  mouth: '#7c1f2b',
  tongue: '#f08b93',
  scarf: '#ff3f7f',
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
  ctx.moveTo(5, -23);
  ctx.quadraticCurveTo(16, -42, 28, -50);
  ctx.quadraticCurveTo(34, -30, 29, -4);
  ctx.closePath();
  ctx.fillStyle = side > 0 ? COAT.brown : COAT.crown;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(12, -23);
  ctx.quadraticCurveTo(19, -36, 26, -42);
  ctx.quadraticCurveTo(30, -27, 27, -10);
  ctx.closePath();
  ctx.fillStyle = COAT.ear;
  ctx.fill();
  // Pale fur along the inner edge.
  ctx.beginPath();
  ctx.moveTo(9, -20);
  ctx.quadraticCurveTo(15, -32, 20, -36);
  ctx.lineTo(18, -27);
  ctx.lineTo(23, -28);
  ctx.lineTo(18, -16);
  ctx.closePath();
  ctx.fillStyle = COAT.peach;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(5, -23);
  ctx.quadraticCurveTo(16, -42, 28, -50);
  ctx.quadraticCurveTo(34, -30, 29, -4);
  ctx.closePath();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();
  ctx.restore();
}

// Wide at the eyes, narrowing to a small chin.
function facePath(ctx, jaw) {
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.bezierCurveTo(19, -28, 31, -16, 31, -1);
  ctx.bezierCurveTo(31, 14 + jaw * 0.4, 15, 27 + jaw, 0, 27 + jaw);
  ctx.bezierCurveTo(-15, 27 + jaw, -31, 14 + jaw * 0.4, -31, -1);
  ctx.bezierCurveTo(-31, -16, -19, -28, 0, -27);
  ctx.closePath();
}

function eye(ctx, x, mood, look) {
  if (mood === 'joy' || mood === 'blink') {
    line(ctx, [x - 7, 0, x, mood === 'joy' ? -8 : 4, x + 7, 0], 3, COAT.ink);
    return;
  }
  // Almond eyes, tilted up at the outer corners, with dark liner.
  const yell = mood === 'yell';
  const side = Math.sign(x);
  ctx.save();
  ctx.translate(x, -1);
  ctx.rotate(side * -0.2);
  const almond = (rx, up, down) => {
    ctx.beginPath();
    ctx.moveTo(-rx, 0.5);
    ctx.bezierCurveTo(-rx * 0.6, -up, rx * 0.6, -up, rx, 0.5);
    ctx.bezierCurveTo(rx * 0.6, down, -rx * 0.6, down, -rx, 0.5);
    ctx.closePath();
  };
  const open = yell ? 1.12 : 1;
  almond(10.4, 10.8 * open, 10 * open);
  ctx.fillStyle = COAT.ink;
  ctx.fill();
  almond(8.2, 8 * open, 8.3 * open);
  ctx.fillStyle = COAT.eye;
  ctx.fill();
  ctx.save();
  ctx.clip();
  oval(ctx, 0, -7, 9, 4.5, 'rgba(84, 104, 52, .45)');
  ctx.restore();
  oval(ctx, look * 1.8, 0.2, yell ? 1.7 : 3.7, 5.3, COAT.ink);
  oval(ctx, look * 1.8 + 1.8, -2.4, 1.5, 1.7, '#fff');
  ctx.restore();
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
  // Grey-brown crown, with buff patches that don't match from side to side.
  oval(ctx, -17, -22, 22, 17, COAT.crown, -0.3);
  oval(ctx, 25, 0, 13, 22, COAT.crown, 0.2);
  oval(ctx, -25, 12, 14, 13, COAT.orange, -0.5);
  oval(ctx, 22, 19, 12, 8, COAT.orange, -0.6);
  oval(ctx, 9, -20, 5.5, 9, COAT.orange, 0.25);
  oval(ctx, -5, -17, 3.6, 8, COAT.orange, -0.1);
  // Cream around the eyes, and a tan bridge down to the nose.
  oval(ctx, -12, -4, 11, 10, COAT.peach, 0.2);
  oval(ctx, 12, -4, 11, 10, COAT.peach, -0.2);
  ctx.beginPath();
  ctx.moveTo(-4, -18);
  ctx.quadraticCurveTo(-3, -4, -6.5, 8);
  ctx.lineTo(6.5, 8);
  ctx.quadraticCurveTo(3, -4, 4, -18);
  ctx.closePath();
  ctx.fillStyle = '#c69468';
  ctx.fill();
  // Forehead M, thin like Scout's.
  line(ctx, [0, -28, 0.5, -22, 0, -17], 2.4, COAT.dark);
  line(ctx, [-7, -28, -7.5, -21, -5, -15], 2.6, COAT.dark);
  line(ctx, [6, -28, 7, -21, 5, -15], 2.6, COAT.dark);
  line(ctx, [-14, -26, -14.500, -18, -12, -14], 2.6, COAT.dark);
  line(ctx, [13, -26, 14.500, -18, 12, -14], 2.6, COAT.dark);
  // Eyeliner that runs back across the cheeks.
  line(ctx, [-21, -1, -26, 0, -32, -3], 2.6, COAT.dark);
  line(ctx, [21, -1, 26, 0, 32, -3], 2.6, COAT.dark);
  line(ctx, [-19, 9, -24, 11, -30, 8], 2.4, COAT.dark);
  line(ctx, [19, 9, 24, 11, 30, 8], 2.4, COAT.dark);
  // White muzzle and chin.
  oval(ctx, 0, 24 + jaw, 17, 12, COAT.white);
  oval(ctx, -7.5, 13.5, 10, 8, COAT.white, 0.25);
  oval(ctx, 7.5, 13.5, 10, 8, COAT.white, -0.25);
  if (yell) {
    ctx.fillStyle = COAT.white;
    ctx.fillRect(-15, 13, 30, 24);
  }
  ctx.restore();
  facePath(ctx, jaw);
  ctx.lineWidth = 3;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();

  eye(ctx, -12.5, mood, look);
  eye(ctx, 12.5, mood, look);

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

// Curled into a ball: striped back, white tummy, ringed tail wrapped round, face tucked in.
export function drawCurl(c, r, mood) {
  c.save();
  c.scale(r / 30, r / 30);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, 30, 0, TAU);
  c.fillStyle = COAT.brown;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = COAT.orange;
  c.beginPath();
  c.ellipse(-20, 10, 14, 12, 0.6, 0, TAU);
  c.fill();
  c.strokeStyle = COAT.dark;
  c.lineWidth = 4.5;
  for (const a of [-2.7, -2.25, -1.8, -1.35, -0.9]) {
    c.beginPath();
    c.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
    c.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.arc(0, 0, 30, 0, TAU);
  c.lineWidth = 3.4;
  c.strokeStyle = COAT.ink;
  c.stroke();
  c.save();
  c.translate(3, 1);
  c.scale(0.74, 0.74);
  drawHead(c, { mood });
  c.restore();
  const tail = (from, to, w, color) => {
    c.beginPath();
    c.arc(0, 0, 27, from, to);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  };
  tail(0.35, 2.7, 15, COAT.ink);
  tail(0.35, 2.7, 9.5, COAT.brown);
  c.lineCap = 'butt';
  for (const a of [0.75, 1.2, 1.65, 2.1]) tail(a, a + 0.2, 9.5, COAT.dark);
  c.lineCap = 'round';
  tail(0.35, 0.42, 9.5, COAT.dark);
  c.restore();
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
  for (const [a, b] of [[0.2, 0.28], [0.38, 0.47], [0.57, 0.67], [0.77, 0.87]]) {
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
  // Dark bars above each white mitten.
  ctx.lineCap = 'butt';
  for (const [a, b] of [[0.3, 0.4], [0.54, 0.66]]) {
    line(
      ctx,
      [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b],
      11,
      COAT.dark,
    );
  }
  ctx.lineCap = 'round';
  oval(ctx, x1, y1, paw, paw, COAT.white);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = COAT.ink;
  ctx.stroke();
}

// Scout's front legs: tabby fur, dark bands and a white mitten. Used as pinball flippers.
// f has x, y, side (-1 left, 1 right) and angle; n is the length.
export function drawPaw(c, f, n = 66) {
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
  c.fillStyle = COAT.ink;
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
  c.strokeStyle = COAT.ink;
  c.stroke();
  c.lineCap = 'round';
  line(c, [n + 3, -3.6, n + 9, -3.2], 2, COAT.ink);
  line(c, [n + 3, 3.6, n + 9, 3.2], 2, COAT.ink);
  c.restore();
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
export function drawRider(ctx, { mood = 'happy', crouch = 0, air = 0, t = 0, board = true, wind = 1, scarf = COAT.scarf, tail = true } = {}) {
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
  oval(ctx, -22, -40 + dip, 13, 22, COAT.crown);
  oval(ctx, -13, -26 + dip, 9, 11, COAT.orange, 0.3);
  oval(ctx, 23, -33 + dip, 11, 13, COAT.orange);
  line(ctx, [-28, -47 + dip, -19, -48 + dip, -10, -44 + dip], 3.6, COAT.dark);
  line(ctx, [-30, -37 + dip, -21, -39 + dip, -13, -36 + dip], 3.6, COAT.dark);
  line(ctx, [-30, -27 + dip, -23, -29 + dip, -17, -25 + dip], 3.6, COAT.dark);
  line(ctx, [28, -47 + dip, 22, -48 + dip, 18, -45 + dip], 3.6, COAT.dark);
  // Big white bib, scruffy at the bottom.
  ctx.beginPath();
  ctx.moveTo(-7 + lean, -64 + dip);
  ctx.bezierCurveTo(-9, -48 + dip, -5, -36 + dip, 0, -25 + dip);
  ctx.lineTo(4, -29 + dip);
  ctx.lineTo(8, -21 + dip);
  ctx.lineTo(12, -28 + dip);
  ctx.bezierCurveTo(20, -38 + dip, 21, -50 + dip, 16 + lean, -64 + dip);
  ctx.closePath();
  ctx.fillStyle = COAT.white;
  ctx.fill();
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
  // A game that draws its own trailing scarf passes tail: false.
  if (tail) {
    ctx.beginPath();
    ctx.moveTo(nx, ny - 4);
    ctx.bezierCurveTo(nx - len * 0.4, ny - 12 + f, nx - len * 0.7, ny + 4 - f, nx - len, ny - 7 + f);
    ctx.lineTo(nx - len + 3, ny + 5 + f);
    ctx.bezierCurveTo(nx - len * 0.6, ny + 13 - f, nx - len * 0.4, ny + f, nx, ny + 6);
    ctx.closePath();
    ctx.fillStyle = scarf;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = COAT.ink;
    ctx.stroke();
  }
  line(ctx, [-14 + lean, -61 + dip, 2 + lean, -53 + dip, 17 + lean, -61 + dip], 13, COAT.ink);
  line(ctx, [-14 + lean, -61 + dip, 2 + lean, -53 + dip, 17 + lean, -61 + dip], 8, scarf);

  ctx.translate(5 + lean, -84 + dip);
  ctx.rotate(0.06 - air * 0.12);
  drawHead(ctx, { mood });
  ctx.restore();
}
