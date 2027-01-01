"""The battle's effects: they play, they clear away, and they keep still for a player who asked for less motion."""
from tools.harness import played

PLAYER_SPEED = 1
# Counts what is put on the two effects layers from now on: painted textures, and the numbers of blows.
WATCH_EFFECTS_LAYER = """() => {
    window.effectsSeen = {textures: 0, numbers: 0};
    const count = (layer, what) => new MutationObserver(changes => changes.forEach(change => {
        window.effectsSeen[what] += change.addedNodes.length;
    })).observe(document.getElementById(layer), {childList: true});
    count('fx', 'textures');
    count('fx-numbers', 'numbers');
}"""
EFFECTS_SEEN = "window.effectsSeen"
NOTHING_LEFT_ON_THE_LAYERS = "!document.querySelector('#fx > *, #fx-numbers > *')"
SKILLS = "[...new Set(G.HEROES.map(hero => hero.skill))]"
# The hero with that skill in the first slot, and four others behind.
TEAM_WITH = """skill => {
    const caster = G.HEROES.findIndex(hero => hero.skill === skill);
    G.save.team = [caster, ...G.HEROES.map((_, hero) => hero).filter(hero => hero !== caster)].slice(0, G.S.team.length);
}"""


def _fight_one_sturdy_foe(game):
    game.start_battle("Object.assign(G.stageCfg(0), {waves: [['troll', 'troll']]})")
    game.js("() => G.S.foes.forEach(foe => { foe.hp = foe.max = 1e9; foe.turnsUntilMove = 9; })")


def test_a_move_plays_its_effects_and_leaves_nothing_behind(new_game):
    game = new_game(played(hero_level=10))
    _fight_one_sturdy_foe(game)
    game.set_speed(PLAYER_SPEED)
    game.js(WATCH_EFFECTS_LAYER)

    game.play_best_move()

    seen = game.js(EFFECTS_SEEN)
    assert seen["textures"] > 0
    assert seen["numbers"] > 0
    game.wait_for(NOTHING_LEFT_ON_THE_LAYERS)


def test_with_reduced_motion_a_move_shows_its_numbers_and_no_moving_picture(new_game):
    game = new_game(played(hero_level=10))
    game.page.emulate_media(reduced_motion="reduce")
    _fight_one_sturdy_foe(game)
    game.js(WATCH_EFFECTS_LAYER)

    game.play_best_move()

    seen = game.js(EFFECTS_SEEN)
    assert seen["textures"] == 0
    assert seen["numbers"] > 0


def test_every_special_plays_out(new_game):
    game = new_game(played(all_recruited=True, hero_level=10))

    _fight_one_sturdy_foe(game)
    for skill in game.js(SKILLS):
        game.js(TEAM_WITH, skill)
        _fight_one_sturdy_foe(game)
        game.fire_special(0)
        assert game.js("G.S.phase") == "player", skill


# From now on, remembers the lowest the stage has stood.
WATCH_STAGE_HEIGHT = """() => {
    const stage = document.getElementById('stage');
    window.lowestStagePx = stage.clientHeight;
    const watch = () => {
        window.lowestStagePx = Math.min(window.lowestStagePx, stage.clientHeight);
        requestAnimationFrame(watch);
    };
    watch();
}"""


def test_effects_whose_stylesheet_never_arrived_do_not_push_the_battle_about(new_game):
    game = new_game(played(hero_level=10))
    # The stylesheet answers, empty: what the page has of it when the file is lost on the way.
    game.page.context.route("**/css/fx.css", lambda route: route.fulfill(content_type="text/css", body=""))
    game.reload()
    _fight_one_sturdy_foe(game)
    game.set_speed(PLAYER_SPEED)
    stage_px = game.js("document.getElementById('stage').clientHeight")
    game.js(WATCH_STAGE_HEIGHT)

    game.play_best_move()

    assert game.js("window.lowestStagePx") == stage_px
