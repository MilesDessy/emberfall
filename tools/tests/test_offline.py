"""The service worker (sw.js): the game with no network, and never an old file when there is one."""

# Every picture in the battle has arrived and decoded.
BATTLE_PICTURES_ARE_DRAWN = "[...document.querySelectorAll('#app img')].every(img => img.complete && img.naturalWidth > 0)"
NEW_VERSION_RUNS = "document.documentElement.dataset.version === 'new'"
MARK_NEW_VERSION = "document.documentElement.dataset.version = 'new';"


def _first_visit(new_game, site_copy):
    """A new player's first visit, as far as the first battle, with the worker the launcher otherwise blocks."""
    game = new_game(site_url=site_copy.base_url, service_workers="allow")
    game.page.click("#go")
    game.enter_next_stage()
    game.wait_until_kept_offline()
    return game


def test_after_one_visit_the_game_opens_and_a_battle_starts_with_no_network(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.page.context.set_offline(True)

    game.reload()
    game.enter_next_stage()

    assert game.page.locator("#board .gem").count() == game.js("G.S.board.length")
    assert game.js(BATTLE_PICTURES_ARE_DRAWN)


def test_after_one_visit_the_installed_app_opens_with_no_network(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.page.context.set_offline(True)

    # The installed app opens the folder (the manifest's start_url), which the visit never asked for.
    game.page.goto(f"{site_copy.base_url}/")

    game.page.wait_for_function("window.G")
    assert game.page.locator(".node").count() == game.js("G.STAGES.filter(stage => !stage.chapter).length")


def test_a_returning_player_runs_the_new_version_although_the_host_lets_the_browser_keep_the_old(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)

    game.reload()

    assert game.js(NEW_VERSION_RUNS)
