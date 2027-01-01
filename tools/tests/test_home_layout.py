"""The home screens' layout on the narrowest phone."""
from tools.harness import played

NARROWEST_PHONE = {"width": 360, "height": 640}
LEVEL_CAP = 10
# How tall the first button of each kind is: a label that breaks onto a second line makes its plate taller.
BUTTON_HEIGHT_PX = "selector => document.querySelector(selector).getBoundingClientRect().height"


def test_a_purchase_with_two_prices_keeps_its_label_on_one_line_on_a_narrow_phone(new_game):
    # The first hero is at the level cap and can evolve, for shards and gold; the others still level up.
    game = new_game(played(hero_level=LEVEL_CAP - 1, gold=90000, shards=90), NARROWEST_PHONE)
    game.page.click('#nav [data-s="heroes"]')
    game.page.click("[data-up]")

    evolve_px = game.js(BUTTON_HEIGHT_PX, "[data-evo]")
    level_up_px = game.js(BUTTON_HEIGHT_PX, "[data-up]")

    assert evolve_px == level_up_px
