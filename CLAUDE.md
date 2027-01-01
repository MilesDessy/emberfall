# Emberfall — notes for whoever changes this repo next (person or agent)

A single-player match-3 hero RPG. Static files, no build step, no server. Read `README.md` for the file list and the commands; this file holds the rules and the reasons.

## What must stay true

- **A merge to `main` is the deploy.** GitHub Pages serves the root of `main` at https://milesdessy.github.io/emberfall/. Work on a branch, open a pull request, let CI go green, then merge. Never commit to `main` directly.
- **The game is standalone.** Progress lives in the browser's `localStorage` and nowhere else. No cloud save, no account, no call to any outside service. If sync is ever wanted it is a third-party service chosen on purpose, never the Claude artifact runtime (`window.claude`), which was removed on 2027-01-01.
- **No build step.** The browser loads `js/*.js` as ES modules. Relative URLs only: the site lives under `/emberfall/`. Pages caches each file for ten minutes, so for that long after a deploy a phone can hold a mix of old and new modules; keep a change to an export and its callers in one merge.
- **The save is a contract with every player.** Its key and shape are documented at the top of `js/save.js`. Heroes and stages are stored by position, so `HEROES` and `STAGES` in `js/data.js` are append-only: never reorder or remove an entry. Renaming a stored field needs a migration.
- **`window.G` is the test contract.** `js/main.js` exposes it; `tools/harness.py`, `tools/bot.js` and the page tests drive the game through it and through the element ids. Change it only together with the tests.

## How the code is laid out

Imports point one way: `data` → `rules` → `save` → `battle` → `art` → `ui/*` → `main`.

- `js/rules.js` is pure: no page, no clock, no `Math.random` (the dice are passed in). Anything that decides an outcome belongs here and gets a Node test.
- `js/battle.js` runs a battle without touching the page. After each change of state it calls one method of an injected *view* with plain data and waits for it. The list of methods is `VIEW_EVENTS`; `setUpBattles` refuses a view that lacks one.
- `js/ui/battle-view.js` is that view in the browser: what each event looks like and how long it takes.
- Numbers that tune a fight or a reward live in `TUNING`, foe moves in `MOVES` (`js/data.js`); the text the player reads is derived from them.

## How to add or change an animation

1. Find the event. A hero's gem attack is `heroAttacks`, a special is `heroCasts` (the wind-up) then `heroSpecial` (what it did), a foe's move is `foeWindsUp` then `foeActs`. The payloads are plain data: slots, foe indexes, elements, damage.
2. Play the animation inside that view method and return a promise that ends when it does. The battle waits for it and never sleeps itself. Take every duration through the view's `wait(ms)`, never a bare `setTimeout`: the tests run the game at twenty times speed.
3. Do not edit `js/battle.js` for a visual. If an animation needs a fact the payload lacks, add that field where the battle calls the view and assert it in `tools/tests/battle.test.mjs`.
4. Honour `prefers-reduced-motion`, then watch it at normal speed in a browser.

## How to work here

- **Step back before writing code.** Say what caused the problem at the highest level that explains it, what the simplest fix is and what it lets you delete. Code comes last.
- **A bug gets a test first.** Write the test, see it fail, then fix. A test locks behaviour: never assert on the wording of a message, a count, a config value or a string format.
- **Prove a test can fail.** Break the behaviour in a scratch copy and watch the test go red. A test that cannot fail is worse than none: `tools/tests/` once held 48 scripts with no assertion.
- **A refactor proves it changed nothing.** Run `tools.dev.sim` before and after and compare win rates, and compare screenshots. A commit that moves code only moves it: no rename, no reformat in the same commit.
- **Code shape.** One function does one thing and says so in its name. Nothing above cyclomatic complexity 10 (`lizard js tools`). A block that appears twice becomes one function. Prefer deleting a branch to adding a guard, and keep one mechanism per concern: no fallback "just in case". A name says its unit (`turnsLeft`, `damagePerTurn`, `widthPx`); a boolean reads as a question (`isEvolved`). A comment says why, never what.
- **Before a pull request:** `node --test tools/tests/*.test.mjs`, `.venv/bin/pytest`, and a look at the real page in a browser at phone size.

## History worth knowing

The game began as one 187 KB `index.html`, written in a Claude artifact. On 2027-01-01 it was reviewed and restructured: a test suite first, then six bug fixes each behind a failing test, then deletion of the cloud-save and legacy-save code, then the split into modules as pure moves, then the separation of battle rules from the page. The pull request that did it carries the details.
