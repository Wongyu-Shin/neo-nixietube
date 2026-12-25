"""Matched comparisons of a U-shaped anode one pitch ahead of digit 3."""

import numpy as np
from pathlib import Path
import sys
from .wire import geometry, active
from .response import run
from .stack import design
from .cell import ORDER


def hairpin(w=14.6, h=18.7):
    return np.array([[-w, -54.0], [-w, h], [w, h], [w, -46.0]], float)


def guides(w, h):
    return [*[row["wire"] for row in design()["rows"]], active(geometry(hairpin(w, h))[0])]


def check(
    folder, tag, w, h, d, n=512, grid=0.125, seed=73117, conds=((6, 190), (12, 190), (6, 24)), depth=24
):
    order = (*([10] if w else []), *ORDER)
    return run(
        folder,
        d,
        grid,
        tag,
        order=order,
        depth=depth,
        conditions=conds,
        per=n,
        seed=seed,
        curves=guides(w, h) if w else None,
    )


if __name__ == "__main__":
    folder = Path(sys.argv[1]) / "guard"
    for d in [3, 6, 7]:
        for tag, w, h in [("bare", 0, 0), ("hoop", 13.6, 17.7)]:
            check(folder, tag, w, h, d)
    for tag, w, h in [("close", 11.6, 16.6), ("wide", 14.6, 18.7)]:
        check(folder, tag, w, h, 3)
    for tag, w, h in [("confirmBare", 0, 0), ("confirmHoop", 13.6, 17.7)]:
        check(folder, tag, w, h, 3, 1024, 0.10, 83147, ((4, 160), (6, 190), (12, 190), (9, 220)))


def fixed(folder):
    # At h=.1 mm, going from 10 to 11 layers changes the location of
    # every wire by 7.5 grid cells if we keep re-centring. Move the 10-wire
    # control to match the 11-wire field, including the outer boundaries.
    for d in [3, 6, 7]:
        for tag, w in [("aligned", 0), ("crown", 13.6)]:
            if d == 3 and w:
                continue  # already tested as confirmHoop
            order = (*([10] if w else []), *ORDER)
            run(
                folder / "guard",
                d,
                0.1,
                tag,
                order=order,
                depth=24,
                per=1024,
                seed=83147,
                conditions=((4, 160), (6, 190), (12, 190), (9, 220))
                if d == 3
                else ((6, 190), (12, 190)),
                curves=guides(w, 17.7) if w else None,
                offset=0.0 if w else -0.75,
            )


def wide(folder):
    for d in (3, 6, 7):
        check(
            folder / "guard",
            "matchWide",
            14.6,
            18.7,
            d,
            1024,
            0.1,
            83147,
            ((4, 160), (6, 190), (12, 190), (9, 220)) if d == 3 else ((6, 190), (12, 190)),
        )


def remaining(folder):
    for d in (9, 0, 1, 2, 4, 5, 8):
        for tag, w in [("aligned", 0), ("matchWide", 14.6)]:
            order = (*([10] if w else []), *ORDER)
            run(
                folder / "guard",
                d,
                0.1,
                tag,
                order=order,
                depth=24,
                per=1024,
                seed=83147,
                conditions=((6, 190), (12, 190)),
                curves=guides(w, 18.7) if w else None,
                offset=0.0 if w else -0.75,
            )


def twin(folder):
    # Same removable part as the front, turned 180 degrees in the plane.
    # Keep the 10 digit meshes exactly stationary, including sub-cell phase.
    v = guides(14.6, 18.7)
    v.append(-v[-1])
    for d in (6, 3, 9, 7, 5, 0, 1, 2, 4, 8):
        run(
            folder / "guard",
            d,
            0.1,
            "duo",
            order=(10, *ORDER, 11),
            depth=24,
            per=1024,
            seed=83147,
            conditions=((6, 190), (12, 190)),
            curves=v,
            offset=-0.75,
        )


def threshold(folder, digits=ORDER):
    # Separate run, independent emission samples from the geometry search.
    # With two frames and without, the same digit centres are illuminated.
    v = guides(14.6, 18.7)
    v.append(-v[-1])
    conditions = [(6, k) for k in (24, 90, 120, 140, 150, 160, 170, 180, 190, 200, 210, 220)]
    conditions.extend([(12, k) for k in (24, 160, 180, 190, 200, 220)])
    for d in digits:
        for add, tag in [(False, "plainV"), (True, "twinV")]:
            run(
                folder / "guard",
                d,
                0.10,
                tag,
                order=(10, *ORDER, 11) if add else ORDER,
                depth=24,
                per=1024,
                seed=91375,
                conditions=conditions,
                curves=v if add else None,
                offset=-0.75,
            )
