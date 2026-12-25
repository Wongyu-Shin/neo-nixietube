"""A butt joint in an open paper collar. Dimensions at the neutral surface, in mm."""

from math import pi

BORE = 26.0
PAPER = 0.1
GAP = 0.4
LOW = 10.0
HIGH = 14.0
SHELL = pi * (BORE + PAPER)
STRIP = (BORE - PAPER) * pi / 2 - GAP
ORANGE = "#cf582a"
TEAL = "#116c6e"
