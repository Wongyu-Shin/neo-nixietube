"""Nominal electrostatic geometry in mm. Enclosed equal-pressure study only.

The three sleeve pieces share a virtual ground. The separate guard, both
base electrodes and outer film share the reference. No launch mechanism,
bond, routing, optical sensor or pressure rating is specified by the solid.
"""

from __future__ import annotations
import csv
from itertools import combinations
import json
from pathlib import Path
import sys
import numpy as np
import cadquery as cq
from sim.bounce import Vessel
from sim.distribution import PUBLIC

CELL = Vessel()
FOIL = 0.018
FILM = 0.1


def cylinder(radius, z0, z1):
    return cq.Solid.makeCylinder(radius, z1 - z0, cq.Vector(0, 0, z0))


def annulus(r0, r1, z0, z1):
    return cylinder(r1, z0, z1).cut(cylinder(r0, z0 - 0.01, z1 + 0.01)).clean()


def parts(c=CELL, base=True):
    r = c.bore + c.wall
    t = c.height + c.wall
    y = -c.floor
    yield "glass", "wall", annulus(c.bore, r, 0, c.height)
    yield "glass", "floor", cylinder(r, y, 0.0)
    yield "glass", "lid", cylinder(r, c.height, t)
    if base:
        yield "ground", "disk", cylinder(c.pad, y - FOIL, y)
        yield "ground", "skirt", annulus(c.pad + c.slot, r - 0.15, y - FOIL, y)
    for i, (a, b) in enumerate(zip((c.view, *c.bands[:-1]), c.bands)):
        yield "sense", "band" + str(i + 1), annulus(r, r + FOIL, a, b - c.slot)
    yield "guard", "guard", annulus(r, r + FILM, c.bands[-1], c.height)
    radius = r + c.shield
    bottom, top = y - c.shield, t + c.shield
    yield "glass", "seat", annulus(2.50, c.bore, bottom, y - (FOIL if base else 0.0))
    yield "shield", "screen", annulus(radius, radius + FILM, bottom, top)
    yield "shield", "back", cylinder(radius + FILM, bottom - FILM, bottom)
    yield "shield", "cap", cylinder(radius + FILM, top, top + FILM)


def export(folder, name="bounce"):
    if name not in ("sleeve", "bounce"):
        raise ValueError("geometry")
    pair = name == "sleeve"
    cell = Vessel(bands=(14.15, 24.0)) if pair else CELL
    export_parts(folder, name, cell, list(parts(cell, base=not pair)))


def export_parts(folder, name, cell, items, **extra):
    folder.mkdir(exist_ok=True, parents=True)
    PUBLIC.mkdir(exist_ok=True, parents=True)
    path = PUBLIC / f"metal-{name}.step"
    cq.exporters.export(cq.Compound.makeCompound([o for _, _, o in items]), str(path))
    solids = cq.importers.importStep(str(path)).val().Solids()
    assert len(items) == len(solids)
    with (PUBLIC / f"metal-{name}-fit.csv").open("w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["i", "j", "distance_mm", "overlap_mm3"])
        contacts = set()
        for i, j in combinations(range(len(items)), 2):
            a, b = solids[i], solids[j]
            d = a.distance(b)
            vol = 0.0
            if d < 1e-7:
                vol = a.intersect(b).Volume()
                contacts.update([i, j])
            if vol > 1e-8:
                raise ArithmeticError("intersection")
            writer.writerow([i, j, round(d, 7), round(vol, 10)])
        assert len(contacts) == len(items)
    payload = []
    with (PUBLIC / f"metal-{name}-parts.csv").open("w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(
            [
                "i",
                "group",
                "name",
                "outside_radius_mm",
                "low_mm",
                "high_mm",
                "volume_mm3",
                "triangles",
            ]
        )
        for i, (o, (group, key, original)) in enumerate(zip(solids, items)):
            assert abs(o.Volume() - original.Volume()) < 1e-6 and o.isValid()
            v, f = (
                o.tessellate(0.002, 0.07)
                if group == "pcb"
                else o.tessellate(0.0005, 0.035)
            )
            points, ix = np.unique(
                np.round([tuple(p) for p in v], 7), axis=0, return_inverse=True
            )
            faces = ix.ravel()[np.array(f)]
            payload.append([group, key, points.tolist(), faces.tolist()])
            writer.writerow(
                [
                    i,
                    group,
                    key,
                    round(np.linalg.norm(points[:, :2], axis=1).max(), 6),
                    points[:, 2].min(),
                    points[:, 2].max(),
                    round(o.Volume(), 7),
                    len(f),
                ]
            )
    data = dict(parts=payload, a=0.98, body=cell.height, **extra)
    (folder / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(path, len(items), len(contacts))


if __name__ == "__main__":
    export(Path(sys.argv[1]), *sys.argv[2:])
