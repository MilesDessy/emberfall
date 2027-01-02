"""Screenshots of every screen and card on two phone sizes, to look at before and after a restyle.

    python -m tools.dev.shots [folder] [--web-fonts]

Writes `<folder>/<width>x<height>/<name>.png` (default folder: shots/ui). The launcher blocks the
web fonts, so titles show in the fallback serif unless --web-fonts lets the page fetch them.
"""
import sys
from pathlib import Path

from tools.harness import (
    BROWSER_IS_READY_TO_INSTALL,
    COMPARE_WITH_SERVER,
    SAFARI_ON_IPHONE,
    SERVER_ONLY_HEADER,
    game_session,
    played,
)

VIEWPORTS = [{"width": 412, "height": 915}, {"width": 360, "height": 640}]
# Banners, halos and the card's focus ring are CSS animations on the wall clock: a shot waits them out.
SETTLE_MS = 1500
LAST_STAGE_OF_CHAPTER_ONE = 14
KILL_BLOW = "G.S.foes.forEach(foe => { foe.hp = Math.min(foe.hp, 1); })"
LAST_WAVE = "G.S.wave = G.S.waves.length - 1"
NEARLY_DEAD_TEAM = "() => { G.S.hp = 1; G.S.foes.forEach(foe => { foe.turnsUntilMove = 1; }); }"
LONE_GOBLIN = "Object.assign(G.stageCfg(0), {waves: [['goblin']]})"
LONG_NAMES = "Object.assign(G.stageCfg(0), {waves: [['wraith', 'troll', 'shard']]})"
MIXED_TRIO = "Object.assign(G.stageCfg(20), {waves: [['goblin', 'troll', 'wisp']]})"
CHARGED_TEAM = """() => {
    G.S.charges = [100, 72, 40, 100, 8];
    G.S.fever.meterPct = 72;
    G.S.buffs.aegisTurnsLeft = 2;
    G.S.buffs.rallyMovesLeft = 3;
    G.S.poison.turnsLeft = 2;
}"""
# A card taller than the screen scrolls inside the overlay, and a shot only shows what is scrolled into view.
LET_OVERLAY_GROW = "document.getElementById('ov').style.cssText = 'position:absolute;bottom:auto;overflow:visible'"
LET_OVERLAY_SCROLL = "document.getElementById('ov').style.cssText = ''"


# Resolves once every face the page asks for has arrived, or been refused: a shot taken before that shows
# the fallback serif even when the web fonts are let through.
FONTS_SETTLED = "Promise.all(['700 16px Cinzel', '400 16px Alegreya', '600 16px Alegreya', '700 16px Alegreya', '800 16px Alegreya'].map(face => document.fonts.load(face).catch(() => null)))"


class Shooter:
    """Takes named shots of one game page into one folder."""

    def __init__(self, game, folder: Path):
        self.game = game
        self.folder = folder
        folder.mkdir(parents=True, exist_ok=True)
        game.js(FONTS_SETTLED)

    def shot(self, name: str, element: str | None = None) -> None:
        self.game.page.wait_for_timeout(SETTLE_MS)
        path = self.folder / f"{name}.png"
        if element:
            self.game.page.locator(element).screenshot(path=path)
        else:
            self.game.page.screenshot(path=path)

    def card(self, name: str) -> None:
        """The screen with a card over it, then the whole card however tall it is."""
        self.shot(name)
        self.game.js(LET_OVERLAY_GROW)
        self.shot(f"{name}-whole", "#card")
        self.game.js(LET_OVERLAY_SCROLL)

    def scroll_main_to(self, selector: str) -> None:
        self.game.js(
            "selector => document.querySelector(selector).scrollIntoView({block: 'start'})", selector
        )

    def play_until_over(self, before_each_move: str) -> None:
        while self.game.js("G.S.phase") != "over":
            self.game.js(before_each_move)
            self.game.play_best_move()


def shoot_first_visit(shooter: Shooter) -> None:
    shooter.card("01-welcome")
    shooter.game.page.click("#go")
    shooter.shot("02-map-first-visit")


def shoot_home_screens(shooter: Shooter) -> None:
    game = shooter.game
    shooter.shot("03-map-midway")
    game.js("document.getElementById('main').scrollTop = 0")
    shooter.shot("04-map-top-of-chapter")
    game.page.click("#goldv")
    shooter.card("05-card-gold")
    game.page.click("#ok")
    game.page.click("#shardv")
    shooter.card("06-card-shards")
    game.page.click("#ok")
    game.page.click('#nav [data-s="heroes"]')
    shooter.shot("07-heroes-top")
    shooter.scroll_main_to(".hc")
    shooter.shot("08-heroes-owned")
    shooter.scroll_main_to(".hc.lockd")
    shooter.shot("09-heroes-not-recruited")
    game.page.click("#upall")
    shooter.card("10-card-team-upgraded")
    game.page.click("#ok")
    game.page.click("[data-rec]:not([disabled])")
    shooter.card("11-card-recruited")
    game.page.click("#ok")
    game.page.click('#nav [data-s="tower"]')
    shooter.shot("12-tower-locked")


def shoot_stage_battle(shooter: Shooter) -> None:
    game = shooter.game
    game.page.click('#nav [data-s="map"]')
    game.page.click(".node.next")
    shooter.card("13-card-before-stage")
    game.page.click("#fight")
    game.wait_player_turn()
    shooter.shot("14-battle-stage")
    game.page.click("#elh")
    shooter.card("15-card-elements")
    game.page.click("#ok")
    game.page.click("#retreat")
    shooter.card("16-card-retreat")
    game.page.click("#stay")
    game.js(CHARGED_TEAM)
    game.play_best_move()
    shooter.shot("17-battle-specials-ready")
    game.js(LAST_WAVE)
    shooter.play_until_over(KILL_BLOW)
    shooter.card("18-card-victory")
    game.page.click("#again")
    game.wait_player_turn()
    shooter.play_until_over(NEARLY_DEAD_TEAM)
    shooter.card("19-card-defeat")
    game.page.click("#heroes")


def shoot_battle_line_ups(shooter: Shooter) -> None:
    line_ups = {
        "20-battle-lone-goblin": LONE_GOBLIN,
        "21-battle-trio-with-troll": MIXED_TRIO,
        "22-battle-long-names": LONG_NAMES,
        "23-battle-boss": "G.towerCfg(10)",
        "24-battle-boss-with-add": "G.towerCfg(15)",
    }
    for name, config_js in line_ups.items():
        shooter.game.start_battle(config_js)
        shooter.shot(name)


def shoot_late_game_screens(shooter: Shooter) -> None:
    game = shooter.game
    for chapter in range(3):
        game.page.click(f'[data-ch="{chapter}"]')
        shooter.shot(f"25-map-chapter-{chapter + 1}")
        shooter.shot(f"26-map-chapter-{chapter + 1}-whole", "#mapwrap")
    game.page.click('#nav [data-s="heroes"]')
    shooter.scroll_main_to(".hc")
    shooter.shot("27-heroes-evolve")
    game.page.click("[data-evo]:not([disabled])")
    shooter.card("28-card-evolved")
    game.page.click("#ok")
    shooter.scroll_main_to(".hc.ev")
    shooter.shot("29-heroes-ultimate")
    game.page.click('#nav [data-s="tower"]')
    shooter.shot("30-tower")
    shooter.scroll_main_to(".mls")
    shooter.shot("31-tower-milestones")


def shoot_tower_climb(shooter: Shooter) -> None:
    game = shooter.game
    game.page.click('#nav [data-s="tower"]')
    game.page.click('[data-f="1"]')
    shooter.card("32-card-before-tower")
    game.page.click("#fight")
    game.wait_player_turn()
    shooter.shot("33-battle-tower")
    game.page.click("#retreat")
    shooter.card("34-card-pause")
    game.page.click("#stay")
    shooter.play_until_over(KILL_BLOW)
    # The countdown to the next floor lasts three seconds, so this one cannot wait for the page to settle.
    game.page.screenshot(path=shooter.folder / "35-floor-cleared-countdown.png")
    game.page.click("#retreat")
    shooter.card("36-card-paused-between-floors")
    game.page.click("#leave")
    game.page.click("[data-auto]")
    game.js("G.startTower(4)")
    game.wait_player_turn()
    shooter.play_until_over(KILL_BLOW)
    shooter.card("37-card-floor-cleared")
    game.page.click("#tnext")
    game.wait_player_turn()
    shooter.play_until_over(KILL_BLOW)
    shooter.card("38-card-tower-milestone")
    game.page.click("#tnext")
    game.wait_player_turn()
    shooter.play_until_over(NEARLY_DEAD_TEAM)
    shooter.card("39-card-climb-over")


def shoot_install_offer(shooter: Shooter) -> None:
    shooter.game.js(BROWSER_IS_READY_TO_INSTALL)
    shooter.shot("40-note-install-offer")


def shoot_ios_hint(shooter: Shooter) -> None:
    shooter.shot("41-note-ios-hint")


def _answer_with_a_newer_script(route) -> None:
    """Give the page's question to the server another text than the one the page was given."""
    if SERVER_ONLY_HEADER.lower() in route.request.headers:
        route.fulfill(content_type="text/javascript", body="// a newer version")
    else:
        route.continue_()


def shoot_new_version(shooter: Shooter) -> None:
    game = shooter.game
    game.page.route("**/js/data.js", _answer_with_a_newer_script)
    game.js(COMPARE_WITH_SERVER)
    shooter.shot("42-note-new-version")


def shoot_viewport(open_game, viewport: dict, folder: Path) -> None:
    midway = played(cleared_stages=7, hero_level=5, gold=4000, shards=40)
    late = played(
        cleared_stages=31, hero_level=10, all_recruited=True, gold=90000, shards=90, tower={"best": 12, "ms": 10, "runs": 7, "auto": 1}
    )
    in_a_browser, in_safari_on_an_iphone = {}, {"user_agent": SAFARI_ON_IPHONE}
    walks = [
        (None, in_a_browser, [shoot_first_visit]),
        (midway, in_a_browser, [shoot_home_screens, shoot_stage_battle, shoot_battle_line_ups]),
        (late, in_a_browser, [shoot_late_game_screens, shoot_tower_climb]),
        (midway, in_a_browser, [shoot_install_offer]),
        (midway, in_safari_on_an_iphone, [shoot_ios_hint]),
        (midway, in_a_browser, [shoot_new_version]),
    ]
    for save, browser, scenes in walks:
        with open_game(save, viewport, **browser) as game:
            shooter = Shooter(game, folder)
            for scene in scenes:
                scene(shooter)
            assert not game.problems, game.problems


def main() -> None:
    arguments = [argument for argument in sys.argv[1:] if argument != "--web-fonts"]
    root = Path(arguments[0] if arguments else "shots/ui")
    with game_session(web_fonts="--web-fonts" in sys.argv) as open_game:
        for viewport in VIEWPORTS:
            folder = root / f"{viewport['width']}x{viewport['height']}"
            shoot_viewport(open_game, viewport, folder)
            print(f"{folder}: written")


if __name__ == "__main__":
    main()
