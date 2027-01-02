"""The service worker (sw.js): the game with no network, never an old file when there is one, and the
note that tells a player whose page is still open that a new version is out."""
import shutil

import pytest

from tools.harness import COMPARE_WITH_SERVER, played


# Every picture in the battle has arrived and decoded.
BATTLE_PICTURES_ARE_DRAWN = "[...document.querySelectorAll('#app img')].every(img => img.complete && img.naturalWidth > 0)"
NEW_VERSION_RUNS = "document.documentElement.dataset.version === 'new'"
MARK_NEW_VERSION = "document.documentElement.dataset.version = 'new';"
SLOW_PICTURE = "art/gems/fire.webp"
# Asked for with a query so that the browser cannot redraw it from memory without a request.
STILL_LOADING_A_PICTURE = (
    "addEventListener('DOMContentLoaded', () => "
    f"document.body.append(Object.assign(new Image(), {{src: '{SLOW_PICTURE}?slow', hidden: true}})))"
)
SCRIPT_ARRIVES = "file => fetch(file).then(response => response.ok, () => false)"
NOTE = "#appnote"
RELOAD = '[data-note="reload"]'
MAP_IS_DRAWN = "document.querySelectorAll('.node').length > 0"
# The line index.html shows until the scripts have started the game.
LOADING_LINE = "#main .boot"
BATTLE_BACKGROUND = "new URL(document.getElementById('bgart').src).pathname.split('/emberfall/')[1]"
# Asked for by a script, because a picture the page has already drawn is redrawn from the browser's
# memory without any request, and the test would then say nothing about the worker.
PICTURE_ARRIVES_AND_DECODES = (
    "file => fetch(file).then(response => response.blob()).then(createImageBitmap)"
    ".then(bitmap => bitmap.width > 0, () => false)"
)
# A server that holds a picture gives it in the end, so the wait has to be shorter than its patience.
PICTURE_ARRIVES_SOON = (
    "file => Promise.race([fetch(file).then(response => response.ok), "
    "new Promise(resolve => setTimeout(resolve, 2000, false))])"
)
# How many rules of css/fx.css, which js/ui/fx.js adds to the page itself, the page has: none if it did not arrive.
EFFECTS_STYLESHEET_RULES = """() => {
    const sheet = [...document.styleSheets].find(sheet => sheet.href && sheet.href.endsWith('css/fx.css'));
    try { return sheet.cssRules.length; } catch { return 0; }
}"""
COMPARED_AT_LOAD = "import('./js/ui/app-shell.js').then(shell => shell.comparedAtLoad)"
LONG_ENOUGH_FOR_MANY_PICTURES_MS = 300
# The background of the last chapter: only the fetching ahead asks for it on a first visit, after
# the heroes and the foes and before the maps and the effects.
A_PICTURE_A_NEW_PLAYER_IS_NOT_SHOWN = "art/backgrounds/thornwild.webp"
LAST_STAGE = "G.stageCfg(G.STAGES.length - 1)"
A_FOE_OF_THE_LAST_STAGE = f"import('./js/art.js').then(art => art.foeURL({LAST_STAGE}.waves.flat()[0]))"


def _first_visit(new_game, site_copy):
    """A new player's first visit, as far as the first battle, with the worker the launcher otherwise blocks."""
    game = new_game(site_url=site_copy.base_url, service_workers="allow")
    game.page.click("#go")
    game.enter_next_stage()
    _retreat_to_the_map(game)
    game.wait_until_kept_offline()
    return game


def _mark(file_name):
    """A line that, appended to a script, shows on the page that the new version of that script ran."""
    return f"document.documentElement.dataset.{file_name} = 'new';"


def _new_scripts_running(game):
    return game.js("Object.keys(document.documentElement.dataset)")


def _deploy_data_and_rules(site_copy):
    """A deploy that changes two scripts which must go together."""
    site_copy.deploy("js/data.js", _mark("data"))
    site_copy.deploy("js/rules.js", _mark("rules"))


def _restart_worker(game):
    """Stop the service worker, as a browser does to one it finds idle; the next request starts it anew."""
    devtools = game.page.context.new_cdp_session(game.page)
    devtools.send("ServiceWorker.enable")
    devtools.send("ServiceWorker.stopAllWorkers")


def _retreat_to_the_map(game):
    game.page.click("#retreat")
    game.page.click("#leave")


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


def test_a_connection_that_drops_for_one_script_stops_the_load_instead_of_mixing_two_versions(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    _deploy_data_and_rules(site_copy)
    site_copy.refuse("js/rules.js")

    with game.page.expect_event("requestfailed", lambda request: request.url.endswith("js/rules.js")):
        game.page.reload()

    assert game.page.is_visible(LOADING_LINE)
    assert _new_scripts_running(game) == []
    # The script the server would not give: the failure this test is about.
    game.forgive("js/rules.js")


def test_after_a_load_that_failed_half_way_the_game_opens_offline_on_the_version_before(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    # The first script of the new version arrives, and one it imports does not.
    site_copy.deploy("js/main.js", _mark("main"))
    site_copy.deploy("js/rules.js", _mark("rules"))
    site_copy.refuse("js/rules.js")
    with game.page.expect_event("requestfailed", lambda request: request.url.endswith("js/rules.js")):
        game.page.reload()

    game.page.context.set_offline(True)
    game.reload()

    assert game.js(MAP_IS_DRAWN)
    assert _new_scripts_running(game) == []
    # The script the server would not give: the failure this test is about.
    game.forgive("js/rules.js")


def test_after_a_deploy_and_a_good_load_the_game_opens_offline_on_the_new_version_whole(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    _deploy_data_and_rules(site_copy)
    # A module the version before never asked for: the copy has it only if it is taken whole.
    site_copy.deploy("js/added.js", _mark("added"))
    site_copy.deploy("js/main.js", "import './added.js';")
    game.reload()
    game.wait_until_kept_offline()

    game.page.context.set_offline(True)
    game.reload()

    assert game.js(MAP_IS_DRAWN)
    assert sorted(_new_scripts_running(game)) == ["added", "data", "rules"]


def test_code_that_changes_on_the_server_while_the_copy_is_being_taken_is_not_kept(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.hold_server_only_request("js/rules.js")
    game.reload()
    site_copy.wait_until_holding()
    site_copy.deploy("js/rules.js", _mark("rules"))
    site_copy.release()
    game.wait_until_kept_offline()

    game.page.context.set_offline(True)
    game.reload()

    assert game.js(MAP_IS_DRAWN)
    assert _new_scripts_running(game) == []


def test_a_game_opened_with_no_network_runs_the_servers_version_again_once_it_is_back(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.page.context.set_offline(True)
    game.reload()
    _deploy_data_and_rules(site_copy)

    game.page.context.set_offline(False)
    game.reload()

    assert sorted(_new_scripts_running(game)) == ["data", "rules"]


def test_a_worker_that_restarts_during_a_visit_with_no_network_gives_no_code_rather_than_guess(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.page.context.set_offline(True)
    game.reload()
    assert game.js(SCRIPT_ARRIVES, "js/rules.js")

    _restart_worker(game)

    assert not game.js(SCRIPT_ARRIVES, "js/rules.js")
    # The script the restarted worker would not guess at: the failure this test is about.
    game.forgive("js/rules.js")


def test_a_page_address_the_server_redirects_opens_the_servers_version_not_the_copy(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    _deploy_data_and_rules(site_copy)
    site_copy.redirect("", to="index.html")

    game.page.goto(f"{site_copy.base_url}/")
    game.page.wait_for_function("window.G")

    assert sorted(_new_scripts_running(game)) == ["data", "rules"]


def test_a_deploy_that_lands_while_a_page_is_starting_is_told_and_is_not_taken_as_the_copy(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    # One more picture for the page to wait on: its scripts have run, its load event has not come.
    game.page.add_init_script(STILL_LOADING_A_PICTURE)
    site_copy.hold(SLOW_PICTURE)
    game.page.reload(wait_until="commit")
    game.page.wait_for_function("window.G")
    site_copy.wait_until_holding()
    site_copy.deploy("js/added.js", _mark("added"))
    site_copy.deploy("js/main.js", "import './added.js';")
    site_copy.release()
    game.wait_until_kept_offline()

    game.js(COMPARE_WITH_SERVER)
    assert game.page.is_visible(RELOAD)

    game.page.context.set_offline(True)
    game.reload()
    assert game.js(MAP_IS_DRAWN)
    assert _new_scripts_running(game) == []


def test_the_effects_stylesheet_a_script_asks_for_is_in_the_copy_with_the_rest_of_the_code(new_game, site_copy):
    game = _first_visit(new_game, site_copy)

    game.page.context.set_offline(True)
    game.reload()

    assert game.js(EFFECTS_STYLESHEET_RULES) > 0


def test_an_effects_stylesheet_the_server_cannot_give_is_done_without_not_taken_from_the_copy(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.refuse("css/fx.css")

    with game.page.expect_event("requestfailed", lambda request: request.url.endswith("css/fx.css")):
        game.reload()

    assert game.js(MAP_IS_DRAWN)
    assert game.js(EFFECTS_STYLESHEET_RULES) == 0
    # The stylesheet the server would not give: the failure this test is about.
    game.forgive("css/fx.css")


def test_a_picture_the_server_cannot_give_is_drawn_from_the_copy(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.enter_next_stage()
    background = game.js(BATTLE_BACKGROUND)
    site_copy.refuse(background)

    assert game.js(PICTURE_ARRIVES_AND_DECODES, background)


def test_a_returning_player_runs_the_new_version_although_the_host_lets_the_browser_keep_the_old(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)

    game.reload()

    assert game.js(NEW_VERSION_RUNS)


def test_a_player_back_on_the_tab_is_told_of_a_new_version_and_reload_runs_it(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)

    game.return_to_tab()
    game.page.click(RELOAD)

    game.wait_for(NEW_VERSION_RUNS)
    assert game.page.is_hidden(NOTE)


def test_a_player_is_told_nothing_when_nothing_changed(new_game, site_copy):
    game = _first_visit(new_game, site_copy)

    game.js(COMPARE_WITH_SERVER)

    assert game.page.is_hidden(NOTE)


def test_a_new_version_found_during_a_battle_is_told_only_once_back_on_the_map(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    game.enter_next_stage()
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)

    game.js(COMPARE_WITH_SERVER)
    assert game.page.is_hidden(RELOAD)

    _retreat_to_the_map(game)
    assert game.page.is_visible(RELOAD)


def test_a_player_with_no_network_is_told_nothing(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)
    game.page.context.set_offline(True)

    game.js(COMPARE_WITH_SERVER)

    assert game.page.is_hidden(NOTE)


def test_a_game_opened_with_no_network_is_told_of_the_new_version_once_the_network_is_back(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)
    game.page.context.set_offline(True)
    game.reload()

    game.page.context.set_offline(False)
    game.js(COMPARE_WITH_SERVER)

    assert game.page.is_visible(RELOAD)


def test_a_file_the_server_fails_to_give_is_not_told_as_a_new_version(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    (site_copy.folder / "js" / "data.js").unlink()

    game.js(COMPARE_WITH_SERVER)

    assert game.page.is_hidden(NOTE)


def test_a_page_is_told_of_a_new_version_that_another_page_has_already_loaded(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.deploy("js/data.js", MARK_NEW_VERSION)
    other_page = game.page.context.new_page()
    other_page.goto(f"{site_copy.base_url}/index.html")
    other_page.wait_for_function(NEW_VERSION_RUNS)

    game.js(COMPARE_WITH_SERVER)

    assert game.page.is_visible(RELOAD)


def test_a_new_version_told_but_not_yet_loaded_leaves_the_old_one_whole_for_offline(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    # The new version has a module the old one never asked for, so only a page load can fetch it.
    site_copy.deploy("js/added.js", MARK_NEW_VERSION)
    site_copy.deploy("js/main.js", "import './added.js';")
    game.js(COMPARE_WITH_SERVER)
    assert game.page.is_visible(RELOAD)

    game.page.context.set_offline(True)
    game.reload()

    assert game.js(MAP_IS_DRAWN)
    assert not game.js(NEW_VERSION_RUNS)


OUT_OF_SIGHT = "Object.defineProperty(document, 'hidden', {configurable: true, get: () => true})"


def _one_visit_of_a_returning_player(new_game, site_copy, **options):
    """A player who last came before the worker shipped, and comes back once, more than ten minutes later."""
    site_copy.let_nothing_be_reused()
    site_copy.roll_back_to_before_the_app_shell()
    game = new_game(played(), site_url=site_copy.base_url, service_workers="allow", **options)
    site_copy.deploy_the_app_shell()
    game.reload()
    game.wait_until_kept_offline()
    return game


def _one_visit_of_a_new_player(new_game, site_copy, **options):
    game = new_game(site_url=site_copy.base_url, service_workers="allow", **options)
    game.wait_until_kept_offline()
    return game


@pytest.mark.parametrize(
    "one_visit, page",
    [
        (_one_visit_of_a_returning_player, {}),
        (_one_visit_of_a_new_player, {"before_load_js": OUT_OF_SIGHT}),
        (_one_visit_of_a_returning_player, {"before_load_js": OUT_OF_SIGHT}),
    ],
    ids=["a returning player", "a page out of sight", "a returning player, page out of sight"],
)
def test_one_visit_is_enough_to_open_the_game_with_no_network(new_game, site_copy, one_visit, page):
    game = one_visit(new_game, site_copy, **page)

    game.page.context.set_offline(True)
    game.reload()

    assert game.js(MAP_IS_DRAWN) or game.page.is_visible("#go")


def test_a_copy_the_network_would_not_let_the_page_take_is_taken_when_the_player_comes_back_to_the_tab(
    new_game, site_copy
):
    site_copy.hold_server_only_request("js/rules.js")
    game = new_game(site_url=site_copy.base_url, service_workers="allow")
    site_copy.wait_until_holding()
    site_copy.refuse("js/rules.js")
    site_copy.release()
    game.js(COMPARED_AT_LOAD)

    site_copy.give_again("js/rules.js")
    game.return_to_tab()
    game.wait_until_kept_offline()

    game.page.context.set_offline(True)
    game.reload()
    assert game.page.is_visible("#go")


def test_the_game_fetches_every_picture_ahead_and_plays_its_last_stage_with_no_network(new_game, site_copy):
    game = new_game(played(), site_url=site_copy.base_url, service_workers="allow")
    game.wait_until_kept_offline()

    game.page.context.set_offline(True)
    game.reload()
    game.start_battle(LAST_STAGE)

    game.wait_for(BATTLE_PICTURES_ARE_DRAWN)
    # Every effect the battle plays asks for its texture: one that is missing fails this test as a problem.
    game.run_bot()


def test_the_game_fetches_no_picture_ahead_while_its_page_is_out_of_sight(new_game, site_copy):
    game = new_game(site_url=site_copy.base_url, service_workers="allow", before_load_js=OUT_OF_SIGHT)
    # The page has loaded by then, so every picture of its own first screen has been asked for.
    game.js(COMPARED_AT_LOAD)
    shown = site_copy.pictures_asked_for()

    # Nothing to wait for: what is looked for is the absence of a request. Unpaused, twenty would have gone by.
    game.page.wait_for_timeout(LONG_ENOUGH_FOR_MANY_PICTURES_MS)
    assert site_copy.pictures_asked_for() == shown

    game.return_to_tab()
    game.wait_until_kept_offline()
    assert site_copy.pictures_asked_for() > shown


def test_the_game_fetches_no_picture_ahead_during_a_battle(new_game, site_copy):
    # The fetching ahead is stopped at one picture, so that the battle starts while there are more to fetch.
    site_copy.hold(A_PICTURE_A_NEW_PLAYER_IS_NOT_SHOWN)
    game = new_game(site_url=site_copy.base_url, service_workers="allow")
    site_copy.wait_until_holding()
    game.page.click("#go")
    game.start_battle("G.stageCfg(0)")
    site_copy.release()
    game.wait_for(BATTLE_PICTURES_ARE_DRAWN)
    shown_or_fetched_before_the_battle = site_copy.pictures_asked_for()

    # Nothing to wait for here either. Unpaused, twenty more would have been fetched.
    game.page.wait_for_timeout(LONG_ENOUGH_FOR_MANY_PICTURES_MS)
    assert site_copy.pictures_asked_for() == shown_or_fetched_before_the_battle

    _retreat_to_the_map(game)
    game.wait_until_kept_offline()
    assert site_copy.pictures_asked_for() > shown_or_fetched_before_the_battle


def test_a_picture_kept_on_an_earlier_visit_is_drawn_without_waiting_for_the_server(new_game, site_copy):
    game = _first_visit(new_game, site_copy)
    site_copy.hold(SLOW_PICTURE)

    assert game.js(PICTURE_ARRIVES_SOON, SLOW_PICTURE)


def test_a_picture_repainted_on_the_server_replaces_the_kept_one(new_game, site_copy):
    site_copy.let_nothing_be_reused()
    game = _first_visit(new_game, site_copy)
    width_of_kept = "file => caches.match(file).then(kept => kept.blob()).then(createImageBitmap).then(bitmap => bitmap.width)"
    width_before = game.js(width_of_kept, SLOW_PICTURE)
    shutil.copyfile(site_copy.folder / A_PICTURE_A_NEW_PLAYER_IS_NOT_SHOWN, site_copy.folder / SLOW_PICTURE)

    game.js(PICTURE_ARRIVES_AND_DECODES, SLOW_PICTURE)

    for _ in range(100):
        if game.js(width_of_kept, SLOW_PICTURE) != width_before:
            return
        game.page.wait_for_timeout(20)
    raise AssertionError("the repainted picture never replaced the kept one")
