// Three goals at a time. Finish all three to reach the next level and a new scarf.
// Each goal reads one number from the run, so every goal must be done within a single run.
const g = (text, stat, n) => ({ text, stat, n });

export const LEVELS = [
  { scarf: '#ff3f7f', goals: [g('Ride 200 metres', 'metres', 200), g('Eat 10 treats', 'treats', 10), g('Land a backflip', 'flips', 1)] },
  { scarf: '#2f9bea', goals: [g('Catch a runaway yarn ball', 'yarn', 1), g('Grind 20 metres', 'grindMetres', 20), g('Leap 2 crevasses', 'leaps', 2)] },
  { scarf: '#ffb02e', goals: [g('Ride 500 metres', 'metres', 500), g('Land 3 backflips', 'flips', 3), g('Escape the vacuum', 'escapes', 1)] },
  { scarf: '#3fae7a', goals: [g('Do a 2 trick combo', 'bestChain', 2), g('Eat 60 treats', 'treats', 60), g('Smash 2 things with the zoomies', 'smashed', 2)] },
  { scarf: '#9b45e0', goals: [g('Land a double backflip', 'bestFlip', 2), g('Catch 3 yarn balls', 'yarn', 3), g('Score 2,000', 'score', 2000)] },
  { scarf: '#e8502f', goals: [g('Ride 1,000 metres', 'metres', 1000), g('Grind 80 metres', 'grindMetres', 80), g('Make 3 purrfect landings', 'perfect', 3)] },
  { scarf: '#20b8b0', goals: [g('Do a 3 trick combo', 'bestChain', 3), g('Leap 8 crevasses', 'leaps', 8), g('Escape the vacuum twice', 'escapes', 2)] },
  { scarf: '#f4f4f4', goals: [g('Land 10 backflips', 'flips', 10), g('Eat 150 treats', 'treats', 150), g('Score 6,000', 'score', 6000)] },
  { scarf: '#ffd23f', goals: [g('Ride 2,000 metres', 'metres', 2000), g('Catch 8 yarn balls', 'yarn', 8), g('Score 12,000', 'score', 12000)] },
];

export function fresh(saved) {
  const level = Math.max(0, Math.min(LEVELS.length, saved?.level | 0));
  const done = [0, 1, 2].map((i) => Boolean(saved?.done?.[i]));
  return { level, done };
}

// Marks goals the run has reached and returns the ones finished just now.
export function check(progress, run) {
  const level = LEVELS[progress.level];
  if (!level) return [];
  return level.goals.filter((goal, i) => {
    if (progress.done[i] || run[goal.stat] < goal.n) return false;
    progress.done[i] = true;
    return true;
  });
}

export function levelUp(progress) {
  if (!LEVELS[progress.level] || progress.done.includes(false)) return false;
  progress.level++;
  progress.done = [false, false, false];
  return true;
}

export const scarfFor = (progress) => LEVELS[Math.min(progress.level, LEVELS.length - 1)].scarf;
