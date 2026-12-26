// Chip-style sounds for Scout Jams, built on the shared synth.
import { noise, tone } from '../../shared/sound.js';

const chip = { type: 'square', gain: 0.05 };
const run = (notes, gap, length = gap, opts) =>
  notes.forEach((f, i) => f && tone(f, f, length, { ...chip, ...opts, delay: i * gap }));

export const flip = () => tone(190, 90, 0.05, { type: 'square', gain: 0.06 });
export const wall = (force) => tone(130, 70, 0.07, { type: 'sine', gain: Math.min(0.2, force / 4000) });
export const pop = (i) => tone([520, 620, 740][i], 180, 0.11, { type: 'square', gain: 0.07 });
export const sling = () => tone(340, 120, 0.08, { type: 'square', gain: 0.06 });
export const rim = () => {
  tone(880, 840, 0.16, { gain: 0.07 });
  tone(1310, 1270, 0.12, { gain: 0.04 });
};
export const launch = (power) => tone(120, 400 + power * 500, 0.3, { type: 'sawtooth', gain: 0.06 });
export const shoot = () => tone(300, 900, 0.3, { gain: 0.07 });
export const target = (n) => run([392 + n * 98, 523 + n * 98], 0.06, 0.09);
export const letter = (n) => run([523, 659, 784].map((f) => f * 2 ** (n / 12)), 0.06, 0.1, { gain: 0.04 });
export const swish = () => noise(0.28, 3800, 1400, 0.22);
export const two = () => run([659, 988], 0.09, 0.15);
export const three = () => run([523, 659, 784, 1047, 784, 1047], 0.075, 0.12);
export const one = () => run([784, 1047], 0.08, 0.14);
export const pass = () => tone(420, 620, 0.08, { type: 'square', gain: 0.04 });
export const block = () => {
  tone(200, 70, 0.25, { type: 'square', gain: 0.09 });
  noise(0.2, 900, 300, 0.2);
};
export const lost = () => run([392, 370, 349, 262], 0.13, 0.17);
export const saved = () => run([440, 554, 659, 880], 0.06, 0.09);
export const bonus = () => run([1047, 1319, 1568, 2093], 0.06, 0.12);
export const mode = () => run([392, 392, 523, 659, 784], 0.07, 0.11);
export const multi = () => run([523, 659, 784, 523, 659, 784, 1047], 0.07, 0.11);
export const rival = () => tone(220, 160, 0.12, { type: 'square', gain: 0.04 });
export const mamba = () => run([131, 131, 196, 131, 233, 262, 311, 392, 523], 0.08, 0.13, { type: 'sawtooth', gain: 0.08 });
export const buzzer = () => tone(155, 150, 0.9, { type: 'sawtooth', gain: 0.12 });
// One step of the Mamba Mode bass line. main.js calls it on the beat.
const BASS = [82, 0, 82, 98, 0, 82, 123, 110, 82, 0, 82, 98, 147, 0, 123, 98];
export function bass(beat) {
  const f = BASS[beat % BASS.length];
  if (f) tone(f, f, 0.14, { type: 'square', gain: 0.07 });
  if (beat % 4 === 2) noise(0.06, 5000, 3000, 0.06);
}
