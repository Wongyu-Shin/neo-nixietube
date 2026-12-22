"""Mechanical coupon for a separate, enclosed laboratory comparison.
The circular loading area and four communicating slots have no room vent.
"""

import json
import itertools
from pathlib import Path
import sys
import cadquery as cq
from .for_render import OUT, mesh


def parts(r=4.0, vent=0.0, gap=0.05, t=0.0125):
    outer = r + 2

    def ring(a, b, z, h):
        part = cq.Workplane("XY").workplane(offset=z).circle(a)
        if b:
            part = part.circle(b)
        return part.extrude(h).val()

    yield "floor", ring(outer, vent, -1, 1)
    spacer = ring(outer, r, 0, gap)
    for dx, dy in [(20, 0.4), (0.4, 20)]:
        spacer = spacer.cut(cq.Workplane("XY").box(dx, dy, 1).val())
    assert len(spacer.Solids()) == 4
    for s in spacer.Solids():
        yield "rail", s
    yield "film", ring(outer, 0, gap, t)
    yield "lid", ring(outer, r, gap + t, 0.4)


def run(folder):
    folder.mkdir(exist_ok=True, parents=True)
    for name, vent in [("dry", 0.0), ("pin", 0.05), ("pore", 0.075)]:
        elements = list(parts(vent=vent))
        file = str(OUT / ("metal-" + name + ".step"))
        cq.exporters.export(cq.Compound.makeCompound([x for _, x in elements]), file)
        geometry = cq.importers.importStep(file).val().Solids()
        assert len(geometry) == len(elements)
        for (_, part), reloaded in zip(elements, geometry):
            assert reloaded.isValid() and abs(reloaded.Volume() - part.Volume()) < 1e-6
        for a, b in itertools.combinations(geometry, 2):
            assert a.intersect(b).Volume() < 1.0e-8
        payload = [[n, *mesh(g)] for (n, _), g in zip(elements, geometry)]
        (folder / (name + ".json")).write_text(
            json.dumps(payload, separators=(",", ":")) + "\n"
        )
        print(name, len(elements))


if __name__ == "__main__":
    run(Path(sys.argv[1]))
