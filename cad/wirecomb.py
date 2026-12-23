"""Two continuous P10 anode rows. Filament pitch is also used by transport."""

from functools import lru_cache
from shapely.affinity import translate
from shapely import box, union_all
from .folio import plates, tidy


@lru_cache(maxsize=8)
def rows(spacing=12):
    out = []
    p = list(plates())
    for i, side in enumerate((1, -1)):
        c = side * 18.8
        strip = box(-2 * spacing - 5, c - 0.8, 2 * spacing + 10, c + 0.8)
        shapes = [
            g[1].intersection(box(-31, -18.8, 31, 18.8)) for g in p[i * 5 : i * 5 + 5]
        ]
        if spacing != 12:
            shapes = [
                translate(part, xoff=(spacing - 12) * (j - 2))
                for j, part in enumerate(shapes)
            ]
        profile = tidy(union_all([strip, *shapes]))
        if profile.geom_type != "Polygon" or not profile.is_valid:
            raise ArithmeticError("disconnected slab")
        out.append(profile)
    return tuple(out)
