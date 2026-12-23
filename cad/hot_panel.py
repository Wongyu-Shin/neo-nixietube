"""Open instrument insert. No pressure boundary, supply or hot seal geometry.
Coordinate origin between rows on the top face of the patterned anodes.
"""

from dataclasses import dataclass
from pathlib import Path
import json
import sys
import itertools

import cadquery as cq
import ezdxf
import numpy as np
from shapely import box, union_all
from shapely.affinity import translate

from .folio import OUT, prism
from .for_render import mesh
from .wirecomb import rows
from sim.wire_runs import instrument


@dataclass
class Piece:
    name: str
    group: str
    material: str
    circuit: str
    body: cq.Solid


def guard(a):
    # Project each divider between the two wide ends of one sheet.
    profile = union_all(
        [box(-24.95, y0, 24.95, y1) for y0, y1 in ((-20.5, -a.lip), (a.lip, 20.5))]
        + [box(x - a.rib / 2, -18.0, x + a.rib / 2, 18.0) for x in a.dividers]
    )
    if (
        not profile.is_valid
        or profile.geom_type != "Polygon"
        or len(profile.interiors) != 5
    ):
        raise ValueError("retaining frame")
    return profile


def backplate():
    # One tab exits left. It lets the retaining frame and inside glass
    # be biased separately from the return wire after sealing.
    return union_all([box(-24.95, -20.5, 24.95, 20.5), box(-29.5, -0.35, -24.5, 0.35)])


def fingers(a):
    return union_all(
        [box(-23.8, -9.7, 23.8, -7.2)]
        + [box(x - 0.2, -8.0, x + 0.2, 0.8) for x in a.centers.ravel()]
    )


def terminal(x, a):
    h = 0.6 + 0.5 * a.pitch
    return union_all([box(x - h, 22, x + h, 23.2), box(x - 0.35, 23.1, x + 0.35, 29.5)])


def block(x, y, z, dx, dy, dz):
    return cq.Solid.makeBox(dx, dy, dz, (x - dx / 2, y - dy / 2, z - dz / 2))


def beam(x):
    # The 8 mm hot-state bend follows the cubic cantilever solution.
    contour = []
    for s, dt in itertools.chain(
        ((s, -0.025) for s in np.linspace(0, 1, 25)),
        ((s, 0.025) for s in np.linspace(1, 0, 25)),
    ):
        contour.append(
            (x - 0.2, -22.18 + (0.18 * 0.5 * s**2 * (3 - s)) + dt, -7.2 + s * 8.0)
        )
    return cq.Solid.extrudeLinear(
        cq.Wire.makePolygon(contour, close=True), [], (0.4, 0, 0)
    )


def parts(a):
    add = Piece
    yield add("backplane", "back", "dark", "G", prism(backplate(), -a.rear - 0.1, 0.1))
    for j, row in enumerate(rows(a.spacing)):
        yield add(f"row_{j}", "row", "pattern", f"R{j}", prism(row, -0.2, 0.2))
    yield add("retainer", "mask", "dark", "G", prism(guard(a), a.floor, a.gauge))
    for side in (-1, 1):
        yield add(
            f"under_{side}",
            "back",
            "alumina",
            "",
            block(0, 18.8 * side, -(a.rear + 0.2) / 2, 45.0, 1.4, a.rear - 0.2),
        )
        yield add(
            f"over_{side}",
            "mask",
            "alumina",
            "",
            block(0, 18.8 * side, a.floor / 2, 45.0, 1.4, a.floor),
        )
        for end in (-1, 1):
            dx = side * a.dividers[-1]
            yield add(
                f"stud_{side}_{end}",
                "back",
                "spring",
                "G",
                block(
                    dx, 13 * end, (a.floor - a.rear) / 2, 0.54, 1.3, a.floor + a.rear
                ),
            )
            top = a.floor + a.gauge
            yield add(
                f"contact_{side}_{end}",
                "mask",
                "spring",
                "G",
                block(
                    dx,
                    13 * end,
                    (top + a.gap + a.after) / 2,
                    0.54,
                    1.3,
                    a.gap + a.after - top,
                ),
            )
    yield add(
        "terminal_support",
        "cathode",
        "alumina",
        "",
        block(0, 22.58, 0.35, 46.0, 1.16, 0.7),
    )
    for j, x in enumerate(a.groups):
        yield add(
            f"hot_{j}", "cathode", "spring", f"H{j}", prism(terminal(x, a), 0.7, 0.1)
        )
    # Spring root and ground tongue extend behind the carrier, to clear
    # both row exits. The bent ends hold the live conductors at y=-22.
    yield add(
        "root", "cathode", "spring", "K", block(0, -22.18, -8.45, 47.6, 0.05, 2.5)
    )
    yield add(
        "common", "cathode", "spring", "K", block(0, -25.8525, -8.45, 0.7, 7.295, 0.1)
    )
    for j, x in enumerate(a.centers.ravel()):
        yield add(f"arm_{j}", "cathode", "spring", "K", beam(x))
        yield add(
            f"wire_{j}",
            "wire",
            "oxide",
            f"W{j}",
            cq.Solid.makeCylinder(
                a.width / 2, 44.3, (x, -22, a.gap + a.width / 2), (0, 1, 0)
            ),
        )
    yield add(
        "collector",
        "window",
        "glass",
        "G",
        block(0, 0, a.gap + a.after + 0.55, 50.0, 50.0, 1.1),
    )


def profiles(a):
    for face in rows(a.spacing):
        yield "anode_020", face
    yield "guard_010", translate(guard(a), xoff=62)
    yield "back_010", translate(backplate(), yoff=42.5)
    yield "return_010", box(93.0, 0, 93.7, 7.295)
    yield "spring_005", translate(fingers(a), xoff=62.0, yoff=32)
    for x in a.groups:
        yield "terminal_010", translate(terminal(x, a), xoff=62.0, yoff=13.0)


def inspect(c):
    """Check solids, interfaces and connectivity before exporting the design."""
    contacts = []
    pairs = []
    for part in c:
        if not part.body.isValid() or part.body.Volume() <= 0:
            raise ArithmeticError(part.name)
    for l, r in itertools.combinations(c, 2):
        a, b = l.body.BoundingBox(), r.body.BoundingBox()
        if (
            max(
                max(
                    getattr(a, k + "min") - getattr(b, k + "max"),
                    getattr(b, k + "min") - getattr(a, k + "max"),
                )
                for k in "xyz"
            )
            > 0.51
        ):
            continue
        distance = l.body.distance(r.body)
        if distance > 1.0e-6:
            if l.circuit and r.circuit and l.circuit != r.circuit:
                pairs.append([distance, l.name, r.name])
            continue
        clash = l.body.intersect(r.body).Volume()
        if clash > 1e-7:
            raise ValueError(f"interference {l.name} {r.name} {clash}")
        if l.circuit and r.circuit:
            if l.circuit != r.circuit and not any(i.group == "wire" for i in (l, r)):
                raise ValueError(f"short {l.name} {r.name}")
            contacts.append({l.name, r.name})
    for part in c:
        if part.group != "wire":
            continue
        names = {
            name
            for edge in contacts
            if part.name in edge
            for name in edge
            if name != part.name
        }
        idx = int(part.name.split("_")[1])
        if names != {f"arm_{idx}", f"hot_{idx // 2}"}:
            raise ValueError(f"open {part.name} {names}")
    nets = {}
    for node, first in [("G", "backplane"), ("K", "common")]:
        gnd = {part.name for part in c if part.circuit == node}
        seen = {first}
        while True:
            new = seen.union(
                *(edge for edge in contacts if edge & seen and edge <= gnd)
            )
            if new == seen:
                break
            seen = new
        if gnd != seen:
            raise ValueError(f"floating {gnd - seen}")
        nets[node] = len(gnd)
    return dict(
        parts=len(c),
        nets=nets,
        contacts=sorted(sorted(pair) for pair in contacts),
        closest=sorted(pairs)[:8],
    )


def flat(a):
    doc = ezdxf.new("R2010")
    doc.units = ezdxf.units.MM
    scene = doc.modelspace()
    n = 0
    outlines = list(profiles(a))
    if (
        min(u.distance(v) for (_, u), (_, v) in itertools.combinations(outlines, 2))
        < 0.5
    ):
        raise ArithmeticError("profile spacing")
    for layer, p in outlines:
        if layer not in doc.layers:
            doc.layers.add(layer)
        for ring in [p.exterior, *p.interiors]:
            scene.add_lwpolyline(
                list(ring.coords)[:-1], close=True, dxfattribs={"layer": layer}
            )
            n += 1
    out = OUT / "p10-comb.dxf"
    doc.saveas(out)
    read = list(ezdxf.readfile(out).modelspace())
    if len(read) != n or not all(v.closed for v in read):
        raise ArithmeticError("lost contour")
    return n


def build(folder):
    a = instrument()
    items = list(parts(a))
    report = inspect(items)
    report["loops"] = flat(a)
    out = OUT / "p10-comb.step"
    assembly = cq.Compound.makeCompound([item.body for item in items])
    cq.exporters.export(assembly, str(out))
    check = cq.importers.importStep(str(out)).val().Solids()
    if len(check) != len(items) or any(
        not solid.isValid() or abs(solid.Volume() - item.body.Volume()) > 1.0e-6
        for item, solid in zip(items, check)
    ):
        raise ValueError("STEP round trip")
    data = [
        dict(name=o.name, group=o.group, finish=o.material, net=o.circuit, tri=mesh(s))
        for o, s in zip(items, check)
    ]
    (folder / "comb.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    (folder / "comb-check.json").write_text(
        json.dumps(report, separators=(",", ":")) + "\n"
    )
    print(report["parts"], report["loops"], report["nets"], report["closest"][:3])


if __name__ == "__main__":
    build(Path(sys.argv[1]))
