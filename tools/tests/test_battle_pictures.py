"""A battle opens with its pictures already there, on a connection that is slow to give them."""
import pytest

from tools.harness import played

PLAYER_SPEED = 1
LAST_STAGE = "G.STAGES.length - 1"
# Shown nowhere on the map a new player sees, so only the battle asks for them.
A_FOE_OF_THE_LAST_STAGE = f"import('./js/art.js').then(art => art.foeURL(G.stageCfg({LAST_STAGE}).waves.flat()[0]))"
THE_TOWERS_BACKGROUND = "import('./js/art.js').then(art => art.stageURL(G.towerCfg(1).bg))"
# Drawn by the stylesheet alone, and only once a foe freezes a gem.
THE_ICE = "'art/ui/ice.webp'"
BOARD = "#board"
BACK = "#back"
BATTLE_IS_DRAWN = (
    "[...document.querySelectorAll('#bgart, #foes img, #board img')].every(img => img.complete && img.naturalWidth > 0)"
)


def _fight_the_last_stage(game):
    game.js(f"G.preCard({{mode: 'stage', stage: {LAST_STAGE}}})")
    game.page.click("#fight")


def _climb_the_tower(game):
    # Not handed back: the page would be waited for until the battle has started.
    game.js("() => { G.startTower(1); }")


def _start_while_a_picture_is_on_its_way(new_game, site_copy, start=_fight_the_last_stage, picture=A_FOE_OF_THE_LAST_STAGE):
    game = new_game(played(), site_url=site_copy.base_url)
    site_copy.hold(game.js(picture))
    return game, lambda: (start(game), site_copy.wait_until_holding())


@pytest.mark.parametrize(
    "start, picture",
    [
        (_fight_the_last_stage, A_FOE_OF_THE_LAST_STAGE),
        (_climb_the_tower, THE_TOWERS_BACKGROUND),
        (_fight_the_last_stage, THE_ICE),
    ],
    ids=["a stage", "the tower", "the ice on a gem"],
)
def test_a_battle_waits_for_its_pictures_and_opens_with_all_of_them_drawn(new_game, site_copy, start, picture):
    game, begin = _start_while_a_picture_is_on_its_way(new_game, site_copy, start, picture)
    # At the tests' speed the longest wait would be over before the board is looked at.
    game.set_speed(PLAYER_SPEED)
    begin()
    assert not game.page.is_visible(BOARD)

    site_copy.release()

    game.page.wait_for_selector(BOARD, state="visible")
    assert game.js(BATTLE_IS_DRAWN)


def test_a_battle_starts_without_a_picture_that_never_comes(new_game, site_copy):
    game, begin = _start_while_a_picture_is_on_its_way(new_game, site_copy)
    begin()

    game.wait_player_turn()

    assert game.page.is_visible(BOARD)


def test_a_player_who_turns_back_while_a_battle_is_prepared_stays_out_of_it(new_game, site_copy):
    game, begin = _start_while_a_picture_is_on_its_way(new_game, site_copy)
    begin()
    game.page.click(BACK)

    site_copy.release()
    # Nothing to wait for: what is looked for is a battle that does not start.
    game.page.wait_for_timeout(700)

    assert not game.page.is_visible(BOARD)
    assert game.page.is_visible(".node.next")


def test_a_battle_started_while_another_is_prepared_is_not_replaced_by_it(new_game, site_copy):
    game, begin = _start_while_a_picture_is_on_its_way(new_game, site_copy)
    begin()
    # What a keyboard can reach behind the card.
    game.js("() => { G.preCard({mode: 'stage', stage: 0}); document.getElementById('fight').click(); }")
    game.wait_player_turn()

    site_copy.release()
    game.page.wait_for_timeout(700)

    assert game.js("G.S.stage") == 0
