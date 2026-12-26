import * as save from '../../shared/save.js';
import * as sound from '../../shared/sound.js';
import { MID, W } from './table.js';
import {
  HOOPS, JOBS, SNACKS, TUNE, autoplay, createGame, flip, jobsDone, paintReady, popsNeeded, resizeTable, shoot, step, worth,
} from './sim.js';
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

let tableH = 680;
let game;
let mode = 'start'; // start (demo), play, paused, buzzer, over
let last = 0;
let spare = 0;
let clock = 0;
let overAt = 0;
let beat = 0;
let beatAt = 0;
const fingers = new Map(); // every finger or key holds one side, so both paws can be up at once

const RANKS = [
  [200, 'All-time legend'],
  [120, 'All-star tabby'],
  [60, 'Starting five'],
  [25, 'Sixth cat'],
  [0, 'Bench napper'],
];

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  // The table grows to the shape of the screen, so there are no empty bands around it.
  tableH = (h / w) * W;
  if (game) resizeTable(game, tableH);
  else game = createGame(undefined, tableH);
  resize(view, w, h, dpr, game.table.H);
  // Whole pixels per dot, so the display never shows uneven columns.
  const dot = Math.max(2, Math.round(($('dmd').clientWidth * dpr) / 160));
  $('dmd').width = 160 * dot;
  $('dmd').height = 16 * dot;
}

function show(name) {
  for (const id of ['start', 'paused', 'over']) $(id).hidden = id !== name;
  // Hidden without giving up its space, so the table never changes size.
  $('pause').style.visibility = name === null ? '' : 'hidden';
}

function say(top, bottom, seconds, rank) {
  dmd.say(top, bottom, clock, seconds, rank);
  if (mode === 'play') $('live').textContent = `${top}. ${bottom || ''}`;
}

function begin() {
  sound.wake();
  game = createGame(undefined, tableH);
  fingers.clear();
  mode = 'play';
  spare = 0;
  dmd.clear();
  show(null);
}

function letGo() {
  fingers.clear();
  for (const side of [-1, 1]) flip(game, side, false);
}

function jobList() {
  const done = jobsDone(game);
  $('jobs').replaceChildren(...JOBS.map((job, i) => {
    const li = document.createElement('li');
    const letter = document.createElement('b');
    letter.textContent = 'MAMBA'[i];
    li.append(letter, `${job.name.toLowerCase()}: ${done[i] ? 'done' : job.help}`);
    li.className = done[i] ? 'done' : '';
    return li;
  }));
}

function pause() {
  if (mode !== 'play') return;
  mode = 'paused';
  letGo();
  jobList();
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
  $('oOnes').textContent = game.made[0];
  $('oTwos').textContent = game.made[1];
  $('oThrees').textContent = game.made[2];
  $('oRings').textContent = game.rings;
  show('over');
  // Wait a moment so a panicked flip doesn't skip the score.
  $('again').disabled = true;
  setTimeout(() => {
    $('again').disabled = false;
    $('again').focus({ preventScroll: true });
  }, 600);
}

const MODE_HELP = {
  [HOOPS[0]]: 'CENTER RAMP = 3',
  [HOOPS[1]]: 'LEFT RAMP = 3',
  [HOOPS[2]]: 'FOLLOW THE 3',
  [HOOPS[3]]: 'FOLLOW THE 3',
  [SNACKS[0]]: 'TAP ON GOLD',
  [SNACKS[1]]: 'EVERY SHOT = 3',
  [SNACKS[2]]: 'TAP LEFT OR RIGHT',
  [SNACKS[3]]: 'SIDE RAMPS = 3',
};
const MULTI = { shoot: 'SHOOT AROUND', world: 'AROUND THE WORLD', hoops: 'MULTIBALL HOOPS' };

function react(e) {
  const loud = mode === 'play'; // the demo plays in silence
  const play = (name, ...args) => loud && sfx[name](...args);
  const shout = (text, size = 30) => note(view, MID, game.table.front + 90, text, '#fff', size);
  switch (e.type) {
    case 'flip': play('flip'); break;
    case 'wall': play('wall', e.force); break;
    case 'launch': play('launch', 0.7); break;
    case 'shoot': play('shoot'); break;
    case 'shot': play('shoot'); break;
    case 'pass': play('pass'); break;
    case 'rival': play('rival'); break;
    case 'sling':
      view.slings[e.side] = 1;
      play('sling');
      break;
    case 'pop':
      view.pops[e.index] = 1;
      play('pop', e.index);
      break;
    case 'target':
      play('target', e.n);
      break;
    case 'threes':
      play('mode');
      say('THREES ARE LIT', 'LEFT + CENTER RAMPS', 1.6, 2);
      break;
    case 'inboundLit':
      play('bonus');
      say('INBOUNDS PASS', 'LEFT OUTLANE IS SAFE', 1.5, 2);
      break;
    case 'inbound':
      play('saved');
      say('INBOUNDS PASS!', '', 1.2, 2);
      break;
    case 'paintLit':
      play('letter', 0);
      say('PAINT IS LIT', e.side ? 'SHOOT THE RIGHT LANE' : 'SHOOT THE LEFT ORBIT', 1.3, 1);
      break;
    case 'paint':
      play('mode');
      say('IN THE PAINT', 'PASS THEN SHOOT', 1.6, 3);
      break;
    case 'paintOver':
      play('block');
      mood(view, 'yell', 0.8);
      shout(`${e.why}!`);
      break;
    case 'letter':
      play('letter', e.k);
      break;
    case 'miss':
      play('rim');
      mood(view, 'blink', 0.5);
      break;
    case 'score': {
      const big = e.points > 3;
      view.net = 1;
      play('swish');
      play(e.base === 1 ? 'one' : e.base === 2 ? 'two' : 'three');
      mood(view, 'joy', 1);
      burst(view, e.x, e.y + 16, calm ? 0 : 8 + e.points * 4, game.mamba ? GOLD : CONFETTI);
      note(view, e.x, e.y + 46, `+${e.points}`, '#ffd23f', big ? 50 : 40);
      say(e.label, `+${e.points}`, 1.1, 2);
      break;
    }
    case 'snackIn':
      play('target', 3);
      break;
    case 'mode':
      play('mode');
      shout(e.name, 27);
      say(e.name, MODE_HELP[e.name], 2, 3);
      break;
    case 'modeOver':
      play('rival');
      break;
    case 'multi':
      play('multi');
      view.shake = 0.7;
      shout('MULTIBALL!', 36);
      say(MULTI[e.name], `${e.balls} BALLS`, 1.8, 4);
      break;
    case 'extra':
      play('bonus');
      shout('EXTRA BALL!', 32);
      say('EXTRA BALL', e.why, 1.8, 4);
      break;
    case 'lastChance':
      play('multi');
      shout('CLUTCH SHOT!', 32);
      say('CLUTCH SHOT', 'CENTER RAMP OR BUST', 2, 4);
      break;
    case 'clutch':
      play('bonus');
      break;
    case 'mamba':
      play('mamba');
      if (loud) sound.yowl(1);
      mood(view, 'yell', 1.1);
      view.shake = 1;
      beat = 0;
      beatAt = clock + 0.9;
      shout('MAMBA MODE!', 36);
      say('MAMBA MODE', `OUTSCORE THEM IN ${TUNE.mambaTime}`, 2.4, 5);
      if (loud && !calm) navigator.vibrate?.([60, 40, 60]);
      break;
    case 'mambaOver':
      play('buzzer');
      shout(e.won ? `RING! +${TUNE.ring}` : 'SO CLOSE!', 38);
      say(e.won ? 'CHAMPION! YOU WIN A RING' : 'BUZZER', `SCOUT ${e.us} - THEM ${e.them}`, 2.6, 5);
      break;
    case 'saved':
      play('saved');
      say('BALL SAVED', '', 1.2, 2);
      break;
    case 'again':
      play('bonus');
      say('EXTRA BALL', 'SAME QUARTER', 1.6, 3);
      break;
    case 'lost':
      play('lost');
      mood(view, 'yell', 1);
      say(`QUARTER ${game.quarter}`, `SCORE ${game.score}`, 1.6, 3);
      break;
    case 'done':
      if (mode === 'play') {
        play('buzzer');
        sound.yowl(1.2);
        mood(view, 'yell', 3);
        say(`FINAL ${game.score}`, '', 3, 6);
        mode = 'buzzer';
        overAt = clock + 1.6;
      } else game = createGame(undefined, tableH);
      break;
  }
}

// What the scoreboard shows between messages: the current situation, then the best thing to aim for.
function status(g) {
  const secs = (t) => Math.ceil(t);
  if (mode === 'start') return ['DEMO', 'SCOUT JAMS'];
  if (g.phase === 'serve') return [`QUARTER ${g.quarter}`, 'TAP TO TIP OFF'];
  if (g.mamba) return [`${g.mamba.us} - ${g.mamba.them} THEM`, `MAMBA ${secs(g.mamba.t)}`];
  if (g.lastChance) return ['CLUTCH SHOT', `CENTER RAMP ${secs(g.lastChance.t)}`];
  if (g.paint) return ['IN THE PAINT', `${secs(Math.max(0, g.paint.left))}`];
  if (g.mini) return [g.mini.kind === 'pizza' ? 'PIZZA' : 'TRIVIA', `${secs(Math.max(0, g.mini.left))}`];
  if (g.mode) {
    const name = { hoops: HOOPS[g.mode.round], hotdog: 'HOT DOG', soda: 'CATNIP SODA' }[g.mode.kind];
    const goal = { hotdog: 'ANY SHOT', soda: 'SIDE RAMPS' }[g.mode.kind] || (g.mode.lit === 1 ? 'LEFT RAMP' : 'CENTER RAMP');
    return [name, `${goal} ${secs(Math.max(0, g.mode.t))}`];
  }
  if (g.multi) return [MULTI[g.multi] || 'MULTIBALL', 'HIT THE LIT SHOTS'];
  const q = `QUARTER ${g.quarter}`;
  if (paintReady(g, 0)) return [q, 'PAINT: LEFT ORBIT'];
  if (paintReady(g, 4)) return [q, 'PAINT: RIGHT LANE'];
  const left = worth(g, 1);
  const center = worth(g, 2);
  if (left.points > 1 && center.points <= 1) return [q, `${left.label}: LEFT`];
  if (center.points > 1 && center.points < 3) return [q, `${center.label}: CENTER`];
  if (g.threes > 0) return [q, `RAMPS = 3   ${secs(g.threes)}`];
  return [q, `POWER HOOPS IN ${popsNeeded(g)}`];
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
    for (const e of game.events.splice(0)) react(e);
  }
  if (mode === 'play' && game.mamba && clock > beatAt) {
    sfx.bass(beat++);
    beatAt = Math.max(beatAt + 0.17, clock - 0.1);
  }
  animate(view, dt);
  draw(ctx, view, game, clock, calm);
  dmd.draw(game.score, status(game), clock, { theme: game.mamba ? 'mamba' : 'court', flash: game.phase === 'serve', calm });
  if (mode === 'buzzer' && clock > overAt) gameOver();
}

// --- Input -------------------------------------------------------------------

// side: -1 left, 1 right, 0 the Shoot button
function down(id, side) {
  if (mode !== 'play') return;
  if (game.phase === 'serve' || side === 0) {
    shoot(game);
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
  const x = (e.clientX - canvas.getBoundingClientRect().left - view.ox) / view.scale;
  // In the paint the middle of the screen is the Shoot button.
  down(e.pointerId, game.paint && Math.abs(x - MID) < 78 ? 0 : x < MID ? -1 : 1);
});
addEventListener('pointerup', (e) => up(e.pointerId));
addEventListener('pointercancel', (e) => up(e.pointerId));
// iOS ignores touch-action for the long-press magnifier and double-tap zoom.
$('cabinet').addEventListener('touchstart', (e) => {
  if (!e.target.closest('button')) e.preventDefault();
}, { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());

const KEYS = { ArrowLeft: -1, KeyZ: -1, KeyA: -1, ArrowRight: 1, Slash: 1, KeyD: 1, Space: 0, ArrowUp: 0, Enter: 0 };
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') resume();
    else pause();
  } else if (mode === 'play' && e.code in KEYS && !e.target.closest?.('button')) {
    e.preventDefault();
    if (!e.repeat) down(e.code, KEYS[e.code]);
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
  window.scoutJams = { get game() { return game; }, get mode() { return mode; }, view };
}
