import { drawCover } from './covers.js';
import { GAMES } from './games.js';
import * as save from './shared/save.js';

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

$('covers').classList.toggle('many', GAMES.length > 2);
const covers = GAMES.map((game) => {
  const a = make('a', '', make('div', '', $('covers'), 'spot'));
  a.href = game.href;
  const canvas = make('canvas', '', a);
  const title = make('h2', '', a);
  game.title.split(' ').forEach((word) => make('span', `${word} `, title));
  title.classList.toggle('long', game.title.split(' ').some((word) => word.length > 8));
  const bar = make('div', '', a, 'play');
  make('b', 'Play', bar);
  const best = make('span', '', bar);
  return { game, canvas, best, box: null };
});

function showSaves() {
  for (const { game, best } of covers) {
    const score = save.best(game.id);
    const words = game.score || ((n) => `Best ${n.toLocaleString()}`);
    best.textContent = score ? words(score) : game.hook;
  }
}

function draw(t) {
  for (const c of covers) drawCover(c.box.ctx, c.box.w, c.box.h, t, c.game);
}

function fit() {
  for (const c of covers) c.box = prepare(c.canvas);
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
