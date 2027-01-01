"""The battle's effects: they play, they clear away, and they keep still for a player who asked for less motion."""
from tools.harness import played

PLAYER_SPEED = 1
# The longest effect lasts well under a second at the speed a player sees.
EFFECTS_OVER_MS = 1500
# Counts what is put on the effects layer from now on: painted textures, and the numbers of blows.
WATCH_EFFECTS_LAYER = """() => {
    window.effectsSeen = {textures: 0, numbers: 0};
    new MutationObserver(changes => changes.forEach(change => change.addedNodes.forEach(node => {
        if (node.tagName === 'IMG') window.effectsSeen.textures++;
        else window.effectsSeen.numbers++;
    }))).observe(document.getElementById('fx'), {childList: true});
}"""
EFFECTS_SEEN = "window.effectsSeen"
LEFT_ON_THE_LAYER = "document.getElementById('fx').children.length"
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
    game.page.wait_for_timeout(EFFECTS_OVER_MS)  # the tail of an effect plays on after the turn is handed back

    seen = game.js(EFFECTS_SEEN)
    assert seen["textures"] > 0
    assert seen["numbers"] > 0
    assert game.js(LEFT_ON_THE_LAYER) == 0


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
