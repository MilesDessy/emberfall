"""Every picture the game can show is a file that is there and decodes."""
from tools.harness import played

# Resolves to the width of each picture once decoded; a missing or broken file rejects.
DECODED_WIDTHS = """urls => Promise.all(urls.map(url => {
    const picture = new Image();
    picture.src = url;
    return picture.decode().then(() => picture.naturalWidth);
}))"""

# The team picker draws every recruited hero.
HERO_PICTURES = """() => {
    G.preCard({mode: 'tower', floor: 1});
    return [...document.querySelectorAll('.ph')].map(button => [+button.dataset.h, button.querySelector('img').src]);
}"""

# Each stage's card previews that stage's foes, by name.
FOE_PICTURES = """() => {
    const pictures = new Map();
    G.STAGES.forEach((_, stage) => {
        G.preCard({mode: 'stage', stage});
        document.querySelectorAll('.preview img').forEach(img => pictures.set(img.alt, img.src));
    });
    return [...pictures];
}"""

# The element chart draws one gem of every colour.
GEM_PICTURES = "[...document.querySelectorAll('.ech img')].map(gem => gem.src)"

# One battle in each chapter, and one in the tower.
BATTLES_IN_EVERY_LOOK = "[...new Set(G.STAGES.map((stage, index) => stage.chapter | 0))].map(chapter => G.STAGES.findIndex(stage => (stage.chapter | 0) === chapter))"


# The pictures an element is painted on, as the page resolved them.
BACKDROPS_OF = """selector => {
    const painted = getComputedStyle(document.querySelector(selector)).backgroundImage;
    return [...painted.matchAll(/url\\("([^"]+)"\\)/g)].map(found => found[1]);
}"""
FIRST_STAGE_OF = "chapter => G.STAGES.findIndex(stage => (stage.chapter | 0) === chapter)"


# How solid a glyph is at one point (0 clear, 255 solid) when it is drawn on its own, away from the page:
# what it looks like on a page that lacks the gradients the glyphs are filled with.
GLYPH_ALPHA_AT = """async ([selector, xShare, yShare]) => {
    const picture = new Image(), sidePx = 80;
    picture.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(document.querySelector(selector)));
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = sidePx;
    const context = canvas.getContext('2d');
    context.drawImage(picture, 0, 0, sidePx, sidePx);
    return context.getImageData(Math.round(xShare * sidePx), Math.round(yShare * sidePx), 1, 1).data[3];
}"""
# The padlock's body, clear of its keyhole.
LOWER_LEFT = (0.35, 0.72)


def _assert_all_decode(game, urls):
    assert urls
    assert all(width > 0 for width in game.js(DECODED_WIDTHS, urls))


def test_every_hero_has_a_portrait(new_game):
    game = new_game(played(all_recruited=True))

    portraits = dict(game.js(HERO_PICTURES))

    assert sorted(portraits) == list(range(game.js("G.HEROES.length")))
    _assert_all_decode(game, list(portraits.values()))


def test_every_foe_has_a_picture(new_game):
    game = new_game(played())

    pictures = dict(game.js(FOE_PICTURES))

    assert set(pictures) == set(game.js("Object.values(G.FOES).map(foe => foe.n)"))
    assert len(set(pictures.values())) == len(pictures)
    _assert_all_decode(game, list(pictures.values()))


def test_every_gem_colour_has_a_picture(new_game):
    game = new_game(played())
    game.start_battle("G.stageCfg(0)")
    game.page.click("#elh")

    gems = game.js(GEM_PICTURES)

    assert len(set(gems)) == game.js("new Set(G.HEROES.map(hero => hero.e)).size")
    _assert_all_decode(game, gems)


def test_every_stage_look_has_a_background(new_game):
    game = new_game(played())
    first_stage_of_each_chapter = game.js(BATTLES_IN_EVERY_LOOK)
    battles = [f"G.stageCfg({stage})" for stage in first_stage_of_each_chapter] + ["G.towerCfg(1)"]
    backgrounds = []

    for battle in battles:
        game.start_battle(battle)
        backgrounds.append(game.js("document.getElementById('bgart').src"))

    assert len(set(backgrounds)) == len(battles)
    _assert_all_decode(game, backgrounds)


def test_a_new_recruit_is_shown_in_a_round_portrait_that_fills_its_frame(new_game):
    game = new_game(played(shards=30))
    game.page.click('#nav [data-s="heroes"]')
    game.page.click("[data-rec]")

    frame = game.page.locator("#card .ring").bounding_box()
    picture = game.page.locator("#card .ring img").bounding_box()

    assert frame["width"] == frame["height"]
    assert picture["width"] == picture["height"]
    assert frame["width"] - picture["width"] < 10


def test_a_padlock_stays_solid_on_a_page_without_its_gradient(new_game):
    game = new_game(played(cleared_stages=3))

    assert game.js(GLYPH_ALPHA_AT, [".node.lock .disc svg", *LOWER_LEFT]) == 255


def test_every_chapter_has_its_own_painting_behind_its_map_its_bubbles_and_its_foes(new_game):
    game = new_game(played(cleared_stages=1_000))
    chapters = range(game.page.locator("[data-ch]").count())
    maps, bubbles, scenes = [], [], []

    for chapter in chapters:
        game.page.click(f'[data-ch="{chapter}"]')
        maps += game.js(BACKDROPS_OF, "#main")
        bubbles += game.js(BACKDROPS_OF, ".node .disc")
        game.js("stage => G.preCard({mode: 'stage', stage})", game.js(FIRST_STAGE_OF, chapter))
        scenes += game.js(BACKDROPS_OF, ".preview.scene")
        game.page.click("#close")

    for pictures in (maps, bubbles, scenes):
        assert len(set(pictures)) == len(chapters)
        _assert_all_decode(game, pictures)


# The thornlings root gems each time they strike, and nothing falls in a few moves.
A_FIGHT_WITH_THORNLINGS = "Object.assign(G.stageCfg(0), {waves: [['thorn', 'thorn']]})"
THEY_STRIKE_NEXT = "() => G.S.foes.forEach(foe => { foe.hp = foe.max = 1e9; foe.turnsUntilMove = 1; })"
TEAM_CANNOT_FALL = "() => { G.S.hp = G.S.maxHp = 1e9; }"
# For each element, the picture of its gem bound in roots.
ROOTED_PICTURES = """import('./js/art.js').then(art => [0, 1, 2, 3, 4].map(element =>
    [String(element), new URL(art.rootedGemURL(element), document.baseURI).href]))"""
# For each gem on the board: its element and the picture it is shown with.
GEMS_SHOWN = "[...document.querySelectorAll('#board .gem')].map(gem => [gem.dataset.element, gem.querySelector('img').src])"


def test_a_gem_is_shown_bound_for_as_long_as_it_is_rooted_and_no_longer(new_game):
    game = new_game(played(hero_level=5))
    game.start_battle(A_FIGHT_WITH_THORNLINGS)
    rooted_picture_of = dict(game.js(ROOTED_PICTURES))
    # A vine that fits the stone it is around.
    assert len(set(rooted_picture_of.values())) == len(rooted_picture_of)
    _assert_all_decode(game, list(rooted_picture_of.values()))
    counts = []

    for _ in range(4):
        game.js(THEY_STRIKE_NEXT)
        game.js(TEAM_CANNOT_FALL)
        game.play_best_move()
        bound = [element for element, picture in game.js(GEMS_SHOWN) if picture == rooted_picture_of[element]]
        assert len(bound) == game.js("G.S.vine.filter(Boolean).length")
        counts.append(len(bound))

    assert max(counts) > 0


# A board on which one swap brings five gems of one colour together, on its bottom row, and nothing matches before.
# It is handed to the battle as a floor of the tower hands its board to the next.
FIVE_TO_MAKE = """(() => {
    const COLS = 7, at = (row, col) => row * COLS + col;
    const board = Array.from({length: 6 * COLS}, (_, cell) => 1 + (Math.floor(cell / COLS) * 2 + cell % COLS) % 4);
    for (const cell of [at(5, 0), at(5, 1), at(5, 3), at(5, 4), at(4, 2)]) board[cell] = 0;
    window.swapThatMakesFive = [at(4, 2), at(5, 2)];
    const carry = {board, pw: board.map(() => 0), fever: {meterPct: 0, movesLeft: 0}};
    return Object.assign(G.stageCfg(0), {waves: [['goblin', 'goblin']], carry});
})()"""


def test_a_power_gem_is_a_picture_of_its_own_from_the_moment_a_group_will_leave_it(new_game):
    game = new_game(played(hero_level=1))
    game.start_battle(FIVE_TO_MAKE)
    game.js("G.S.foes.forEach(foe => { foe.hp = foe.max = 1e9; foe.turnsUntilMove = 9; })")
    plain = set(map(tuple, game.js(GEMS_SHOWN)))

    def power_gems_shown():
        return [gem for gem in map(tuple, game.js(GEMS_SHOWN)) if gem not in plain]

    game.js("() => { G.trySwap(...window.swapThatMakesFive); }")
    to_come = power_gems_shown()
    assert len(to_come) == 1

    game.js("async () => { await G.endRun(); }")
    game.wait_player_turn()
    left = power_gems_shown()
    assert to_come[0] in left
    assert len(left) == game.js("G.S.pw.filter(Boolean).length")
    _assert_all_decode(game, [picture for _, picture in left])
