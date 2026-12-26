import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { animate, burst, createView, draw, face, land, nextUp, reset, resize, say, VENOM } from './render.js';
import { drawPoster } from './poster.js';
import * as sfx from './sfx.js';
import { TUNE, aim, createGame, release, step } from './sim.js';

const GAME = 'meow-amba';
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view = createView();

let game = createGame();
let mode = 'start'; // start, play, paused, over
let last = 0;
let overIn = 0;
let finger = null; // { id, x, y } where the pull began
let keys = null; // { angle, power } when aiming with a keyboard
let hint = !save.best(GAME);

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
  if (mode === 'start') logo();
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

function begin() {
  sound.wake();
  game = createGame();
  reset(view, game);
  finger = null;
  keys = null;
  overIn = 0;
  show(null);
  canvas.focus({ preventScroll: true });
}

function pause() {
  if (mode !== 'play' || game.phase === 'over') return;
  finger = null;
  keys = null;
  aim(game, null);
  show('paused');
}

function resume() {
  sound.wake();
  show(null);
  canvas.focus({ preventScroll: true });
}

function verdict(n) {
  if (n >= 60) return 'Greatest of all tails';
  if (n >= 30) return 'Pure instinct';
  if (n >= 12) return 'Nice climb';
  return 'So close';
}

function finish() {
  const n = game.score;
  const record = save.finishRun(GAME, n, 0);
  $('verdict').textContent = record ? 'New best!' : verdict(n);
  $('total').textContent = n;
  $('best').textContent = record ? verdict(n) : `Best ${save.best(GAME)}`;
  hint = !save.best(GAME);
  show('over');
  $('again').focus({ preventScroll: true });
}

function react(e) {
  const { ball, from } = game;
  switch (e.type) {
    case 'launch':
      sfx.launch(e.force);
      hint = false;
      land(view, -0.8);
      break;
    case 'score': {
      sfx.score(e.clean, e.streak);
      land(view);
      nextUp(view, e.old);
      face(view, 'joy', 0.7);
      const kind = e.clean ? (e.bank ? 'Bank swish' : 'Swish') : e.bank ? 'Bank' : '';
      say(view, `${kind} +${e.points}`.trim(), from.x, from.y - 62, e.clean ? VENOM : '#fff');
      if (e.clean) burst(view, from.x, from.y, VENOM, calm ? 0 : 12);
      if (!calm) navigator.vibrate?.(e.clean ? 18 : 8);
      $('live').textContent = `${game.score}`;
      break;
    }
    case 'mamba':
      sfx.mamba();
      view.words = [];
      say(view, 'Mamba Mode!', from.x, from.y - 72, VENOM);
      $('live').textContent = 'Mamba Mode';
      if (!calm) view.shake = 1;
      break;
    case 'saved':
      sfx.saved();
      reset(view, game);
      land(view);
      say(view, 'Landed on all fours!', from.x, from.y - 66);
      $('live').textContent = 'Saved by Mamba Mode. Try the shot again';
      break;
    case 'back':
      sfx.back();
      land(view);
      break;
    case 'over':
      sfx.over();
      overIn = 0.55;
      break;
    default:
      sfx[e.type](e.force);
      if (e.type === 'rim' && !calm) burst(view, ball.x, ball.y, '#fff', 3);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode !== 'play') return;
  step(game, dt);
  game.events.splice(0).forEach(react);
  animate(view, game, dt, calm);
  draw(ctx, view, game, { hint, calm });
  if (overIn && (overIn -= dt) <= 0) finish();
}

// --- Input. A pull can start anywhere, so a thumb never covers the hoop. ------

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || finger) return;
  sound.wake();
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  keys = null;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (finger?.id !== e.pointerId || mode !== 'play') return;
  aim(game, { x: (e.clientX - finger.x) / view.scale, y: (e.clientY - finger.y) / view.scale });
});
canvas.addEventListener('pointerup', (e) => {
  if (finger?.id !== e.pointerId) return;
  finger = null;
  if (mode === 'play') release(game);
});
canvas.addEventListener('pointercancel', (e) => {
  if (finger?.id !== e.pointerId) return;
  finger = null;
  aim(game, null);
});

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p') {
    if (mode === 'paused') resume();
    else pause();
    return;
  }
  if (mode !== 'play' || game.phase !== 'sit' || finger) return;
  const turn = { ArrowLeft: -0.04, ArrowRight: 0.04 }[e.key];
  const push = { ArrowUp: 4, ArrowDown: -4 }[e.key];
  if (turn || push) {
    e.preventDefault();
    keys ||= { angle: game.to.x > game.from.x ? 0.4 : -0.4, power: 90 };
    keys.angle = Math.max(-1.4, Math.min(1.4, keys.angle + (turn || 0)));
    keys.power = Math.max(TUNE.minPull, Math.min(TUNE.maxPull, keys.power + (push || 0)));
    aim(game, { x: -Math.sin(keys.angle) * keys.power, y: Math.cos(keys.angle) * keys.power });
  } else if (e.key === ' ' && keys && e.target === canvas) {
    e.preventDefault();
    keys = null;
    release(game);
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
