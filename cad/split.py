"""Open, equal-pressure reference geometry of a two-drop induction experiment.

Only solid parts are in the STEP. Liquid and its electrode-response basis
are separate. No seal, pressure vessel, splitter, actuator or drive wires.
The front clear plate is a mechanical support in the model, not a verified
safety enclosure. Coordinates in mm. Down the track is negative CAD y.
"""

from pathlib import Path
from itertools import product, combinations
import csv
import sys
import json

import cadquery as cq
import numpy as np

from sim.distribution import PUBLIC
from sim.split_path import LARGE as C, MAIN, FINAL, opening
from sim.split_bend import X, Y, shift, BUTTON, plate

METAL = 0.0003
PAD_EXIT = 17.0
TAIL = 0.10
HALF = C.height / 2
GLASS = HALF + C.thickness
PLANE = GLASS + METAL + MAIN.cover


def bar(x, y, z, w, h, d, r=0):
    p = cq.Workplane("XY").box(w, h, d)
    if r:
        p = p.edges("|Z").fillet(r)
    return p.val().translate((x, y, z))


def pin(x, y, z, length, r):
    return cq.Workplane("XY").circle(r).extrude(length).val().translate((x, y, z))


def half(side):
    assert side in [-1, 1]
    yield "glass", bar(0, 0, (HALF + GLASS) / 2, 34, 44, C.thickness, 0.65)
    for d, name in [(-1, "left"), (1, "right")]:
        x = (C.inner + C.outer) * d / 2
        pad = bar(x, shift, GLASS + METAL / 2, C.outer - C.inner, 2 * C.half, METAL)
        wire = bar(
            (C.outer + PAD_EXIT) * d / 2,
            shift,
            GLASS + METAL / 2,
            PAD_EXIT - C.outer,
            TAIL,
            METAL,
        )
        yield name, pad.fuse(wire).clean()
    for a, b in plate(C.thickness, "aligned").points:
        x, y = a - X / 2, Y / 2 - b
        on = abs(y - shift) < C.half
        start = GLASS + (METAL if on else 0.0)
        yield "button", pin(x, y, start, PLANE - start, BUTTON)
    for x, y in product((-18.25, 18.25), (-20.0, 20.0)):
        yield "corner", pin(x, y, HALF, PLANE - HALF, 0.85)
    yield "lid" if side > 0 else "base", bar(0, 0, PLANE + 0.6, 39, 47, 1.2, 1.8)


def sections():
    ring = bar(0, 0, 0, 39, 47, 1.0, 1.8).cut(bar(0, 0, 0, X, Y, 3.0, 0.5))
    # A through-opening distinguishes the reference fixture from a sealed
    # ampoule. The inside and outside are under the same pressure.
    notch = bar(0, 22, 0, 5, 5, 2)
    yield 0, "spacer", ring.cut(notch).clean()
    for side in [-1, 1]:
        for key, o in half(side):
            yield side, key, o if side > 0 else o.mirror("XY")


def export(folder):
    items = list(sections())
    PUBLIC.mkdir(parents=True, exist_ok=True)
    path = PUBLIC / "metal-split.step"
    cq.exporters.export(cq.Compound.makeCompound([p for _, _, p in items]), str(path))
    solids = cq.importers.importStep(str(path)).val().Solids()
    assert len(solids) == len(items)
    with (PUBLIC / "metal-split-fit.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["i", "j", "clearance_mm", "overlap_mm3"])
        touch = set()
        for i, j in combinations(range(len(items)), 2):
            a, b = solids[i], solids[j]
            distance = a.distance(b)
            vol = a.intersect(b).Volume() if distance < 1e-7 else 0.0
            if vol > 1e-8:
                raise ValueError((i, j, vol))
            if items[i][0] * items[j][0] == -1:
                assert distance >= C.height - 1e-7
            if distance < 1.0e-7:
                touch.update([i, j])
            w.writerow([i, j, round(distance, 7), round(vol, 10)])
        assert touch == set(range(len(items)))
    payload = []
    with (PUBLIC / "metal-split-parts.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "i",
                "side",
                "part",
                "volume_mm3",
                "x_mm",
                "y_mm",
                "lo_mm",
                "hi_mm",
                "triangles",
            ]
        )
        for i, ((s, key, a), o) in enumerate(zip(items, solids)):
            assert o.isValid() and abs(o.Volume() - a.Volume()) < 1e-6
            assert (o.Center() - a.Center()).Length < 1.0e-6
            v, faces = o.tessellate(0.001, 0.10)
            vertices, idx = np.unique(
                np.round([tuple(p) for p in v], 7), axis=0, return_inverse=True
            )
            payload.append(
                [[s, key], vertices.tolist(), idx.flatten()[np.array(faces)].tolist()]
            )
            w.writerow(
                [
                    i,
                    s,
                    key,
                    round(o.Volume(), 8),
                    *[
                        round(z, 7)
                        for z in (
                            o.Center().x,
                            o.Center().y,
                            vertices[:, 2].min(),
                            vertices[:, 2].max(),
                        )
                    ],
                    len(faces),
                ]
            )
    folder.mkdir(parents=True, exist_ok=True)
    state = C.daughter
    forms = state["points"][::5].copy()
    forms[:, 1] -= HALF
    xy = [
        [C.radius + opening(y) / 2, shift - y] for y in np.arange(0.0, FINAL + 0.1, 0.5)
    ]
    # The locus fits the opening. The contact patches lie wholly on the panes.
    for x, y in xy:
        assert x + C.radius < X / 2 and abs(y) + C.radius < Y / 2
    payload = dict(parts=payload, form=forms.tolist(), centres=xy, h=C.height)
    (folder / "split.json").write_text(
        json.dumps(payload, separators=(",", ":")) + "\n"
    )
    print(path, len(items), len(items) * (len(items) - 1) // 2)


if __name__ == "__main__":
    export(Path(sys.argv[1]))
