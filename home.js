import { drawCover } from './covers.js';
import { GAMES } from './games.js';
import { drawRider } from './shared/scout.js';
import * as save from './shared/save.js';
import * as sound from './shared/sound.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function make(tag, text, parent, className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  parent.append(el);
  return el;
}

// Sizes a canvas to its box and returns a context that draws in CSS pixels.
function prepare(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, w, h };
}

// --- Covers: games you can play --------------------------------------------------

const ready = GAMES.filter((g) => g.href);
$('covers').classList.toggle('many', ready.length > 2);
const covers = ready.map((game) => {
  const a = make('a', '', $('covers'));
  a.href = game.href;
  const canvas = make('canvas', '', a);
  const title = make('h2', '', a);
  game.title.split(' ').forEach((word) => make('span', `${word} `, title));
  const bar = make('div', '', a, 'play');
  make('b', 'Play', bar);
  const best = make('span', '', bar);
  return { game, canvas, best, box: null };
});

// --- Pile: ideas that aren't built yet -------------------------------------------

const WIDTHS = [88, 95, 85, 100];
const books = GAMES.filter((g) => !g.href).map((game, i) => {
  const b = make('button', game.title, $('pile'));
  b.type = 'button';
  b.style.cssText = `background:${game.color};color:${game.foil};width:${WIDTHS[i % WIDTHS.length]}%`;
  b.addEventListener('click', () => {
    books.forEach((other) => other.setAttribute('aria-pressed', String(other === b)));
    $('note').replaceChildren();
    make('b', 'Not built yet. ', $('note'));
    $('note').append(game.blurb);
  });
  b.setAttribute('aria-pressed', 'false');
  return b;
});
document.querySelector('.next').hidden = !books.length;

// --- Scout, standing by the pile ----------------------------------------------------

let cat = null;
let mood = 'happy';
let calmDown = 0;

function drawCat(t) {
  const { ctx, w, h } = cat;
  const s = Math.min(w / 104, h / 140);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  // Facing left, towards the books, with both feet on the shelf.
  ctx.translate(w * 0.47, h + 7 * s);
  ctx.scale(-s, s);
  drawRider(ctx, { board: false, wind: 0, t: t * 0.4, mood, air: mood === 'yell' ? 0.7 : 0 });
  ctx.restore();
}

$('face').addEventListener('click', () => {
  sound.wake();
  mood = 'yell';
  drawCat(0);
  // Audio may need a beat to start on the very first tap.
  setTimeout(() => sound.yowl(1.1), 60);
  clearTimeout(calmDown);
  calmDown = setTimeout(() => {
    mood = 'happy';
    drawCat(0);
  }, 1200);
});

// --- Page ----------------------------------------------------------------------------

function showSaves() {
  for (const { game, best } of covers) {
    const score = save.best(game.id);
    best.textContent = score ? `Best ${score.toLocaleString()}` : game.hook;
  }
  if (books.some((b) => b.getAttribute('aria-pressed') === 'true')) return;
  const eaten = save.treats();
  $('note').textContent = eaten
    ? `You have fed Scout ${eaten.toLocaleString()} treat${eaten === 1 ? '' : 's'} so far.`
    : 'Tap a book to see what the game could be, or tap Scout for a yell.';
}

function draw(t) {
  for (const c of covers) drawCover(c.box.ctx, c.box.w, c.box.h, t, c.game);
  drawCat(t);
}

function fit() {
  for (const c of covers) c.box = prepare(c.canvas);
  cat = prepare($('cat'));
  draw(0.4);
}

function loop(now) {
  if (!document.hidden) draw(now / 1000);
  requestAnimationFrame(loop);
}

addEventListener('resize', fit);
addEventListener('pageshow', showSaves);
showSaves();
fit();
if (!calm) requestAnimationFrame(loop);
