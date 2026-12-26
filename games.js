// The collection. Each game gets a cover on the landing page.
// `id` is the name the game saves its best score under, and picks its picture in covers.js.
// `score`, if given, words the best score its own way.
export const GAMES = [
  {
    id: 'scout-shreds',
    title: 'Scout Shreds',
    hook: 'Snowboard',
    href: 'games/scout-shreds/index.html',
    color: '#2f5bea',
  },
  {
    id: 'meow', // Splat Cat's first name, kept so saved scores aren't lost
    title: 'Splat Cat',
    hook: 'Paint',
    href: 'games/splat-cat/index.html',
    color: '#8a4fd8',
    score: (n) => `${n} fish`,
  },
  {
    id: 'upsies',
    title: 'Upsies',
    hook: 'Hoops',
    href: 'games/upsies/index.html',
    color: '#24586b',
  },
  {
    id: 'meow-mba',
    title: 'Meow-mba Mentality',
    hook: 'Shoot',
    href: 'games/meow-mba/index.html',
    color: '#c9493a',
  },
  {
    id: 'lap-attack',
    title: 'Lap Attack',
    hook: 'Mazes',
    href: 'games/lap-attack/index.html',
    color: '#2c8f83',
    score: (n) => `${n} of 30`,
  },
];
