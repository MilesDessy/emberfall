"""Leaving the tab and coming back: the board is redrawn and the turn timer waits."""
from tools.harness import played

# A move takes over half a second at this speed: time to leave mid-move.
PLAYER_SPEED = 1

MARKED_GEMS = "#board .gem[data-before-leaving]"

SET_TAB_HIDDEN = """hidden => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => hidden});
    document.dispatchEvent(new Event('visibilitychange'));
}"""

# Every cell's picture is compared with its colour in the game state.
GEM_PICTURE_PER_CELL = """() => [...document.querySelectorAll('#board .gem img')].map(
    (img, cell) => [G.S.board[cell], img.src])"""

TWO_FRAMES = "() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))"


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


def _mark_gems(game):
    game.js("document.querySelectorAll('#board .gem').forEach(gem => { gem.dataset.beforeLeaving = 1; })")


def test_returning_on_the_players_turn_redraws_the_board(new_game):
    game = _battle(new_game)
    _mark_gems(game)

    _leave_tab(game)
    _return_to_tab(game)
    game.wait_for(f"!document.querySelector('{MARKED_GEMS}')")

    pictures = game.js(GEM_PICTURE_PER_CELL)
    colours = {colour for colour, _ in pictures}
    assert len(pictures) == game.js("G.S.board.length")
    assert len({tuple(pair) for pair in pictures}) == len(colours) == len({src for _, src in pictures})


def test_returning_mid_move_redraws_only_once_the_move_is_over(new_game):
    game = _battle(new_game)
    _begin_move(game)
    _mark_gems(game)

    _leave_tab(game)
    _return_to_tab(game)
    game.js(TWO_FRAMES)
    assert game.js("G.S.phase") == "resolve"
    assert game.page.locator(MARKED_GEMS).count() > 0

    game.wait_player_turn()
    assert game.page.locator(MARKED_GEMS).count() == 0
    assert game.page.locator("#board .gem").count() == game.js("G.S.board.length")
    assert game.js("G.S.turns") == 1


def test_battle_can_be_played_to_the_end_after_returning(new_game):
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
