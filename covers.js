// The picture on each game's cover. Each one draws into a w by h box at time t, leaving the top for the title.
import { COAT, drawHead, drawPaw, drawRider } from './shared/scout.js';
import { drawSplat, makeSplat } from './games/splat-cat/paint.js';
import { drawPoster } from './games/upsies/poster.js';
import { drawPoster as drawShooter } from './games/meow-mba/poster.js';
import { drawPoster as drawLap } from './games/lap-attack/poster.js';
import { drawBackdrop, hash, TIMES } from './shared/scenery.js';

function shreds(ctx, w, h, t) {
  const p = TIMES[0];
  // Draw the scenery at a bigger scale, then shrink it to suit a small cover.
  const k = Math.max(w / 360, h / 520);
  ctx.save();
  ctx.scale(k, k);
  drawBackdrop(ctx, w / k, h / k, 340 + t * 60, p, t);
  ctx.restore();
  const slope = (x) => h * 0.9 + (x - w * 0.5) * 0.2 + Math.sin((x + t * 40) / 60) * 3;
  for (const [drop, color] of [[0, p.line], [3, p.snow], [h * 0.11, p.under]]) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, slope(x) + drop);
    ctx.lineTo(w + 8, h);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const s = Math.min(w / 150, h / 218);
  ctx.translate(w * 0.52, slope(w * 0.52) - 8 * s + Math.sin(t * 2) * 3 * s);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 2 + 1) * 0.05);
  drawRider(ctx, { air: 0.8, t });
}

function jams(ctx, w, h, t) {
  ctx.fillStyle = '#4a1530';
  ctx.fillRect(0, 0, w, h);
  // Seventies stripes arching around the court.
  const cx = w / 2;
  const r = Math.min(w * 0.62, h * 0.62);
  const top = h * 0.36 + r * 0.5;
  ['#d8412f', '#ff8a3c', '#ffd23f', '#fff3d9', '#eab067'].forEach((color, i) => {
    const q = r - i * r * 0.09;
    ctx.beginPath();
    ctx.arc(cx, top, q, Math.PI, 0);
    ctx.lineTo(cx + q, h);
    ctx.lineTo(cx - q, h);
    ctx.fillStyle = color;
    ctx.fill();
  });
  const s = Math.min(w / 150, h / 222);
  ctx.translate(cx, h - 40 * s);
  ctx.scale(s, s);
  ctx.save();
  ctx.scale(1.25, 1.25);
  drawHead(ctx, { mood: 'happy', look: Math.sin(t * 1.4) });
  ctx.restore();
  // White mittens over the bottom edge, and a ball bouncing past.
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = COAT.ink;
  for (const x of [-46, 46]) {
    ctx.beginPath();
    ctx.ellipse(x, 38, 17, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = COAT.white;
    ctx.fill();
    ctx.stroke();
  }
  ctx.translate(Math.sin(t * 1.4) * 34, -92 - Math.abs(Math.sin(t * 2.8)) * 12);
  ctx.rotate(t * 1.5);
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#f47b20';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(0, -15);
  ctx.lineTo(0, 15);
  for (const m of [-1, 1]) {
    ctx.moveTo(m * 10, -11);
    ctx.quadraticCurveTo(m * 3, 0, m * 10, 11);
  }
  ctx.lineWidth = 2;
  ctx.stroke();
}

const SPLATS = [
  [-0.36, 0.3, 0.3, '#8a4fd8', 5], [0.36, 0.26, 0.3, '#ff5a8a', 9], [-0.3, 0.8, 0.28, '#1e86d6', 21],
  [0.34, 0.78, 0.3, '#2fae6b', 14], [0, 0.5, 0.34, '#ffb51f', 3],
];

function meow(ctx, w, h, t) {
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, w, h);
  const size = Math.min(w, h * 1.3);
  for (const [x, y, r, color, seed] of SPLATS) drawSplat(ctx, makeSplat(w * (0.5 + x), h * y, size * r, color, seed));
  // Scout looks over the edge, paws up and ready to flip.
  const s = Math.min(w / 150, h / 190);
  ctx.translate(w / 2, h - 34 * s);
  ctx.scale(s, s);
  ctx.save();
  ctx.scale(1.25, 1.25);
  drawHead(ctx, { mood: 'happy', look: Math.sin(t * 1.4) });
  ctx.restore();
  for (const side of [-1, 1]) drawPaw(ctx, { side, x: side * 104, y: 26, angle: 0.05 - Math.max(0, Math.sin(t * 2.8 + side)) * 0.3 }, 56);
}

function hoops(ctx, w, h, t) {
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#24586b');
  wall.addColorStop(1, '#17394b');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  // Leave the top for the title, which takes a bigger share of a wide cover.
  const top = h * (w > h ? 0.4 : 0.3);
  ctx.translate(0, top);
  drawPoster(ctx, w, h - top, t);
}

function mentality(ctx, w, h, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#c9493a');
  sky.addColorStop(1, '#f08a45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const top = h * (w > h ? 0.36 : 0.27);
  ctx.translate(0, top);
  drawShooter(ctx, w, h - top, t);
}

function lap(ctx, w, h, t) {
  ctx.fillStyle = '#2c8f83';
  ctx.fillRect(0, 0, w, h);
  // A maze on the wallpaper, faint enough to sit behind the title.
  const q = Math.max(16, Math.min(w, h) / 7);
  ctx.beginPath();
  for (let y = 0; y * q < h; y++) {
    for (let x = 0; x * q < w; x++) {
      ctx.moveTo(x * q, y * q);
      if (hash(x * 31 + y * 17) < 0.5) ctx.lineTo((x + 1) * q, y * q);
      else ctx.lineTo(x * q, (y + 1) * q);
    }
  }
  ctx.lineWidth = q * 0.16;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgb(0 0 0 / .16)';
  ctx.stroke();
  const top = h * (w > h ? 0.3 : 0.27);
  ctx.translate(0, top);
  drawLap(ctx, w, h - top, t);
}

function plain(ctx, w, h, t, game) {
  ctx.fillStyle = game.color;
  ctx.fillRect(0, 0, w, h);
  const s = Math.min(w / 110, h / 150);
  ctx.translate(w / 2, h - 42 * s);
  ctx.scale(s, s);
  drawHead(ctx, { look: Math.sin(t) });
}

const COVERS = { 'scout-shreds': shreds, 'scout-jams': jams, meow, upsies: hoops, 'meow-mba': mentality, 'lap-attack': lap };

export function drawCover(ctx, w, h, t, game) {
  ctx.save();
  (COVERS[game.id] || plain)(ctx, w, h, t, game);
  ctx.restore();
}
