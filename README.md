# Emberfall

A single-player match-3 hero RPG that runs in the browser, with no purchases.

Swipe gems (diagonals included) to power a team of five heroes through three chapters (Ashen Vale, Frostfang Peaks and Thornwild), then climb the Endless Tower.

## Play

Open https://milesdessy.github.io/emberfall/ in any modern browser. It's made for phones but works on desktop too.

Progress saves in your own browser, so each device keeps its own save.

## Files

- `index.html`: the page's markup; it loads `css/game.css` and `js/main.js`
- `css/game.css`: every style but the battle's effects, which are in `css/fx.css` (loaded by `js/ui/fx.js`, with the layer it plays them on). It opens with the interface's theme, an old treasure chest (oak panels in a thin metal frame with painted corner brackets, brass and iron plates, bars cut into metal, pictures set in a medallion), as a short list of tokens and components; the rest of the file places them, one screen after another, and ends with the rules an older battle view still reads
- `js/`: the game, as ES modules the browser loads directly (there is no build step). Listed from the bottom up: each one imports only from those above it:
  - `data.js`: heroes, foes, their moves, stages, chapters, and `TUNING`, the table of every number that sets how a fight or a reward plays out
  - `rules.js`: the rules that need no page (matching and what a match does to the board, elements, hero stats, unlocks, tower floors, rewards)
  - `save.js`: the save in the browser's localStorage, the only place progress is kept
  - `battle.js`: a battle, from its first turn to its last. It never touches the page: it tells a *view* what has just happened (`VIEW_EVENTS`) and waits for it
  - `ui/dom.js`: element lookup
  - `art.js`: where the picture of each hero, foe, gem and stage background is found under `art/`, the painted pieces of the interface (wordmark, coin, shard, chest, corner brackets), and the few glyphs drawn in the page
  - `ui/pace.js`: the speed everything in a battle is played at
  - `ui/fx-recipes.js`: what every effect of a battle looks like, as data: painted textures in motion, and how things on the page move
  - `ui/fx.js`: plays those recipes on one layer laid over the battle
  - `ui/battle-view.js`: the view the battle is given in the browser (what each event looks like and how long it takes) and the player's input
  - `ui/screens.js`: the map, heroes and tower screens and the cards
  - `main.js`: wires the battle to its view, the clock and the dice, then starts the game
- `art/`: the painted pictures, each named after what it shows: `heroes/<name>.webp`, `foes/<key>.webp`, `gems/<element>.webp`, `backgrounds/<stage look>.webp`, `effects/<texture>.webp`, `maps/<chapter>.webp` (the painting behind a chapter's road) and `ui/<piece>.webp` (the interface: the wordmark, the medallion ring, the corner bracket, the oak, iron and brass surfaces, the coin, the shard and the chest)
- `tools/`: the test suite and the development reports (see below)

## Development tools

The page tests and the reports under `tools/` drive the game in headless Chromium with [Playwright](https://playwright.dev/python/) at phone size (412×915), through one launcher, `tools/harness.py`. The launcher serves this folder on a free local port itself, so there is no server to start.

To play a local copy by hand, serve the folder (`python3 -m http.server`) and open the address it prints: a browser does not load modules from a page opened as a file.

Install once, from the repository root:

```
python3 -m venv .venv
.venv/bin/pip install -r tools/requirements.txt
.venv/bin/playwright install --only-shell chromium
```

Run the tests (about a minute, plus a blink for the rules):

```
node --test tools/tests/*.test.mjs
.venv/bin/pytest
```

Run the static checks (`npm ci` once, to install ESLint and Prettier):

```
npm run lint                                  # ESLint, then Prettier --check
PATH="$PWD/.venv/bin:$PATH" npm run complexity  # lizard: no function above cyclomatic complexity 10
```

GitHub Actions runs the checks and both test suites on every push. `CLAUDE.md` holds the rules for changing the game, written for AI agents and useful to people.

- `tools/tests/*.test.mjs`: the rules, the save and whole battles (`js/rules.js`, `js/save.js`, `js/battle.js`), run by Node's own test runner with no browser and nothing to install. The battles are fought against a view that shows nothing, with a clock the test moves by hand and seeded dice.
- `tools/tests/test_*.py`: what the game must keep doing in the page. They cover booting and saved progress, the path from the map into a battle and back, the battle rules, the Endless Tower, leaving and returning to the tab, spending gold and shards, and the layout the player relies on (a foe fills its bubble on the map, the foes get the stage's height, a number never covers the health text). A test also fails if the page throws a JavaScript error or one of the game's own files fails to load. GitHub Actions runs both sets on every push.
- `tools/bot.js`: the auto-player that the launcher injects into the page (`BOT.best()`, `BOT.run()`).
- `tools/dev/`: reports to read, not tests:

```
.venv/bin/python -m tools.dev.sim stages 0,7,14 --level 8   # bot win rate per stage
.venv/bin/python -m tools.dev.sim tower --level 10          # how high the bot climbs
.venv/bin/python -m tools.dev.art_sheet                     # every hero and foe picture, in shots/art_sheet.png
.venv/bin/python -m tools.dev.layout                        # overflow and foe fit on five phone sizes
.venv/bin/python -m tools.dev.shots shots/ui                # every screen and card on two phone sizes, as PNG (--web-fonts to show the real lettering)
.venv/bin/python -m tools.dev.perf                          # frame pacing and idle drawing
```

The code under `js/` is laid out by [Prettier](https://prettier.io) with the settings in `.prettierrc.json` (`npx prettier --write js`); `data.js` is a table kept one entry to a line by hand and is left alone.
