"""The battle screen's layout: the room the foes get, and what must not cover what."""
import pytest

from tools.harness import played

SHORT_PHONES = [
    {"width": 360, "height": 640},
    {"width": 390, "height": 640},
    {"width": 448, "height": 720},
]
PHONE_WIDTHS = [360, 390, 412]
# The header's title when it does not show the whole of the stage's name, else nothing: a word wider than
# the title's box, or more lines of it than the two the header has room for.
CUT_STAGE_NAME = """() => {
    const title = document.getElementById('sname'), letters = document.createRange();
    letters.selectNodeContents(title);
    const lineTops = new Set([...letters.getClientRects()].map(line => Math.round(line.top)));
    const isCut = title.scrollWidth > title.clientWidth || lineTops.size > 2;
    return isCut ? title.textContent : null;
}"""
LONE_BOSS = "Object.assign(G.stageCfg(0), {waves: [['lich']]})"
LONE_GOBLIN = "Object.assign(G.stageCfg(0), {waves: [['goblin']]})"
TRIO_WITH_A_GOBLIN = "Object.assign(G.stageCfg(0), {waves: [['goblin', 'troll', 'wisp']]})"
# On a short phone the stage is about 150 px high: the labels around a foe must leave it most of that.
SMALLEST_FIGURE_SHARE_OF_STAGE = 0.75

BOSS_WITH_AN_IMP = "Object.assign(G.stageCfg(0), {waves: [['imp', 'treant']]})"
# The box of the first foe (null), of the first that is no boss (false) or of the boss (true).
FIGURE_BOX_PX = """wantsBoss => {
    const index = wantsBoss === null ? 0 : G.S.foes.findIndex(foe => !!G.FOES[foe.key].isBoss === wantsBoss);
    return document.querySelectorAll('.foe .spr')[index].getBoundingClientRect().width;
}"""
FIGURE_SHARE_OF_STAGE = """() => {
    const figure = document.querySelector('.foe .spr').getBoundingClientRect();
    return figure.height / document.getElementById('stage').clientHeight;
}"""

# Foes that survive any blow and strike on the next enemy turn.
FOES_STRIKE_NEXT = "() => G.S.foes.forEach(foe => { foe.hp = foe.max = 1e9; foe.turnsUntilMove = 1; })"
# From now on, the first thing added to the page whose text is a loss ("-194") is remembered in
# window.hurtNumber with where its letters and the letters of the health text are, on the first frame it
# is drawn. It is found by what it says, not by a class: how the battle draws a number is its own business.
WATCH_FOR_HURT_NUMBER = """() => {
    const box = rect => ({left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom});
    const lettersOf = element => {
        const letters = document.createRange();
        letters.selectNodeContents(element);
        return letters.getBoundingClientRect();
    };
    window.hurtNumber = null;
    const watcher = new MutationObserver(changes => {
        const added = changes.flatMap(change => [...change.addedNodes]);
        const number = added.find(node => node.nodeType === Node.ELEMENT_NODE && /^-\\d/.test(node.textContent));
        if (!number) return;
        watcher.disconnect();
        requestAnimationFrame(() => {
            window.hurtNumber = {
                number: box(lettersOf(number)),
                healthText: box(lettersOf(document.getElementById('hptxt'))),
            };
        });
    });
    watcher.observe(document.body, {childList: true, subtree: true});
}"""
# A bonus move skips the enemy turn, so one move does not always get the team hit; a few always do.
MOVES_UNTIL_HIT = 6
# The buffs a team can carry at once, all running, beside the fever meter.
EVERY_BUFF = "() => { G.S.buffs.aegisTurnsLeft = 3; G.S.buffs.rallyMovesLeft = 3; G.S.poison.turnsLeft = 3; }"
NARROWEST_PHONE = {"width": 360, "height": 640}
PAST_THE_RIGHT_EDGE_PX = "id => document.getElementById(id).getBoundingClientRect().right - innerWidth"
# The first special to come ready, on a profile that has never used one, brings up the hint.
FIRST_SPECIAL_READY = "() => { G.S.charges[0] = 100; }"
PLAYER_SPEED = 1
# From now on, remembers the furthest any standing foe's name plate is drawn past the stage's lower edge.
WATCH_NAME_PLATES = """() => {
    window.plateBelowStagePx = -Infinity;
    const watch = () => {
        const stageBottom = document.getElementById('stage').getBoundingClientRect().bottom;
        for (const plate of document.querySelectorAll('.foe:not(.dead) .bar'))
            window.plateBelowStagePx = Math.max(window.plateBelowStagePx, plate.getBoundingClientRect().bottom - stageBottom);
        requestAnimationFrame(watch);
    };
    watch();
}"""
GOBLIN_THEN_TROLL = "Object.assign(G.stageCfg(0), {waves: [['goblin', 'troll']]})"
# The first foe falls to the next blow; the second outlives the battle.
FIRST_FOE_FALLS = "() => { G.S.foes[0].hp = 1; G.S.foes[1].hp = G.S.foes[1].max = 1e9; G.S.tgt = 0; }"
# How far the middle of the last foe's picture is from the middle of the stage.
LAST_FOE_OFF_CENTRE_PX = """(() => {
    const middle = box => box.left + box.width / 2;
    const pictures = document.querySelectorAll('.foe .spr');
    return Math.abs(middle(pictures[pictures.length - 1].getBoundingClientRect())
        - middle(document.getElementById('stage').getBoundingClientRect()));
})()"""
BOXES = """selector => [...document.querySelectorAll(selector)].map(element => {
    const box = element.getBoundingClientRect();
    return {left: box.left, right: box.right, top: box.top, bottom: box.bottom};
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

    assert boss_px > in_a_trio_px


def _play_until(game, is_done_js):
    for _ in range(MOVES_UNTIL_HIT):
        game.js(FOES_STRIKE_NEXT)
        game.play_best_move()
        if game.js(is_done_js):
            return
    raise AssertionError(f"after {MOVES_UNTIL_HIT} moves, still not: {is_done_js}")


def test_the_number_of_a_blow_to_the_team_is_drawn_clear_of_the_health_text(new_game):
    game = new_game(played(hero_level=10))
    game.start_battle("G.stageCfg(0)")
    game.js(WATCH_FOR_HURT_NUMBER)

    _play_until(game, "!!window.hurtNumber")
    shown = game.js("window.hurtNumber")

    assert shown["number"]["right"] > shown["number"]["left"]
    assert shown["number"]["bottom"] > shown["number"]["top"]
    assert not _overlap(shown["number"], shown["healthText"])


def test_every_buff_at_once_leaves_the_health_bar_on_a_narrow_phone(new_game):
    game = new_game(played(hero_level=10), NARROWEST_PHONE)
    game.start_battle("G.stageCfg(0)")
    game.js(EVERY_BUFF)

    _play_until(game, "document.querySelectorAll('#buffs span').length === 4")

    assert game.js(PAST_THE_RIGHT_EDGE_PX, "hpbar") <= 0


def test_the_hint_for_the_first_special_covers_no_foe(new_game):
    game = new_game(played(hero_level=10))
    game.start_battle("G.stageCfg(0)")
    game.js(FIRST_SPECIAL_READY)

    _play_until(game, "!!document.getElementById('coach')")
    hint = game.js(BOXES, "#coach")[0]

    assert hint["right"] > hint["left"]
    assert not any(_overlap(hint, foe) for foe in game.js(BOXES, ".foe"))


def test_a_foe_that_strikes_keeps_its_name_inside_the_stage(new_game):
    game = new_game(played(hero_level=10))
    game.start_battle(TRIO_WITH_A_GOBLIN)
    game.set_speed(PLAYER_SPEED)
    game.js(FOES_STRIKE_NEXT)
    game.js(WATCH_NAME_PLATES)

    game.play_best_move()

    assert game.js("window.plateBelowStagePx") <= 0


def test_when_a_foe_falls_the_one_left_standing_takes_the_middle_of_the_stage(new_game):
    game = new_game(played(hero_level=10))
    game.start_battle(GOBLIN_THEN_TROLL)
    game.js(FIRST_FOE_FALLS)

    game.play_best_move()
    assert game.js("G.S.foes[0].hp") == 0

    game.wait_for(f"{LAST_FOE_OFF_CENTRE_PX} < 2")


@pytest.mark.parametrize("width", PHONE_WIDTHS)
def test_the_header_shows_the_whole_name_of_every_stage(new_game, width):
    game = new_game(played(hero_level=10), {"width": width, "height": 740})
    cut_names = []

    for stage in range(game.js("G.STAGES.length")):
        game.start_battle(f"G.stageCfg({stage})")
        cut_names.append(game.js(CUT_STAGE_NAME))
    game.start_battle("G.towerCfg(1)")
    cut_names.append(game.js(CUT_STAGE_NAME))

    assert [name for name in cut_names if name] == []


# How far above the top of a foe's painted figure the foot of its cooldown tag hangs (negative: the tag
# overlaps the figure). A small foe stands at the bottom of a picture that is mostly empty above it.
TAG_ABOVE_FIGURE_PX = """async () => {
    const picture = document.querySelector('.foe .spr img'), tag = document.querySelector('.foe .cd');
    await picture.decode();
    const canvas = document.createElement('canvas'), sidePx = canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    context.drawImage(picture, 0, 0, sidePx, sidePx);
    const pixels = context.getImageData(0, 0, sidePx, sidePx).data;
    let paintedTop = 0;
    while (!pixels.slice(paintedTop * sidePx * 4, (paintedTop + 1) * sidePx * 4).some((value, at) => at % 4 === 3 && value > 32)) paintedTop++;
    const shown = picture.getBoundingClientRect();
    return shown.top + shown.height * paintedTop / sidePx - tag.getBoundingClientRect().bottom;
}"""
# A tag is about twenty pixels high: it may overlap the figure's head or stand just clear of it.
FURTHEST_TAG_FROM_FIGURE_PX = 12


def test_a_small_foes_cooldown_hangs_on_its_figure_not_on_the_corner_of_its_empty_picture(new_game):
    game = new_game(played())

    game.start_battle(LONE_GOBLIN)

    assert -FURTHEST_TAG_FROM_FIGURE_PX * 2 <= game.js(TAG_ABOVE_FIGURE_PX) <= FURTHEST_TAG_FROM_FIGURE_PX
