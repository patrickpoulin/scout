import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { HOOP, MID, autoplay, createGame, flip, press, ready, release, step } from './sim.js';
import { animate, burst, createView, draw, mood, note, resize } from './render.js';
import { createDmd } from './dmd.js';
import * as sfx from './sfx.js';

const GAME = 'scout-jams';
const STEP = 1 / 120;
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const dmd = createDmd($('dmd'));
const view = createView();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CONFETTI = ['#ffd23f', '#ff8a3c', '#fff3d9', '#d8412f'];
const GOLD = ['#ffc928', '#8f4fd6', '#ffffff'];

let game = createGame();
let mode = 'start'; // start (demo), play, paused, buzzer, over
let last = 0;
let spare = 0;
let clock = 0;
let overAt = 0;
let beat = 0;
let beatAt = 0;

const RANKS = [
  [81, 'All-time legend'],
  [50, 'All-star tabby'],
  [24, 'Starting five'],
  [10, 'Sixth cat'],
  [0, 'Bench napper'],
];

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  resize(view, canvas.clientWidth, canvas.clientHeight, dpr);
  // Whole pixels per dot, so the display never shows uneven columns.
  const dot = Math.max(3, Math.round(($('dmd').clientWidth * dpr) / 128));
  $('dmd').width = 128 * dot;
  $('dmd').height = 32 * dot;
}

function show(name) {
  for (const id of ['start', 'paused', 'over']) $(id).hidden = id !== name;
  // Hidden without giving up its space, so the table never changes size.
  $('pause').style.visibility = name === null ? '' : 'hidden';
  $('dmd').style.visibility = name === 'start' ? 'hidden' : '';
}

function say(top, bottom, seconds, rank) {
  dmd.say(top, bottom, clock, seconds, rank);
  if (mode === 'play') $('live').textContent = `${top}. ${bottom || ''}`;
}

function begin() {
  sound.wake();
  game = createGame();
  fingers.clear();
  mode = 'play';
  spare = 0;
  dmd.clear();
  say('TIP OFF', '4 QUARTERS 4 BALLS', 1.8);
  show(null);
}

function pause() {
  if (mode !== 'play') return;
  mode = 'paused';
  // Let go of everything without launching a half-pulled ball.
  game.pulling = false;
  game.charge = 0;
  fingers.clear();
  for (const side of [-1, 1]) flip(game, side, false);
  show('paused');
}

function resume() {
  sound.wake();
  mode = 'play';
  show(null);
}

function gameOver() {
  mode = 'over';
  const record = save.finishRun(GAME, game.score, 0);
  $('final').textContent = game.score;
  $('rank').textContent = RANKS.find(([n]) => game.score >= n)[1];
  $('best').textContent = record ? 'New best!' : `Best ${save.best(GAME)}`;
  $('oOnes').textContent = game.ones;
  $('oTwos').textContent = game.twos;
  $('oThrees').textContent = game.threes;
  $('oMambas').textContent = game.mambas;
  show('over');
  // Wait a moment so a panicked flip doesn't skip the score.
  $('again').disabled = true;
  setTimeout(() => {
    $('again').disabled = false;
    $('again').focus({ preventScroll: true });
  }, 600);
}

function react(e) {
  const loud = mode === 'play'; // the demo plays in silence
  const play = (name, ...args) => loud && sfx[name](...args);
  const bits = (n) => burst(view, HOOP.x, HOOP.y + 20, calm ? 0 : n, game.mamba > 0 ? GOLD : CONFETTI);
  switch (e.type) {
    case 'flip': play('flip'); break;
    case 'wall': play('wall', e.force); break;
    case 'rim': play('rim'); break;
    case 'launch': play('launch', e.power); break;
    case 'shoot': play('shoot'); break;
    case 'sling':
      view.slings[e.side] = 1;
      play('sling');
      break;
    case 'pop':
      view.pops[e.index] = 1;
      play('pop', e.index);
      break;
    case 'target':
      play('target', e.index);
      note(view, e.x, e.y - 14, 'FOUL'[e.index], '#fff', 26);
      break;
    case 'pocket':
      play('target', 3);
      say('FROM THE', 'CORNER', 1.2, 2);
      break;
    case 'foul':
      play('whistle');
      say('FOUL!', '2 FREE THROWS', 1.6, 2);
      break;
    case 'miss':
      play('rim');
      mood(view, 'blink', 0.5);
      say('CLANG', 'NO GOOD', 0.9, 2);
      break;
    case 'score': {
      const [name, text] = { one: ['one', 'GOOD!'], two: ['two', 'SWISH!'], three: ['three', 'FOR THREE!'] }[e.kind];
      view.net = 1;
      play('swish');
      play(name);
      mood(view, 'joy', 1);
      bits(e.kind === 'three' ? 26 : 12);
      note(view, HOOP.x, HOOP.y + 62, `+${e.points}`, '#ffd23f', e.kind === 'three' ? 46 : 38);
      say(text, `${e.points} POINT${e.points === 1 ? '' : 'S'}`, 1.1, 2);
      break;
    }
    case 'letter':
      play('letter', e.index);
      break;
    case 'bonus':
      play('bonus');
      note(view, MID, 330, `+${e.points}`, '#ffc928', 54);
      say('MAMBA BONUS', `3 BUCKETS +${e.points}`, 1.5, 3);
      break;
    case 'mamba':
      play('mamba');
      if (loud) sound.yowl(1);
      mood(view, 'yell', 1.1);
      view.shake = 1;
      beat = 0;
      beatAt = clock + 0.9;
      say('MAMBA MODE', 'DOUBLE POINTS 24 SEC', 2.4, 4);
      if (loud && !calm) navigator.vibrate?.([60, 40, 60]);
      break;
    case 'mambaOver':
      play('buzzer');
      say('BUZZER', 'MAMBA MODE OVER', 1.4, 3);
      break;
    case 'saved':
      play('saved');
      say('SAVED!', 'SAME QUARTER', 1.5, 2);
      break;
    case 'lost':
      play('lost');
      mood(view, 'yell', 1);
      say(`QUARTER ${game.quarter}`, 'NEW BALL', 1.6, 2);
      break;
    case 'done':
      if (mode === 'play') {
        play('buzzer');
        sound.yowl(1.2);
        mood(view, 'yell', 3);
        say('FINAL', `${game.score} POINTS`, 3, 5);
        mode = 'buzzer';
        overAt = clock + 1.6;
      } else game = createGame();
      break;
  }
}

function hint() {
  if (mode === 'start') return 'DEMO';
  if (game.phase === 'foul' && game.shot.stage === 'aim') return 'TAP ON GOLD';
  if (ready(game)) return game.pulling ? 'LET GO!' : 'HOLD+LAUNCH';
  return '';
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (mode === 'paused' || mode === 'over') return;
  clock += dt;
  spare += dt;
  while (spare >= STEP) {
    spare -= STEP;
    if (mode === 'start') autoplay(game, STEP);
    step(game, STEP);
    const events = game.events.splice(0);
    for (const e of events) react(e);
  }
  if (mode === 'play' && game.mamba > 0 && clock > beatAt) {
    sfx.bass(beat++);
    beatAt = Math.max(beatAt + 0.17, clock - 0.1);
  }
  animate(view, game, dt);
  draw(ctx, view, game, clock, calm);
  dmd.draw(game, clock, { hint: hint(), calm });
  if (mode === 'buzzer' && clock > overAt) gameOver();
}

// --- Input -------------------------------------------------------------------

// Every finger or key holds one side, so both paws can be up at once.
const fingers = new Map();

function down(id, side) {
  if (mode !== 'play') return;
  press(game);
  if (game.pulling) side = 0;
  fingers.set(id, side);
  if (side) flip(game, side, true);
}

function up(id) {
  if (!fingers.has(id)) return;
  const side = fingers.get(id);
  fingers.delete(id);
  if (side === 0) {
    if (![...fingers.values()].includes(0)) release(game);
  } else if (![...fingers.values()].includes(side)) flip(game, side, false);
}

addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, a, .screen')) return;
  e.preventDefault();
  sound.wake();
  const box = canvas.getBoundingClientRect();
  down(e.pointerId, e.clientX < box.left + view.ox + MID * view.scale ? -1 : 1);
});
addEventListener('pointerup', (e) => up(e.pointerId));
addEventListener('pointercancel', (e) => up(e.pointerId));
// iOS ignores touch-action for the long-press magnifier and double-tap zoom.
$('cabinet').addEventListener('touchstart', (e) => {
  if (!e.target.closest('button')) e.preventDefault();
}, { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());

const KEYS = { ArrowLeft: -1, KeyZ: -1, KeyA: -1, ArrowRight: 1, Slash: 1, KeyD: 1 };
const ACTION = ['Space', 'ArrowDown', 'Enter'];
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') resume();
    else pause();
  } else if (mode === 'play' && (e.code in KEYS || ACTION.includes(e.code))) {
    if (e.target.closest?.('button')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code in KEYS) {
      fingers.set(e.code, KEYS[e.code]);
      flip(game, KEYS[e.code], true);
    } else down(e.code, 0);
  }
});
addEventListener('keyup', (e) => up(e.code));

function drawMute() {
  const off = save.muted();
  for (const b of document.querySelectorAll('.mute')) {
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="${off ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M16 9a4.500 4.500 0 0 1 0 6M18.700 6.500a8 8 0 0 1 0 11'}"/></svg>`;
    b.setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
  }
}

// Buttons give focus back so the space bar keeps playing instead of clicking them.
const click = (el, fn) => el.addEventListener('click', () => {
  el.blur();
  fn();
});
click($('play'), begin);
click($('again'), begin);
click($('pause'), pause);
click($('resume'), resume);
for (const b of document.querySelectorAll('.mute')) {
  click(b, () => {
    save.setMuted(!save.muted());
    sound.wake();
    drawMute();
  });
}
document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('blur', pause);
addEventListener('resize', fit);

drawMute();
show('start');
fit();
// The court has lettering painted on it, so repaint once the font arrives.
document.fonts.load("20px 'Bowlby One'").then(fit, () => {});
requestAnimationFrame(frame);

// A handle for automated play-tests.
if (new URLSearchParams(location.search).has('test')) {
  window.scoutJams = { get game() { return game; }, get mode() { return mode; }, view, fit };
}
