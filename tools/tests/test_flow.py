"""The player's path through the UI: pick a team, swipe, retreat, win, unlock."""
from tools.harness import played

# A swap that makes no match is undone in 0.4 s at this speed, long enough
# for the test to see it happen.
PLAYER_SPEED = 1

def _gem_centre(game, cell):
    # Until the first match the gems sit in the DOM in cell order.
    box = game.page.locator("#board .gem").nth(cell).bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def _swipe(game, from_cell, to_cell):
    mouse = game.page.mouse
    mouse.move(*_gem_centre(game, from_cell))
    mouse.down()
    mouse.move(*_gem_centre(game, to_cell), steps=4)
    mouse.up()


def _win_with_bot(game):
    assert game.run_bot()["win"]
    game.page.wait_for_selector("#cont")


def test_fight_needs_a_team_of_five(new_game):
    game = new_game(played())
    game.page.click(".node.next")
    team_member = game.page.locator(".ph.on").first.get_attribute("data-h")
    hero_button = game.page.locator(f'.ph[data-h="{team_member}"]')

    hero_button.click()
    assert game.page.is_disabled("#fight")

    hero_button.click()
    assert game.page.is_enabled("#fight")


def test_swipe_that_matches_plays_a_turn(new_game):
    game = new_game(played())
    game.enter_next_stage()
    from_cell, to_cell = game.js("BOT.best()")

    _swipe(game, from_cell, to_cell)

    game.wait_for("G.S.turns === 1")


def test_swipe_without_a_match_is_undone(new_game):
    game = new_game(played())
    game.enter_next_stage()
    game.set_speed(PLAYER_SPEED)
    board_before = game.js("G.S.board")
    from_cell, to_cell = game.swap_without_match()

    _swipe(game, from_cell, to_cell)
    game.wait_for("G.S.phase === 'swap'")
    game.wait_player_turn()

    assert game.js("G.S.board") == board_before
    assert game.js("G.S.turns") == 0


def test_retreat_leaves_the_battle_without_reward(new_game):
    game = new_game(played(gold=100))
    game.enter_next_stage()

    game.page.click("#retreat")
    game.page.click("#leave")

    assert game.page.is_visible("#home")
    assert game.page.is_hidden("#app")
    assert game.js("G.save.gold") == 100
    assert game.js("G.save.stages[0].c") == 0


def test_winning_a_stage_pays_gold_and_unlocks_the_next(new_game):
    game = new_game(played(hero_level=10, gold=100))
    second_stage = game.page.locator('.node[data-i="1"]')
    assert "lock" in second_stage.get_attribute("class")
    game.enter_next_stage()

    _win_with_bot(game)
    game.page.click("#cont")

    assert game.js("G.save.gold") > 100
    assert game.js("G.save.stages[0].c") == 1
    assert "lock" not in second_stage.get_attribute("class")


def test_a_win_is_still_there_after_a_reload(new_game):
    game = new_game(played(hero_level=10))
    game.enter_next_stage()
    _win_with_bot(game)

    game.reload()

    assert game.js("G.save.stages[0].c") == 1


def test_beating_the_chapter_boss_opens_chapter_two_and_the_tower(new_game):
    boss_stage = 14
    game = new_game(played(cleared_stages=boss_stage, hero_level=20, heroes_evolved=True))
    assert game.page.is_disabled('[data-ch="1"]')
    game.enter_next_stage()

    _win_with_bot(game)
    game.page.click("#cont")

    assert game.page.is_enabled('[data-ch="1"]')
    game.page.click('#nav [data-s="tower"]')
    assert game.page.is_visible("[data-f]")


def test_a_long_press_opens_no_menu_and_selects_no_text(new_game):
    # A long press on a phone asks for the same menu as a right click, and selects a word as a double click does.
    game = new_game(played())
    game.js("window.menusOpened = 0, addEventListener('contextmenu', e => { menusOpened += !e.defaultPrevented; })")
    game.page.click("#home .node.next", button="right")
    game.page.click(".node.next")

    game.page.locator(".ph").first.click(button="right")
    game.page.locator("#card p").first.dblclick()

    assert game.js("menusOpened") == 0
    assert game.js("getSelection().toString()") == ""
