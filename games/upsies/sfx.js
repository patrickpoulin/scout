import { noise, tone, yowl, zoom } from '../../shared/sound.js';

const loud = (force) => Math.min(1, force / 700);

export const launch = (force) => tone(170, 330 + force * 0.25, 0.16, { gain: 0.14 });
export const wall = (force) => tone(130, 70, 0.12, { type: 'sine', gain: 0.08 + loud(force) * 0.16 });
export const rim = (force) => tone(520, 470, 0.16, { type: 'square', gain: 0.02 + loud(force) * 0.05 });
export const awning = () => tone(210, 390, 0.14, { type: 'sine', gain: 0.16 });
export const back = () => noise(0.12, 900, 500, 0.08);
export const saved = () => [330, 415, 554].forEach((f, i) => tone(f, f, 0.12, { gain: 0.12, delay: i * 0.07 }));
export const mamba = zoom;
export const over = () => yowl(0.8);

// Clean shots climb a scale, so a streak can be heard.
export function score(clean, streak) {
  noise(0.22, 3200, 900, clean ? 0.22 : 0.12);
  const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(streak, 7)] / 12);
  tone(f, f, clean ? 0.22 : 0.1, { gain: 0.12, delay: 0.05 });
}
