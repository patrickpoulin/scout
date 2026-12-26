// Soft, musical sounds for Splat Cat, built on the shared synth.
import { noise, tone, yowl } from '../../shared/sound.js';

// Bursting pads climbs a five-note scale, so a good shot plays a little tune.
const SCALE = [293.7, 329.6, 370, 440, 493.9];
const note = (n) => SCALE[n % 5] * 2 ** Math.min(2, Math.floor(n / 5));

export function burst(n) {
  const f = note(n);
  tone(f, f, 0.9, { type: 'sine', gain: 0.16 });
  tone(f * 2, f * 2, 0.5, { type: 'triangle', gain: 0.05 });
  noise(0.16, 1500, 320, 0.22);
}
export const flip = () => tone(150, 80, 0.05, { type: 'sine', gain: 0.16 });
export const wall = (force) => tone(170, 110, 0.07, { type: 'sine', gain: Math.min(0.12, force / 5000) });
export const bump = (i) => tone([440, 587, 660][i % 3], 300, 0.16, { gain: 0.1 });
export const launch = () => tone(220, 620, 0.25, { type: 'sine', gain: 0.1 });
export const hole = () => tone(700, 180, 0.3, { type: 'sine', gain: 0.13 });
export const box = () => tone(140, 60, 0.16, { type: 'sine', gain: 0.3 });
export const lost = () => yowl(0.45);
export function clear() {
  [0, 2, 3, 5, 7].forEach((n, i) => tone(note(n), note(n), 0.7, { type: 'sine', gain: 0.1, delay: 0.1 + i * 0.09 }));
}
export const meow = () => yowl(0.8);
