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
    id: 'scout-jams',
    title: 'Scout Jams',
    hook: 'Pinball',
    href: 'games/scout-jams/index.html',
    color: '#d8412f',
  },
  {
    id: 'meow',
    title: 'MEOW',
    hook: 'Paint',
    href: 'games/meow/index.html',
    color: '#8a4fd8',
    score: (n) => `${n} fish`,
  },
];
