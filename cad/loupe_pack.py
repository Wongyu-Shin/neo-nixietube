"""Reference volumes of the sealed cartridge. Millimetres, +Y rearwards.

Parts meet at nominal datums. This checks envelopes and passages, not the
process allowances for joining, final filling or a pressure qualification.
"""

import json
from itertools import combinations
from math import cos, sin, radians, pi
from dataclasses import dataclass

import cadquery as cq
import trimesh
from sim.loupe_seal import DEPTH, WALL, DECK, VIEW
from sim.transit_run import LAB, WEB
from sim.loupe_grid import save

Y = (0, 1, 0)
OUTER = 16.5
START = 7 + WALL + DECK
FOIL = 0.025
STATIONS = [("steel", 0, 0.6, 12), ("loop", 2, 0.6, 8), ("extra", 3, 0.625, 8)]


def post(radius, y0, length, x=0.0, z=0.0):
    return cq.Solid.makeCylinder(radius, length, (x, y0, z), Y)


def tube(R, r, y, h):
    return post(R, y, h).cut(post(r, y - 0.05, h + 0.1))


def block(x, y, z, w, h, d):
    return cq.Solid.makeBox(w, h, d, (x - w / 2, y, z - d / 2))


def port(i):
    a = radians(330 * i)
    return 6 * cos(a), -6 * sin(a)


def arc(r, i):
    y = START + 2.5 * i + 1.25
    path = (
        cq.Workplane("XY")
        .moveTo(6, y)
        .circle(r)
        .revolve(330, (0, 0), (0, 1))
        .val()
        .rotate((0, 0, 0), Y, 330 * i)
    )
    # Two 90 degree junctions with a round outside. Inlet and outlet
    # bores are tangent to the passage at different angular positions.
    for sign, point in [(-1, port(i)), (1, port(i + 1))]:
        x, z = point
        end = cq.Solid.makeSphere(r, (x, y, z), Y, -90, 90)
        via = post(r, y - (1.25 if sign < 0 else 0), 1.25, x, z)
        path = path.fuse(end, via).clean()
    assert len(path.Solids()) == 1 and path.isValid()
    return path


@dataclass
class Body:
    key: str
    group: str
    shape: cq.Shape
    level: int
    is_space: bool = False


def bodies(layers, r, a):
    well = START + layers * 2.5
    rear = well + DEPTH + FOIL
    # Keep the seat clamped over the first 0.3 mm. The volume under
    # the rear shell is then set to exactly 3 mL in both designs.
    gasR = 12.2
    drop = 0.3
    deep = (3000 - pi * a * a * drop) / (pi * gasR**2)
    housing = drop + deep
    parts = []

    def item(key, group, shape, level, space=False):
        assert shape.isValid() and len(shape.Solids()) == 1, key
        parts.append(Body(key, group, shape.Solids()[0], level, space))

    void = block(0, -7, 0, 20, 14, 9)
    conduit = post(r, 7, WALL + DECK, 6)
    bore = post(r, 6, WALL + DECK + 2, 6)
    item("window", "glass", block(0, -9, 0, 24, 2, 13), -3)
    item("cell", "glass", block(0, -7, 0, 24, 14, 13).cut(void), -2)
    item("rear", "glass", block(0, 7, 0, 24, 2, 13).cut(bore), -1)
    item("carrier", "plate", post(OUTER, 7 + WALL, DECK).cut(bore), 0)
    item("volume", "view", void, -2, True)
    item("port", "channel", conduit, 0, True)
    for k in range(layers):
        liquid = arc(r, k)
        y = START + 2.5 * k
        for j in [0, 1]:
            item(
                "layer" + str(k) + str(j),
                "lower" if j == 0 else "upper",
                post(OUTER, y + 1.25 * j, 1.25).cut(liquid),
                2 * k + j + 1,
            )
        item("loop" + str(k), "channel", liquid, 2 * k + 1, True)

    n = layers * 2 + 1
    item("rim", "plate", tube(OUTER, a, well, DEPTH), n)
    item("well", "pool", post(a, well, DEPTH), n, True)
    item("membrane", "foil", post(14.5, well + DEPTH, FOIL), n + 1)
    item("seam", "edge", tube(OUTER, 14.5, well + DEPTH, FOIL), n + 1)
    art = post(a, rear, drop).fuse(post(gasR, rear + drop, deep)).clean()
    item("buffer", "gas", art, n + 2, True)
    item("shell", "case", post(OUTER, rear, housing).cut(art), n + 2)
    item("cover", "case", post(OUTER, rear + housing, 1.16), n + 3)
    return parts


def to_step(stem, parts):
    assert all(b.shape.isValid() for b in parts)
    dst = LAB / ("metal-loupe-" + stem + ".step")
    cq.exporters.export(cq.Compound.makeCompound([p.shape for p in parts]), str(dst))
    back = cq.importers.importStep(str(dst)).solids().vals()
    assert len(back) == len(parts)
    for a, b in zip(parts, back):
        assert b.isValid() and abs(a.shape.Volume() - b.Volume()) < 1e-4, a.key
        a.shape = b


def verify(layers, r, a, parts):
    for x, y in combinations(parts, 2):
        ext = x.shape.BoundingBox()
        box = y.shape.BoundingBox()
        if any(
            min(getattr(ext, q + "max"), getattr(box, q + "max"))
            - max(getattr(ext, q + "min"), getattr(box, q + "min"))
            < 1.0e-6
            for q in "xyz"
        ):
            continue
        common = x.shape.intersect(y.shape)
        assert sum(abs(t.Volume()) for t in common.Solids()) < 1e-6, (x.key, y.key)
    fluid = [b.shape for b in parts if b.group in ("view", "channel", "pool")]
    oil = fluid[0].fuse(*fluid[1:]).clean()
    assert oil.isValid() and len(oil.Solids()) == 1, "oil disconnected"
    gas = next(x.shape.Volume() for x in parts if x.group == "gas")
    length = WALL + DECK + layers * (2.5 + 6 * radians(330))
    line = pi * r * r * length
    actual = oil.Volume() - VIEW - pi * a * a * DEPTH
    height = max(x.shape.BoundingBox().ymax for x in parts) + 9.0
    room = 24 * 18 * 13 + pi * OUTER**2 * (height - 18)
    residual = room - sum(p.shape.Volume() for p in parts)
    assert abs(gas - 3000) < 1.0e-5 and abs(residual) < 1.0e-3, (gas, residual)
    return dict(
        parts=sum(not p.is_space for p in parts),
        R=r,
        turns=layers,
        length=length,
        depth=height,
        model=line,
        actual=actual,
        delta=actual - line,
        gas=gas,
        volume=oil.Volume(),
        balance=residual,
    )


def glb(name, parts):
    scene = trimesh.Scene()
    for item in parts:
        v, t = item.shape.tessellate(0.008, 0.12)
        mesh = trimesh.Trimesh([p.toTuple() for p in v], t, process=False)
        # From mm with +Z up to the glTF convention with +Y up in metres.
        mesh.apply_transform(
            [[0.001, 0, 0, 0], [0, 0, 0.001, 0], [0, -0.001, 0, 0], [0, 0, 0, 1]]
        )
        scene.add_geometry(mesh, node_name=item.key, geom_name=item.key)
    out = LAB.parent / "optics" / ("loupe-pack-" + name + ".glb")
    scene.export(str(out))
    assert len(trimesh.load_scene(str(out)).geometry) == len(parts)


def main():
    rows = []
    table = {}
    for name, layers, r, a in STATIONS:
        parts = bodies(layers, r, a)
        to_step(name, [b for b in parts if not b.is_space])
        to_step(name + "-void", [b for b in parts if b.is_space])
        audit = verify(layers, r, a, parts)
        print(name, audit, flush=True)
        glb(name, parts)
        rows.append(dict(kind=name, **audit))
        table[name] = dict(**audit, order={p.key: [p.group, p.level] for p in parts})
    save("packing", rows)
    (WEB / "loupe-pack.json").write_text(
        json.dumps(table, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    main()
