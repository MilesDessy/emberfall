# Emberfall

A single-player match-3 hero RPG that runs in the browser, with no purchases.

Swipe gems (diagonals included) to power a team of five heroes through three chapters (Ashen Vale, Frostfang Peaks and Thornwild), then climb the Endless Tower.

## Play

Open the game's GitHub Pages link in any modern browser. It's made for phones but works on desktop too.

Progress saves in your own browser, so each device keeps its own save.

## Files

- `index.html`: the whole game (code, styles and hero art)
- `art/`: background, gems and two enemy pictures
- `tools/tests/`: development scripts used to build and check the game
- `docs/style-samples/`: art-style comparison sheets for the planned art overhaul

## Development tools

The scripts in `tools/tests/` drive the game in headless Chrome with [Playwright](https://playwright.dev/python/) at phone size (412×820):

- `bot.js`: a simple auto-player injected into the page (`BOT.run`, `BOT.best`)
- balance and simulation scripts (`sim.py`, `ch3sim.py`, `balance.py`, `climb.py`, `tiers.py`, …)
- layout, screenshot and performance checks (`fit.py`, `shots.py`, `perf.py`, `idle.py`, …)
- `toon.py` and the `*_cmp.py` / `*_sheet.py` scripts: SVG sprite prototypes for the new art style and the comparison sheets in `docs/style-samples/`

They expect the game served locally (`python3 -m http.server 8123` from the repository root) and Chrome at `/usr/bin/google-chrome`. Some paths are absolute to the original build machine (`/home/claude/...`), so adjust them before running.
