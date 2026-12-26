import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { animate, burst, createView, draw, hoopOnScreen, moveTo, reset, resize, say, VENOM } from './render.js';
import { drawPoster } from './poster.js';
import * as sfx from './sfx.js';
import { TUNE, createGame, shoot, step, wanted } from './sim.js';

const GAME = 'meow-mba';
const HURRY = 0.6; // seconds a swipe may last before the ball goes anyway
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = createView();

let game = createGame();
let mode = 'start'; // start, play, paused, over
let last = 0;
let overIn = 0;
let finger = null; // { id, x, y, nowX, nowY, time } while a swipe is under way
let charge = 0; // the same swipe from a keyboard, as a share of the screen
let swipe = { length: 0 }; // what the gauge shows; it stays put while the ball flies
let hint = !save.best(GAME);
let top = 0; // space the phone keeps for itself above the score

function show(name) {
  mode = name || 'play';
  for (const id of ['start', 'paused', 'over']) $(id).hidden = id !== name;
  $('pause').hidden = Boolean(name);
  sound.music(!name);
}

function fit() {
  resize(view, innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  top = parseFloat(getComputedStyle($('pause')).top) - 12 || 0;
  if (mode === 'start') logo();
  else render();
}

function logo() {
  const el = $('logo');
  const w = el.clientWidth;
  const h = el.clientHeight;
  el.width = w * view.dpr;
  el.height = h * view.dpr;
  const c = el.getContext('2d');
  c.scale(view.dpr, view.dpr);
  drawPoster(c, w, h, 0.4);
}

function drop() {
  finger = null;
  charge = 0;
  if (game.phase === 'ready') swipe = { length: 0 };
}

function begin() {
  sound.wake();
  game = createGame();
  reset(view, game);
  drop();
  overIn = 0;
  show(null);
  canvas.focus({ preventScroll: true });
}

function pause() {
  if (mode !== 'play' || game.phase === 'over') return;
  drop();
  show('paused');
}

function resume() {
  sound.wake();
  show(null);
  canvas.focus({ preventScroll: true });
}

function verdict(n) {
  if (n >= TUNE.goal) return 'Greatest of all tails';
  if (n >= 26) return 'Pure instinct';
  if (n >= 11) return 'Nice shooting';
  return 'Back to the gym';
}

function finish() {
  const n = game.score;
  const record = save.finishRun(GAME, n, 0);
  $('verdict').textContent = record ? 'New best!' : verdict(game.baskets);
  $('total').textContent = n;
  const made = `${game.baskets} basket${game.baskets === 1 ? '' : 's'}`;
  $('tally').textContent = record ? made : `${made}. Best score ${save.best(GAME)}`;
  show('over');
  $('again').focus({ preventScroll: true });
}

function react(e) {
  const hoop = hoopOnScreen(view);
  const above = hoop.y - 0.62 * hoop.size;
  switch (e.type) {
    case 'launch':
      sfx.launch();
      break;
    case 'score': {
      sfx.score(e.clean, e.streak);
      hint = false;
      view.net = 1;
      view.mood = 'joy';
      view.cheer = 1;
      const kind = e.clean ? 'Swish ' : e.bank ? 'Bank ' : '';
      say(view, `${kind}+${e.points}`, hoop.x, above, e.clean ? VENOM : '#fff');
      if (e.clean) burst(view, VENOM, calm ? 0 : 14);
      if (!calm) navigator.vibrate?.(e.clean ? 18 : 8);
      $('live').textContent = `Score ${game.score}`;
      break;
    }
    case 'mamba':
      sfx.mamba();
      say(view, 'Mamba Mode!', view.w / 2, view.h * 0.52, VENOM, 36);
      $('live').textContent = 'Mamba Mode. Double points';
      break;
    case 'goal':
      sfx.goal();
      say(view, `${TUNE.goal} baskets!`, view.w / 2, view.h * 0.6, '#ffd23f', 38);
      burst(view, '#ffd23f', calm ? 0 : 30);
      break;
    case 'miss':
      sfx.miss();
      view.mood = 'yell';
      say(view, e.why, hoop.x, above);
      $('live').textContent = `${e.why}. ${game.lives} left`;
      break;
    case 'move':
      moveTo(view, game, calm);
      $('live').textContent = game.spot.name;
      break;
    case 'over':
      sfx.over();
      overIn = 0.4;
      break;
    default:
      sfx[e.type](e.force);
      if (e.type === 'rim') view.rimShake = 1;
  }
}

function render() {
  draw(ctx, view, game, { swipe, hint, calm, top });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode !== 'play') return;
  const was = game.phase;
  step(game, dt);
  if (was === 'fly' && game.phase === 'ready') swipe = { length: 0 };
  game.events.splice(0).forEach(react);
  if (charge) {
    charge += dt * 0.42;
    swipe = { length: charge };
    if (charge > wanted(game).length * 1.5) fire(charge, 0);
  }
  if (finger?.time && now - finger.time > HURRY * 1000) letGo();
  animate(view, game, dt, calm);
  render();
  if (overIn && (overIn -= dt) <= 0) finish();
}

// --- Input. A swipe can start anywhere; its length is the power and its slant is the aim. ------

function fire(length, angle) {
  finger = null;
  charge = 0;
  swipe = { length };
  if (!shoot(game, length, angle)) swipe = { length: 0 };
}

// How far the finger has gone up the screen, and how far right of the hoop it points.
function measure() {
  const dx = finger.nowX - finger.x;
  const dy = finger.y - finger.nowY;
  const hoop = hoopOnScreen(view);
  // Swiping towards the hoop you can see is a straight shot.
  const straight = Math.atan2(hoop.x - view.w / 2, view.h * 0.62 - hoop.y);
  return { length: Math.hypot(dx, dy) / view.h, angle: Math.atan2(dx, dy) - straight, up: dy > Math.abs(dx) * 0.5 };
}

function letGo() {
  const s = measure();
  if (s.up && s.length > 0.05) fire(s.length, s.angle);
  else drop();
}

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || finger || charge || game.phase !== 'ready') return;
  sound.wake();
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, nowX: e.clientX, nowY: e.clientY, time: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (finger?.id !== e.pointerId || mode !== 'play') return;
  finger.nowX = e.clientX;
  finger.nowY = e.clientY;
  const s = measure();
  // The clock starts once the finger is really moving.
  if (!finger.time && s.length > 0.02) finger.time = performance.now();
  swipe = { length: s.up ? s.length : 0 };
});
canvas.addEventListener('pointerup', (e) => {
  if (finger?.id !== e.pointerId) return;
  finger.nowX = e.clientX;
  finger.nowY = e.clientY;
  if (mode === 'play') letGo();
});
canvas.addEventListener('pointercancel', (e) => {
  if (finger?.id === e.pointerId) drop();
});

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p') {
    if (mode === 'paused') resume();
    else pause();
  } else if (e.key === ' ' && e.target === canvas) {
    e.preventDefault();
    if (mode === 'play' && game.phase === 'ready' && !e.repeat && !finger) charge = 0.001;
  }
});
addEventListener('keyup', (e) => {
  if (e.key === ' ' && charge) fire(charge, 0);
});

const SPEAKER = '<path d="M4 10v4h4l5 4V6L8 10z"/>';
function showMute() {
  for (const b of document.querySelectorAll('.mute')) {
    const off = save.muted();
    b.innerHTML = `<svg viewBox="0 0 24 24">${SPEAKER}<path d="${off ? 'M17 9l5 6M22 9l-5 6' : 'M17 9q2 3 0 6M20 7q4 5 0 10'}"/></svg>`;
    b.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
  }
}
for (const b of document.querySelectorAll('.mute')) {
  b.addEventListener('click', () => {
    save.setMuted(!save.muted());
    showMute();
  });
}
$('go').addEventListener('click', begin);
$('again').addEventListener('click', begin);
$('restart').addEventListener('click', begin);
$('resume').addEventListener('click', resume);
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  pause();
  sound.music(false);
});
addEventListener('resize', fit);

showMute();
reset(view, game);
fit();
document.fonts?.ready.then(fit);
requestAnimationFrame(frame);
