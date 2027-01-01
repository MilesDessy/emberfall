"""Layout report: does anything overflow, and do the foes fit, on several phone sizes.

    python -m tools.dev.layout

For each screen, card and battle: how far the page overflows the window, how far anything drawn on it
reaches past the window's sides, text included (the page clips sideways, so that never shows as
overflow), and how far
the scrolling box of a screen or a card would scroll sideways. All three should read 0.
"""
from tools.harness import BROWSER_IS_READY_TO_INSTALL, game_session, played

VIEWPORTS = [
    {"width": 360, "height": 640},
    {"width": 390, "height": 640},
    {"width": 412, "height": 915},
    {"width": 448, "height": 720},
    {"width": 448, "height": 780},
]
SCREENS = ["map", "heroes", "tower"]
BATTLES = {
    "one boss": "G.towerCfg(10)",
    "boss with an add": "G.towerCfg(15)",
    "three foes": "G.towerCfg(12)",
    "long foe names": "Object.assign(G.stageCfg(0), {waves: [['wraith', 'troll', 'shard']]})",
}

CARDS = {
    "welcome card": "document.getElementById('help').click()",
    "card before a stage": "G.preCard({mode: 'stage', stage: 14})",
    "card before the tower": "G.preCard({mode: 'tower', floor: 12})",
}
# A player this rich has the widest counters the top bar will ever hold.
RICHES = {"gold": 987654, "shards": 987}

EVERY_BUFF = "() => { G.S.buffs.aegisTurnsLeft = 3; G.S.buffs.rallyMovesLeft = 3; G.S.poison.turnsLeft = 3; G.S.foes.forEach(foe => { foe.hp = foe.max = 1e9; }); }"

# What flies across the screen on purpose during a battle is not layout (#fx and #fx-numbers are the layers the battle's
# effects play on). A box counts with the text it holds: a sentence that does not wrap
# runs past its box without widening it, unless the box cuts it on purpose.
OVERFLOW_PX = """() => {
    const moving = '.ember, .fl, .burst, .beam, #hurt, #fx, #fx *, #fx-numbers, #fx-numbers *';
    const drawn = [...document.querySelectorAll('#home *, #app *, #card, #card *')]
        .filter(element => element.getClientRects().length && !element.matches(moving));
    const pastSidesPx = drawn.map(element => {
        const box = element.getBoundingClientRect();
        const cutsItsText = getComputedStyle(element).overflowX !== 'visible';
        const textPastBoxPx = cutsItsText ? 0 : Math.max(0, element.scrollWidth - element.clientWidth);
        return Math.max(box.right + textPastBoxPx - innerWidth, -box.left);
    });
    const sidewaysPx = id => { const box = document.getElementById(id); return box.scrollWidth - box.clientWidth; };
    return {
        x: document.documentElement.scrollWidth - innerWidth,
        y: document.documentElement.scrollHeight - innerHeight,
        pastSides: Math.max(0, Math.ceil(Math.max(...pastSidesPx))),
        sideways: Math.max(sidewaysPx('main'), sidewaysPx('ov')),
    };
}"""

# Where the first foe sits in the strip above the board, and whether names are cut.
FOE_FIT = """() => {
    const stage = document.getElementById('stage').getBoundingClientRect();
    const sprite = document.querySelector('.foe .spr').getBoundingClientRect();
    const cutNamePx = [...document.querySelectorAll('.foe .nt')].map(n => n.scrollWidth - n.clientWidth);
    return {
        stageHeightPx: Math.round(stage.height),
        spriteWidthPx: Math.round(sprite.width),
        spriteTopPx: Math.round(sprite.top - stage.top),
        boardBottomPx: Math.round(document.getElementById('board').getBoundingClientRect().bottom),
        cutNamePx: Math.max(...cutNamePx),
    };
}"""


def report_screens(game):
    for screen in SCREENS:
        game.js("screen => G.show(screen)", screen)
        print(f"  {screen:<22} overflow {game.js(OVERFLOW_PX)}")


# The note with the most in it: a line of words and two plates. The smallest height among its plates is
# reported too, since a plate is a thing to tap.
NOTE_PLATE_HEIGHT_PX = "Math.min(...[...document.querySelectorAll('#appnote .btn')].map(plate => plate.getBoundingClientRect().height))"


def report_install_offer(game):
    game.js("G.show('map')")
    game.js(BROWSER_IS_READY_TO_INSTALL)
    print(f"  {'install offer':<22} overflow {game.js(OVERFLOW_PX)} plates at least {game.js(NOTE_PLATE_HEIGHT_PX)} px high")
    game.page.click('[data-note="dismiss"]')


def report_cards(game):
    game.js("G.show('map')")
    for name, open_js in CARDS.items():
        game.js(open_js)
        print(f"  {name:<22} overflow {game.js(OVERFLOW_PX)}")
    game.js("document.getElementById('ov').hidden = true")


def report_battles(game):
    for name, config_js in BATTLES.items():
        game.start_battle(config_js)
        print(f"  {name:<22} overflow {game.js(OVERFLOW_PX)} {game.js(FOE_FIT)}")
    # The row under the team is at its widest with the fever meter and all three buffs beside the health bar.
    game.js(EVERY_BUFF)
    game.play_best_move()
    print(f"  {'every buff at once':<22} overflow {game.js(OVERFLOW_PX)}")


def main():
    progress = played(cleared_stages=15, all_recruited=True, **RICHES)
    with game_session() as open_game:
        for viewport in VIEWPORTS:
            print(f"{viewport['width']}x{viewport['height']}")
            with open_game(progress, viewport) as game:
                report_screens(game)
                report_install_offer(game)
                report_cards(game)
                report_battles(game)


if __name__ == "__main__":
    main()
