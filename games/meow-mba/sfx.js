import { noise, tone, yowl, zoom } from '../../shared/sound.js';

const loud = (force) => Math.min(1, force / 8);

export const launch = () => tone(240, 480, 0.13, { type: 'sine', gain: 0.13 });
export const rim = (force) => tone(610, 540, 0.2, { type: 'square', gain: 0.015 + loud(force) * 0.05 });
export const board = (force) => tone(170, 95, 0.12, { type: 'triangle', gain: 0.08 + loud(force) * 0.16 });
export const floor = (force) => tone(120, 62, 0.11, { type: 'sine', gain: loud(force) * 0.26 });
export const miss = () => tone(300, 150, 0.32, { gain: 0.1, delay: 0.05 });
export const mamba = zoom;
export const over = () => yowl(0.8);
export const goal = () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.24, { gain: 0.12, delay: 0.3 + i * 0.09 }));

// Clean shots climb a scale, so a streak can be heard.
export function score(clean, streak) {
  noise(0.28, 3800, 1000, clean ? 0.26 : 0.14);
  const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(streak, 7)] / 12);
  tone(f, f, clean ? 0.24 : 0.1, { gain: 0.12, delay: 0.06 });
}
