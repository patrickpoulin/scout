# Scout Games

Small phone games starring Scout the cat. Plain HTML, CSS and JavaScript with no build step, made for GitHub Pages.

- `index.html`, `home.css`, `home.js`: the landing page
- `games.js`: the list of games on the shelf
- `games/scout-shreds/`: the snowboarding game (`sim.js` rules and course, `render.js` drawing, `main.js` screens and input)
- `shared/`: cartoon Scout, scenery, sounds, saved scores and fonts for every game to reuse

## Run it

    python3 -m http.server

Then open http://localhost:8000.

## Test it

    npm test

## Add a game

Put it in `games/<name>/`, then give its entry in `games.js` an `href`. Until it has one, the shelf shows it as an idea.

## Tune Scout Shreds

Speed, gravity, leap height and flip speed are in `TUNE` at the top of `games/scout-shreds/sim.js`.

Fonts are Bowlby One and Figtree, used under the SIL Open Font License (see `shared/fonts/`).
