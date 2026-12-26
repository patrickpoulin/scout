// Thirty levels in six rows. A level is a recipe for build() in maze.js, and its seed fixes the maze.
// To add or change one, run `node tools/pick-lap-attack.js` to find the trickiest seed for each recipe.
import { build } from './maze.js';

export const ROWS = [
  { name: 'Hallways', tip: 'Swipe to run. Get Scout to Naomi’s lap.', color: '#2c8f83' },
  { name: 'Waxed floor', tip: 'Scout slides on wax until a wall gets in the way.', color: '#c98a1b' },
  { name: 'Lights out', tip: 'Have a good look. The lights go out in a moment.', color: '#37357a' },
  { name: 'Vacuums', tip: 'Wait for a gap. A vacuum sends Scout back to the start.', color: '#cf5638' },
  { name: 'Spray bottles', tip: 'Drips mean a squirt is coming. Go when it’s dry.', color: '#2f78bd' },
  { name: 'Hurry up', tip: 'Naomi gets up when the clock runs out.', color: '#a8437f' },
];
export const PER_ROW = 5;

export const LEVELS = [
  // Hallways
  { seed: 10015, w: 5, h: 6, twist: 0.8 },
  { seed: 20314, w: 9, h: 12, twist: 0.6 },
  { seed: 30362, w: 10, h: 14, twist: 0.65 },
  { seed: 40328, w: 11, h: 15, twist: 0.6 },
  { seed: 51722, w: 12, h: 17, twist: 0.65 },
  // Waxed floor
  { seed: 61954, w: 8, h: 11, twist: 0.6, wax: 1 },
  { seed: 71119, w: 9, h: 13, twist: 0.6, wax: 2 },
  { seed: 81695, w: 10, h: 14, twist: 0.6, wax: 3 },
  { seed: 90776, w: 11, h: 15, twist: 0.6, wax: 4 },
  { seed: 101378, w: 12, h: 17, twist: 0.6, wax: 5 },
  // Lights out
  { seed: 110792, w: 7, h: 10, twist: 0.6, dark: true },
  { seed: 121062, w: 8, h: 11, twist: 0.6, dark: true },
  { seed: 131633, w: 9, h: 13, twist: 0.6, dark: true },
  { seed: 140347, w: 10, h: 14, twist: 0.6, dark: true, wax: 1 },
  { seed: 150137, w: 11, h: 15, twist: 0.65, dark: true },
  // Vacuums
  { seed: 160536, w: 8, h: 11, twist: 0.6, loops: 3, vacs: 1 },
  { seed: 170968, w: 9, h: 12, twist: 0.6, loops: 4, vacs: 2 },
  { seed: 180053, w: 10, h: 14, twist: 0.6, loops: 5, vacs: 3 },
  { seed: 190175, w: 11, h: 15, twist: 0.6, loops: 6, vacs: 4 },
  { seed: 201616, w: 12, h: 16, twist: 0.6, loops: 7, vacs: 5 },
  // Spray bottles
  { seed: 211577, w: 8, h: 11, twist: 0.6, sprays: 3 },
  { seed: 221678, w: 9, h: 13, twist: 0.6, sprays: 5 },
  { seed: 230183, w: 10, h: 14, twist: 0.6, sprays: 6, wax: 1 },
  { seed: 241881, w: 11, h: 15, twist: 0.6, sprays: 6, loops: 6, vacs: 2 },
  { seed: 250389, w: 12, h: 17, twist: 0.6, sprays: 9 },
  // Hurry up
  { seed: 261208, w: 9, h: 13, twist: 0.6, clock: 1.6 },
  { seed: 271062, w: 10, h: 14, twist: 0.6, clock: 1.6, wax: 2 },
  { seed: 281534, w: 11, h: 15, twist: 0.6, clock: 1.7, loops: 6, vacs: 3 },
  { seed: 290657, w: 12, h: 16, twist: 0.6, clock: 1.6, sprays: 6 },
  { seed: 301741, w: 12, h: 17, twist: 0.6, clock: 1.7, loops: 6, wax: 2, vacs: 2, sprays: 4 },
];

const cache = [];
export const level = (i) => (cache[i] ||= build(LEVELS[i]));
export const rowOf = (i) => Math.floor(i / PER_ROW);
