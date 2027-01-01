"""Leaving the tab and coming back: the turn timer waits and the battle goes on."""
from tools.harness import played

# A move takes over half a second at this speed: time to leave mid-move.
PLAYER_SPEED = 1

SET_TAB_HIDDEN = """hidden => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => hidden});
    document.dispatchEvent(new Event('visibilitychange'));
}"""


def _battle(new_game):
    game = new_game(played())
    game.start_battle("G.stageCfg(0)")
    return game


def _leave_tab(game):
    game.js(SET_TAB_HIDDEN, True)


def _return_to_tab(game):
    game.js(SET_TAB_HIDDEN, False)


def _begin_move(game):
    """Start a swap at player speed and return while its matches are still resolving."""
    game.set_speed(PLAYER_SPEED)
    game.js("() => { const [a, b] = BOT.best(); G.trySwap(a, b); }")
    game.wait_for("G.S.phase === 'resolve'")


def test_battle_can_be_played_to_the_end_after_leaving_mid_move(new_game):
    game = _battle(new_game)
    _begin_move(game)
    _leave_tab(game)
    _return_to_tab(game)

    game.run_bot()

    assert game.js("G.S.phase") == "over"


def test_turn_timer_waits_while_the_tab_is_hidden(new_game):
    game = _battle(new_game)

    _leave_tab(game)
    assert not game.turn_timer_is_running()

    _return_to_tab(game)
    assert game.turn_timer_is_running()
