import { drawHead } from '../../shared/scout.js';
import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { createRun, press, release, step } from './sim.js';
import { animate, burst, createView, draw, follow, resize, tumble } from './render.js';

const GAME = 'scout-shreds';
const STEP = 1 / 120;
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let run = createRun();
let view = createView();
let mode = 'start'; // start, play, crash, over, paused
let dpr = 1;
let last = 0;
let spare = 0;
let clock = 0;
let crashAt = 0;
let toastTimer = 0;
let streak = 0;
let hints = [];

const WHY = {
  rock: 'Rock 1, Scout 0.',
  log: 'That log came out of nowhere.',
  snowman: 'The snowman started it.',
  gap: 'It was a long way down.',
  cliff: 'So close to the other side.',
  flip: 'Cats land on their feet. Usually.',
};

function fit() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  resize(view, innerWidth, innerHeight);
  follow(view, run, 0, true);
}

function toast(text, seconds = 1) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), seconds * 1000);
}

function show(name) {
  for (const id of ['start', 'paused', 'over']) $(id).hidden = id !== name;
  $('hud').hidden = name !== null;
}

function begin() {
  sound.wake();
  run = createRun();
  view = createView();
  fit();
  mode = 'play';
  streak = 0;
  // The course always opens with a rock to leap, then a ramp to flip from.
  const first = run.things[0].x;
  hints = [
    { x: first - 420, text: 'Tap to leap!' },
    { x: run.kickers[0].x0 - 60, text: 'Hold in the air to flip!' },
  ];
  $('toast').classList.remove('on');
  show(null);
}

function pause() {
  if (mode !== 'play') return;
  mode = 'paused';
  release(run);
  show('paused');
}

function gameOver() {
  mode = 'over';
  const record = save.finishRun(GAME, run.score, run.treats);
  $('why').textContent = WHY[run.dead];
  $('final').textContent = run.score;
  $('best').textContent = record ? 'New best!' : `Best ${save.best(GAME)}`;
  $('oMetres').textContent = run.metres;
  $('oTreats').textContent = run.treats;
  $('oFlips').textContent = run.flips;
  $('toast').classList.remove('on');
  show('over');
  const c = $('yell');
  c.width = c.clientWidth * dpr;
  c.height = c.clientHeight * dpr;
  const g = c.getContext('2d');
  const s = Math.min(c.height / 102, c.width / 98);
  g.fillStyle = '#7fd3dd';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, c.width / 2, c.height * 0.53);
  drawHead(g, { mood: 'yell' });
  // Wait a moment so a panicked tap doesn't skip the score.
  $('again').disabled = true;
  setTimeout(() => {
    $('again').disabled = false;
    $('again').focus({ preventScroll: true });
  }, 350);
}

function react(e) {
  const y = run.y;
  switch (e.type) {
    case 'leap':
      sound.leap();
      burst(view, run.x, y, 6, '#fff', 110);
      break;
    case 'land':
      view.landed = run.t;
      sound.land();
      if (e.on === 'snow') burst(view, run.x, y, 10, '#fff');
      break;
    case 'treat':
      sound.treat(streak++);
      burst(view, e.x, e.y, 5, '#ffd23f', 90);
      break;
    case 'trick':
      sound.trick();
      toast(`${e.name} +${e.points}`);
      break;
    case 'combo':
      toast(`${e.chain} trick combo +${e.bonus}`, 1.3);
      break;
    case 'zoom':
      sound.zoom();
      toast('Zoomies!', 1.4);
      burst(view, e.x, e.y, 16, '#b566f2');
      break;
    case 'smash':
      sound.bonk();
      burst(view, e.x, e.y - 20, 18, e.kind === 'snowman' ? '#fff' : '#8a5230', 240);
      view.shake = 0.5;
      break;
    case 'bonk':
      sound.bonk();
      break;
    case 'crash':
      mode = 'crash';
      crashAt = clock;
      view.shake = 1;
      tumble(view, run);
      sound.yowl(1.1);
      if (!calm) navigator.vibrate?.(80);
      break;
  }
}

function update(dt) {
  if (mode === 'play') {
    step(run, dt);
    for (const e of run.events) react(e);
    run.events.length = 0;
    if (run.ground === 'snow' && streak && !run.pickups.some((p) => !p.taken && p.x > run.x && p.x < run.x + 260)) streak = 0;
    if (hints.length && run.x > hints[0].x) toast(hints.shift().text, 1.8);
  } else if (mode === 'start') {
    // Attract mode: Scout glides down an empty slope behind the title.
    run.things = [];
    run.gaps = [];
    run.kickers = [];
    run.rails = [];
    run.pickups = [];
    step(run, dt);
    run.events.length = 0;
  }
  animate(view, run, dt);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode === 'paused' || mode === 'over') return;
  clock += dt;
  spare += dt;
  while (spare >= STEP) {
    update(STEP);
    spare -= STEP;
  }
  if (!run.dead) {
    follow(view, run, dt, false);
    if (run.ground === 'snow' && Math.random() < dt * 40) burst(view, run.x - 34, run.y - 10, 1, '#fff', 90);
    if (run.zoom && Math.random() < dt * 40) burst(view, run.x - 30, run.y - 40, 1, '#b566f2', 60);
  } else view.shake = Math.max(0, view.shake - dt * 2.4);
  draw(ctx, view, run, dpr, clock, calm);
  if (mode === 'play') {
    $('score').textContent = run.score;
    $('treats').textContent = run.treats;
  }
  if (mode === 'crash' && clock - crashAt > 1.15) gameOver();
}

// --- Input -----------------------------------------------------------------

function down() {
  if (mode !== 'play') return;
  press(run);
}
const up = () => release(run);

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.wake();
  down();
});
addEventListener('pointerup', up);
addEventListener('pointercancel', up);
// iOS ignores touch-action for the long-press magnifier.
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());

const LEAP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') resumeRun();
    else pause();
  } else if (LEAP_KEYS.includes(e.code) && mode === 'play') {
    e.preventDefault();
    if (!e.repeat) down();
  }
});
addEventListener('keyup', (e) => {
  if (LEAP_KEYS.includes(e.code)) {
    if (mode === 'play' || mode === 'crash') e.preventDefault();
    up();
  }
});

function resumeRun() {
  sound.wake();
  mode = 'play';
  show(null);
}

function drawMute() {
  const off = save.muted();
  $('mute').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${off ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M16 9a4.500 4.500 0 0 1 0 6M18.700 6.500a8 8 0 0 1 0 11'}"/></svg>`;
  $('mute').setAttribute('aria-pressed', String(off));
  $('mute').setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
}

// Buttons give focus back so the space bar keeps leaping instead of clicking them.
const click = (id, fn) => $(id).addEventListener('click', () => {
  $(id).blur();
  fn();
});
click('play', begin);
click('again', begin);
click('pause', pause);
click('resume', resumeRun);
click('mute', () => {
  save.setMuted(!save.muted());
  sound.wake();
  drawMute();
});
document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('blur', pause);
addEventListener('resize', fit);

drawMute();
fit();
requestAnimationFrame(frame);

// A handle for automated play-tests.
if (new URLSearchParams(location.search).has('test')) {
  window.scoutShreds = { get run() { return run; }, get mode() { return mode; } };
}
