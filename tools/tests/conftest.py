"""Fixtures: every test drives the game through tools/harness.py."""
from contextlib import ExitStack

import pytest

from tools.harness import PHONE_VIEWPORT, launch_browser, open_game, serve_repo


@pytest.fixture(scope="session")
def base_url():
    with serve_repo() as url:
        yield url


@pytest.fixture(scope="session")
def browser():
    with launch_browser() as chromium:
        yield chromium


@pytest.fixture
def new_game(browser, base_url):
    """Open a game page: `new_game()` for a fresh profile, `new_game(played(...))` otherwise.

    The test fails if any page it opened threw a JS error or failed to load
    one of the game's own files.
    """
    with ExitStack() as pages:
        games = []

        def _new_game(save=None, viewport=PHONE_VIEWPORT, **network):
            game = pages.enter_context(open_game(browser, base_url, save, viewport, **network))
            games.append(game)
            return game

        yield _new_game
        problems = [problem for game in games for problem in game.problems]
        assert not problems, "the page reported problems:\n" + "\n".join(problems)
