"""Opposed reading head and dry sample. A geometry reference, no containment."""

from itertools import combinations
import csv
import json
from pathlib import Path
import sys
import cadquery as cq
from shapely import box, union_all
from shapely.affinity import scale
from .folio import OUT, prism
from .for_render import mesh


def mask():
    pad = union_all([box(0.05, -8, 8, 8), box(3.7, 8, 4.3, 12)])
    void = union_all(
        [
            box(-8.1, -8.1, 8.1, 8.1),
            box(3.6, 8.1, 4.4, 12.1),
            box(-4.4, 8.1, -3.6, 12.1),
        ]
    )
    guard = box(-12, -12, 12, 12).difference(void)
    assert len(guard.geoms) == 2
    pair = [scale(pad, -1, 1, origin=(0, 0)), pad]
    spacing = min(a.distance(b) for a, b in combinations(pair + list(guard.geoms), 2))
    assert abs(spacing - 0.1) < 1e-8
    return pair + sorted(guard.geoms, key=lambda s: -s.area)


def stack():
    field = box(-12, -12, 12, 12)
    panes = box(-15, -12, 15, 12)
    # Copper faces are 1 mm either side of the surface. Above it, the
    # support and the facing screen move together as a single head.
    yield "glass", "floor", panes, -1.0, 1.0
    for side, z in [("lower", -1.018), ("upper", 1.0)]:
        for i, shape in enumerate(mask()):
            yield (
                side + " " + ["L", "R", "guard", "return"][i],
                side if i < 2 else side + "guard",
                shape,
                z,
                0.018,
            )
    yield "head glass", "window", panes, 1.018, 0.60
    yield "upper shield", "lid", field, 1.618, 0.018
    yield "lower shield", "case", field, -1.618, 0.018
    for i, band in enumerate([box(-15, -10, -12.4, 10), box(12.4, -10, 15, 10)]):
        yield "gap rail " + str(i + 1), "rail", band, 0.0, 1.018


def export(folder):
    spec = list(stack())
    obj = [prism(g, z, h) for _, _, g, z, h in spec]
    file = str(OUT / "metal-mirror.step")
    cq.exporters.export(cq.Compound.makeCompound(obj), file)
    back = cq.importers.importStep(file).val().Solids()
    assert len(back) == len(obj)
    for a, b in zip(obj, back):
        assert b.isValid() and abs(a.Volume() - b.Volume()) < 1.0e-6
    pairs = 0
    with (OUT / "metal-mirror-fit.csv").open("w", newline="") as stream:
        w = csv.writer(stream)
        w.writerow(["first", "second", "mm", "overlap_mm3"])
        for i, j in combinations(range(len(back)), 2):
            d = back[i].distance(back[j])
            v = 0 if d > 1.0e-8 else back[i].intersect(back[j]).Volume()
            assert v < 1.0e-8
            w.writerow([spec[i][0], spec[j][0], round(d, 6), v])
            pairs += 1
    folder.mkdir(parents=True, exist_ok=True)
    packets = [[n, g, *mesh(s)] for (n, g, *_), s in zip(spec, back)]
    (folder / "mirror.json").write_text(
        json.dumps(packets, separators=(",", ":")) + "\n"
    )
    print(len(back), pairs)


if __name__ == "__main__":
    export(Path(sys.argv[1]))
