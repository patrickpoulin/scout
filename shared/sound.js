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
