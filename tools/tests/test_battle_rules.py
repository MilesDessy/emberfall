"""Battle rules: roots, poison, enemy moves, bonus moves, the run and its clock, specials."""
import json

from tools.harness import played

# The speed a player sees: the clock of a run is on the wall clock whatever the speed, the gems are not.
PLAYER_SPEED = 1
NEVER = float("inf")
# Turns before a held foe would act: more than any test here plays.
HELD_COOLDOWN = 9

# A neighbour of the cells `swap` will match that is not itself part of the move.
FIND_CELL_BESIDE_MATCH = """([a, b]) => {
    const board = G.S.board.slice(), cols = BOT.boardCols();
    [board[a], board[b]] = [board[b], board[a]];
    const matched = G.findMatches(board).cells;
    for (const cell of matched) {
        const sameRow = [cell - 1, cell + 1].filter(n => Math.floor(n / cols) === Math.floor(cell / cols));
        for (const n of [...sameRow, cell - cols, cell + cols]) {
            if (n >= 0 && n < board.length && !matched.has(n) && n !== a && n !== b) return n;
        }
    }
}"""


# A board with no match on it. Swapping the third and fourth gems of the fourth
# row lines up three water gems (1) in the third column and three dark gems (4)
# in the fourth, in one move.
TWO_COLOUR_BOARD = [
    [2, 3, 4, 2, 3, 4, 2],
    [3, 4, 2, 4, 4, 2, 3],
    [4, 2, 0, 4, 2, 3, 4],
    [2, 3, 4, 1, 3, 4, 2],
    [3, 4, 1, 2, 4, 2, 3],
    [0, 3, 1, 0, 2, 1, 2],
]
TWO_COLOUR_SWAP = (3 * 7 + 2, 3 * 7 + 3)
# Mira and Isolde (both water) with Vex (dark) between them, then Brann and Thorn.
WATER_DARK_WATER_TEAM = [1, 4, 6, 0, 2]

# One swap and no more: the run it starts is ended at once, and the turn plays out.
SWAP_AND_END_THE_RUN = "async ([a, b]) => { await G.trySwap(a, b); await G.endRun(); }"


def _fight(new_game, foes):
    """Open a game in a one-wave battle against `foes`."""
    game = new_game(played())
    _start_fight(game, foes)
    return game


def _start_fight(game, foes):
    game.start_battle(f"Object.assign(G.stageCfg(0), {{waves: [{json.dumps(foes)}]}})")
    _set_bonus_move_combo(game, NEVER)


def _set_bonus_move_combo(game, combo):
    """Set the combo size that grants a bonus move.

    About one bot move in twelve cascades far enough to earn one, and a bonus
    move skips the enemy turn most of these tests are waiting for.
    """
    game.js("combo => { G.TIER.bonus = combo; }", combo)


def _disarm_team(game):
    """Keep the foes alive whatever the player matches."""
    game.js("G.S.atk = G.S.atk.map(() => 0)")


def _hold_foes(game):
    """Keep the foes from attacking for the length of a test."""
    game.js("turns => G.S.foes.forEach(foe => { foe.turnsUntilMove = turns; })", HELD_COOLDOWN)


def _slot_of(game, special_kind):
    return game.js("kind => G.S.team.findIndex(hero => G.HEROES[hero].skill === kind)", special_kind)


def _move_position(game, move):
    """Where `move` sits in the first foe's repeating pattern of moves."""
    return game.js("move => G.FOES[G.S.foes[0].key].pattern.indexOf(move)", move)


def _arm_foe_move(game, position):
    """Make the first foe act on its next turn, with the move at `position`."""
    game.js("position => { G.S.foes[0].patternIndex = position; G.S.foes[0].turnsUntilMove = 1; }", position)


def _lay_board(game, rows):
    game.js("board => { G.S.board = board; }", [colour for row in rows for colour in row])


def _foe_hp(game, index=0):
    return game.js("index => G.S.foes[index].hp", index)


def _cooldowns(game):
    return game.js("G.S.foes.map(foe => foe.turnsUntilMove)")


def test_rooted_gem_cannot_be_swapped(new_game):
    game = _fight(new_game, ["goblin"])
    board_before = game.js("G.S.board")
    rooted, neighbour = game.js("BOT.best()")
    game.js("cell => { G.S.vine[cell] = 1; }", rooted)

    game.js("([a, b]) => G.trySwap(a, b)", [rooted, neighbour])

    assert game.js("G.S.board") == board_before
    assert game.js("G.S.turns") == 0


def test_match_next_to_a_rooted_gem_frees_it(new_game):
    game = _fight(new_game, ["goblin"])
    _disarm_team(game)
    swap = game.js("BOT.best()")
    rooted = game.js(FIND_CELL_BESIDE_MATCH, swap)
    # A gem of no colour can never be matched away in the cascade, so only
    # the match beside it can be what clears its roots.
    game.js("cell => { G.S.vine[cell] = 1; G.S.board[cell] = 5; }", rooted)

    game.js(SWAP_AND_END_THE_RUN, swap)
    game.wait_player_turn()

    assert not any(game.js("G.S.vine"))


def test_heroes_after_the_killing_blow_still_charge_from_their_gems(new_game):
    game = new_game(played(all_recruited=True, team=WATER_DARK_WATER_TEAM))
    _start_fight(game, ["goblin"])
    _lay_board(game, TWO_COLOUR_BOARD)
    game.js("G.S.foes[0].hp = 1")

    game.js(SWAP_AND_END_THE_RUN, TWO_COLOUR_SWAP)

    first_water, _, second_water, *_ = game.js("G.S.charges")
    assert game.js("G.S.foes[0].hp") == 0
    assert first_water > 0
    assert second_water == first_water


def test_poison_hurts_every_turn_until_regrowth_cures_it(new_game):
    game = _fight(new_game, ["goblin"])
    _disarm_team(game)
    _hold_foes(game)
    game.js("G.S.poison = {damagePerTurn: 100, turnsLeft: 3}")
    full_hp = game.js("G.S.hp")

    game.play_best_move()
    poisoned_hp = game.js("G.S.hp")
    assert poisoned_hp == full_hp - 100
    assert 0 < game.js("G.S.poison.turnsLeft") < 3

    game.fire_special(_slot_of(game, "heal"))
    assert game.js("G.S.poison.turnsLeft") == 0

    cured_hp = game.js("G.S.hp")
    game.play_best_move()
    assert game.js("G.S.hp") >= cured_hp


def test_knight_raises_its_guard(new_game):
    game = _fight(new_game, ["knight"])
    _disarm_team(game)
    _arm_foe_move(game, _move_position(game, "guard"))

    game.play_best_move()

    assert game.js("G.S.foes[0].guardTurnsLeft") > 0


def test_guarding_foe_takes_less_damage(new_game):
    game = _fight(new_game, ["knight"])
    strike = _slot_of(game, "strike")
    hp_start = _foe_hp(game)
    game.fire_special(strike)
    open_damage = hp_start - _foe_hp(game)

    game.js("G.S.foes[0].guardTurnsLeft = 2")
    game.fire_special(strike)
    guarded_damage = hp_start - open_damage - _foe_hp(game)

    assert 0 < guarded_damage < open_damage


def test_guarding_foe_takes_less_damage_from_a_shockwave(new_game):
    # The goblin soaks up the heroes' own hits, so the knights only feel the
    # shockwave, which strikes every foe with the same force.
    game = _fight(new_game, ["goblin", "knight", "knight"])
    _hold_foes(game)
    game.js("() => { G.S.foes[0].hp = G.S.foes[0].max = 1e9; G.S.foes[2].guardTurnsLeft = 2; G.TIER.shock = 1; }")
    open_knight_hp, guarding_knight_hp = _foe_hp(game, 1), _foe_hp(game, 2)

    game.play_best_move()

    open_damage = open_knight_hp - _foe_hp(game, 1)
    guarded_damage = guarding_knight_hp - _foe_hp(game, 2)
    assert 0 < guarded_damage < open_damage


def test_life_drain_hurts_the_team_and_heals_the_witch(new_game):
    game = _fight(new_game, ["witch"])
    _disarm_team(game)
    game.js("G.S.foes[0].hp = Math.round(G.S.foes[0].max * 0.6)")
    _arm_foe_move(game, _move_position(game, "drain"))
    witch_hp, team_hp = _foe_hp(game), game.js("G.S.hp")

    game.play_best_move()

    assert _foe_hp(game) > witch_hp
    assert game.js("G.S.hp") < team_hp


def test_enemies_count_down_after_a_move(new_game):
    game = _fight(new_game, ["goblin", "goblin"])
    _disarm_team(game)
    _hold_foes(game)
    before = _cooldowns(game)

    game.play_best_move()

    assert _cooldowns(game) == [turns - 1 for turns in before]


def test_bonus_move_skips_the_enemy_turn(new_game):
    game = _fight(new_game, ["goblin", "goblin"])
    _disarm_team(game)
    _hold_foes(game)
    _set_bonus_move_combo(game, 1)
    before = _cooldowns(game)

    game.play_best_move()

    assert _cooldowns(game) == before
    assert game.js("G.S.phase") == "player"


# A board with nothing matched on it and three swaps that matter: the fourth gem of the bottom row, moved one to
# the left, lines up three fire gems there; the third gem of the second row, moved up, lines up three more on
# the top row; and the last two gems of the fourth row match nothing whichever way round they lie.
RUN_BOARD = [
    [0, 0, 2, 3, 4, 0, 1],
    [2, 3, 0, 0, 1, 2, 3],
    [4, 0, 1, 2, 3, 4, 0],
    [1, 2, 3, 4, 0, 1, 2],
    [3, 4, 0, 1, 2, 3, 4],
    [0, 0, 2, 0, 4, 0, 1],
]
BOTTOM_ROW_SWIPE = ((5, 3), (5, 2))
TOP_ROW_SWIPE = ((1, 2), (0, 2))
IDLE_SWIPE = ((3, 5), (3, 6))
LIT_GEM_SWIPE = ((5, 0), (4, 0))
LIT_GEMS = "document.querySelectorAll('#board .gem.matched').length"
INFO_LINE = "document.getElementById('info').textContent"
CENTRE_OF_CELL = """([row, col]) => {
    const board = document.getElementById('board').getBoundingClientRect();
    const first = document.querySelector('#board .gem').getBoundingClientRect();
    const cellPx = first.width, edgePx = (board.width - cellPx * BOT.boardCols()) / 2;
    return [board.left + edgePx + (col + 0.5) * cellPx, board.top + edgePx + (row + 0.5) * cellPx];
}"""


def _fight_on_the_run_board(new_game):
    """A battle drawn on RUN_BOARD, against one foe that waits."""
    game = new_game(played(hero_level=5))
    board = [colour for row in RUN_BOARD for colour in row]
    game.js(
        """board => G.startBattle(Object.assign(G.stageCfg(0), {
            waves: [['troll']],
            carry: {board, pw: board.map(() => 0), fever: {meterPct: 0, movesLeft: 0}},
        }))""",
        board,
    )
    game.wait_player_turn()
    _set_bonus_move_combo(game, NEVER)
    _hold_foes(game)
    return game


def _swipe(game, swipe):
    """Drag a gem onto its neighbour with the pointer, as a player does."""
    (from_x, from_y), (to_x, to_y) = (game.js(CENTRE_OF_CELL, list(cell)) for cell in swipe)
    game.page.mouse.move(from_x, from_y)
    game.page.mouse.down()
    game.page.mouse.move(to_x, to_y, steps=4)
    game.page.mouse.up()


def test_nothing_is_timed_before_the_first_swap(new_game):
    game = _fight_on_the_run_board(new_game)

    assert not game.turn_timer_is_running()
    assert game.js("G.S.phase") == "player"


def test_swipes_during_the_run_are_taken_at_once_and_light_the_gems_they_match(new_game):
    game = _fight_on_the_run_board(new_game)
    game.set_speed(PLAYER_SPEED)

    _swipe(game, BOTTOM_ROW_SWIPE)
    _swipe(game, TOP_ROW_SWIPE)

    assert game.js("G.S.phase") == "run"
    assert game.js(LIT_GEMS) == game.js("G.S.run.matched.size") == 6
    assert game.turn_timer_is_running()
    assert _foe_hp(game) == game.js("G.S.foes[0].max")


def test_a_lit_gem_cannot_be_swiped_away_and_the_run_goes_on(new_game):
    game = _fight_on_the_run_board(new_game)
    _swipe(game, BOTTOM_ROW_SWIPE)
    board = game.js("G.S.board")

    _swipe(game, LIT_GEM_SWIPE)

    assert game.js("G.S.board") == board
    assert game.js("G.S.phase") == "run"


def test_a_swipe_that_matches_nothing_ends_the_turn_and_costs_nothing_else(new_game):
    game = _fight_on_the_run_board(new_game)
    _swipe(game, BOTTOM_ROW_SWIPE)
    line_during_the_run = game.js(INFO_LINE)

    _swipe(game, IDLE_SWIPE)
    game.wait_player_turn()

    assert game.js(INFO_LINE) not in ("", line_during_the_run)

    assert _foe_hp(game) < game.js("G.S.foes[0].max")
    assert game.js("G.S.hp") == game.js("G.S.maxHp")
    assert game.js("G.S.turns") == 1
    assert _cooldowns(game) == [HELD_COOLDOWN - 1]
    assert game.js(LIT_GEMS) == 0


def test_the_top_bar_does_nothing_while_the_clock_of_a_run_counts(new_game):
    game = _fight_on_the_run_board(new_game)
    _swipe(game, BOTTOM_ROW_SWIPE)

    for button in ("#elh", "#retreat"):
        game.page.click(button, force=True)
        assert game.js("document.getElementById('ov').hidden"), button
        assert game.js(f"document.querySelector('{button}').disabled"), button
    assert game.turn_timer_is_running()

    _swipe(game, IDLE_SWIPE)
    game.wait_player_turn()
    game.page.click("#elh")
    assert not game.js("document.getElementById('ov').hidden")


def test_a_charged_hero_tapped_during_a_run_is_told_to_wait_and_keeps_the_charge(new_game):
    game = _fight_on_the_run_board(new_game)
    game.js("() => { G.S.charges[0] = 100; }")
    _swipe(game, BOTTOM_ROW_SWIPE)
    line_before = game.js(INFO_LINE)

    game.page.click("#team .hero")

    assert game.js("G.S.charges[0]") == 100
    assert game.js("G.S.phase") == "run"
    assert game.js(INFO_LINE) != line_before
    assert "%" not in game.js(INFO_LINE)


def test_charged_hero_is_flagged_and_a_tap_fires_the_special(new_game):
    game = _fight(new_game, ["knight"])
    _hold_foes(game)
    strike = _slot_of(game, "strike")
    hero_button = game.page.locator(f'#team .hero[data-i="{strike}"]')
    game.js("slot => { G.S.charges[slot] = 100; }", strike)
    game.play_best_move()
    assert "ready" in hero_button.get_attribute("class")
    hp_before = _foe_hp(game)

    hero_button.click()
    game.wait_for(f"G.S.charges[{strike}] < 100 && G.S.phase === 'player'")

    assert _foe_hp(game) < hp_before
    assert "ready" not in hero_button.get_attribute("class")


def test_tapped_foe_becomes_the_target(new_game):
    game = _fight(new_game, ["wraith", "troll", "shard"])
    hp_before = [_foe_hp(game, index) for index in range(3)]

    game.page.click('.foe[data-i="1"]')
    game.fire_special(_slot_of(game, "strike"))

    hp_after = [_foe_hp(game, index) for index in range(3)]
    assert hp_after[1] < hp_before[1]
    assert (hp_after[0], hp_after[2]) == (hp_before[0], hp_before[2])


def test_every_move_of_every_foe_plays_out(new_game):
    game = new_game(played())
    foe_moves = game.js(
        """() => Object.entries(G.FOES).flatMap(([foe, spec]) =>
            (spec.pattern || ['attack']).map((_, position) => [foe, position]))"""
    )

    for foe, position in foe_moves:
        _start_fight(game, [foe])
        _disarm_team(game)
        _arm_foe_move(game, position)
        game.play_best_move()
        has_restarted_its_countdown = game.js("G.S.foes[0].turnsUntilMove") > 1
        assert has_restarted_its_countdown, f"{foe}, move {position}"
