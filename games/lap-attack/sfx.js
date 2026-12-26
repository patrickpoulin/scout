import { bonk, noise, tone, yowl } from '../../shared/sound.js';

// Quick paws on a wooden floor.
export const run = () => [0, 0.05, 0.1].forEach((delay) => tone(330, 240, 0.04, { type: 'sine', gain: 0.07, delay }));
export const bump = () => tone(150, 90, 0.08, { type: 'sine', gain: 0.14 });
export const thud = () => tone(120, 60, 0.12, { type: 'sine', gain: 0.2 });
export const hint = () => [660, 880].forEach((f, i) => tone(f, f, 0.1, { gain: 0.09, delay: i * 0.08 }));
export const dark = () => tone(420, 90, 0.35, { type: 'sine', gain: 0.12 });
export const spray = () => noise(0.18, 5200, 2600, 0.05);
export const beep = () => tone(880, 880, 0.07, { type: 'sine', gain: 0.1 });
export function caught() {
  bonk();
  yowl(0.6);
}
export const late = () => yowl(0.9);
export function home() {
  [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.24, { gain: 0.13, delay: i * 0.09 }));
  // A purr.
  for (let i = 0; i < 16; i++) tone(58, 46, 0.05, { type: 'sawtooth', gain: 0.07, delay: 0.55 + i * 0.065 });
}
