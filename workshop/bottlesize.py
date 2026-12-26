"""1:1 paper envelopes only. All lengths in mm on the neutral face."""

from math import pi

T = 0.1
DIMS = ((56, 100), (30, 75), (26, 60), (22, 48))
INK = ("#28485e", "#bd4626", "#0b726d", "#977027")
SLOT = 49.0
BOTTOM = 4.0
TOP = 91.0
CARD = 60.0
THROAT = 27.0
ORIGINS = ((14, 41), (13, 146), (115, 146), (13, 225))
CARD_ORIGIN = (109, 213)


def length(d):
    return pi * (d - T)


def printing(index):
    """Rectangles from the left end and up from the lower edge."""
    d, h = DIMS[index]
    span = length(d)
    yield (0.8, h - 4.5, span - 1.6, 3.0)
    if index == 0:
        yield (0.8, 1.0, span - 1.6, 1.6)
        for side in (-1, 1):
            for j in range(5, 91, 5):
                w = 3 if j % 10 else 5
                yield (span / 2 + side * (SLOT / 2 + 1 + w / 2) - w / 2, j - 0.12, w, 0.24)
    else:
        yield (0.8, 2, span - 1.6, 4.5)
        for j in range(index):
            yield (span / 2 + 4 * (j - (index - 1) / 2) - 1.25, h - 12, 2.5, 5.7)
