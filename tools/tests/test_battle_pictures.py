"""A battle opens with its pictures already there, on a connection that is slow to give them."""
from tools.harness import played

LAST_STAGE = "G.STAGES.length - 1"
# Shown nowhere on the map a new player sees, so only the battle asks for it.
A_FOE_OF_THE_LAST_STAGE = f"import('./js/art.js').then(art => art.foeURL(G.stageCfg({LAST_STAGE}).waves.flat()[0]))"
BOARD = "#board"
FOES_ARE_DRAWN = "[...document.querySelectorAll('#foes .spr img')].every(img => img.complete && img.naturalWidth > 0)"


def _fight_while_a_foe_is_still_on_its_way(new_game, site_copy):
    game = new_game(played(), site_url=site_copy.base_url)
    site_copy.hold(game.js(A_FOE_OF_THE_LAST_STAGE))
    game.js(f"G.preCard({{mode: 'stage', stage: {LAST_STAGE}}})")
    game.page.click("#fight")
    site_copy.wait_until_holding()
    return game


def test_a_battle_waits_for_its_pictures_and_opens_with_every_foe_drawn(new_game, site_copy):
    game = _fight_while_a_foe_is_still_on_its_way(new_game, site_copy)
    assert not game.page.is_visible(BOARD)

    site_copy.release()

    game.page.wait_for_selector(BOARD, state="visible")
    assert game.js(FOES_ARE_DRAWN)


def test_a_battle_starts_without_a_picture_that_never_comes(new_game, site_copy):
    game = _fight_while_a_foe_is_still_on_its_way(new_game, site_copy)

    game.wait_player_turn()

    assert game.page.is_visible(BOARD)
