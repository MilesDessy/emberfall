"""A rough vine wound around a gem, for the image model to paint over.

Left to itself the model tucks a few twigs around the edge of a stone, whatever the description says. Shown three
loops that start behind one side, cross the front and go behind the other, it paints a real vine where they are.
The loops are computed from the outline of the gem, so each shape gets its own.
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# All lengths are shares of the height of the gem.
LOOP_TILT = 0.09
LOOP_SAG = 0.07
VINE_RADIUS = 0.045
HOOK_BEHIND = 0.05
POINTS_PER_LOOP = 81
POINTS_BETWEEN_THORNS = 11
BARK, BARK_LIT, BARK_EDGE, THORN = (44, 56, 22), (92, 112, 42), (168, 184, 96), (214, 196, 150)
SHADOW, SHADOW_OPACITY = (18, 8, 8), 0.6


def _sides_at(outline, y):
    """The leftmost and rightmost column of the gem at a height, kept off its very tips."""
    rows = np.where(outline.any(axis=1))[0]
    columns = np.where(outline[int(np.clip(y, rows[0] + 4, rows[-1] - 4))])[0]
    return columns[0], columns[-1]


def _loop(outline, top, height, share):
    """One crossing of the front, left to right, as (x, y, radius): thinner and hooked upward at the two sides,
    where the vine turns behind the stone."""
    middle, tilt = top + height * share, -height * LOOP_TILT
    left, right = _sides_at(outline, middle - tilt)[0], _sides_at(outline, middle + tilt)[1]
    left, right = left - 0.02 * height, right + 0.02 * height
    points = []
    for step in range(POINTS_PER_LOOP):
        across = 2 * step / (POINTS_PER_LOOP - 1) - 1
        hook = HOOK_BEHIND * max(0, abs(across) - 0.9) / 0.1
        y = middle + tilt * across + height * (LOOP_SAG * (1 - across**2) - hook)
        points.append((left + (right - left) * (across + 1) / 2, y, height * VINE_RADIUS * (1 - 0.45 * across**2)))
    return points


def _dots(draw, points, size, lift, colour):
    for x, y, radius in points:
        r = radius * size
        draw.ellipse((x - r, y - radius * lift - r, x + r, y - radius * lift + r), fill=colour)


def _thorns(draw, points, dice):
    for number, step in enumerate(range(7, POINTS_PER_LOOP - 2, POINTS_BETWEEN_THORNS)):
        (x, y, radius), (next_x, next_y, _) = points[step], points[step + 1]
        side = -1 if number % 2 else 1
        angle = math.atan2(next_y - y, next_x - x) + side * math.pi / 2 + dice.uniform(-0.35, 0.35)
        along, across = (math.cos(angle), math.sin(angle)), (-math.sin(angle), math.cos(angle))
        tip = radius * dice.uniform(2.5, 3.2)
        corners = [(0.6 * radius, 0.42 * radius), (0.6 * radius, -0.42 * radius), (tip, 0)]
        draw.polygon([(x + a * along[0] + b * across[0], y + a * along[1] + b * across[1]) for a, b in corners], fill=THORN)


def sketch_vine(gem, outline, loops, seed):
    """`gem` with the loops laid over it. `outline` is true where the gem is; `loops` says how far down each crosses."""
    rows = np.where(outline.any(axis=1))[0]
    top, height = rows[0], rows[-1] - rows[0]
    dice = random.Random(seed)
    shadow, vine = Image.new("L", gem.size, 0), Image.new("RGBA", gem.size, (0, 0, 0, 0))
    for share in loops:
        points = _loop(outline, top, height, share)
        _dots(ImageDraw.Draw(shadow), points, 1.05, -1.1, 255)
        draw = ImageDraw.Draw(vine)
        _dots(draw, points, 1, 0, BARK)
        _dots(draw, points, 0.68, 0.2, BARK_LIT)
        _dots(draw, points, 0.28, 0.46, BARK_EDGE)
        _thorns(draw, points, dice)
    shade = np.asarray(shadow.filter(ImageFilter.GaussianBlur(9))) * outline * SHADOW_OPACITY
    sketch = gem.convert("RGB")
    sketch.paste(SHADOW, (0, 0), Image.fromarray(shade.astype(np.uint8)))
    sketch.paste(vine, (0, 0), vine)
    return sketch
