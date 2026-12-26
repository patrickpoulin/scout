import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { LEVELS, PER_ROW, ROWS, level, rowOf } from './levels.js';
import { sprayAt } from './maze.js';
import { drawPoster } from './poster.js';
import { along, animate, createView, draw, hearts, lapSpot, resize } from './render.js';
import * as sfx from './sfx.js';
import { TUNE, createGame, hint, step, swipe } from './sim.js';

const GAME = 'lap-attack';
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = createView();

let index = 0;
let game = null;
let mode = 'start'; // start, intro, play, paused, over
let last = 0;
let finger = null; // { id, x, y, dir } from the last turn
const met = new Set(); // rows whose tip has been read

// --- Progress: the best time in seconds for each finished level ---------------

const times = () => save.progress(GAME) || {};
const cleared = () => Object.keys(times()).length;

// Level 1 comes first. After that every row can be started, and opens one level at a time.
function unlocked(i, done = times()) {
  if (i === 0 || done[i]) return true;
  if (!done[0]) return false;
  return i % PER_ROW === 0 || Boolean(done[i - 1]);
}

function upNext() {
  const done = times();
  const i = LEVELS.findIndex((_, k) => !done[k]);
  return i < 0 ? 0 : i;
}

const clockText = (s) => (s < 60 ? `${s.toFixed(1)} seconds` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

// --- Screens ------------------------------------------------------------------

function show(name) {
  mode = name || 'play';
  for (const id of ['start', 'intro', 'paused', 'over']) $(id).hidden = id !== name;
  $('play').hidden = name === 'start';
  sound.music(!name || name === 'over');
}

function menu() {
  show('start');
  document.body.style.background = '';
  document.querySelector('meta[name="theme-color"]').content = ROWS[0].color;
  const done = times();
  const next = upNext();
  $('levels').replaceChildren(...ROWS.map((row, r) => {
    const el = document.createElement('div');
    el.className = 'set';
    const name = document.createElement('b');
    name.textContent = row.name;
    el.append(name);
    for (let i = r * PER_ROW; i < (r + 1) * PER_ROW; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = i + 1;
      b.disabled = !unlocked(i, done);
      b.className = done[i] ? 'done' : i === next ? 'next' : '';
      b.setAttribute('aria-label', `Level ${i + 1}${done[i] ? `, done in ${clockText(done[i])}` : b.disabled ? ', locked' : ''}`);
      b.addEventListener('click', () => begin(i));
      el.append(b);
    }
    return el;
  }));
  $('go').textContent = cleared() ? `Play level ${next + 1}` : 'Play';
  logo();
}

function logo() {
  const el = $('logo');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [el.clientWidth, el.clientHeight];
  el.width = w * dpr;
  el.height = h * dpr;
  const c = el.getContext('2d');
  c.scale(dpr, dpr);
  drawPoster(c, w, h, 0.4);
}

function fit() {
  if (mode === 'start') logo();
  if (!game) return;
  const s = getComputedStyle(document.body);
  const safe = { top: parseFloat(s.paddingTop), right: parseFloat(s.paddingRight), bottom: parseFloat(s.paddingBottom), left: parseFloat(s.paddingLeft) };
  resize(view, game, innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1), safe, ROWS[rowOf(index)].color);
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  draw(ctx, view, game);
}

function begin(i) {
  sound.wake();
  index = i;
  game = createGame(level(i));
  const row = ROWS[rowOf(i)];
  document.body.style.background = row.color;
  document.querySelector('meta[name="theme-color"]').content = row.color;
  view.bits = [];
  finger = null;
  $('number').textContent = i + 1;
  $('number').setAttribute('aria-label', `Level ${i + 1}`);
  $('note').hidden = true;
  showClock();
  // A new twist is explained once, before the clock or the lights matter.
  const fresh = i > 0 && !met.has(row) && !times()[i];
  met.add(row);
  if (fresh) {
    $('introName').textContent = row.name;
    $('introTip').textContent = row.tip;
    show('intro');
    $('ready').focus({ preventScroll: true });
  } else {
    playOn();
  }
  fit();
  if (i === 0 && !times()[0]) note(row.tip);
}

function playOn() {
  sound.wake();
  show(null);
  canvas.focus({ preventScroll: true });
}

function pause() {
  if (mode !== 'play' || game.phase === 'home') return;
  finger = null;
  show('paused');
}

function note(text) {
  $('note').textContent = text;
  $('note').hidden = !text;
}

function showClock() {
  const { limit } = game.m;
  const left = Math.max(0, Math.ceil(limit - game.time));
  const text = limit ? String(left) : '';
  if ($('clock').textContent === text) return;
  $('clock').textContent = text;
  $('clock').classList.toggle('low', limit > 0 && left <= 10);
  if (limit && game.moved && left <= 5 && left > 0 && mode === 'play') sfx.beep();
}

function finish() {
  const done = times();
  const time = Math.max(0.1, Math.round(game.time * 10) / 10);
  const old = done[index];
  const all = LEVELS.every((_, k) => k === index || done[k]);
  save.setProgress(GAME, { ...done, [index]: Math.min(old || Infinity, time) });
  save.finishRun(GAME, cleared(), 0);
  $('verdict').textContent = all && !old ? 'Every lap is Scout’s!' : ['Lap secured!', 'Purrfect spot', 'Nap time', 'Made it!'][index % 4];
  $('time').textContent = old && time < old ? `${clockText(time)}, a new best` : old ? `${clockText(time)}. Best ${clockText(old)}` : clockText(time);
  $('next').hidden = index + 1 >= LEVELS.length;
  show('over');
  ($('next').hidden ? $('again') : $('next')).focus({ preventScroll: true });
}

// --- Play ---------------------------------------------------------------------

const buzz = (ms) => !calm && navigator.vibrate?.(ms);

function react(e) {
  switch (e.type) {
    case 'run':
      sfx.run();
      note('');
      break;
    case 'bump':
    case 'thud': {
      sfx[e.type]();
      const [x, y] = along(view, [0, 1, 0, -1][e.d], [-1, 0, 1, 0][e.d]);
      view.bump = { x, y, left: 0.16 };
      buzz(6);
      break;
    }
    case 'caught':
    case 'late':
      sfx[e.type]();
      note(e.type === 'late' ? 'Naomi got up!' : 'Caught!');
      $('live').textContent = 'Back to the start';
      if (!calm) view.shake = 1;
      buzz(40);
      break;
    case 'again':
      note('');
      break;
    case 'home':
      sfx.home();
      buzz(20);
      $('live').textContent = 'Scout made it to Naomi’s lap';
      break;
    default:
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode !== 'play' && mode !== 'over') return;
  const was = { age: game.age, t: game.t, home: view.home };
  step(game, dt);
  game.events.splice(0).forEach(react);
  if (game.m.dark && was.age < TUNE.look && game.age >= TUNE.look) sfx.dark();
  if (mode === 'play' && game.m.sprays.some((s) => sprayAt(s, was.t) < 2 && sprayAt(s, game.t) === 2)) sfx.spray();
  animate(view, game, dt);
  if (was.home < 0.5 && view.home >= 0.5) hearts(view, ...lapSpot(view), calm ? 3 : 10);
  draw(ctx, view, game, { teach: index === 0 && !game.moved });
  if (mode === 'play') showClock();
  if (mode === 'play' && view.home > 1.2) finish();
}

// --- Input. Swipe anywhere, and keep a finger down to chain turns. -------------

const DRAG = 16;

function go(dir) {
  // On a sideways phone the maze lies on its side, so directions swap too.
  swipe(game, view.flip ? [3, 2, 1, 0][dir] : dir);
}

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || finger) return;
  sound.wake();
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: -1 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (finger?.id !== e.pointerId || mode !== 'play') return;
  const dx = e.clientX - finger.x;
  const dy = e.clientY - finger.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  // One long swipe counts once, so Scout doesn't overshoot a turning.
  if (dir !== finger.dir) go(dir);
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dir };
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (e) => {
    if (finger?.id === e.pointerId) finger = null;
  });
}

const KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p') {
    if (mode === 'paused') playOn();
    else pause();
  } else if (mode === 'play' && e.key in KEYS) {
    e.preventDefault();
    if (!e.repeat) go(KEYS[e.key]);
  }
});

const SPEAKER = '<path d="M4 10v4h4l5 4V6L8 10z"/>';
function showMute() {
  for (const b of document.querySelectorAll('.mute')) {
    const off = save.muted();
    b.innerHTML = `<svg viewBox="0 0 24 24">${SPEAKER}<path d="${off ? 'M17 9l5 6M22 9l-5 6' : 'M17 9q2 3 0 6M20 7q4 5 0 10'}"/></svg>`;
    b.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
  }
}
const click = (el, fn) => el.addEventListener('click', fn);
for (const b of document.querySelectorAll('.mute')) {
  click(b, () => {
    save.setMuted(!save.muted());
    showMute();
  });
}
for (const b of document.querySelectorAll('.toLevels')) click(b, menu);
click($('go'), () => begin(upNext()));
click($('ready'), playOn);
click($('resume'), playOn);
click($('restart'), () => begin(index));
click($('again'), () => begin(index));
click($('next'), () => begin(index + 1));
click($('pause'), pause);
click($('hint'), () => {
  if (mode === 'play' && hint(game)) sfx.hint();
  canvas.focus({ preventScroll: true });
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  pause();
  sound.music(false);
});
addEventListener('resize', fit);

showMute();
menu();
document.fonts?.ready.then(fit);
requestAnimationFrame(frame);
