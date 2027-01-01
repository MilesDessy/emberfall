# Emberfall

A single-player match-3 hero RPG that runs in the browser, with no purchases.

Swipe gems (diagonals included) to power a team of five heroes through three chapters (Ashen Vale, Frostfang Peaks and Thornwild), then climb the Endless Tower.

## Play

Open https://milesdessy.github.io/emberfall/ in any modern browser. It's made for phones but works on desktop too.

Progress saves in your own browser, so each device keeps its own save.

## Files

- `index.html`: the whole game (code, styles and hero art)
- `art/`: background, gems and two enemy pictures
- `tools/`: the test suite and the development reports (see below)
- `docs/style-samples/`: art-style comparison sheets for the planned art overhaul

## Development tools

Everything under `tools/` drives the game in headless Chromium with [Playwright](https://playwright.dev/python/) at phone size (412×915), through one launcher, `tools/harness.py`. The launcher serves this folder on a free local port itself, so there is no server to start.

Install once, from the repository root:

```
python3 -m venv .venv
.venv/bin/pip install -r tools/requirements.txt
.venv/bin/playwright install --only-shell chromium
```

Run the tests (about a minute):

```
.venv/bin/pytest
```

- `tools/tests/test_*.py`: what the game must keep doing. They cover booting and saved progress, the path from the map into a battle and back, the battle rules, the Endless Tower, leaving and returning to the tab, and spending gold and shards. A test also fails if the page throws a JavaScript error or one of the game's own files fails to load. GitHub Actions runs them on every push.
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
