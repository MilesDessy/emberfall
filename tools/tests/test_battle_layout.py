"""The battle screen's layout: the room the foes get, and what must not cover what."""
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

BOSS_WITH_AN_IMP = "G.towerCfg(15)"
# The box of the first foe (null), of the first that is no boss (false) or of the boss (true).
FIGURE_BOX_PX = """wantsBoss => {
    const index = wantsBoss === null ? 0 : G.S.foes.findIndex(foe => !!G.FOES[foe.key].isBoss === wantsBoss);
    return document.querySelectorAll('.foe .spr')[index].getBoundingClientRect().width;
}"""
FIGURE_SHARE_OF_STAGE = """() => {
    const figure = document.querySelector('.foe .spr').getBoundingClientRect();
    return figure.height / document.getElementById('stage').clientHeight;
}"""

# Makes the foes strike on the next enemy turn, plays a move, and resolves with where the number of the
# blow and the letters of the health text are, on the first frame the number is drawn.
HURT_NUMBER_AND_HEALTH_TEXT = """() => new Promise(resolve => {
    const box = rect => ({left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom});
    const lettersOf = element => {
        const letters = document.createRange();
        letters.selectNodeContents(element);
        return letters.getBoundingClientRect();
    };
    const watcher = new MutationObserver(() => {
        const number = [...document.querySelectorAll('.fl')].find(shown => shown.textContent.startsWith('-'));
        if (!number) return;
        watcher.disconnect();
        requestAnimationFrame(() => resolve({
            number: box(lettersOf(number)),
            healthText: box(lettersOf(document.getElementById('hptxt'))),
        }));
    });
    watcher.observe(document.body, {childList: true, subtree: true});
    G.S.foes.forEach(foe => { foe.turnsUntilMove = 1; });
    G.trySwap(...BOT.best());
})"""


def _overlap(a, b):
    return a["left"] < b["right"] and b["left"] < a["right"] and a["top"] < b["bottom"] and b["top"] < a["bottom"]


def _figure_box_px(game, battle, wants_boss=None):
    game.start_battle(battle)
    return game.js(FIGURE_BOX_PX, wants_boss)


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


def test_a_foe_beside_a_boss_is_drawn_no_larger_than_in_a_line_up_of_three(new_game):
    game = new_game(played(cleared_stages=15, hero_level=10))

    beside_a_boss_px = _figure_box_px(game, BOSS_WITH_AN_IMP, wants_boss=False)
    in_a_trio_px = _figure_box_px(game, TRIO_WITH_A_GOBLIN)

    assert beside_a_boss_px <= in_a_trio_px


def test_a_boss_is_drawn_larger_than_the_foe_beside_it(new_game):
    game = new_game(played(cleared_stages=15, hero_level=10))
    game.start_battle(BOSS_WITH_AN_IMP)

    assert game.js(FIGURE_BOX_PX, True) > game.js(FIGURE_BOX_PX, False)


def test_a_boss_met_alone_is_drawn_larger_than_a_line_up_of_three(new_game):
    game = new_game(played(cleared_stages=15, hero_level=10))

    boss_px = _figure_box_px(game, LONE_BOSS)
    in_a_trio_px = _figure_box_px(game, TRIO_WITH_A_GOBLIN)

    assert boss_px > 1.5 * in_a_trio_px


def test_the_number_of_a_blow_to_the_team_does_not_cover_the_health_text(new_game):
    game = new_game(played(hero_level=10))
    game.start_battle("G.stageCfg(0)")

    shown = game.js(HURT_NUMBER_AND_HEALTH_TEXT)

    assert not _overlap(shown["number"], shown["healthText"])
