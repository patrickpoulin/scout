// Every sound is synthesised, so there are no audio files to load.
import { muted } from './save.js';

let ctx = null;

// Phones only allow sound after a touch, so call this from a tap.
export function wake() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  ctx ||= new Audio();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

function ready() {
  return ctx && ctx.state === 'running' && !muted();
}

export function tone(from, to, time, { type = 'triangle', gain = 0.16, delay = 0 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + time);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + time);
}

// A burst of filtered hiss, sliding between two pitches.
export function noise(time, from, to, gain = 0.2) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * time), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + time);
  source.connect(filter).connect(g).connect(ctx.destination);
  source.start(t);
}

export const leap = () => tone(260, 620, 0.18);
export const land = () => tone(150, 70, 0.12, { type: 'sine', gain: 0.2 });
export const bonk = () => tone(220, 60, 0.2, { type: 'square', gain: 0.1 });

export function treat(streak = 0) {
  const f = 660 * 2 ** (Math.min(streak, 12) / 12);
  tone(f, f, 0.08, { gain: 0.1 });
  tone(f * 1.5, f * 1.5, 0.14, { gain: 0.1, delay: 0.06 });
}

export function trick() {
  [523, 659, 784].forEach((f, i) => tone(f, f, 0.14, { gain: 0.12, delay: i * 0.06 }));
}

export function zoom() {
  [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.02, 0.16, { gain: 0.12, delay: i * 0.05 }));
}

// Scout's yell: a buzzy voice sliding through two moving mouth resonances.
export function yowl(length = 1) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const voice = ctx.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(430, t);
  voice.frequency.linearRampToValueAtTime(760, t + length * 0.25);
  voice.frequency.linearRampToValueAtTime(700, t + length * 0.6);
  voice.frequency.exponentialRampToValueAtTime(330, t + length);
  const wobble = ctx.createOscillator();
  const depth = ctx.createGain();
  wobble.frequency.value = 9;
  depth.gain.value = 16;
  wobble.connect(depth).connect(voice.frequency);
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.001, t);
  out.gain.exponentialRampToValueAtTime(0.5, t + 0.07);
  out.gain.setValueAtTime(0.5, t + length * 0.6);
  out.gain.exponentialRampToValueAtTime(0.001, t + length);
  for (const [a, b, c, q] of [[500, 1100, 480, 5], [1900, 1500, 900, 7]]) {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(a, t);
    f.frequency.linearRampToValueAtTime(b, t + length * 0.35);
    f.frequency.linearRampToValueAtTime(c, t + length);
    voice.connect(f).connect(out);
  }
  out.connect(ctx.destination);
  for (const o of [voice, wobble]) {
    o.start(t);
    o.stop(t + length + 0.05);
  }
}

// --- Calm background music and wind, made up as it plays ----------------------

let band = null;

function makeBand() {
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);
  // A soft echo for the plucked notes.
  const echo = ctx.createDelay(1);
  const back = ctx.createGain();
  echo.delayTime.value = 0.42;
  back.gain.value = 0.38;
  echo.connect(back).connect(echo);
  echo.connect(out);

  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const wind = ctx.createBufferSource();
  wind.buffer = hiss;
  wind.loop = true;
  const tone = ctx.createBiquadFilter();
  tone.type = 'bandpass';
  tone.Q.value = 0.6;
  tone.frequency.value = 400;
  const windGain = ctx.createGain();
  windGain.gain.value = 0;
  wind.connect(tone).connect(windGain).connect(out);
  wind.start();
  return { out, echo, tone, windGain, next: 0, beat: 0, timer: 0 };
}

const CHORDS = [[146.8, 220, 370], [123.5, 185, 293.7], [98, 196, 293.7], [110, 220, 329.6]];
const NOTES = [293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740];
const BEAT = 0.42;

function voice(freq, at, length, gain, type, attack, target) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g);
  for (const t of target) g.connect(t);
  o.start(at);
  o.stop(at + length + 0.05);
}

function playAhead() {
  if (!ctx || ctx.state !== 'running') return;
  if (band.next < ctx.currentTime) band.next = ctx.currentTime + 0.05;
  while (band.next < ctx.currentTime + 0.6) {
    const bar = Math.floor(band.beat / 8);
    if (band.beat % 8 === 0) {
      for (const f of CHORDS[bar % 4]) voice(f, band.next, BEAT * 9, 0.05, 'triangle', 1, [band.out]);
    }
    if (Math.random() < (band.beat % 2 ? 0.28 : 0.55)) {
      const n = NOTES[Math.floor(Math.random() * NOTES.length)];
      voice(n, band.next, 1.1, 0.055, 'sine', 0.012, [band.out, band.echo]);
    }
    band.next += BEAT;
    band.beat++;
  }
}

export function music(on) {
  if (!ctx) return;
  band ||= makeBand();
  clearInterval(band.timer);
  band.timer = on ? setInterval(playAhead, 200) : 0;
  const level = on && !muted() ? 0.75 : 0;
  band.out.gain.setTargetAtTime(level, ctx.currentTime, on ? 0.5 : 0.15);
}

// speed is 0..1. On snow the hiss is brighter, like an edge carving.
export function ride(speed, onSnow) {
  if (!band || !ctx) return;
  const t = ctx.currentTime;
  band.windGain.gain.setTargetAtTime(0.03 + speed * 0.09, t, 0.15);
  band.tone.frequency.setTargetAtTime((onSnow ? 900 : 320) + speed * 900, t, 0.1);
}
