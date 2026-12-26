// Scout in a basketball jersey, from behind to shoot and from the front to celebrate.
// The origin is between the paws; Scout is about 130 units tall.
import { COAT, drawHead, drawTail } from '../../shared/scout.js';

const TAU = Math.PI * 2;
const GOLD = '#ffd23f';
const PLUM = '#5b2a86';

function stroke(c, w, color) {
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}

function limb(c, x0, y0, x1, y1, color) {
  const part = (a, b, w, paint) => {
    c.beginPath();
    c.moveTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a);
    c.lineTo(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
    stroke(c, w, paint);
  };
  part(0, 1, 18, COAT.ink);
  part(0, 1, 12.5, color);
  c.lineCap = 'butt';
  part(0.36, 0.46, 12.5, COAT.dark);
  part(0.6, 0.71, 12.5, COAT.dark);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x1, y1, 8.5, 0, TAU);
  c.fillStyle = COAT.white;
  c.fill();
  stroke(c, 2.8, COAT.ink);
}

function headBack(c) {
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 5, -23);
    c.quadraticCurveTo(s * 16, -42, s * 28, -50);
    c.quadraticCurveTo(s * 34, -30, s * 29, -4);
    c.closePath();
    c.fillStyle = s > 0 ? COAT.brown : COAT.crown;
    c.fill();
    stroke(c, 3, COAT.ink);
  }
  const skull = () => {
    c.beginPath();
    c.moveTo(0, -28);
    c.bezierCurveTo(20, -28, 32, -16, 32, 0);
    c.bezierCurveTo(32, 16, 17, 27, 0, 27);
    c.bezierCurveTo(-17, 27, -32, 16, -32, 0);
    c.bezierCurveTo(-32, -16, -20, -28, 0, -28);
    c.closePath();
  };
  skull();
  c.fillStyle = COAT.brown;
  c.fill();
  c.save();
  c.clip();
  for (const [x, y, rx, ry, color] of [[-18, -18, 20, 14, COAT.crown], [24, 8, 12, 14, COAT.orange], [-26, 14, 10, 10, COAT.orange], [8, 24, 18, 7, COAT.crown]]) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = color;
    c.fill();
  }
  // Tabby lines running back from the forehead.
  for (const [x, bend, low] of [[-15, -21, 6], [-7, -9, 14], [0, 0, 18], [7, 9, 14], [15, 21, 6]]) {
    c.beginPath();
    c.moveTo(x * 0.8, -30);
    c.quadraticCurveTo(bend, -12, x, low);
    stroke(c, 3.6, COAT.dark);
  }
  c.restore();
  skull();
  stroke(c, 3, COAT.ink);
}

// reach 0..1 lifts the arms to the ball, crouch 0..1 bends the knees.
export function drawPlayer(c, { front = false, mood = 'happy', reach = 0, crouch = 0, t = 0, look = 0 } = {}) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const dip = crouch * 9;
  const arm = (s) => {
    // Up to the ball from behind; out wide from the front, clear of the ears.
    const hx = s * (36 + reach * (front ? 16 : -14));
    const hy = -40 - reach * (front ? 62 : 84) + dip;
    limb(c, s * 20, -58 + dip, hx, hy, s < 0 === front ? COAT.orange : COAT.brown);
  };
  if (front) {
    drawTail(c, -14, -22 + dip, t, 0);
    arm(-1);
    arm(1);
  }
  for (const s of [-1, 1]) limb(c, s * 11, -26 + dip, s * 15, -8, s < 0 ? COAT.brown : COAT.orange);

  const body = () => {
    c.beginPath();
    c.moveTo(-17, -66 + dip);
    c.bezierCurveTo(-23, -52 + dip, -28, -34 + dip, -23, -20 + dip);
    c.quadraticCurveTo(0, -13 + dip, 23, -20 + dip);
    c.bezierCurveTo(28, -34 + dip, 23, -52 + dip, 17, -66 + dip);
    c.closePath();
  };
  body();
  c.fillStyle = GOLD;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = PLUM;
  c.fillRect(-32, -23 + dip, 64, 12);
  c.fillRect(-32, -60 + dip, 13, 40);
  c.fillRect(19, -60 + dip, 13, 40);
  if (front) {
    c.beginPath();
    c.ellipse(0, -66 + dip, 13, 14, 0, 0, TAU);
    c.fillStyle = COAT.white;
    c.fill();
  }
  c.restore();
  body();
  stroke(c, 3, COAT.ink);
  // Nine, for the lives.
  c.fillStyle = PLUM;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = "400 25px 'Bowlby One', sans-serif";
  c.fillText('9', 0, (front ? -35 : -37) + dip);

  if (!front) drawTail(c, 2, -20 + dip, t, 0);
  c.save();
  c.translate(0, -87 + dip);
  if (front) drawHead(c, { mood, look });
  else headBack(c);
  c.restore();
  if (!front) {
    arm(-1);
    arm(1);
  }
  c.restore();
}

export function drawBall(c, r, spin = 0) {
  c.save();
  c.scale(r / 16, r / 16);
  c.rotate(spin);
  c.beginPath();
  c.arc(0, 0, 16, 0, TAU);
  const g = c.createRadialGradient(-5, -6, 2, 0, 0, 17);
  g.addColorStop(0, '#ffa04a');
  g.addColorStop(1, '#e8641b');
  c.fillStyle = g;
  c.fill();
  c.beginPath();
  c.moveTo(-16, 0);
  c.lineTo(16, 0);
  c.moveTo(0, -16);
  c.lineTo(0, 16);
  for (const s of [-1, 1]) {
    c.moveTo(s * 11, -11.6);
    c.quadraticCurveTo(s * 3, 0, s * 11, 11.6);
  }
  stroke(c, 1.7, COAT.ink);
  c.beginPath();
  c.arc(0, 0, 16, 0, TAU);
  stroke(c, 2.6, COAT.ink);
  c.restore();
}
