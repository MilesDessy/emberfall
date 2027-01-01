"""Layout report: does anything overflow, and do the foes fit, on several phone sizes.

    python -m tools.dev.layout
"""
from tools.harness import game_session, played

VIEWPORTS = [
    {"width": 360, "height": 640},
    {"width": 390, "height": 640},
    {"width": 412, "height": 915},
    {"width": 448, "height": 720},
    {"width": 448, "height": 780},
]
SCREENS = ["map", "heroes", "tower"]
BATTLES = {
    "one boss": "G.towerCfg(10, {start: 10})",
    "boss with an add": "G.towerCfg(15, {start: 15})",
    "three foes": "G.towerCfg(12, {start: 12})",
    "long foe names": "Object.assign(G.stageCfg(0), {waves: [['wraith', 'troll', 'shard']]})",
}

OVERFLOW_PX = """() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
})"""

# Where the first foe sits in the strip above the board, and whether names are cut.
FOE_FIT = """() => {
    const stage = document.getElementById('stage').getBoundingClientRect();
    const sprite = document.querySelector('.foe .spr').getBoundingClientRect();
    const cutNamePx = [...document.querySelectorAll('.foe .nm')].map(n => n.scrollWidth - n.clientWidth);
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
        print(f"  {screen:<18} overflow {game.js(OVERFLOW_PX)}")


def report_battles(game):
    for name, config_js in BATTLES.items():
        game.start_battle(config_js)
        print(f"  {name:<18} overflow {game.js(OVERFLOW_PX)} {game.js(FOE_FIT)}")


def main():
    progress = played(cleared_stages=15, all_recruited=True)
    with game_session() as open_game:
        for viewport in VIEWPORTS:
            print(f"{viewport['width']}x{viewport['height']}")
            with open_game(progress, viewport) as game:
                report_screens(game)
                report_battles(game)


if __name__ == "__main__":
    main()
