# Scout Games

Small phone games starring Scout the cat. Plain HTML, CSS and JavaScript with no build step, made for GitHub Pages.

- `index.html`, `home.css`, `home.js`: the landing page
- `games.js`: the list of games
- `covers.js`: the picture on each game's cover
- `games/scout-shreds/`: the snowboarding game (`sim.js` rules and course, `goals.js` goals and scarves, `render.js` drawing, `main.js` screens and input)
- `games/scout-jams/`: the basketball pinball game, off the landing page but still playable at its own address (`table.js` layout, `sim.js` physics and rules, `trivia.js` questions, `render.js` drawing, `dmd.js` scoreboard, `sfx.js` sounds, `main.js` screens and input)
- `games/splat-cat/`: the paint pinball game (`tables.js` the twelve tables, `sim.js` physics and rules, `paint.js` splats, `render.js` drawing, `sfx.js` sounds, `main.js` screens and input)
- `games/upsies/`: the hoop-to-hoop shooting game (`sim.js` physics, rules and hoop placing, `render.js` drawing, `poster.js` title picture, `sfx.js` sounds, `main.js` screens and input)
- `games/meow-mba/`: the 3D basketball shooting game (`sim.js` physics, rules and the tour of the court, `render.js` camera and drawing, `player.js` Scout in a jersey, `poster.js` title picture, `sfx.js` sounds, `main.js` screens and swipes)
- `games/lap-attack/`: the maze game (`maze.js` building, running and solving mazes, `levels.js` the thirty levels, `sim.js` rules, `naomi.js` Naomi and the armchair, `render.js` drawing, `poster.js` title picture, `sfx.js` sounds, `main.js` screens and swipes)
- `tools/`: scripts for making levels, not used by the site
- `shared/`: cartoon Scout, scenery, sounds, saved scores and fonts for every game to reuse

## Run it

    python3 -m http.server

Then open http://localhost:8000.

## Test it

    npm test

## Add a game

Put it in `games/<name>/`, then add it to `games.js` with an `id`, a one-word `hook`, a `color` and an `href`. A `score` function can word its best score differently. Draw its cover picture in `covers.js`; without one it gets Scout's face on the game's colour.

The landing page is meant to fit the whole collection on one phone screen, so check it at 360 x 560 after adding a game.

## Tune Scout Shreds

Speed, momentum, gravity, leap height, flips and the vacuum chase are in `TUNE` at the top of `games/scout-shreds/sim.js`. Goals and scarf colours are in `goals.js`.

## Tune Scout Jams

The rules follow the 1997 pinball machine NBA Fastbreak: two-shot combos, In the Paint, Power Hoops, a snack bar of side games, multiballs, and a timed final (Mamba Mode) once all five jobs are done. To suit a phone there are three wide shots in place of the real machine's seven, and hitting all three (J-A-M) opens the snack bar or a multiball. All art and names are our own.

Flipper speed, ball save and every timer are in `TUNE` at the top of `games/scout-jams/sim.js`. The layout is in `table.js`, and stretches between 640 and 820 units tall to fill the screen.

## Tune Splat Cat

Splat Cat plays in the style of the pinball game INKS: burst every pad of paint on a small table to finish it, and keep the painting. Balls are unlimited, but each one lost costs one of three fish, and after three the ball rolls in mud. All tables, art, names and sounds are our own.

Gravity, bounce, flipper speed and drying time are in `TUNE` at the top of `games/splat-cat/sim.js`. To add a table, add an entry to `TABLES` in `tables.js`; the comments there explain the pieces. Wrap heights in `Y()` so the table stretches to fit the phone. The gallery has room for twelve, so change its grid in `game.css` if you add more.

## Tune Upsies

Pull back the net and let go to send Scout up to the next hoop. A basket is 1 point, with 1 more for a clean shot and 1 more off a wall. Three clean shots in a row start Mamba Mode: double points, a longer aiming line and one forgiven miss, until a shot touches the rim. Otherwise a miss ends the run. The art, hoops, setting and sounds are our own.

Shot power, bounce and the height at which tilted hoops, sliding hoops and awnings appear are in `TUNE` at the top of `games/upsies/sim.js`.

## Tune Meow-mba Mentality

Swipe up at the hoop: the length of the swipe is the power and its slant is the aim. Letting go in the gold band is good enough to score. Free throws are 1 point, baskets inside the arc 2 and outside it 3. Three clean shots in a row start Mamba Mode, which doubles points and gives a heart back, until a shot touches the rim or board. Three misses end the run. Forty baskets finish the tour from the free throw line to full court, and after that Scout shoots threes from anywhere. The court, art and sounds are our own.

How forgiving a swipe is, gravity and bounce are in `TUNE` at the top of `games/meow-mba/sim.js`, and the shooting spots are in `SPOTS` below it.

## Tune Lap Attack

Swipe Scout through a maze to Naomi's lap. There are six rows of five levels, each row with its own twist: plain halls, waxed floors that slide, lights that go out, vacuums on patrol, spray bottles on a timer, and a clock. Level 1 teaches the game. Finishing it opens the first level of every row. The mazes, art and sounds are our own.

Each level in `games/lap-attack/levels.js` is a recipe with a seed, which always builds the same maze. To change one, edit its recipe in `tools/pick-lap-attack.js`, run it for that level and paste in the line it prints:

    node tools/pick-lap-attack.js 2000 16

The script only offers mazes that can be finished with room to react, and `npm test` checks all thirty. Scout's speed is `SPEED` in `maze.js`. The hint and the lights are in `TUNE` in `sim.js`.

Fonts are Bowlby One and Figtree, used under the SIL Open Font License (see `shared/fonts/`).
