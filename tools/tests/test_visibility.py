"""Leaving the tab and coming back: the clock of a run waits and the battle goes on."""
from tools.harness import played

# A move takes over half a second at this speed: time to leave mid-move.
PLAYER_SPEED = 1


def _battle(new_game):
    game = new_game(played())
    game.start_battle("G.stageCfg(0)")
    return game


def _begin_move(game):
    """Start a swap at player speed and return while its matches are still resolving."""
    game.set_speed(PLAYER_SPEED)
    game.js("() => { BOT.playTurn(1); }")
    game.wait_for("G.S.phase === 'resolve'")


def test_battle_can_be_played_to_the_end_after_leaving_mid_move(new_game):
    game = _battle(new_game)
    _begin_move(game)
    game.leave_tab()
    game.return_to_tab()

    game.run_bot()

    assert game.js("G.S.phase") == "over"


def test_the_run_clock_waits_while_the_tab_is_hidden(new_game):
    game = _battle(new_game)
    game.js("() => { const [a, b] = BOT.best(); G.trySwap(a, b); }")

    game.leave_tab()
    assert not game.turn_timer_is_running()

    game.return_to_tab()
    assert game.turn_timer_is_running()
    assert game.js("G.S.phase") == "run"
