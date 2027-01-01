"""Installing the game as an app: what the browser reads to install it, and the offer the page makes."""
import pytest

from tools.harness import played

NOTE = "#appnote"
INSTALL = '[data-note="install"]'
DISMISS = '[data-note="dismiss"]'

# What Chromium sends a page it is ready to install: an event that keeps the only way to open the
# browser's install dialog. No test can make a browser send the real one.
BROWSER_IS_READY_TO_INSTALL = """() => {
    window.installDialogsOpened = 0;
    const ready = new Event('beforeinstallprompt', {cancelable: true});
    ready.prompt = async () => { window.installDialogsOpened++; };
    window.dispatchEvent(ready);
}"""

# The two ways a browser says the page runs as an installed app. Headless Chromium will not emulate
# the display mode (Emulation.setEmulatedMedia takes the feature and changes nothing), so the page is
# given an answer for that one query; the property is the one iOS sets.
INSTALLED_ON_IOS = "() => Object.defineProperty(navigator, 'standalone', {value: true})"
INSTALLED_ELSEWHERE = """() => {
    const ask = window.matchMedia;
    window.matchMedia = query => query === '(display-mode: standalone)' ? {matches: true} : ask.call(window, query);
}"""

SAFARI_ON_IPHONE = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
)

# What the manifest the page links to says, with every address resolved as the browser resolves it
# (against the manifest's own), and each icon decoded.
LINKED_MANIFEST = """async () => {
    const manifestUrl = document.querySelector('link[rel=manifest]').href;
    const manifest = await (await fetch(manifestUrl)).json();
    const resolved = path => new URL(path, manifestUrl).href;
    const decoded = async icon => {
        const picture = new Image();
        picture.src = resolved(icon.src);
        await picture.decode();
        return {declared: icon.sizes, actual: `${picture.naturalWidth}x${picture.naturalHeight}`};
    };
    return {
        startUrl: resolved(manifest.start_url),
        scope: resolved(manifest.scope),
        icons: await Promise.all(manifest.icons.map(decoded)),
    };
}"""


def test_every_icon_the_app_is_installed_with_loads_at_the_size_it_declares(new_game):
    game = new_game(played())

    icons = game.js(LINKED_MANIFEST)["icons"]

    assert icons
    assert all(icon["actual"] == icon["declared"] for icon in icons)


def test_the_installed_app_opens_on_the_game_inside_the_folder_it_is_served_from(new_game, site_copy):
    game = new_game(played(), site_url=site_copy.base_url)
    app = game.js(LINKED_MANIFEST)

    game.page.goto(app["startUrl"])
    game.page.wait_for_function("window.G")

    assert app["scope"].startswith(site_copy.base_url)
    assert game.page.url.startswith(app["scope"])


def test_a_browser_ready_to_install_is_offered_it_and_the_button_opens_its_dialog(new_game):
    game = new_game(played())
    assert game.page.is_hidden(NOTE)

    game.js(BROWSER_IS_READY_TO_INSTALL)
    game.page.click(INSTALL)

    assert game.js("installDialogsOpened") == 1
    assert game.page.is_hidden(NOTE)


def test_an_install_offer_taken_is_not_made_again(new_game):
    game = new_game(played())
    game.js(BROWSER_IS_READY_TO_INSTALL)
    game.page.click(INSTALL)

    game.reload()
    game.js(BROWSER_IS_READY_TO_INSTALL)

    assert game.page.is_hidden(NOTE)


def test_an_install_offer_turned_down_stays_away_after_a_reload(new_game):
    game = new_game(played())
    game.js(BROWSER_IS_READY_TO_INSTALL)

    game.page.click(DISMISS)
    assert game.page.is_hidden(NOTE)

    game.reload()
    game.js(BROWSER_IS_READY_TO_INSTALL)
    assert game.page.is_hidden(NOTE)


def test_an_install_offer_waits_for_the_battle_to_end(new_game):
    game = new_game(played())
    game.start_battle("G.stageCfg(0)")

    game.js(BROWSER_IS_READY_TO_INSTALL)
    assert game.page.is_hidden(INSTALL)

    game.page.click("#retreat")
    game.page.click("#leave")
    assert game.page.is_visible(INSTALL)


@pytest.mark.parametrize("installed", [INSTALLED_ON_IOS, INSTALLED_ELSEWHERE], ids=["ios", "elsewhere"])
def test_the_game_running_as_an_installed_app_offers_nothing(new_game, installed):
    game = new_game(played())
    game.js(installed)

    game.js(BROWSER_IS_READY_TO_INSTALL)

    assert game.page.is_hidden(NOTE)


def test_safari_on_an_iphone_is_told_where_to_install_and_can_put_the_hint_away(new_game):
    game = new_game(played(), user_agent=SAFARI_ON_IPHONE)
    assert game.page.is_visible(NOTE)
    assert game.page.is_hidden(INSTALL)

    game.page.click(DISMISS)
    assert game.page.is_hidden(NOTE)

    game.reload()
    assert game.page.is_hidden(NOTE)
