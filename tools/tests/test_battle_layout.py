"""The battle screen's layout: the room the foes get."""
import pytest

from tools.harness import played

SHORT_PHONES = [
    {"width": 360, "height": 640},
    {"width": 390, "height": 640},
    {"width": 448, "height": 720},
]
LONE_BOSS = "G.towerCfg(10)"
# On a short phone the stage is about 150 px high: the labels around a foe must leave it most of that.
SMALLEST_FIGURE_SHARE_OF_STAGE = 0.75

FIGURE_SHARE_OF_STAGE = """() => {
    const figure = document.querySelector('.foe .spr').getBoundingClientRect();
    return figure.height / document.getElementById('stage').clientHeight;
}"""


@pytest.mark.parametrize("viewport", SHORT_PHONES, ids=lambda viewport: f"{viewport['width']}x{viewport['height']}")
def test_on_a_short_phone_the_labels_leave_a_foe_most_of_the_stage(new_game, viewport):
    game = new_game(played(cleared_stages=15, hero_level=10), viewport)

    game.start_battle(LONE_BOSS)

    assert game.js(FIGURE_SHARE_OF_STAGE) >= SMALLEST_FIGURE_SHARE_OF_STAGE
