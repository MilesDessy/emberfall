"""The map: what the bubble of a stage shows."""
import pytest

from tools.harness import played

# More stages than the game has: every stage there is gets cleared, so every bubble shows its foe.
EVERY_STAGE = 1_000
# A figure must read in its bubble: its larger side takes at least this share of the bubble's width.
SMALLEST_FIGURE_SHARE = 0.6

# For each open stage of the chapter shown: how much of its bubble the figure takes, and whether the
# figure's middle is inside the bubble. Both are measured on the pixels the picture really paints (a foe's
# picture is mostly empty around a small foe), counting a faint glow as part of the figure.
FIGURES = """() => Promise.all([...document.querySelectorAll('.node:not(.lock) .disc img')].map(async picture => {
    await picture.decode();
    const canvas = document.createElement('canvas'), sidePx = canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    context.drawImage(picture, 0, 0, sidePx, sidePx);
    const pixels = context.getImageData(0, 0, sidePx, sidePx).data;
    let left = sidePx, right = -1, top = sidePx, bottom = -1;
    for (let y = 0; y < sidePx; y++) for (let x = 0; x < sidePx; x++) {
        if (pixels[(y * sidePx + x) * 4 + 3] < 32) continue;
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const shown = picture.getBoundingClientRect(), bubble = picture.closest('.disc').getBoundingClientRect();
    const middleX = shown.left + shown.width * (left + right + 1) / 2 / sidePx;
    const middleY = shown.top + shown.height * (top + bottom + 1) / 2 / sidePx;
    return {
        share: shown.width * (Math.max(right - left, bottom - top) + 1) / sidePx / bubble.width,
        isInside: middleX > bubble.left && middleX < bubble.right && middleY > bubble.top && middleY < bubble.bottom,
        isSeen: +getComputedStyle(picture).opacity > 0.5 && getComputedStyle(picture).visibility === 'visible',
    };
}))"""


def test_every_foe_fills_the_bubble_of_its_stage(new_game):
    game = new_game(played(cleared_stages=EVERY_STAGE))
    chapters = game.page.locator("[data-ch]").count()
    assert chapters

    for chapter in range(chapters):
        game.page.click(f'[data-ch="{chapter}"]')
        figures = game.js(FIGURES)

        assert figures
        assert all(figure["isSeen"] and figure["isInside"] for figure in figures)
        assert min(figure["share"] for figure in figures) >= SMALLEST_FIGURE_SHARE
        assert max(figure["share"] for figure in figures) <= 1


IS_ON_TOP_AT_ITS_CENTRE = """selector => {
    const box = document.querySelector(selector).getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return !!hit && hit.closest(selector) !== null;
}"""
SCROLL_MAP_TO = "share => { const main = document.getElementById('main'); main.scrollTop = share * main.scrollHeight; }"


@pytest.mark.parametrize("viewport", [{"width": 412, "height": 915}, {"width": 360, "height": 640}])
def test_every_chapter_can_be_tapped_wherever_the_map_is_scrolled(new_game, viewport):
    game = new_game(played(cleared_stages=1_000), viewport=viewport)

    for share in (0, 0.5, 1):
        game.js(SCROLL_MAP_TO, share)
        for chapter in range(game.page.locator("[data-ch]").count()):
            assert game.js(IS_ON_TOP_AT_ITS_CENTRE, f'[data-ch="{chapter}"]'), (share, chapter)


def test_the_first_stage_and_its_stars_scroll_clear_of_the_chapter_buttons(new_game):
    game = new_game(played(cleared_stages=3), viewport={"width": 360, "height": 640})
    game.js(SCROLL_MAP_TO, 1)

    stars = game.page.locator('.node[data-i="0"] .stars').bounding_box()
    chapters = game.page.locator('[data-ch="0"]').bounding_box()

    assert stars["y"] + stars["height"] <= chapters["y"]
