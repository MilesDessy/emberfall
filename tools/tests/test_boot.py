"""Boot: a fresh profile, a saved profile, and the way into a first battle."""
from tools.harness import played


def _dismiss_intro(game):
    game.page.click("#go")


def _progress(game):
    return game.js(
        """() => ({
            gold: G.save.gold,
            shards: G.save.shards,
            heroLevels: G.save.heroes.map(hero => hero.lv),
            stageClears: G.save.stages.map(stage => stage.c),
        })"""
    )


def test_fresh_profile_opens_on_the_intro(new_game):
    game = new_game()
    assert game.page.is_visible("#go")

    _dismiss_intro(game)

    assert game.page.is_hidden("#ov")


def test_intro_is_shown_only_once(new_game):
    game = new_game()
    _dismiss_intro(game)

    game.reload()

    assert game.page.is_hidden("#ov")


def test_fresh_profile_can_only_enter_the_first_stage(new_game):
    game = new_game()
    _dismiss_intro(game)

    is_locked = game.js(
        "[...document.querySelectorAll('.node')].map(node => node.classList.contains('lock'))"
    )

    assert is_locked[0] is False
    assert all(is_locked[1:])


def test_fresh_profile_has_later_chapters_and_the_tower_closed(new_game):
    game = new_game()
    _dismiss_intro(game)

    assert game.page.is_disabled('[data-ch="1"]')
    assert game.page.is_disabled('[data-ch="2"]')
    game.page.click('#nav [data-s="tower"]')
    assert game.page.locator("[data-f]").count() == 0


def test_fresh_profile_cannot_recruit_without_shards(new_game):
    game = new_game()
    _dismiss_intro(game)
    game.page.click('#nav [data-s="heroes"]')

    recruit_buttons = game.page.locator("[data-rec]").all()

    assert recruit_buttons
    assert all(button.is_disabled() for button in recruit_buttons)


def test_saved_progress_loads_straight_onto_the_map_and_survives_a_reload(new_game):
    game = new_game(played(cleared_stages=3, hero_level=4, gold=250, shards=7))

    assert game.page.is_hidden("#ov")
    progress = _progress(game)
    assert (progress["gold"], progress["shards"]) == (250, 7)
    assert set(progress["heroLevels"]) == {4}
    assert progress["stageClears"][:4] == [1, 1, 1, 0]

    game.reload()
    assert _progress(game) == progress


def test_first_battle_starts_from_the_map(new_game):
    game = new_game(played())

    game.enter_next_stage()

    assert game.page.is_visible("#app")
    assert game.page.is_hidden("#home")
    assert game.page.locator("#board .gem").count() == game.js("G.S.board.length")
