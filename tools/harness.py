"""The one launcher for the Emberfall tests and dev reports.

It serves the repository root on a free local port, opens the game in
Playwright's Chromium at phone size and hands back a `Game` to drive it.
Everything goes through the `window.G` hooks that index.html exposes.
A test that has to change a file of the game asks for `serve_site_copy`.
"""
from __future__ import annotations

import os
import shutil
import socket
import threading
import time
from contextlib import ExitStack, contextmanager, suppress
from dataclasses import dataclass, field
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Callable, Iterator

from playwright.sync_api import Browser, Page, Request, Response, sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
BOT_JS = Path(__file__).with_name("bot.js")
PHONE_VIEWPORT = {"width": 412, "height": 915}
# Nothing in the game takes this long, except the waits that name their own limit.
WAIT_TIMEOUT_MS = 10_000
# A page that waits for the font host takes as long to load as that host takes to answer.
WEB_FONT_TIMEOUT_MS = 90_000
# Battle animations sleep for `ms * speed`; 1 is what a player sees.
FAST_SPEED = 0.05
# The turn timer redraws its bar every 100 ms, so a running timer has moved within this.
TIMER_SETTLE_MS = 400
# GitHub Pages serves the game under this folder, not at the root of its host,
# and lets a browser reuse each file for this long without asking again.
PAGES_FOLDER = "emberfall"
PAGES_MAX_AGE_S = 600
# The header the page puts on a request meant for the server itself, which the service worker
# leaves alone (ASK_SERVER_ONLY in js/ui/app-shell.js, SERVER_ONLY in sw.js).
SERVER_ONLY_HEADER = "X-Server-Only"
# The entry of the browser's cache storage in which a page keeps the code the game opens from with
# no network (CODE_COPY in js/ui/app-shell.js and in sw.js).
CODE_COPY_ENTRY = "code-copy"
TIMER_BAR = "document.getElementById('timer').firstElementChild.style.transform"

SET_TAB_HIDDEN = """hidden => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => hidden});
    document.dispatchEvent(new Event('visibilitychange'));
}"""

# Two side-by-side gems whose swap lines nothing up, as [cellA, cellB].
FIND_SWAP_WITHOUT_MATCH = """() => {
    const board = G.S.board, cols = BOT.boardCols();
    for (let cell = 0; cell + 1 < board.length; cell++) {
        const isRowEnd = (cell + 1) % cols === 0;
        if (isRowEnd || board[cell] === board[cell + 1]) continue;
        const swapped = board.slice();
        [swapped[cell], swapped[cell + 1]] = [swapped[cell + 1], swapped[cell]];
        if (!G.findMatches(swapped).cells.size) return [cell, cell + 1];
    }
}"""

# Resolves once the game can open with no network: the worker controls the page, the page has
# compared its code with the server's and there is a copy of the code, the page has fetched every
# picture ahead if it is in sight, and the worker holds every picture the page has asked for. Only
# promises can say so, and page.wait_for_function does not wait for one: this polls in the page,
# and gives up after the time it is handed.
GAME_IS_KEPT_FOR_OFFLINE = """async ([timeoutMs, codeCopyEntry]) => {
    const shell = await import('./js/ui/app-shell.js');
    let hasPageDoneItsPart = false;
    const watchThePage = () => Promise.all([shell.comparedAtLoad, document.hidden || shell.everyPictureKept]).then(() => { hasPageDoneItsPart = true; });
    const isKept = async () => {
        const loaded = performance.getEntriesByType('resource').map(entry => entry.name);
        const pictures = loaded.filter(url => url.startsWith(new URL('art/', location.href).href));
        const copies = await Promise.all([codeCopyEntry, ...pictures].map(url => caches.match(url)));
        return hasPageDoneItsPart && navigator.serviceWorker.controller !== null && copies.every(Boolean);
    };
    const deadlineMs = performance.now() + timeoutMs;
    let isWatching = false;
    while (!(await isKept())) {
        if (performance.now() > deadlineMs) throw new Error('the game is not kept for offline play');
        if (!isWatching && shell.comparedAtLoad !== null) isWatching = Boolean(watchThePage());
        await new Promise(resolve => setTimeout(resolve, 20));
    }
}"""

# What Chromium sends a page it is ready to install: an event that keeps the only way to open the
# browser's install dialog. No test can make a browser send the real one.
BROWSER_IS_READY_TO_INSTALL = """() => {
    window.installDialogsOpened = 0;
    const ready = new Event('beforeinstallprompt', {cancelable: true});
    ready.prompt = async () => { window.installDialogsOpened++; };
    window.dispatchEvent(ready);
}"""
# What the page does each time the player comes back to the tab, called directly so that the caller
# can wait for its end: when it finds nothing new there is no change on the page to wait for.
COMPARE_WITH_SERVER = "import('./js/ui/app-shell.js').then(shell => shell.compareWithServer())"
# What iOS sets on a page opened from the home screen: the game then knows it runs installed.
# Headless Chromium will not emulate the display mode an installed app has elsewhere.
RUNS_AS_INSTALLED_APP = "Object.defineProperty(navigator, 'standalone', {value: true})"
SAFARI_ON_IPHONE = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
)

SaveEdit = Callable[[dict], None]


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):  # noqa: A002 - signature of the base class
        """Drop the access log: it would bury the test output."""

    def handle(self):
        """A page that closes while a picture is still arriving hangs up on it; nothing went wrong."""
        with suppress(ConnectionError):
            super().handle()


@dataclass
class _Faults:
    """What a test has asked the server of a copy to do wrong."""

    max_age_s: int = PAGES_MAX_AGE_S
    asked_files: list[str] = field(default_factory=list)
    refused_files: set[str] = field(default_factory=set)
    redirects: dict[str, str] = field(default_factory=dict)
    held_file: str | None = None
    holds_server_only_requests_only: bool = False
    is_holding: threading.Event = field(default_factory=threading.Event)
    is_released: threading.Event = field(default_factory=threading.Event)


class _PagesHandler(_QuietHandler):
    """Answers as GitHub Pages does, except where `faults` says otherwise."""

    faults: _Faults

    def end_headers(self):
        self.send_header("Cache-Control", f"max-age={self.faults.max_age_s}")
        super().end_headers()

    def do_GET(self):
        file = self.path.partition("?")[0].removeprefix(f"/{PAGES_FOLDER}/")
        self.faults.asked_files.append(file)
        if self._is_held(file):
            self.faults.is_holding.set()
            self.faults.is_released.wait(WAIT_TIMEOUT_MS / 1000)
        # Looked at after the hold, so that a test can make the network fail for a request already on its way.
        if file in self.faults.refused_files:
            # Hanging up without an answer is what a dropped connection looks like to the browser.
            self.close_connection = True
            return
        if file in self.faults.redirects:
            self.send_response(302)
            self.send_header("Location", self.faults.redirects[file])
            self.end_headers()
            return
        super().do_GET()

    def _is_held(self, file: str) -> bool:
        is_asked_of_server_only = SERVER_ONLY_HEADER in self.headers
        is_kind_held = is_asked_of_server_only or not self.faults.holds_server_only_requests_only
        return file == self.faults.held_file and is_kind_held


@contextmanager
def serve_folder(folder: Path, handler_class: type = _QuietHandler) -> Iterator[str]:
    """Serve `folder` on a free port; yields its base URL."""
    handler = partial(handler_class, directory=str(folder))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        server.server_close()


def serve_repo():
    return serve_folder(REPO_ROOT)


@dataclass
class SiteCopy:
    """A served copy of the game: a test may edit the files under `folder`."""

    folder: Path
    base_url: str
    faults: _Faults

    def pictures_asked_for(self) -> set[str]:
        """The pictures the server has been asked for so far, each named once.

        Not a count of requests: a first visit asks for the pictures of its first screen a second
        time, through the worker, whenever the worker takes control of the page.
        """
        return {file for file in self.faults.asked_files if file.startswith("art/")}

    def refuse(self, file: str) -> None:
        """Drop the connection on every later request for `file`, as a failing network does."""
        self.faults.refused_files.add(file)

    def give_again(self, file: str) -> None:
        """The network is back for `file`."""
        self.faults.refused_files.discard(file)

    def let_nothing_be_reused(self) -> None:
        """Answer as if the ten minutes were already over: what a browser has kept, it must ask about again.

        That is a player who comes back later than ten minutes after the last visit.
        """
        self.faults.max_age_s = 0

    def roll_back_to_before_the_app_shell(self) -> None:
        """Make the copy the deploy before the service worker: the same game with no worker and no app shell.

        Its files are dated an hour ago, so that the deploy that follows is newer to the second.
        """
        (self.folder / "sw.js").unlink()
        main = self.folder / "js" / "main.js"
        main.write_text("\n".join(line for line in main.read_text().splitlines() if "AppShell" not in line))
        an_hour_ago_s = time.time() - 3600
        os.utime(main, (an_hour_ago_s, an_hour_ago_s))

    def deploy_the_app_shell(self) -> None:
        """Put back what `roll_back_to_before_the_app_shell` took out, as the merge that shipped it did."""
        for file in ("sw.js", "js/main.js"):
            shutil.copyfile(REPO_ROOT / file, self.folder / file)

    def redirect(self, file: str, to: str) -> None:
        """Answer every later request for `file` with a redirect to `to`."""
        self.faults.redirects[file] = to

    def hold(self, file: str) -> None:
        """Keep the next requests for `file` unanswered until `release`."""
        self.faults.held_file = file

    def hold_server_only_request(self, file: str) -> None:
        """Keep the page's next server-only requests for `file` unanswered until `release`."""
        self.faults.held_file = file
        self.faults.holds_server_only_requests_only = True

    def wait_until_holding(self) -> None:
        assert self.faults.is_holding.wait(WAIT_TIMEOUT_MS / 1000), "no such request arrived"

    def release(self) -> None:
        self.faults.is_released.set()

    def deploy(self, file: str, appended_js: str) -> None:
        """Change one script of the copy, or add it, as a merge to main does to the real one."""
        with (self.folder / file).open("a") as script:
            script.write(f"\n{appended_js}\n")


@contextmanager
def serve_site_copy(parent: Path) -> Iterator[SiteCopy]:
    """Copy the game into `parent` and serve it as GitHub Pages does: under a folder, each file
    reusable by the browser for ten minutes."""
    folder = parent / PAGES_FOLDER
    not_the_game = shutil.ignore_patterns(".*", "node_modules", "tools", "shots")
    shutil.copytree(REPO_ROOT, folder, ignore=not_the_game)
    faults = _Faults()
    handler_class = type("_CopyHandler", (_PagesHandler,), {"faults": faults})
    with serve_folder(parent, handler_class) as host_url:
        try:
            yield SiteCopy(folder, f"{host_url}/{PAGES_FOLDER}", faults)
        finally:
            # A request still held would keep its thread, and the server's shutdown, waiting.
            faults.is_released.set()


class _OutsideWorld:
    """Every host but this machine, as a test's browser finds it: one local port.

    The browser is launched with a resolver rule that sends every other host here, so no test
    reaches an outside service, and the page must do without its web font, which is decoration.
    Each caller is hung up on at once; while `holds_callers` is set it is let in and never
    answered, which is a network that takes a request and gives nothing back. This is the one
    place that decides what outside hosts a test can reach. It is done at launch and not with a
    Playwright route because a route switches the browser's HTTP cache off, and a player's
    browser has one.
    """

    def __init__(self):
        self.holds_callers = False
        self._held: list[socket.socket] = []
        self._listener = socket.create_server(("127.0.0.1", 0))
        self.resolver_rule = f"MAP * 127.0.0.1:{self._listener.getsockname()[1]}, EXCLUDE 127.0.0.1"
        threading.Thread(target=self._receive_callers, daemon=True).start()

    def _receive_callers(self) -> None:
        # Ends when the listener is closed, which makes accept() raise.
        with suppress(OSError):
            while True:
                caller, _ = self._listener.accept()
                if self.holds_callers:
                    self._held.append(caller)
                else:
                    caller.close()

    def let_go(self) -> None:
        """Hang up on every caller being held, and on the ones to come."""
        self.holds_callers = False
        while self._held:
            self._held.pop().close()

    def close(self) -> None:
        self.let_go()
        self._listener.close()


# The outside world each launched browser was given. One that reaches the real one has no entry.
_OUTSIDE_OF: dict[Browser, _OutsideWorld] = {}


@contextmanager
def launch_browser(reaches_outside_hosts: bool = False) -> Iterator[Browser]:
    """Chromium that finds no host but this machine, unless a report asks for the real web fonts."""
    with sync_playwright() as playwright, ExitStack() as cleanup:
        resolver = []
        if not reaches_outside_hosts:
            outside = _OutsideWorld()
            cleanup.callback(outside.close)
            resolver = [f"--host-resolver-rules={outside.resolver_rule}"]
        browser = playwright.chromium.launch(args=resolver)
        cleanup.callback(browser.close)
        if not reaches_outside_hosts:
            _OUTSIDE_OF[browser] = outside
            cleanup.callback(_OUTSIDE_OF.pop, browser)
        yield browser


def played(
    cleared_stages: int = 0,
    hero_level: int = 1,
    heroes_evolved: bool = False,
    all_recruited: bool = False,
    **fields,
) -> SaveEdit:
    """Progress to lay over the game's own fresh save before a test starts.

    `fields` overwrite top-level save entries such as gold, shards or team.
    """

    def edit(save: dict) -> None:
        save["seen"] = 1
        for hero in save["heroes"]:
            hero["lv"] = hero_level
            hero["ev"] = int(heroes_evolved)
            if all_recruited:
                hero["own"] = 1
        for stage in save["stages"][:cleared_stages]:
            stage.update(c=1, s=3)
        save.update(fields)

    return edit


class Game:
    """One open game page, plus every problem the page reported."""

    def __init__(self, page: Page, base_url: str, loaded_when: str = "load"):
        self.page = page
        self.base_url = base_url
        self.loaded_when = loaded_when
        self.problems: list[str] = []
        page.on("pageerror", lambda error: self.problems.append(f"pageerror: {error}"))
        page.on("requestfailed", self._note_failed_request)
        page.on("response", self._note_error_response)

    def forgive(self, file: str) -> None:
        """Take off the list the failures to load `file`, which the test caused on purpose."""
        expected = [problem for problem in self.problems if file in problem]
        assert expected, f"{file} was expected not to load, and did"
        self.problems = [problem for problem in self.problems if problem not in expected]

    def _is_file_the_game_needs(self, request: Request) -> bool:
        # What the page asks of the server itself (is there newer code? may I keep this?) it can do
        # without: with no network those requests fail, and the game is none the worse.
        is_question = SERVER_ONLY_HEADER.lower() in request.headers
        return request.url.startswith(self.base_url) and not is_question

    def _note_failed_request(self, request: Request) -> None:
        # A reload cancels whatever the page was still fetching; that is not a
        # failed load. A missing file answers 404 and is caught as a response.
        was_cancelled = request.failure == "net::ERR_ABORTED"
        if self._is_file_the_game_needs(request) and not was_cancelled:
            self.problems.append(f"request failed: {request.url} ({request.failure})")

    def _note_error_response(self, response: Response) -> None:
        if self._is_file_the_game_needs(response.request) and response.status >= 400:
            self.problems.append(f"HTTP {response.status}: {response.url}")

    def open(self, save: SaveEdit | None = None) -> None:
        """Boot the game, on a fresh profile or on `save` laid over one."""
        self.page.goto(f"{self.base_url}/index.html", wait_until=self.loaded_when)
        self._wait_ready()
        if save:
            self._boot_from(save)

    def _boot_from(self, save: SaveEdit) -> None:
        # The game writes and re-reads the save itself, so the harness never
        # has to know the storage key or the save schema.
        edited = self.js("G.save")
        save(edited)
        self.js("save => { G.save = save; G.persist(); }", edited)
        self.reload()

    def reload(self) -> None:
        self.page.reload()
        self._wait_ready()

    def _wait_ready(self) -> None:
        self.page.wait_for_function("window.G")
        self.page.add_script_tag(path=BOT_JS)
        self.set_speed(FAST_SPEED)

    def js(self, expression: str, arg=None):
        return self.page.evaluate(expression, arg)

    def wait_for(self, expression: str, timeout_ms: float | None = None) -> None:
        self.page.wait_for_function(expression, timeout=timeout_ms)

    def set_speed(self, speed: float) -> None:
        self.js("speed => BOT.setSpeed(speed)", speed)

    def start_battle(self, config_js: str) -> None:
        """Start the battle described by a JS expression, e.g. `G.stageCfg(3)`."""
        self.js(f"G.startBattle({config_js})")
        self.wait_player_turn()

    def wait_player_turn(self) -> None:
        self.wait_for("G.S && G.S.phase === 'player'")

    def _wait_turn_played_out(self) -> None:
        self.wait_for("G.S.phase === 'player' || G.S.phase === 'over'")

    def play_best_move(self) -> None:
        """Make the bot's best swap and wait until the turn has played out."""
        self.js("() => BOT.playTurn(1)")
        self._wait_turn_played_out()

    def fire_special(self, slot: int) -> None:
        """Fill the charge of the hero in `slot` and fire the special."""
        self.js("async slot => { G.S.charges[slot] = 100; await G.special(slot); }", slot)
        self._wait_turn_played_out()

    def swap_without_match(self) -> list[int]:
        return self.js(FIND_SWAP_WITHOUT_MATCH)

    def enter_next_stage(self) -> None:
        """From the map: open the next uncleared stage and start its battle."""
        self.page.click(".node.next")
        self.page.click("#fight")
        self.wait_player_turn()

    def wait_until_kept_offline(self) -> None:
        """Wait until what this page loaded is kept for a visit with no network."""
        self.js(GAME_IS_KEPT_FOR_OFFLINE, [WAIT_TIMEOUT_MS, CODE_COPY_ENTRY])

    def leave_tab(self) -> None:
        self.js(SET_TAB_HIDDEN, True)

    def return_to_tab(self) -> None:
        self.js(SET_TAB_HIDDEN, False)

    def turn_timer_is_running(self) -> bool:
        # A stopped timer has no state to read: only the bar standing still shows it.
        bar_before = self.js(TIMER_BAR)
        self.page.wait_for_timeout(TIMER_SETTLE_MS)
        return self.js(TIMER_BAR) != bar_before

    def run_bot(self, config_js: str = "null", **options) -> dict:
        """Let the bot play the current battle, or `config_js`, to its end."""
        return self.js(f"options => BOT.run({config_js}, options)", options)


# Mulberry32: a small generator whose whole state is one number.
SEEDED_DICE = """seed => {
    let state = seed;
    Math.random = () => {
        state = (state + 0x6D2B79F5) | 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
}"""


@contextmanager
def open_game(
    browser: Browser,
    base_url: str,
    save: SaveEdit | None = None,
    viewport: dict = PHONE_VIEWPORT,
    font_host_hangs: bool = False,
    page_load_timeout_ms: int = WAIT_TIMEOUT_MS,
    before_load_js: str | None = None,
    dice_seed: int | None = None,
    **context_options,
) -> Iterator[Game]:
    """`context_options` go to Playwright's `new_context`, e.g. `user_agent`.

    With a `dice_seed` the game rolls the same numbers each time: the same boards, the same gems falling in, the
    same rewards. Nothing but the rules of a battle and its rewards reads `Math.random`, so the order holds.

    `before_load_js` runs in every page before its own scripts, e.g. `RUNS_AS_INSTALLED_APP`.

    The game's service worker (sw.js) is blocked unless a test asks for it with
    `service_workers="allow"`: it answers for the server, so a test that is not
    about it should not have it between the page and the files.

    With `font_host_hangs` the font host takes the page's request and never answers. The page's
    load event then waits for ever, so the page counts as open as soon as it has been fetched.
    Every outside host hangs, for every page of this browser, until this one is closed.
    """
    context_options.setdefault("service_workers", "block")
    context = browser.new_context(
        viewport=viewport, device_scale_factor=2, is_mobile=True, has_touch=True, **context_options
    )
    context.set_default_timeout(WAIT_TIMEOUT_MS)
    context.set_default_navigation_timeout(page_load_timeout_ms)
    if dice_seed is not None:
        context.add_init_script(f"({SEEDED_DICE})({dice_seed})")
    if before_load_js:
        context.add_init_script(before_load_js)
    if font_host_hangs:
        _OUTSIDE_OF[browser].holds_callers = True
    try:
        game = Game(context.new_page(), base_url, loaded_when="commit" if font_host_hangs else "load")
        game.open(save)
        yield game
    finally:
        context.close()
        if font_host_hangs:
            _OUTSIDE_OF[browser].let_go()


@contextmanager
def game_session(web_fonts: bool = False) -> Iterator[Callable]:
    """For dev reports: yields `open_game` bound to a live server and browser.

    Only a screenshot meant to show the real lettering asks for `web_fonts`: the browser then
    reaches the font host, and a page is given as long to load as that host may take.
    """
    page_load_timeout_ms = WEB_FONT_TIMEOUT_MS if web_fonts else WAIT_TIMEOUT_MS
    with serve_repo() as base_url, launch_browser(reaches_outside_hosts=web_fonts) as browser:
        yield partial(open_game, browser, base_url, page_load_timeout_ms=page_load_timeout_ms)
