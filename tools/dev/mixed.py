"""Old and new files together: does a battle still reach its card with the gold paid, or the page say it cannot load?

A browser can hold files of two deploys for a few minutes (CLAUDE.md, section 1, last rule). For every file
that differs from the deployed version this serves the old copy of it with the new rest, then the new copy of it
with the old rest, and plays a battle the way a player does. A mix that freezes a battle is what to look for.

    python -m tools.dev.mixed                  # each changed file old, then each changed file alone new
    python -m tools.dev.mixed --pairs          # also every pair of old files
    python -m tools.dev.mixed --old <revision> # the deployed version to mix with (default: main)
    python -m tools.dev.mixed --only recipes   # only the mixes whose name has that in it
"""
import argparse
import itertools
import subprocess
import sys

from tools.harness import PHONE_VIEWPORT, REPO_ROOT, Game, launch_browser, played, serve_repo

CODE_PATHS = ["js", "css", "index.html"]
CONTENT_TYPES = {"html": "text/html", "js": "text/javascript", "css": "text/css"}
BOOT_TIMEOUT_MS = 6_000
# Plays stage 0 through window.G alone, so that it drives the old game and the new one alike. Each turn it
# puts a power gem into the match it is about to make, so that the effects of a power gem are played. Where
# a turn goes on after the first swap, it is ended as a player ends it: by a swap that matches nothing.
PLAY_A_BATTLE = """async () => {
    const pause = ms => new Promise(done => setTimeout(done, ms));
    const isHeld = cell => G.S.ice[cell] || G.S.vine[cell] || (G.S.run && G.S.run.matched.has(cell));
    const matchedAfter = (a, b) => {
        const board = G.S.board.slice();
        [board[a], board[b]] = [board[b], board[a]];
        return G.findMatches(board).cells;
    };
    const pairs = () => G.S.board.flatMap((_, cell) => [cell + 1, cell + 7]
        .filter(other => other < G.S.board.length && !(other === cell + 1 && other % 7 === 0))
        .filter(other => !isHeld(cell) && !isHeld(other) && !(G.S.pw[cell] && G.S.pw[other]))
        .map(other => [cell, other]));
    const matchedNow = () => (G.S.run ? G.S.run.matched.size : 0);
    const settled = async () => {
        for (let waitedMs = 0; waitedMs < 8000; waitedMs += 10) {
            if (G.S.phase === 'player' || G.S.phase === 'over') return true;
            await pause(10);
        }
        return false;
    };
    G.setSpeed(0.02);
    const goldBefore = G.save.gold;
    G.startBattle(G.stageCfg(0));
    for (let turn = 0; turn < 80; turn++) {
        if (!(await settled())) return {frozenIn: G.S.phase};
        if (G.S.phase === 'over') break;
        const swap = pairs().find(([a, b]) => matchedAfter(a, b).size > 0);
        if (!swap) return {frozenIn: 'no move'};
        const powered = [...matchedAfter(...swap)].find(cell => !swap.includes(cell));
        G.S.pw[powered] = 1;
        G.trySwap(...swap);
        await pause(20);
        if (G.S.phase === 'run') await G.trySwap(...pairs().find(([a, b]) => matchedAfter(a, b).size <= matchedNow()));
    }
    await pause(300);
    return {hasCard: !!document.getElementById('cont'), goldPaid: G.save.gold - goldBefore};
}"""


def _git(*args):
    return subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True, check=True).stdout


def _changed_files(old_revision):
    """The code files that exist in both versions and differ."""
    names = _git("diff", "--name-only", "--diff-filter=M", old_revision, "--", *CODE_PATHS).decode().split()
    return {name: _git("show", f"{old_revision}:{name}") for name in names}


def _outcome(browser, base_url, old_files, old_names):
    context = browser.new_context(
        viewport=PHONE_VIEWPORT, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block"
    )
    context.set_default_timeout(BOOT_TIMEOUT_MS)
    for name in old_names:
        served = {"body": old_files[name], "content_type": CONTENT_TYPES[name.rsplit(".", 1)[1]]}
        context.route(f"**/{name}", lambda route, _request, served=served: route.fulfill(**served))
    game = Game(context.new_page(), base_url)
    try:
        try:
            game.open(played(hero_level=20, heroes_evolved=True))
        except Exception:  # noqa: BLE001 - a page that does not start is one of the outcomes reported
            pass
        # The line index.html carries until the game has drawn its first screen.
        if game.page.evaluate("!!document.querySelector('#main .boot')"):
            return "the Loading line"
        if not game.page.evaluate("!!window.G"):
            return f"NO GAME AND NO MESSAGE: {game.problems[:1]}"
        try:
            result = game.js(PLAY_A_BATTLE)
        except Exception as error:  # noqa: BLE001 - an error thrown into the battle is a frozen battle
            return f"FROZEN {str(error).splitlines()[0][:120]}"
        if result.get("hasCard") and result.get("goldPaid", 0) > 0:
            return "card, gold paid"
        return f"FROZEN {result} {game.problems[:1]}"
    finally:
        context.close()


def _mixes(names, with_pairs):
    for name in names:
        yield f"old {name}", [name]
    for name in names:
        yield f"new {name} alone", [other for other in names if other != name]
    if with_pairs:
        for pair in itertools.combinations(names, 2):
            yield f"old {pair[0]} + {pair[1]}", list(pair)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--old", default="main", help="the revision whose files are the old ones")
    parser.add_argument("--pairs", action="store_true", help="also serve every pair of old files")
    parser.add_argument("--only", default="", help="only the mixes whose name contains this")
    args = parser.parse_args()
    old_files = _changed_files(args.old)
    frozen = 0
    with serve_repo() as base_url, launch_browser() as browser:
        for label, old_names in _mixes(sorted(old_files), args.pairs):
            if args.only not in label:
                continue
            outcome = _outcome(browser, base_url, old_files, old_names)
            frozen += outcome.startswith(("FROZEN", "NO GAME"))
            print(f"{label:<60} {outcome}", flush=True)
    print(f"{frozen} mixes leave a battle frozen or a page with no message")
    sys.exit(1 if frozen else 0)


if __name__ == "__main__":
    main()
