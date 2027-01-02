# Emberfall

A single-player match-3 hero RPG that runs in the browser, with no purchases.

Swipe gems (diagonals included) to power a team of five heroes through three chapters (Ashen Vale, Frostfang Peaks and Thornwild), then climb the Endless Tower.

## Play

Open https://milesdessy.github.io/emberfall/ in any modern browser. It's made for phones but works on desktop too.

Progress saves in your own browser, so each device keeps its own save.

### Install as an app, play offline

The game can be installed like an app: it then opens full screen from its own icon, and it opens with no network.

- **Android (Chrome), and Chrome or Edge on a computer:** the map shows "Play Emberfall as an app"; tap **Install**. If you turned the offer down, the browser's own menu still has *Install app* (on Android, *Add to Home screen*).
- **iPhone and iPad:** open the game in Safari, tap **Share**, then **Add to Home Screen**.

Once you have opened the game with a network, it opens without one, installed or not. The game keeps a copy of itself in the first seconds after it appears; if the connection fails it just then, it tries again each time you come back to it.

- **Installed**, the game fetches every one of its pictures the first time it is opened with a network (about 2 MB, a few at a time, never during a battle): after that the whole game plays with no network, chapters you have not reached included.
- **In a browser tab** it keeps only what it has shown you: with no network, a chapter you have never entered shows its battles without their background and foes until you are online again.

The installed app and the browser tab share one save on Android and on a computer; on an iPhone the installed app keeps a save of its own, so install before you play far.

When a new version is released while the game is open, a note on the map says so, with a **Reload** button. Nothing reloads by itself.

## Files

- `index.html`: the page's markup; it loads `css/game.css` and `js/main.js`
- `css/game.css`: every style but the battle's effects, which are in `css/fx.css` (loaded by `js/ui/fx.js`, with the layer it plays them on). It opens with the interface's theme, an old treasure chest (oak panels in a thin metal frame with painted corner brackets, brass and iron plates, bars cut into metal, pictures set in a medallion), as a short list of tokens and components; the rest of the file places them, one screen after another, and ends with the rules an older battle view still reads
- `manifest.webmanifest`: what a browser reads to install the game (name, icons, colours, the address it opens)
- `sw.js`: the service worker that lets the game open with no network (see "The service worker" below)
- `js/`: the game, as ES modules the browser loads directly (there is no build step). Listed from the bottom up: each one imports only from those above it:
  - `data.js`: heroes, foes, their moves, stages, chapters, and `TUNING`, the table of every number that sets how a fight or a reward plays out
  - `install-offer.js`: which offer to install the game a browser gets, decided from facts about it; it imports nothing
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
  - `ui/app-shell.js`: what makes the page an app: it starts the service worker, takes the copy of the code the game opens from with no network, fetches every picture ahead, and draws the note that offers to install the game or to reload it
  - `main.js`: wires the battle to its view, the clock and the dice, then starts the game
- `art/`: the painted pictures, each named after what it shows: `heroes/<name>.webp`, `foes/<key>.webp`, `gems/<element>.webp`, `backgrounds/<stage look>.webp`, `effects/<texture>.webp`, `maps/<chapter>.webp` (the painting behind a chapter's road), `ui/<piece>.webp` (the interface: the wordmark, the medallion ring, the corner bracket, the oak, iron and brass surfaces, the coin, the shard and the chest), and the app's icon in `icons/`
- `tools/`: the test suite and the development reports (see below)

## The service worker

`sw.js` lets the game open with no network. The server is always asked first, with the browser's own cache bypassed; a copy answers only when the server cannot be reached. It never answers from its copy first, because a merge to `main` is the deploy and players must get it. It has no list of files and no version number: nothing in it changes when a file is added.

Two rules keep a player from running two versions of the code together (the code is everything but the pictures under `art/`):

- **Reading: one choice per page load.** When the page itself is asked for and the server answers, every code file of that load comes from the server, and one the server cannot deliver is a failed request: the page stays on its "Loading…" line, which tells the player to reload. When the server cannot be reached for the page, every code file comes from the copy. The worker remembers the choice in one variable; restarted, it has forgotten and gives code from the server or not at all.
- **Writing: the page takes the copy, whole.** The worker never writes code. A page that has started reads back the files it was given (the browser kept them; `cache: 'force-cache'`), reads the same files from the server once more and, only if every text is the same, stores all of it as one cache entry (`code-copy` in the cache `emberfall-files`) with one write. The copy is therefore the code of one page that started, or still the copy before. A load that fails half-way, or a deploy that lands while a page is starting, changes nothing. The page compares once it has loaded and again on every return to the tab, so a request lost at load costs the copy one return to the tab, not one more visit. The copy is there a few requests after the load event (about four answer-times on the test server), not at the moment the page appears.

Pictures are kept one by one as they are fetched, and a kept one answers at once: an old picture beside a new one breaks nothing, and a figure that waited for the server would appear in the middle of a fight. The server is asked behind the answer, so a picture painted anew shows the time after. The game fetches all of them ahead (two megabytes), so that the worker holds them: the list is `everyPicture()` in `js/art.js` and `everyTexture()` in `js/ui/fx-recipes.js`, both taken from the tables that draw the pictures, so a hero, a foe, a chapter or an effect added to the game is fetched without a line anywhere else. It asks for one picture at a time, a fifth of a second apart, not during a battle and not while the page is hidden, and never again for one the worker already holds. A battle does not count on that: it fetches what it will show while the player picks a team, and opens once those pictures are there, or after eight seconds without them (`enterBattle` in `js/ui/screens.js`).

The code is whatever the page asks for while it loads, a stylesheet a script adds included: `css/fx.css`, which `js/ui/fx.js` links itself, is in the copy with the rest. On a load from the server it comes from the server or not at all, like every code file; the effects are written to play without it.

- **While developing**, the worker always fetches your latest file, so an edit shows on a plain reload. To take it out of the way altogether: in Chrome's DevTools, *Application → Service workers → Bypass for network* (or *Unregister*, then *Application → Storage → Clear site data*); a forced reload (Shift+Reload) loads one page without it. It only starts on `https` or `localhost`.
- **A new folder of files that are not code** (fonts, sounds) must be named in `sw.js` beside `art/`. Until it is, the worker treats those files as code: served from the server only, and absent with no network, because the copy of the code holds text.
- **The "new version" note** is not driven by a version file, and not by the worker. It comes from the same comparison (`compareWithServer` in `js/ui/app-shell.js`): the page remembers the text of the code it was given (`.html`, `.css`, `.js`) and, once it has loaded and each time the tab becomes visible again, asks the server for the same files; if any text differs it shows the note. To see it locally: open the game, change any script, switch to another tab and back.
- **`X-Server-Only`** is the header the page puts on a request meant for the server itself: the question above, and the second reading before it takes the copy. The worker leaves those requests alone.
- **Where two versions can still meet:** on a visit the worker does not control (the first one after it ships, a browser without workers), where the host's ten-minute cache applies as before; when a deploy lands during the seconds of a load, since the server itself then gives files of both; and when two pages open in the same seconds, one reaching the server and one not, since they share the worker's one variable. `CLAUDE.md`, section 1, says what that asks of a change.
- **What a page costs the server:** besides its own files, each load sends one conditional request per code file (eighteen today, answered 304 with no body when nothing changed), and each return to the tab sends the same again. An installed game's first launch also fetches the pictures it has not shown yet: 1.6 MB after a first screen, out of a list of 65 pictures and 2 MB.
- **The install offer** comes from Chromium's `beforeinstallprompt` event, which a test cannot trigger; the page tests send a stand-in. After a change to it, check by hand on a phone.
- **The note** that carries the offer, the iOS hint and the word of a new version is one `.panel` with a brass `.btn` for the thing to do and an iron `.btn.alt` for turning it down; `js/ui/app-shell.js` builds it and three rules in `css/game.css` place it. `tools.dev.shots` photographs all three and `tools.dev.layout` measures the widest.
- **The tests** run without the worker: `tools/harness.py` blocks it unless a test asks for it (`service_workers="allow"`). `serve_site_copy` serves a copy of the game as GitHub Pages serves it; a test may change its files, make its server drop one, redirect an address, or hold a request. `before_load_js=RUNS_AS_INSTALLED_APP` opens the game as an installed app.
- **No test reaches an outside host.** The launcher starts Chromium with a resolver rule that sends every host but this machine to one local port, which hangs up on each caller, or, for the test of a font host that never answers (`font_host_hangs=True`), holds it for ever. It is a rule at launch and not a Playwright route because a route switches the browser's HTTP cache off, and the worker's tests need the cache a player has. Only `tools.dev.shots --web-fonts` launches a browser without the rule.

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

GitHub Actions runs the checks and both test suites on every pull request, and on `main` after a merge. `CLAUDE.md` holds the rules for changing the game, written for AI agents and useful to people.

- `tools/tests/*.test.mjs`: the rules, the save and whole battles (`js/rules.js`, `js/save.js`, `js/battle.js`), run by Node's own test runner with no browser and nothing to install. The battles are fought against a view that shows nothing, with a clock the test moves by hand and seeded dice.
- `tools/tests/test_*.py`: what the game must keep doing in the page. They cover booting and saved progress, the path from the map into a battle and back, the battle rules, the Endless Tower, leaving and returning to the tab, spending gold and shards, the layout the player relies on (a foe fills its bubble on the map, the foes get the stage's height, a number never covers the health text), installing the game, and playing with no network. A test also fails if the page throws a JavaScript error or one of the game's own files fails to load. GitHub Actions runs both sets on every push.
- `tools/bot.js`: the auto-player that the launcher injects into the page (`BOT.best()`, `BOT.playTurn()`, `BOT.run()`); `swapsPerTurn` says how many swaps it makes in a turn.
- `tools/dev/`: reports to read, not tests:

```
.venv/bin/python -m tools.dev.sim stages 0,7,14 --level 8   # bot win rate per stage
.venv/bin/python -m tools.dev.sim tower --level 10          # how high the bot climbs
.venv/bin/python -m tools.dev.sim tower --level 10 --swaps 6 # the same for a player who keeps a run going
.venv/bin/python -m tools.dev.layout                        # overflow and foe fit on five phone sizes
.venv/bin/python -m tools.dev.shots shots/ui                # every screen and card on two phone sizes, as PNG (--web-fonts to show the real lettering)
.venv/bin/python -m tools.dev.perf                          # frame pacing and idle drawing
.venv/bin/python -m tools.dev.mixed                         # old and new files together: no mix may freeze a battle
```

The code under `js/` is laid out by [Prettier](https://prettier.io) with the settings in `.prettierrc.json` (`npx prettier --write js`); `data.js` is a table kept one entry to a line by hand and is left alone.
