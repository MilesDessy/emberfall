# Emberfall — instructions for AI agents working in this repo

You are working on a single-player match-3 hero RPG that ships as static files on GitHub Pages: no build step, no server, no account. These are standing instructions, not background reading. Where one gives a reason, the reason is what lets you judge a case it does not name. `README.md` lists the files and the commands in full.

## 1. Rules you do not break

| Rule | Why |
|---|---|
| Never commit or push to `main`. Branch, open a pull request, wait for CI, and leave the merge to a human. | Pages serves the root of `main` at https://milesdessy.github.io/emberfall/: **a merge is the production deploy**, with nothing in between. |
| The game stays standalone: progress lives in the browser's `localStorage` only. Add no call to any outside service, no account, no analytics. | Owner's decision (2027-01-01). If sync is ever wanted it is a third-party service chosen on purpose, never the Claude artifact runtime (`window.claude`), which was removed. A second `localStorage` key, `emberfall-install-offer-answered`, holds a fact about the browser; it is not part of the save. |
| No build step. The browser loads `js/*.js` as ES modules; relative URLs only. | The site lives under `/emberfall/`, and anyone must be able to serve the folder and play. Dev tools (tests, lint) may need `npm` and `pip`; the game may not. |
| Do not raise the browser floor by accident. The code is ES2020 (modules, `?.`, `??`), but every picture is WebP, which Safari shows only from version 14: the real floor is Safari 14 and Chrome 80. Check a newer API (`Array.prototype.at`, `replaceChildren`, …) or CSS feature (the `inset` shorthand, `aspect-ratio` with nothing to fall back on) on caniuse before using it. | With no build step nothing downlevels the code, and an unsupported call leaves an older phone with a dead page and no message. Known soft spots on Safari 14.0, where the page works but looks worse: flex `gap`, `aspect-ratio` on the weakness badge, `:focus-visible`. |
| Never reorder or remove an entry of `HEROES` or `STAGES`, and never rename a stored save field without a migration. | The save (documented at the top of `js/save.js`) stores heroes and stages by position. Breaking it wipes every player's progress. |
| Change `window.G` or an element id only together with the tests that use it. | `tools/harness.py`, `tools/bot.js` and the page tests drive the game through them. |
| Within one deploy, add exports and data keys; do not rename or remove one that an older copy of another file still reads, and do not make a script need an element or a stylesheet that only the new `index.html` has. Rename in a later deploy, once the old name has no reader. | A browser can hold files of two deploys together for a few minutes. The service worker (`sw.js`) gives a page all its code from the server or all of it from one stored copy, but three cases escape it: a visit it does not control (the first after it ships, a browser without workers), where Pages lets the browser reuse each file for ten minutes; a deploy that lands during the seconds of a load; and two pages opened in the same seconds, one reaching the server and one not. A renamed `TUNING` key read by a stale module turns a cost into `NaN` and a player's gold into 0. |

Stop and ask the owner before: anything that changes the save format, removes something a player can see or do, adds a dependency the game itself loads, or touches deploy settings. Everything else, decide and proceed.

### Held for a later deploy

The last rule above means some clean-ups cannot ride with the change that made them possible. They wait here; do one when its condition holds, and delete its line.

- **Once the painted-effects change has been live for a day:** delete from `css/game.css` the rules only a battle view from before it still reads — the four `.gem.pw1::before` … `.gem.pw3::before` rules, `.fl`, `.fl small`, `.hpwrap .fl`, `.burst`, `.beam`, `.beam.v`, `.gem.flash img`, `.foe.atk`, `.hero.atk`, `#app.shake`, and the keyframes `fl`, `bu`, `beam`, `beamv`, `gf`, `sh` — and from `css/fx.css` the rule `.gem.holds::before{content:none}` that switches the old arrows off.
- **Once the painted-art and chest-interface deploy is a day old:** delete `art/bg.jpg`, `art/gem0.webp` … `art/gem4.webp`, `art/golem.webp` and `art/wyrm.webp`. Nothing in the game loads them any more; the scripts deployed before it do, and a tab left open across the deploy, or a phone still holding those scripts, draws a board of 42 broken gems on a blank stage without them.
- **Once the power-gem-tiers change has been live for a day:** delete from `js/data.js` the `POWER` table and its export, and from `TUNING` the keys `turnSeconds`, `turnWarningSeconds`, `lineGemRunLength` and `prismRunLength`; delete from `js/ui/fx-recipes.js` the recipes `lineBlast` and `prismBlast`; and in `js/ui/battle-view.js` drop `playIfKnown`, playing `powerSpent`, `powerPair` and `sweep` with `playEffect`. Nothing in the game reads the table, the keys or the two recipes; the rules, battle, view and screens deployed before it do, and a table of recipes from before it lacks the three new effects.
- **Once the pictures-ready-before-battle change has been live for a day:** delete `preloadBattle` from `js/art.js` and `preloadEffects` from `js/ui/fx.js`. Only the screens deployed before it import them.
- **Once the change that lets a run go on after two power gems are swapped has been live for a day:** delete `planPowerPair` from `js/rules.js` with its test in `tools/tests/groups.test.mjs`, and the `powerPair` line of `RUN_ENDINGS` in `js/ui/battle-view.js`. Only a `js/battle.js` deployed before it, in which that swap ended the turn, reads them.
- **Once the painted-star change has been live for a day:** delete the gradient `gold` from `index.html`, and from `css/game.css` the selectors `.stars svg`, `.bigstars svg` and `.ring .evo svg`. Only a `js/art.js` deployed before it, which drew the stars as SVG, reads them.
- **Once the change that gives each rooted gem its own picture has been live for a day:** delete `art/ui/vines.webp`. Only a `css/game.css` deployed before it, which laid one wreath over every gem, draws it.
- **Once the change that sets a power gem's numeral into the stone in metal has been live for a day:** delete from `css/fx.css` the rule `.gem .tier.soon`, and `:not(.soon)` from the rule that hides `.tier`. Only a `js/ui/battle-view.js` deployed before it letters the power gem to come.
- **Once the service worker of the installable-app change is live** (the worker gives a page all its code from one deploy; a returning player's first visit after the worker ships is not yet under it, so wait until the worker has been live for a day): collapse the battle's start and end hooks. Drop `onStart` and `onOver` from `js/battle.js`; let `js/main.js` hand over a view whose `battleStarts` shows the battle screen and whose `battleOver` receives the whole result and gives it to the screens. Commit `801d832` did exactly this and was reverted: with an older `js/battle.js` and the new `js/main.js` a battle was won with no card and no reward.

## 2. Commands

```
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
.venv/bin/playwright install --only-shell chromium
npm ci

npm test                 # rules, save and whole battles in Node, under a second
.venv/bin/pytest         # the game in headless Chromium, about two minutes
npm run lint             # ESLint, then Prettier --check
npm run complexity       # lizard: no function above cyclomatic complexity 10 (needs .venv/bin on PATH)
npm run format           # Prettier --write js
python3 -m http.server   # play a local copy; modules do not load from file://
```

CI (`.github/workflows/ci.yml`) runs lint, complexity and both test suites on every pull request, and on `main` after a merge. A red check is yours to fix before you ask for review.

## 3. How to work on a task

1. **Step back before you write code.** State, in the pull request or to the user: what caused the problem at the highest level that explains it, the simplest solution, and what that solution lets you delete. "This function is failing, I'll patch it" is the wrong level; "this happened because X, and X should not happen" is the right one. If an answer you are waiting for could change the design, wait.
2. **Read the real code, never guess it.** Open the module, the payload, the test. An API you assumed is a bug you have not found yet.
3. **Work in a branch, ideally a git worktree,** so `main` stays playable and two tasks never share a tree.
4. **A bug gets a failing test first.** Write the test, run it, see it fail for the right reason, then fix.
5. **Commit small.** One idea per commit. A commit that moves code only moves it — no rename, no reformat, no "while I'm here" — so its diff reads as cut and paste.
6. **Verify before you say done.** Run the four checks in section 2 and look at the real page in a browser at phone size (412×915). Report what you ran and what it printed. If something failed or was skipped, say so; never describe unverified work as finished.
7. **Parallelise independent work.** Separate investigations, reviews and long runs go to subagents or background commands in one dispatch; keep the main thread for deciding.

## 4. Code quality rules

- **One function, one thing, named for it.** If you need a comment to say what a block does, extract and name it.
- **Nothing above cyclomatic complexity 10.** Refactor first, then change. A branch-per-case chain becomes a table (`MOVES`, the skills, the click dispatch are the examples to copy).
- **No duplication.** A block that appears twice becomes one function.
- **Prefer deleting a branch to adding a guard.** A case that cannot happen is removed, not handled. One mechanism per concern: no fallback path "just in case". Every piece must be easy to delete.
- **Names carry their unit and their kind.** `turnsLeft`, `damagePerTurn`, `widthPx`, `timeoutMs`; a boolean reads as a question (`isEvolved`, `hasStarted`). Never a bare `size`, `t` or `m` across a function boundary.
- **Comments say why, never what.** An empty `catch` states what failing there means for the player.
- **Numbers that tune the game live in `TUNING`** (`js/data.js`), and the text the player reads is derived from them, so the two cannot drift.
- **Rules stay pure.** `js/rules.js` has no page, no clock and no `Math.random` (the dice are passed in). `js/battle.js` never touches the page. Code that decides an outcome goes there and gets a Node test.

## 5. Measurements and what enforces them

| What | Tool | Threshold | Enforced |
|---|---|---|---|
| Cyclomatic complexity per function | `lizard` | ≤ 10 | CI |
| Unused or undefined names, empty blocks | ESLint recommended | 0 findings | CI |
| Formatting of `js/` | Prettier (`.prettierrc.json`) | clean | CI |
| Rules, save, battles | `node --test` | all pass | CI |
| The game in a browser; any JS error or 404 fails the test | pytest + Playwright | all pass | CI |
| A refactor changed nothing | `tools.dev.sim` win rates and a screenshot comparison, before vs after | same within noise; pixels identical | you, in the PR description |
| A test can fail | break the behaviour in a scratch copy, watch the test go red | every new test | you, in the PR description |
| Layout on five phone sizes, frame pacing | `tools.dev.layout`, `tools.dev.perf` | no overflow; no frame over 50 ms | you, when you touch layout or drawing |
| Old and new files together | `tools.dev.mixed --pairs` | no mix freezes a battle: each ends on the card with the gold paid, or on the Loading line | you, when a change touches an export, a view event, a recipe or a `TUNING` key |

Recommended next, not yet done: type-checking the modules with `tsc --checkJs` through JSDoc types on the view payloads and the save; a coverage figure from `node --test --experimental-test-coverage` on `rules.js` and `battle.js`.

## 6. Tests

- **A test locks behaviour.** Never assert on the wording of a message, a count, a config value, a URL or a string format. Assert the state the player would notice.
- **Pick the cheapest kind that can see the bug.** A rule or a whole battle: `tools/tests/*.test.mjs` (no browser; a recording view, a hand-moved clock, seeded dice). Something only a page can show — layout, input, saved progress across a reload: `tools/tests/test_*.py` through `tools/harness.py`.
- **No test needs luck.** The page tests play on the same dice every run (`dice_seed` in `tools/harness.py`), so a red one can be run again and stays red. Before you commit a new one, run it on other boards too: `for seed in 1 2 3 4 5; do DICE_SEED=$seed .venv/bin/pytest -k my_test; done`. Lay out the board a test needs (`carry` in the battle's config) rather than hope to be dealt it.
- **Wait on state, not on time.** Use the harness's waits; a fixed sleep is the last resort and says why.
- `tools/dev/` holds reports to read, never tests.
- No test reaches an outside host: the launcher starts Chromium with a resolver rule that sends them all to a local port. Do not add a Playwright route to the launcher: a route switches the browser's HTTP cache off.
- A test of the service worker opens the game with `service_workers="allow"` on `site_copy`, which can drop, hold or redirect a file; `before_load_js=RUNS_AS_INSTALLED_APP` opens it as an installed app.

## 7. Reviews

A review is a logic review first. Before any correctness finding, answer: is this the right, simplest solution for the actual requirement? Name the simplest mechanism that would meet it and what the change builds above that. If the design is wrong, say "rewrite to the simpler one" and write no findings about machinery that should not exist. Correct code for the wrong design is a failed review.

**Dispatch independent reviewers; do not review your own work from your own context.** You wrote it, so you will read what you meant. Before asking a human:

1. Spawn one fresh subagent on the logic and architecture of the diff, and a second on what you touched beside the code (tests, tools, docs, CI). For a change that touches the save, the turn loop or the deploy path, add one briefed only on that risk.
2. Give each the diff and the rules (this file), never your conclusion. Ask for findings it can demonstrate — an input and the wrong result — ranked, with `file:line`.
3. Treat the reports as evidence to check, not orders: reproduce each finding, fix the real ones, and say which you rejected and why.

When you receive a review, verify before you agree. A finding you cannot reproduce gets a question back, not a change.

## 8. Where things are

Imports point one way: `data` → `rules` → `save` → `battle` → `ui/dom` → `art` → `ui/*` → `main`.

- `js/data.js` — tables: heroes, foes, `MOVES`, stages, chapters, `TUNING`.
- `js/rules.js` — pure rules: matching, what a match does to the board, elements, purchases, rewards, tower floors.
- `js/save.js` — the save and its normaliser.
- `js/battle.js` — a battle from first turn to last. After each change of state it calls one method of an injected *view* with plain data and waits for it. The methods are listed in `VIEW_EVENTS`; `setUpBattles` refuses a view that lacks one.
- `js/ui/battle-view.js` — that view in the browser: what each event looks like and how long it takes, plus the player's input.
- `js/ui/fx-recipes.js` — what every effect looks like, as data: `RECIPES` (painted textures from `art/effects/` in motion) and `MOTIONS` (how an element of the page moves). `js/ui/fx.js` plays them on a layer it lays over the battle (`#fx`, with `css/fx.css`, which it loads itself); `js/ui/pace.js` is the speed it all runs at.
- `js/ui/screens.js` — map, heroes, tower, cards. `js/art.js` — every picture. `js/main.js` — wires it together and exposes `window.G`.
- `js/install-offer.js` — pure: which install offer a browser gets. Imports nothing; Node test.
- `js/ui/app-shell.js` — what makes the page an app: registers `sw.js`; compares the code the page was given with the server's once it has loaded and on each return to the tab, which takes the offline copy or shows the new-version note; fetches every picture ahead, in a browser tab too; draws the one note (`#appnote`, buttons `data-note`, placed by the `.appnote` rules in `css/game.css`). Started last in `main.js`: nothing in it may stop the game.
- `everyPicture()` in `js/art.js` and `everyTexture()` in `js/ui/fx-recipes.js` list every picture the game can show, from the tables that draw them. A new family of pictures (a new folder under `art/`, a piece a script draws) goes into one of them, or the game draws it late, and lacks it with no network. What a battle draws also goes into `battlePictures()` in `js/art.js`: `enterBattle` in `js/ui/screens.js` opens a battle once those pictures are there, so start every battle through it, never with `startBattle`. A picture only the stylesheet draws must be on a home screen.
- `sw.js` — the service worker. Before touching it:
  - It never answers code from its copy first. A picture it always does, and asks the server behind the answer.
  - Server or copy is chosen once per page load, on the request for the page; never add a fallback for one code file.
  - It never writes code. The page writes the copy, as one cache entry in one `put`, and only the code it was given.
  - Code is everything not under `art/` that the page asks for while it loads, a stylesheet a script links (`css/fx.css`) included. A new folder of files that are not code (fonts, sounds) must be named in `sw.js` beside `art/`, or those files are absent offline.
  - Do not fetch code after the page has started (a dynamic `import()`, a script or data file fetched at run time) without rethinking it.
  - It is a classic script and cannot import. The cache `emberfall-files`, the entry `code-copy` and the header `X-Server-Only` are written in both `sw.js` and `app-shell.js`, and are a contract with pages of the previous deploy.
  - The page tests run without it unless they pass `service_workers="allow"`.

### Adding or changing an animation

1. Find the event: a hero's gem attack is `heroAttacks`, or `heroSweeps` when a power gem of the hero's colour went off and the hero hits every foe; a power gem going off is `powerGemsSpent`; the player's run of swaps is `groupsGrew` after each swap that matches more, then `runEnds` with how it ended; a special is `heroCasts` (wind-up) then `heroSpecial` (what it did); a foe's move is `foeWindsUp` then `foeActs`. Payloads are plain data: slots, foe indexes, elements, damage.
2. To change how an effect looks, change its entry in `js/ui/fx-recipes.js`; the top of that file lists what a part can say. Tuning or adding an effect is a data change. A texture that is missing is painted with `tools/art/`, never drawn by hand in CSS or SVG.
3. To show an effect, call `playEffect(name, places)` or `playMotion(element, name)` inside that view method, and return or await its promise for as long as the battle must wait: a recipe's `landsMs` is when the effect reaches what it hits, and the rest plays on by itself. Any other wait goes through `wait(ms)` of `js/ui/pace.js`, never a bare `setTimeout`: the tests run the game at twenty times speed.
4. Do not edit `js/battle.js` for a visual. If the animation needs a fact the payload lacks, add the field where the battle calls the view and assert it in `tools/tests/battle.test.mjs`.
5. Animate only `transform` and `opacity`. `playEffect` and `playMotion` already honour `prefers-reduced-motion` and the game speed; an animation made any other way must do both itself.
6. Measure before and after: the length of a plain move at speed 1 must not grow, and `tools.dev.perf` must show no frame over 50 ms. Then watch it at normal speed in a browser.

## 9. The look: one theme, and how to stay inside it

The game has one visual language and every screen speaks it. If you add a hero, a foe, a stage, a chapter, a card or a screen, it must look as if it had always been there. These are rules, with the check that proves each.

**Pictures are painted, never drawn.** Every picture comes from `tools/art/`: a written description in `tools/art/art.json`, painted by an image model with the one shared style sentence, cut and sized by `tools/art/generate.py`. Read `tools/art/README.md` before you add or change one: it has the loop, how to write a description that works, and **the acceptance checks a picture must pass at game size before it is committed**. Do not hand-write SVG art, do not edit a picture in an editor, do not bring in a picture from anywhere else, and do not introduce a second style.

**The interface is an old treasure chest.** Oak boards for surfaces, a thin bevelled metal frame, painted corner brackets as the only ornament, brass plates for the one thing to do next and iron plates for everything else, bars as channels cut into metal, gold lettering for titles. The tokens and components are listed at the top of `css/game.css`; build from them.

| If you add… | You must also… | Check |
|---|---|---|
| a hero | add its entry at the END of `HEROES` (`js/data.js`); paint `heroes/<name in lower case>` with a background in its element's colour; give it a skill with a recipe in `js/ui/fx-recipes.js` | the portrait passes the hero checks in the gallery; `test_pictures.py` and the effects tests pass |
| a foe | add it to `FOES`; paint `foes/<key>` with a `figureScale` between its neighbours'; copy that scale into `FOE_FIGURE_SCALE` in `js/art.js`, which frames the foe in its map bubble; give each of its moves a recipe | it stands beside its chapter's foes in the gallery at the right relative size, on the ground line |
| a stage | add it at the END of `STAGES`; use foes that already exist or add them as above | the map shows its bubble with the foe readable; `tools.dev.sim` shows it is winnable at the level a player reaches it |
| a chapter | add it to `CHAPTERS` with its `bg`; name its look at that index of `STAGE_LOOKS` (`js/art.js`); paint `backgrounds/<look>` (calm dark ground in the bottom third) and `maps/<look>` (a road winding up to a landmark). The stage, the map's painting, its bubbles and the scene on the card before a battle all take their picture from those two files: nothing in `css/game.css` names a chapter. Only if its drifting sparks should not be ember-orange, add a `#stage.<look> .ember` rule beside the three in the stylesheet's last section | a battle and the map in that chapter, at 412×915 and 360×640, in the gallery and in `tools.dev.shots`; `test_pictures.py` asks that every chapter has its own painting behind its map, its bubbles and its foes |
| an element effect or a special | paint an `effects/<name>` on pure black; add ONE recipe entry; never a new animation mechanism | it plays over a bright part of a stage without a glowing rectangle; the turn is not slower |
| text in a new place | set it in `var(--text)`, titles and plates in `var(--serif)`; a rule with `tabular-nums` or the `font:` shorthand also names `lining-nums`, or its numbers hang below the line | the numbers stand as tall as the capitals beside them |
| a card or a screen | build it from `card()` / `fillMain()` and the components (`.panel`, `.btn`, `.btn.alt`, `.well`, `.tag`, `.bar`, `.ring`); add it to `tools/dev/shots.py` | `tools.dev.layout` reports no overflow; contrast at least 4.5:1; every button at least 44 px; look at both phone sizes |

**Rules of the eye** (each was a mistake made once; the long form is in `tools/art/README.md`):
- Judge at the size the game draws it, next to its neighbours. Never at full size, never alone.
- One frame per thing. A portrait in a ring needs no box around the ring.
- An ornament must look like a made object lit from one side. If it reads as a CSS border, a row of dots or a blurred texture, remove it. When in doubt, use less.
- A surface must still read as its material at the size it is used.
- The board and the text are the most readable things on screen. Decoration never wins against them.
- A colour or a surface is added to the tokens, never inside one screen's rules.
- Never name a real game, film or living artist in a prompt, and never copy another game's look, names or wording. Mechanics are fair to learn from; the look is ours.

**Before you call a visual change done:** run `python -m tools.dev.shots` and `python -m tools.dev.layout`, open `tools/art/gallery.html`, and attach what you looked at to the pull request. Say which checks you ran. "It looks good" is not a check.

## 10. Skills worth using, if your setup has them

| When you are about to… | Use |
|---|---|
| design a feature or change behaviour | `superpowers:brainstorming`, then `superpowers:writing-plans` |
| fix a bug or a failing test | `superpowers:systematic-debugging` — evidence before a fix |
| write any fix or feature | `superpowers:test-driven-development` |
| start work that should not disturb `main` | `superpowers:using-git-worktrees` |
| split a task into independent parts | `superpowers:dispatching-parallel-agents` |
| say a task is finished | `superpowers:verification-before-completion` |
| ask for, or answer, a review | `superpowers:requesting-code-review`, `superpowers:receiving-code-review`; `/code-review` on the diff |
| tidy a finished change | `/simplify` |
| restyle a screen | `frontend-design`, inside the theme of section 9 |
| see the page for real | a browser-automation tool (Claude in Chrome, or Playwright through `tools/harness.py`) |
| use a library API you are not sure of | a documentation lookup (Context7) before guessing |

None of these is required. Each one is a faster way to do something section 3 already asks for.

## 11. History worth knowing

The game began as one 187 KB `index.html` written in a Claude artifact. On 2027-01-01 it was reviewed by two independent agents and restructured in this order, which is the order to copy for any large change: a test suite first; then six bug fixes, each behind a failing test; then deletion of the cloud-save and legacy-save code; then the split into modules as pure moves; then the separation of battle rules from the page — the suite green after every commit, and win rates and screenshots compared before and after. Pull request #1 carries the details.

The first art was SVG drawn path by path inside the code: about a third of the game's size, and stiff. Pull request #2 replaced the technique, not the drawings: every picture is now painted from a description by `tools/art/`, the interface was rebuilt as one treasure-chest theme from tokens and components, and battle events play painted effects from a table of recipes. What was learned while doing it is written where you will need it: the acceptance checks in `tools/art/README.md`, the theme rules in section 9, the animation steps in section 8.
