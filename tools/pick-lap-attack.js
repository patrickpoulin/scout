// Tries many seeds for each Lap Attack recipe and prints the trickiest maze that can be solved.
// Give a number of seeds, then level numbers to do only those: node tools/pick-lap-attack.js 1500 16 17
// Paste the lines you want into LEVELS in games/lap-attack/levels.js.
import { build, route, solve, trickiness } from '../games/lap-attack/maze.js';

const RECIPES = [
  { w: 5, h: 6, twist: 0.8, easy: true },
  { w: 9, h: 12, twist: 0.6 },
  { w: 10, h: 14, twist: 0.65 },
  { w: 11, h: 15, twist: 0.6 },
  { w: 12, h: 17, twist: 0.65 },

  { w: 8, h: 11, twist: 0.6, wax: 1 },
  { w: 9, h: 13, twist: 0.6, wax: 2 },
  { w: 10, h: 14, twist: 0.6, wax: 3 },
  { w: 11, h: 15, twist: 0.6, wax: 4 },
  { w: 12, h: 17, twist: 0.6, wax: 5 },

  { w: 7, h: 10, twist: 0.6, dark: true },
  { w: 8, h: 11, twist: 0.6, dark: true },
  { w: 9, h: 13, twist: 0.6, dark: true },
  { w: 10, h: 14, twist: 0.6, dark: true, wax: 1 },
  { w: 11, h: 15, twist: 0.65, dark: true },

  { w: 8, h: 11, twist: 0.6, loops: 3, vacs: 1 },
  { w: 9, h: 12, twist: 0.6, loops: 4, vacs: 2 },
  { w: 10, h: 14, twist: 0.6, loops: 5, vacs: 3 },
  { w: 11, h: 15, twist: 0.6, loops: 6, vacs: 4 },
  { w: 12, h: 16, twist: 0.6, loops: 7, vacs: 5 },

  { w: 8, h: 11, twist: 0.6, sprays: 3 },
  { w: 9, h: 13, twist: 0.6, sprays: 5 },
  { w: 10, h: 14, twist: 0.6, sprays: 6, wax: 1 },
  { w: 11, h: 15, twist: 0.6, sprays: 6, loops: 6, vacs: 2 },
  { w: 12, h: 17, twist: 0.6, sprays: 9 },

  { w: 9, h: 13, twist: 0.6, clock: 1.6 },
  { w: 10, h: 14, twist: 0.6, clock: 1.6, wax: 2 },
  { w: 11, h: 15, twist: 0.6, clock: 1.7, loops: 6, vacs: 3 },
  { w: 12, h: 16, twist: 0.6, clock: 1.6, sprays: 6 },
  { w: 12, h: 17, twist: 0.6, clock: 1.7, loops: 6, wax: 2, vacs: 2, sprays: 4 },
];

const TRIES = Number(process.argv[2]) || 1500;
const ONLY = process.argv.slice(3).map(Number);
RECIPES.forEach(({ easy, ...recipe }, i) => {
  if (ONLY.length && !ONLY.includes(i + 1)) return;
  const found = [];
  for (let k = 0; k < TRIES; k++) {
    const seed = (i + 1) * 10000 + k;
    const m = build({ ...recipe, clock: 0, seed });
    if (!m) continue;
    const t = trickiness(m);
    if (easy) {
      if (t.turns !== 2 || t.length < 9 || t.length > 13) continue;
      t.score = -Math.abs(route(m).length - 4);
    }
    // A waxed room that the way home doesn't cross, or barely crosses, isn't a puzzle.
    const waxed = route(m).filter((r) => m.wax[r.from]).length;
    if (recipe.wax && waxed < 2 + recipe.wax) continue;
    found.push({ seed, m, score: t.score + waxed * 1.5, note: `${t.turns} wrong turns, ${t.length} cells, ${waxed} slides` });
  }
  found.sort((a, b) => b.score - a.score);
  // The moving parts are slower to check, so only the best few are.
  const best = found.find(({ m }) => {
    const way = solve(m, 0.35);
    return way && way.moves <= route(m).length * 2;
  });
  const text = best ? JSON.stringify({ seed: best.seed, ...recipe }).replace(/"/g, '').replace(/([:,{])/g, '$1 ').replace(/: /g, ': ').replace('}', ' }') : 'nothing found';
  console.log(`  ${text}, // ${i + 1}: ${best?.note}`);
});
