// Small per-browser save shared by all Scout games. Storage can be blocked, so every call is guarded.
const KEY = 'scout-games';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private mode: the game still works, it just won't remember.
  }
}

export const best = (game) => read().best?.[game] || 0;
export const treats = () => read().treats || 0;
export const muted = () => Boolean(read().muted);

export function finishRun(game, score, eaten) {
  const d = read();
  const old = d.best?.[game] || 0;
  d.best = { ...d.best, [game]: Math.max(old, score) };
  d.treats = (d.treats || 0) + eaten;
  write(d);
  return score > old;
}

export function setMuted(on) {
  write({ ...read(), muted: on });
}

// Anything else a game wants to keep, such as goals or unlocks.
export const progress = (game) => read().progress?.[game];

export function setProgress(game, data) {
  const d = read();
  write({ ...d, progress: { ...d.progress, [game]: data } });
}
