"""Contact sheet of every hero and foe picture, exactly as the game draws them.

    python -m tools.dev.art_sheet        # writes shots/art_sheet.png
"""
from tools.harness import REPO_ROOT, game_session, played

SHEET_PATH = REPO_ROOT / "shots" / "art_sheet.png"
SHEET_VIEWPORT = {"width": 1000, "height": 800}

# The team picker draws every recruited hero in its current form.
HERO_PICTURES = """form => {
    G.save.heroes.forEach(hero => { hero.ev = form; });
    G.preCard({mode: 'tower', floor: 1});
    return [...document.querySelectorAll('.ph')].map(button => ({
        label: G.HEROES[button.dataset.h].n + (form ? ' (ultimate)' : ''),
        src: button.querySelector('img').src,
    }));
}"""

# Each stage's card previews that stage's foes; together they cover every foe.
FOE_PICTURES = """() => {
    const pictures = new Map();
    G.STAGES.forEach((_, stage) => {
        G.preCard({mode: 'stage', stage});
        document.querySelectorAll('.preview img').forEach(img => pictures.set(img.alt, img.src));
    });
    return [...pictures].map(([label, src]) => ({label, src}));
}"""

DRAW_SHEET = """pictures => {
    const sheet = document.createElement('div');
    sheet.id = 'sheet';
    sheet.style.cssText = 'position:absolute;left:0;top:0;width:100%;z-index:999;background:#221a20;'
        + 'display:grid;grid-template-columns:repeat(6,1fr);gap:10px;padding:12px;'
        + 'color:#f3e6d6;font:600 13px system-ui,sans-serif;text-align:center';
    sheet.innerHTML = pictures.map(picture =>
        `<figure style="margin:0"><img src="${picture.src}" style="width:150px;height:150px">`
        + `<figcaption>${picture.label}</figcaption></figure>`).join('');
    document.body.appendChild(sheet);
    return Promise.all([...sheet.querySelectorAll('img')].map(img => img.decode()));
}"""


def collect_pictures(game):
    normal_heroes = game.js(HERO_PICTURES, 0)
    ultimate_heroes = game.js(HERO_PICTURES, 1)
    return normal_heroes + ultimate_heroes + game.js(FOE_PICTURES)


def main():
    SHEET_PATH.parent.mkdir(exist_ok=True)
    progress = played(all_recruited=True)
    with game_session() as open_game, open_game(progress, SHEET_VIEWPORT) as game:
        pictures = collect_pictures(game)
        game.js(DRAW_SHEET, pictures)
        game.page.locator("#sheet").screenshot(path=SHEET_PATH)
    print(f"{len(pictures)} pictures -> {SHEET_PATH}")


if __name__ == "__main__":
    main()
