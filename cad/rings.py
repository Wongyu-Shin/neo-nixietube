"""Two removable round coupons, rear pickup masks and annular seats.

Nominal geometry for optical alignment, not a pressure or sealing design.
The dose, interface adhesion, residual stress and bond wires are not part of
the metal mask. All dimensions in mm; each layer exported at nominal scale.
"""

import sys
import json
import csv
from pathlib import Path
from itertools import combinations
from math import pi
import cadquery as cq
import ezdxf
from .for_render import OUT
from sim.ring_design import design, MASKS

FILM = 0.0002
BOND = 0.05
GAP = 3.0
SEAT = 5.0
BORES = [(-9.2, 0.0), (0.0, -9.2), (9.2, 0.0), (0.0, 9.2)]


def profile(label):
    c = design(*MASKS[label])
    for i, m in enumerate((c.lower, c.upper)):
        (a, b), (d, e), (f, g) = m.edges()
        parts = [
            ("glass", 0.0, 8.0, 0.0, c.thickness),
            ("reference", 0.0, a, c.thickness, FILM),
            ("inner", b, d, c.thickness, FILM),
            ("sense", e, f, c.thickness, FILM),
            ("outer", g, 8.0, c.thickness, FILM),
            ("adhesive", SEAT, 7.9, c.thickness + FILM, BOND),
            ("seat", SEAT, 10.7, c.thickness + FILM + BOND, 1.45),
        ]
        for name, r, R, z, t in parts:
            yield dict(
                side=i,
                group=name,
                r=float(r),
                R=float(R),
                z=GAP + z if i else -z - t,
                t=t,
            )


def make(p):
    a = cq.Workplane("XY").circle(p["R"])
    if p["r"] > 0:
        a = a.circle(p["r"])
    if p["group"] == "seat":
        a = a.pushPoints(BORES).circle(0.77)
    return a.extrude(p["t"]).translate((0, 0, p["z"])).val()


def masks(label):
    doc = ezdxf.new("R2010", setup=False)
    doc.units = ezdxf.units.MM
    ms = doc.modelspace()
    for key, color in zip(
        ["CARRIER", "GLASS", "REF", "GUARD", "SIGNAL"], [8, 4, 2, 5, 1]
    ):
        doc.layers.add(key, color=color)
    # Separate views for each side. Concentric circles are the edges of
    # deposited material. Only the coupon perimeter is a glass outline.
    for p in profile(label):
        if p["group"] == "adhesive":
            continue
        x = 26 * p["side"]
        layer = {
            "seat": "CARRIER",
            "glass": "GLASS",
            "reference": "REF",
            "sense": "SIGNAL",
        }.get(p["group"], "GUARD")
        for r in (p["r"], p["R"]):
            if r > 0:
                ms.add_circle((x, 0), r, dxfattribs={"layer": layer})
        if layer == "CARRIER":
            for a, b in BORES:
                ms.add_circle((x + a, b), 0.77, dxfattribs={"layer": layer})
    fn = OUT / f"metal-rings-{label}.dxf"
    doc.saveas(fn)
    assert not ezdxf.readfile(fn).audit().has_errors


def export(folder):
    import numpy as np

    for nm in ("thin", "fast", "wide", "cover"):
        masks(nm)
    table = list(profile("thin"))
    parts = [make(p) for p in table]
    name = OUT / "metal-rings.step"
    cq.exporters.export(cq.Compound.makeCompound(parts), str(name))
    back = cq.importers.importStep(str(name)).val().Solids()
    assert len(parts) == len(back)
    payload = []
    for j, (part, src, p) in enumerate(zip(back, parts, table)):
        assert src.isValid() and part.isValid()
        if p["group"] != "seat":
            assert abs(part.Volume() - pi * (p["R"] ** 2 - p["r"] ** 2) * p["t"]) < 1e-7
        assert abs(part.Volume() - src.Volume()) < 1.0e-6
        assert abs(part.BoundingBox().zlen - p["t"]) < 1.0e-6
        # Chord error on the electrodes must stay below the narrowest slot.
        vs, faces = part.tessellate(0.0007, 0.026)
        verts, idx = np.unique(
            np.round([tuple(v) for v in vs], 7), axis=0, return_inverse=True
        )
        payload.append([p, verts.tolist(), idx.flatten()[np.array(faces)].tolist()])
    path = OUT / "metal-rings-fit.csv"
    with path.open("w", newline="") as file:
        w = csv.writer(file)
        w.writerow(["i", "j", "distance_mm", "overlap_mm3"])
        for i, j in combinations(range(len(table)), 2):
            d = back[i].distance(back[j])
            u = 0.0 if d > 1.0e-7 else back[i].intersect(back[j]).Volume()
            if u > 1.0e-9:
                raise ArithmeticError((i, j, u))
            w.writerow([i, j, round(d, 7), u])
    with (OUT / "metal-rings-parts.csv").open("w", newline="") as file:
        w = csv.writer(file)
        w.writerow(["i", "side", "group", "r_mm", "R_mm", "z_mm", "t_mm"])
        for j, p in enumerate(table):
            w.writerow([j, *p.values()])
    folder.mkdir(exist_ok=True, parents=True)
    (folder / "rings.json").write_text(
        json.dumps(payload, separators=(",", ":")) + "\n"
    )
    print(name, len(back), len(table) * (len(table) - 1) // 2)


if __name__ == "__main__":
    export(Path(sys.argv[1]))
