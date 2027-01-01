"""The battle screen's layout: the room the foes get."""
import pytest

from tools.harness import played

SHORT_PHONES = [
    {"width": 360, "height": 640},
    {"width": 390, "height": 640},
    {"width": 448, "height": 720},
]
LONE_BOSS = "G.towerCfg(10)"
LONE_GOBLIN = "Object.assign(G.stageCfg(0), {waves: [['goblin']]})"
TRIO_WITH_A_GOBLIN = "Object.assign(G.stageCfg(0), {waves: [['goblin', 'troll', 'wisp']]})"
# On a short phone the stage is about 150 px high: the labels around a foe must leave it most of that.
SMALLEST_FIGURE_SHARE_OF_STAGE = 0.75

FIGURE_BOX_PX = "document.querySelector('.foe .spr').getBoundingClientRect().width"
FIGURE_SHARE_OF_STAGE = """() => {
    const figure = document.querySelector('.foe .spr').getBoundingClientRect();
    return figure.height / document.getElementById('stage').clientHeight;
}"""


def _figure_box_px(game, battle):
    game.start_battle(battle)
    return game.js(FIGURE_BOX_PX)


@pytest.mark.parametrize("viewport", SHORT_PHONES, ids=lambda viewport: f"{viewport['width']}x{viewport['height']}")
def test_on_a_short_phone_the_labels_leave_a_foe_most_of_the_stage(new_game, viewport):
    game = new_game(played(cleared_stages=15, hero_level=10), viewport)

    game.start_battle(LONE_BOSS)

    assert game.js(FIGURE_SHARE_OF_STAGE) >= SMALLEST_FIGURE_SHARE_OF_STAGE


def test_a_foe_met_alone_is_drawn_no_larger_than_in_a_line_up_of_three(new_game):
    game = new_game(played())

    alone_px = _figure_box_px(game, LONE_GOBLIN)
    in_a_trio_px = _figure_box_px(game, TRIO_WITH_A_GOBLIN)

    assert alone_px <= in_a_trio_px


def test_a_boss_met_alone_is_drawn_larger_than_a_line_up_of_three(new_game):
    game = new_game(played(cleared_stages=15, hero_level=10))

    boss_px = _figure_box_px(game, LONE_BOSS)
    in_a_trio_px = _figure_box_px(game, TRIO_WITH_A_GOBLIN)

    assert boss_px > 1.5 * in_a_trio_px
