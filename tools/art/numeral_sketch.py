"""A Roman numeral of metal laid on a gem, with four claws gripping the gem, for the image model to paint over.

Asked for a numeral in words the model paints other letters ("I" came out as C and as L) and puts them where it
likes. Shown this, it paints that numeral, in that place, as metal set into the stone.
"""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SHADE, SILVER_LOWER_EDGE, SILVER_UPPER_EDGE, SILVER = (8, 10, 16), (70, 78, 92), (255, 255, 255), (196, 204, 216)
# All lengths below are shares of the height of a letter.
BAR, SERIF_WIDTH, SERIF_HEIGHT, LETTER_GAP, V_WIDTH = 0.2, 0.36, 0.1, 0.07, 0.8
# And these, shares of the height of the gem.
CLAW_OUTSIDE, CLAW_INSIDE, CLAW_RADIUS = 0.02, 0.06, 0.024


def _box(left, top, width, height):
    return [(left, top), (left + width, top), (left + width, top + height), (left, top + height)]


def _letter_i(left, top, h):
    serif_left, bar_left = left, left + (SERIF_WIDTH - BAR) / 2 * h
    return [
        _box(bar_left, top, BAR * h, h),
        _box(serif_left, top, SERIF_WIDTH * h, SERIF_HEIGHT * h),
        _box(serif_left, top + (1 - SERIF_HEIGHT) * h, SERIF_WIDTH * h, SERIF_HEIGHT * h),
    ]


def _letter_v(left, top, h):
    middle, foot = left + V_WIDTH / 2 * h, top + h
    thick, thin = left + 0.16 * h, left + (V_WIDTH - 0.16) * h
    return [
        [(thick - 0.1 * h, top), (thick + 0.12 * h, top), (middle + 0.09 * h, foot), (middle - 0.07 * h, foot)],
        [(thin - 0.06 * h, top), (thin + 0.06 * h, top), (middle + 0.09 * h, foot), (middle - 0.02 * h, foot)],
        _box(left - 0.02 * h, top, 0.38 * h, SERIF_HEIGHT * h),
        _box(left + (V_WIDTH - 0.32) * h, top, 0.34 * h, SERIF_HEIGHT * h),
    ]


LETTERS = {"I": (SERIF_WIDTH, _letter_i), "V": (V_WIDTH, _letter_v)}


def _numeral(text, centre_x, centre_y, h):
    """The polygons of the letters, centred on a point."""
    widths = [LETTERS[letter][0] * h for letter in text]
    left = centre_x - (sum(widths) + LETTER_GAP * h * (len(text) - 1)) / 2
    polygons = []
    for letter, width in zip(text, widths):
        polygons += LETTERS[letter][1](left, centre_y - h / 2, h)
        left += width + LETTER_GAP * h
    return polygons


def _sides_at(outline, y):
    columns = np.where(outline[int(y)])[0]
    return columns[0], columns[-1]


def _claws(outline, top, height, grips):
    """Short fingers that come from under the gem and close on it, as (from, to) pairs of points: one on each side at
    each height of `grips`, pointing at the middle of the gem."""
    centre_x, centre_y = sum(_sides_at(outline, top + height / 2)) / 2, top + height / 2
    claws = []
    for grip in grips:
        y = top + height * grip
        for x in _sides_at(outline, y):
            distance = math.hypot(centre_x - x, centre_y - y)
            towards_x, towards_y = (centre_x - x) / distance * height, (centre_y - y) / distance * height
            claws.append((
                (x - towards_x * CLAW_OUTSIDE, y - towards_y * CLAW_OUTSIDE),
                (x + towards_x * CLAW_INSIDE, y + towards_y * CLAW_INSIDE),
            ))
    return claws


def _layer(size, polygons, claws, claw_radius, shift=(0, 0), grow=1):
    layer = Image.new("L", size, 0)
    draw = ImageDraw.Draw(layer)
    for polygon in polygons:
        draw.polygon([(x + shift[0], y + shift[1]) for x, y in polygon], fill=255)
    for ends in claws:
        points = [(x + shift[0], y + shift[1]) for x, y in ends]
        draw.line(points, fill=255, width=round(2 * claw_radius))
        for x, y in points:
            draw.ellipse((x - claw_radius, y - claw_radius, x + claw_radius, y + claw_radius), fill=255)
    return layer.filter(ImageFilter.MaxFilter(grow)) if grow > 1 else layer


def sketch_numeral(gem, outline, text, widest, tall, grips):
    """`gem` with the numeral and the claws on it. `widest` is how far down the gem the numeral stands and `tall`
    its height, both shares of the gem's height: a teardrop and a triangle hold less, and lower down.
    `grips` is how far down the upper and the lower pair of claws hold it."""
    rows = np.where(outline.any(axis=1))[0]
    top, height = rows[0], rows[-1] - rows[0]
    middle = top + height * widest
    left, right = _sides_at(outline, middle)
    polygons = _numeral(text, (left + right) / 2, middle, height * tall)
    claws, radius = _claws(outline, top, height, grips), height * CLAW_RADIUS
    sketch = gem.convert("RGB")
    layer = lambda *placed: _layer(gem.size, polygons, claws, radius, *placed)
    sketch.paste(SHADE, (0, 0), layer((0, -2), 21).filter(ImageFilter.GaussianBlur(3)))
    sketch.paste(SILVER_LOWER_EDGE, (0, 0), layer((3, 4), 5))
    sketch.paste(SILVER_UPPER_EDGE, (0, 0), layer((-2, -3), 5))
    sketch.paste(SILVER, (0, 0), layer())
    return sketch
