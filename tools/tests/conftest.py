"""Fixtures: every test drives the game through tools/harness.py."""
import os
from contextlib import ExitStack

import pytest

from tools.harness import PHONE_VIEWPORT, launch_browser, open_game, serve_repo, serve_site_copy

DICE_SEED = int(os.environ.get("DICE_SEED", "1"))


@pytest.fixture(scope="session")
def base_url():
    with serve_repo() as url:
        yield url


@pytest.fixture(scope="session")
def browser():
    with launch_browser() as chromium:
        yield chromium


@pytest.fixture
def site_copy(tmp_path):
    """A copy of the game, served under a folder as GitHub Pages serves it, that the test may edit."""
    with serve_site_copy(tmp_path) as site:
        yield site


@pytest.fixture
def new_game(browser, base_url):
    """Open a game page: `new_game()` for a fresh profile, `new_game(played(...))` otherwise.

    Every page rolls the same dice in every run, so a test that passes keeps passing and one that fails can be run
    again. `DICE_SEED=7 pytest` plays the suite on other boards: do it for a new test, which must not need luck.

    `site_url` opens the game served somewhere else than the repository, and
    `options` reach `open_game`: the font host that hangs, or what the browser context is given. The test fails if any page it opened threw a JS error or failed to load
    one of the game's own files.
    """
    with ExitStack() as pages:
        games = []

        def _new_game(save=None, viewport=PHONE_VIEWPORT, site_url=base_url, **options):
            game = pages.enter_context(open_game(browser, site_url, save, viewport, dice_seed=DICE_SEED, **options))
            games.append(game)
            return game

        yield _new_game
        problems = [problem for game in games for problem in game.problems]
        assert not problems, "the page reported problems:\n" + "\n".join(problems)
