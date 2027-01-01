"""The service worker (sw.js): the game with no network, never an old file when there is one, and the
note that tells a player whose page is still open that a new version is out."""

# Every picture in the battle has arrived and decoded.
BATTLE_PICTURES_ARE_DRAWN = "[...document.querySelectorAll('#app img')].every(img => img.complete && img.naturalWidth > 0)"
NEW_VERSION_RUNS = "document.documentElement.dataset.version === 'new'"
MARK_NEW_VERSION = "document.documentElement.dataset.version = 'new';"
NOTE = "#appnote"
RELOAD = '[data-note="reload"]'
# Each time the player returns to the tab the page asks the worker whether the server has newer code,
# and the worker always answers; the page has heard the answer before this does.
LISTEN_FOR_THE_WORKERS_ANSWER = """() => {
    window.hasWorkerAnswered = false;
    navigator.serviceWorker.addEventListener('message', () => { window.hasWorkerAnswered = true; }, {once: true});
}"""


def _first_visit(new_game, site_copy):
    """A new player's first visit, as far as the first battle, with the worker the launcher otherwise blocks."""
    game = new_game(site_url=site_copy.base_url, service_workers="allow")
    game.page.click("#go")
    game.enter_next_stage()
    _retreat_to_the_map(game)
    game.wait_until_kept_offline()
    return game


def _retreat_to_the_map(game):
    game.page.click("#retreat")
    game.page.click("#leave")


def _return_to_tab_and_hear_the_worker(game):
    game.js(LISTEN_FOR_THE_WORKERS_ANSWER)
    game.return_to_tab()
    game.wait_for("window.hasWorkerAnswered")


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


def test_a_player_back_on_the_tab_is_told_of_a_new_version_and_reload_runs_it(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)

    _return_to_tab_and_hear_the_worker(game)
    assert not game.js(NEW_VERSION_RUNS)
    game.page.click(RELOAD)

    game.wait_for(NEW_VERSION_RUNS)
    assert game.page.is_hidden(NOTE)


def test_a_player_back_on_the_tab_is_told_nothing_when_nothing_changed(new_game, site_copy):
    game = _first_visit(new_game, site_copy)

    _return_to_tab_and_hear_the_worker(game)

    assert game.page.is_hidden(NOTE)


def test_a_new_version_found_during_a_battle_is_told_only_once_back_on_the_map(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.enter_next_stage()
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)

    _return_to_tab_and_hear_the_worker(game)
    assert game.page.is_hidden(RELOAD)

    _retreat_to_the_map(game)
    assert game.page.is_visible(RELOAD)


def test_a_player_back_on_the_tab_with_no_network_is_told_nothing(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)
    game.page.context.set_offline(True)

    _return_to_tab_and_hear_the_worker(game)

    assert game.page.is_hidden(NOTE)
