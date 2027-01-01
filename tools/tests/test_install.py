"""Installing the game as an app: what the browser reads to install it."""
from tools.harness import played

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
