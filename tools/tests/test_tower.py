"""Endless Tower: climbing floor to floor, pausing, leaving, and what a floor hands on."""
from tools.harness import played

CHAPTER_ONE_STAGES = 15
# Auto-climb starts the next floor 3 s after a win, on the wall clock.
AUTO_CLIMB_TIMEOUT_MS = 6_000
AUTO_CLIMB_WOULD_HAVE_FIRED_MS = 3_300

CARRIED_STATE = "({board: G.S.board, powerGems: G.S.pw, feverMeter: G.S.fever.meterPct, charges: G.S.charges})"


def _tower_game(new_game, **fields):
    return new_game(played(cleared_stages=CHAPTER_ONE_STAGES, hero_level=10, **fields))


def _enter_tower(game):
    game.page.click('#nav [data-s="tower"]')
    game.page.click('[data-f="1"]')
    game.page.click("#fight")
    game.wait_player_turn()


def _win_floor(game):
    game.js("G.S.foes.forEach(foe => { foe.hp = 1; })")
    assert game.run_bot()["win"]


def _plant_power_gems_and_fever(game):
    game.js("() => { G.S.pw[3] = 1; G.S.pw[20] = 3; G.S.fever.meterPct = 64; }")


def _floor(game):
    return game.js("G.S.floor")


def test_auto_climb_starts_the_next_floor_by_itself(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)

    _win_floor(game)

    assert game.page.is_visible("#clr")
    game.wait_for("G.S.floor === 2", AUTO_CLIMB_TIMEOUT_MS)


def test_climb_now_skips_the_wait(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    _win_floor(game)

    game.page.click("#cnow")

    assert _floor(game) == 2


def test_pausing_between_floors_holds_the_climb_until_resumed(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    _win_floor(game)

    game.page.click("#retreat")
    # Nothing observable says "the countdown was cancelled" except that the
    # next floor does not start once its 3 s have passed.
    game.page.wait_for_timeout(AUTO_CLIMB_WOULD_HAVE_FIRED_MS)
    assert _floor(game) == 1

    game.page.click("#stay")
    assert _floor(game) == 2


def test_pausing_mid_floor_and_resuming_keeps_the_fight(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    board = game.js("G.S.board")

    game.page.click("#retreat")
    game.page.click("#stay")

    assert game.page.is_hidden("#ov")
    assert game.js("G.S.phase") == "player"
    assert game.js("G.S.board") == board


def test_leaving_the_tower_keeps_the_best_floor(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    _win_floor(game)
    game.page.click("#cnow")
    game.wait_player_turn()

    game.page.click("#retreat")
    game.page.click("#leave")

    assert game.page.is_visible("#home")
    assert game.js("G.save.tower.best") == 1
    game.reload()
    assert game.js("G.save.tower.best") == 1


def test_with_auto_climb_off_the_player_chooses_when_to_climb(new_game):
    game = _tower_game(new_game)
    game.page.click('#nav [data-s="tower"]')
    game.page.click("[data-auto]")
    _enter_tower(game)

    _win_floor(game)

    assert game.page.is_hidden("#clr")
    game.page.click("#tnext")
    assert _floor(game) == 2


def test_next_floor_inherits_board_power_gems_fever_and_charges(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    _plant_power_gems_and_fever(game)
    _win_floor(game)
    at_victory = game.js(CARRIED_STATE)

    game.page.click("#cnow")

    assert game.js(CARRIED_STATE) == at_victory
    first_tier_gems_on_board = game.page.locator("#board .gem.pw1").count()
    assert first_tier_gems_on_board == at_victory["powerGems"].count(1)


def test_team_rests_between_floors(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    game.js("G.S.hp = Math.round(G.S.maxHp / 2)")
    _win_floor(game)
    hp_at_victory = game.js("G.S.hp")

    game.page.click("#cnow")

    assert hp_at_victory < game.js("G.S.hp") <= game.js("G.S.maxHp")


def test_stage_battle_after_a_climb_starts_clean(new_game):
    game = _tower_game(new_game)
    _enter_tower(game)
    _plant_power_gems_and_fever(game)
    _win_floor(game)
    game.page.click("#retreat")
    game.page.click("#leave")

    game.start_battle("G.stageCfg(0)")

    assert not any(game.js("G.S.pw"))
    assert game.js("G.S.fever.meterPct") == 0
