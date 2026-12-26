import { GAMES } from './games.js';
import { drawHead, drawRider } from './shared/scout.js';
import { drawBackdrop, TIMES } from './shared/scenery.js';
import * as save from './shared/save.js';
import * as sound from './shared/sound.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function size(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  return { w, h, dpr };
}

// --- Poster ------------------------------------------------------------------

const poster = $('poster');
const ctx = poster.getContext('2d');
let box = size(poster);
let visible = true;

function drawPoster(t) {
  const { w, h, dpr } = box;
  const p = { ...TIMES[0], night: 0 };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackdrop(ctx, w, h, 340 + t * 60, p, t);

  const slope = (x) => h * 0.7 + (x - w * 0.5) * 0.17 + Math.sin((x + t * 60) / 150) * 9;
  const fill = (drop, color) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, slope(x) + drop);
    ctx.lineTo(w + 12, h);
    ctx.fillStyle = color;
    ctx.fill();
  };
  fill(0, p.line);
  fill(5, p.snow);
  fill(h * 0.15, p.under);

  const s = Math.min(w / 250, h / (w > 700 ? 480 : 390), 2.3);
  const x = w * 0.5;
  const y = slope(x) - 26 * s + Math.sin(t * 2) * 5 * s;
  ctx.fillStyle = p.deep;
  ctx.beginPath();
  ctx.ellipse(x, slope(x) + 12, 50 * s, 6 * s, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.1 + Math.sin(t * 2 + 1) * 0.05);
  drawRider(ctx, { air: 0.8, t, mood: 'happy' });
  ctx.restore();
}

function loop(now) {
  if (visible) drawPoster(now / 1000);
  requestAnimationFrame(loop);
}
const watch = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
watch.observe(poster);

// --- Shelf -------------------------------------------------------------------

const TALL = [100, 88, 94, 84, 97];
const spines = GAMES.map((g, i) => {
  const b = document.createElement('button');
  const label = document.createElement('span');
  label.textContent = g.title;
  b.type = 'button';
  b.append(label);
  b.style.cssText = `background:${g.color};color:${g.foil};height:${TALL[i % TALL.length] * 0.92}%`;
  b.addEventListener('click', () => pick(i));
  $('books').append(b);
  return b;
});

function pick(i) {
  const g = GAMES[i];
  spines.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  $('bTitle').textContent = g.title;
  $('bText').textContent = g.blurb;
  if (g.href) {
    const a = document.createElement('a');
    a.href = g.href;
    a.textContent = `Play ${g.title}`;
    $('bState').replaceChildren(a);
  } else $('bState').textContent = 'An idea for now. Not built yet.';
}
pick(0);

// On wide screens Scout stands at the end of the shelf.
const perch = document.createElement('canvas');
perch.id = 'perch';
perch.setAttribute('aria-hidden', 'true');
$('books').append(perch);

function drawPerch() {
  const { w, h, dpr } = size(perch);
  if (!w) return;
  const g = perch.getContext('2d');
  const s = h / 138;
  g.setTransform(-dpr * s, 0, 0, dpr * s, w * dpr * 0.5, dpr * (h + 7 * s));
  drawRider(g, { board: false, t: 0.2, wind: 0 });
}

// --- Meet Scout ----------------------------------------------------------------

const head = $('head');
let calmDown = 0;
let mood = 'happy';

function drawFace(next = mood) {
  mood = next;
  const { w, h, dpr } = size(head);
  const g = head.getContext('2d');
  const s = Math.min(w / 100, h / 98);
  g.setTransform(dpr * s, 0, 0, dpr * s, (w * dpr) / 2, h * dpr * 0.51);
  drawHead(g, { mood });
}

$('face').addEventListener('click', () => {
  sound.wake();
  drawFace('yell');
  // Audio may need a beat to start on the very first tap.
  setTimeout(() => sound.yowl(1.1), 60);
  clearTimeout(calmDown);
  calmDown = setTimeout(() => drawFace('happy'), 1200);
});

function showSaves() {
  const best = save.best('scout-shreds');
  const eaten = save.treats();
  $('best').hidden = !best;
  $('best').textContent = `Your best: ${best}`;
  $('treats').hidden = !eaten;
  $('treats').textContent = `You have fed Scout ${eaten} treat${eaten === 1 ? '' : 's'} so far.`;
}

function redraw() {
  box = size(poster);
  drawPoster(0.4);
  drawFace();
  drawPerch();
}

addEventListener('resize', redraw);
addEventListener('pageshow', showSaves);
showSaves();
redraw();
if (!calm) requestAnimationFrame(loop);
