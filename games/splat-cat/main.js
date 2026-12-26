import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { drawHead } from '../../shared/scout.js';
import { drawSplat, makeSplat } from './paint.js';
import {
  animate, createView, draw, drawPreview, fishRow, mood, newSheet, paintingFile, resize, splat, thumbnail,
} from './render.js';
import * as sfx from './sfx.js';
import { FISH, createGame, fish, flip, launch, muddy, step } from './sim.js';
import { MID, SETS, TABLES, W } from './tables.js';

const GAME = 'meow'; // the game's first name, kept so saved paintings aren't lost
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const VERDICTS = ['Muddy masterpiece', 'Nice mess', 'Paw-some', 'Purr-fect!'];

const view = createView();
let game = null;
let index = 0;
let mode = 'start'; // start, play, paused, over
let last = 0;
let clock = 0;
let chain = 0; // pads burst since the ball last touched a paw or a serve
let slow = 0;
let doneAt = 0;
const fingers = new Map(); // every finger or key holds one side, so both paws can be up at once

const paintings = () => save.progress(GAME) || {};
const total = (all) => TABLES.reduce((n, t) => n + (all[t.id]?.fish || 0), 0);

function show(name) {
  for (const id of ['start', 'paused', 'over']) $(id).hidden = id !== name;
  $('play').hidden = name === 'start';
  $('pause').style.visibility = name === null ? '' : 'hidden';
  sound.music(name === null || name === 'over');
}

function setFish(el, n) {
  el.innerHTML = fishRow(n);
  el.setAttribute('aria-label', `${n} of ${FISH} fish`);
}

// --- Title and gallery -------------------------------------------------------

function firstUnpainted() {
  const all = paintings();
  const i = TABLES.findIndex((t) => !all[t.id]);
  return i < 0 ? 0 : i;
}

function gallery() {
  mode = 'start';
  document.body.className = '';
  document.body.style.background = '';
  show('start');
  const all = paintings();
  const upNext = firstUnpainted();
  $('go').textContent = Object.keys(all).length ? `Paint ${TABLES[upNext].name}` : 'Start painting';
  $('gallery').replaceChildren(...TABLES.map((t, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = i === upNext ? 'next' : '';
    const mine = all[t.id];
    let art;
    if (mine?.art) {
      art = new Image();
      art.src = mine.art;
      art.alt = '';
    } else {
      art = document.createElement('canvas');
      art.width = 136;
      art.height = 231;
      drawPreview(art, i);
    }
    art.className = 'art';
    const score = document.createElement('div');
    score.className = 'fish';
    score.innerHTML = fishRow(mine?.fish || 0);
    button.append(art, score);
    button.setAttribute('aria-label', `${t.name}, ${mine ? `${mine.fish} of ${FISH} fish` : 'not painted yet'}`);
    button.addEventListener('click', () => begin(i));
    return button;
  }));
  logo();
}

// Splats behind the title, with Scout looking over the top of the letters.
function logo() {
  const el = $('logo');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = el.clientWidth;
  const h = el.clientHeight;
  el.width = w * dpr;
  el.height = h * dpr;
  const c = el.getContext('2d');
  c.scale(dpr, dpr);
  const title = document.querySelector('h1').getBoundingClientRect();
  const mid = title.left + title.width / 2;
  const y = title.top + title.height / 2;
  const r = title.height;
  const [violet, pink, gold, green] = SETS.garden.paints;
  [[-1.3, -0.35, 0.9, violet, 5], [1.35, -0.3, 0.9, pink, 9], [-0.5, 0.35, 0.8, gold, 3], [0.62, 0.3, 0.8, green, 14], [0.1, -0.7, 0.75, SETS.ribbon.paints[1], 21]]
    .forEach(([dx, dy, size, color, seed]) => drawSplat(c, makeSplat(mid + dx * r, y + dy * r, size * r, color, seed)));
  c.translate(mid, title.top - r * 0.06);
  c.scale(Math.min(1, r / 96), Math.min(1, r / 96));
  drawHead(c, { look: 0 });
}

// --- Playing -----------------------------------------------------------------

function fit() {
  if (mode === 'start') {
    logo();
    return;
  }
  resize(view, canvas.clientWidth, canvas.clientHeight, Math.min(2, devicePixelRatio || 1), game.table);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
}

function begin(i) {
  sound.wake();
  index = i;
  show(null);
  // The table takes the shape of the screen when it starts, then keeps it.
  game = createGame(i, (canvas.clientHeight / canvas.clientWidth) * W);
  view.paper = null;
  mode = 'play';
  fit();
  newSheet(view, game.table);
  fingers.clear();
  chain = 0;
  slow = 0;
  doneAt = Infinity;
  const { set, name } = game.table;
  document.body.style.background = set.wall;
  document.body.className = set.dark ? 'night' : '';
  $('name').textContent = name;
  $('live').textContent = name;
  setFish($('fish'), FISH);
}

function letGo() {
  fingers.clear();
  for (const side of [-1, 1]) flip(game, side, false);
}

function pause() {
  if (mode !== 'play' || game.phase === 'done') return;
  mode = 'paused';
  letGo();
  show('paused');
}

function resume() {
  if (mode !== 'paused') return;
  sound.wake();
  mode = 'play';
  show(null);
}

function finish() {
  mode = 'over';
  const n = fish(game);
  const all = paintings();
  const id = TABLES[index].id;
  const best = Math.max(n, all[id]?.fish || 0);
  const next = { ...all, [id]: { fish: best, art: thumbnail(view, game.table) } };
  save.setProgress(GAME, next);
  save.finishRun(GAME, total(next), 0);
  setFish($('oFish'), n);
  $('verdict').textContent = VERDICTS[n];
  $('next').textContent = index + 1 < TABLES.length ? 'Next' : 'Gallery';
  show('over');
}

function react(e) {
  switch (e.type) {
    case 'flip':
      sfx.flip();
      chain = 0;
      break;
    case 'burst':
      sfx.burst(chain++);
      splat(view, game.table, e, calm);
      mood(view, 'joy', 0.7);
      if (!calm) {
        navigator.vibrate?.(12);
        if (!e.left) slow = 0.5;
      }
      break;
    case 'bump':
      view.bumps[e.index] = 1;
      sfx.bump(e.index);
      break;
    case 'lost':
      sfx.lost();
      mood(view, 'yell', 0.9);
      setFish($('fish'), fish(game));
      $('live').textContent = `Ball lost, ${fish(game)} fish left`;
      break;
    case 'clear':
      sfx.clear();
      break;
    case 'boxed':
      sfx.box();
      sfx.meow();
      doneAt = clock + (calm ? 0.3 : 1.3);
      break;
    default:
      sfx[e.type](e.force);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode !== 'play') return;
  clock += dt;
  slow = Math.max(0, slow - dt);
  const world = slow ? dt * 0.35 : dt; // linger on the last splat
  step(game, world);
  const events = game.events.splice(0);
  animate(view, game, world, muddy(game));
  events.forEach(react);
  draw(ctx, view, game, clock, { calm, muddy: muddy(game), first: index === 0 && !paintings()[TABLES[0].id] });
  if (game.phase === 'done' && clock > doneAt) finish();
}

// --- Input -------------------------------------------------------------------

function down(id, side) {
  if (mode !== 'play') return;
  if (game.phase === 'serve') {
    chain = 0;
    launch(game, side);
    return;
  }
  fingers.set(id, side);
  flip(game, side, true);
}

function up(id) {
  const side = fingers.get(id);
  fingers.delete(id);
  if (side && ![...fingers.values()].includes(side)) flip(game, side, false);
}

addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, a, .screen')) return;
  e.preventDefault();
  sound.wake();
  const box = canvas.getBoundingClientRect();
  down(e.pointerId, (e.clientX - box.left - view.ox) / view.scale < MID ? -1 : 1);
});
addEventListener('pointerup', (e) => up(e.pointerId));
addEventListener('pointercancel', (e) => up(e.pointerId));
// iOS ignores touch-action for the long-press magnifier and double-tap zoom.
$('play').addEventListener('touchstart', (e) => {
  if (!e.target.closest('button')) e.preventDefault();
}, { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());

const KEYS = { ArrowLeft: -1, KeyZ: -1, KeyA: -1, ArrowRight: 1, Slash: 1, KeyD: 1 };
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') resume();
    else pause();
  } else if (mode === 'play' && e.code in KEYS) {
    e.preventDefault();
    if (!e.repeat) down(e.code, KEYS[e.code]);
  }
});
addEventListener('keyup', (e) => up(e.code));

// Phones offer their share sheet, which includes saving to Photos. Elsewhere it downloads.
async function share() {
  const blob = await paintingFile(view, game.table);
  const file = new File([blob], `splat-cat-${game.table.id}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // they closed the share sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function drawMute() {
  const off = save.muted();
  for (const b of document.querySelectorAll('.mute')) {
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="${off ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M16 9a4.5 4.5 0 0 1 0 6M18.7 6.5a8 8 0 0 1 0 11'}"/></svg>`;
    b.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
  }
}

// Buttons give focus back so keys keep playing instead of clicking them.
const click = (el, fn) => el.addEventListener('click', () => {
  el.blur();
  fn();
});
click($('go'), () => begin(firstUnpainted()));
click($('pause'), pause);
click($('resume'), resume);
click($('restart'), () => begin(index));
click($('again'), () => begin(index));
click($('next'), () => (index + 1 < TABLES.length ? begin(index + 1) : gallery()));
click($('share'), share);
for (const b of document.querySelectorAll('.toGallery')) click(b, gallery);
for (const b of document.querySelectorAll('.mute')) {
  click(b, () => {
    save.setMuted(!save.muted());
    sound.wake();
    drawMute();
  });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  pause();
  sound.music(false);
});
addEventListener('blur', pause);
addEventListener('resize', () => {
  fit();
  // The finished painting is still on screen behind its card.
  if (mode === 'over' || mode === 'paused') draw(ctx, view, game, clock, { calm, muddy: muddy(game), first: false });
});

drawMute();
gallery();
document.fonts.load("20px 'Bowlby One'").then(() => mode === 'start' && logo(), () => {});
requestAnimationFrame(frame);

// A handle for automated play-tests.
if (new URLSearchParams(location.search).has('test')) {
  window.splatCat = { get game() { return game; }, get mode() { return mode; }, begin, view };
}
