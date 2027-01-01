"""The map: what the bubble of a stage shows."""
from tools.harness import played

EVERY_STAGE = 45
CHAPTERS = 3
# A figure must read in its bubble: its larger side takes at least this share of the bubble's width.
SMALLEST_FIGURE_SHARE = 0.6

# For each open stage of the chapter shown: how much of its bubble the figure takes, measured on the
# pixels the picture really paints (a foe's picture is mostly empty around a small foe).
FIGURE_SHARES = """() => Promise.all([...document.querySelectorAll('.node:not(.lock) .disc img')].map(async picture => {
    await picture.decode();
    const canvas = document.createElement('canvas'), sidePx = canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    context.drawImage(picture, 0, 0, sidePx, sidePx);
    const pixels = context.getImageData(0, 0, sidePx, sidePx).data;
    let left = sidePx, right = -1, top = sidePx, bottom = -1;
    for (let y = 0; y < sidePx; y++) for (let x = 0; x < sidePx; x++) {
        if (pixels[(y * sidePx + x) * 4 + 3] < 128) continue;
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const paintedShare = (Math.max(right - left, bottom - top) + 1) / sidePx;
    const shownPx = picture.getBoundingClientRect().width * paintedShare;
    return shownPx / picture.closest('.disc').getBoundingClientRect().width;
}))"""


def test_every_foe_fills_the_bubble_of_its_stage(new_game):
    game = new_game(played(cleared_stages=EVERY_STAGE))

    for chapter in range(CHAPTERS):
        game.page.click(f'[data-ch="{chapter}"]')
        shares = game.js(FIGURE_SHARES)

        assert shares
        assert min(shares) >= SMALLEST_FIGURE_SHARE
        assert max(shares) <= 1
