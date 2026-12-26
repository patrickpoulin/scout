# Scout Games

Small phone games starring Scout the cat. Plain HTML, CSS and JavaScript with no build step, made for GitHub Pages.

- `index.html`, `home.css`, `home.js`: the landing page
- `games.js`: the list of games and ideas
- `covers.js`: the picture on each game's cover
- `games/scout-shreds/`: the snowboarding game (`sim.js` rules and course, `goals.js` goals and scarves, `render.js` drawing, `main.js` screens and input)
- `games/scout-jams/`: the basketball pinball game (`table.js` layout, `sim.js` physics and rules, `trivia.js` questions, `render.js` drawing, `dmd.js` scoreboard, `sfx.js` sounds, `main.js` screens and input)
- `shared/`: cartoon Scout, scenery, sounds, saved scores and fonts for every game to reuse

## Run it

    python3 -m http.server

Then open http://localhost:8000.

## Test it

    npm test

## Add a game

Put it in `games/<name>/`, then give its entry in `games.js` an `id`, a one-word `hook` and an `href`. It moves from the pile of ideas to a cover on the top shelf. Draw its cover picture in `covers.js`; without one it gets Scout's face on the game's colour.

The landing page is meant to fit the whole collection on one phone screen, so check it at 360 x 560 after adding a game.

## Tune Scout Shreds

Speed, momentum, gravity, leap height, flips and the vacuum chase are in `TUNE` at the top of `games/scout-shreds/sim.js`. Goals and scarf colours are in `goals.js`.

## Tune Scout Jams

The rules follow the 1997 pinball machine NBA Fastbreak: five main shots, two-shot combos, In the Paint, Power Hoops, a snack bar of side games, multiballs, and a timed final (Mamba Mode) once all five jobs are done. All art and names are our own.

Flipper speed, ball save and every timer are in `TUNE` at the top of `games/scout-jams/sim.js`. The layout is in `table.js`, and stretches between 640 and 820 units tall to fill the screen.

Fonts are Bowlby One and Figtree, used under the SIL Open Font License (see `shared/fonts/`).
