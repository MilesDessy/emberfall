# Emberfall

A single-player match-3 hero RPG that runs in the browser, with no purchases.

Swipe gems (diagonals included) to power a team of five heroes through three chapters (Ashen Vale, Frostfang Peaks and Thornwild), then climb the Endless Tower.

## Play

Open https://milesdessy.github.io/emberfall/ in any modern browser. It's made for phones but works on desktop too.

Progress saves in your own browser, so each device keeps its own save.

## Files

- `index.html`: the page's markup; it loads `css/game.css` and `js/main.js`
- `css/game.css`: every style
- `js/`: the game, as ES modules the browser loads directly (there is no build step). Listed from the bottom up: each one imports only from those above it:
  - `data.js`: heroes, foes, their moves, stages, chapters, and `TUNING`, the table of every number that sets how a fight or a reward plays out
  - `rules.js`: the rules that need no page (matching and what a match does to the board, elements, hero stats, unlocks, tower floors, rewards)
  - `save.js`: the save in the browser's localStorage, the only place progress is kept
  - `battle.js`: a battle, from its first turn to its last. It never touches the page: it tells a *view* what has just happened (`VIEW_EVENTS`) and waits for it
  - `ui/dom.js`: element lookup
  - `art.js`: every picture (hero portraits, foes, gems, icons, backgrounds)
  - `ui/battle-view.js`: the view the battle is given in the browser (what each event looks like and how long it takes) and the player's input
  - `ui/screens.js`: the map, heroes and tower screens and the cards
  - `main.js`: wires the battle to its view, the clock and the dice, then starts the game
- `art/`: background, gems and two enemy pictures
- `tools/`: the test suite and the development reports (see below)
- `docs/style-samples/`: art-style comparison sheets for the planned art overhaul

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
- `tools/tests/test_*.py`: what the game must keep doing in the page. They cover booting and saved progress, the path from the map into a battle and back, the battle rules, the Endless Tower, leaving and returning to the tab, and spending gold and shards. A test also fails if the page throws a JavaScript error or one of the game's own files fails to load. GitHub Actions runs both sets on every push.
- `tools/bot.js`: the auto-player that the launcher injects into the page (`BOT.best()`, `BOT.run()`).
- `tools/dev/`: reports to read, not tests:

```
.venv/bin/python -m tools.dev.sim stages 0,7,14 --level 8   # bot win rate per stage
.venv/bin/python -m tools.dev.sim tower --level 10          # how high the bot climbs
.venv/bin/python -m tools.dev.art_sheet                     # every hero and foe picture, in shots/art_sheet.png
.venv/bin/python -m tools.dev.layout                        # overflow and foe fit on five phone sizes
.venv/bin/python -m tools.dev.perf                          # frame pacing and idle drawing
```

- `toon.py`, the `*_cmp.py` / `*_sheet.py` scripts and `tq.sh` in `tools/tests/`: the SVG sprite prototypes behind the sheets in `docs/style-samples/`. They are not part of the test suite and still carry the paths of the machine they were written on.

The code under `js/` is laid out by [Prettier](https://prettier.io) with the settings in `.prettierrc.json` (`npx prettier --write js`); `data.js` and `art.js` are tables kept one entry to a line by hand and are left alone.
