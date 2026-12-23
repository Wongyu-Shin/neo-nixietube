"""Nominal envelope of a rocking glass optical cell on two hollow rails.
mm. The proof mass is a separate volume mesh. Not a qualified sealed vessel.
"""

from dataclasses import dataclass
from itertools import combinations
from pathlib import Path
import json
import argparse
import cadquery as cq
import numpy as np
import trimesh
from sim.rail_cap import Tracks
from sim.rail_water import water
from sim.rail_law import slide
from sim.rail_shape import shell
from sim.rail_cases import LAB, table, save
from sim.rail_light import Hood

H = Hood()


@dataclass
class Body:
    key: str
    group: str
    shape: cq.Shape


def box(x, y, z, w, d, h):
    return cq.Solid.makeBox(w, d, h, (x - w / 2, y - d / 2, z))


def roundbox(x, y, z, w, d, h, r):
    return cq.Workplane("XY").add(box(x, y, z, w, d, h)).edges("|Z").fillet(r).val()


def rod(y, r, length):
    return cq.Solid.makeCylinder(r, length, (-length / 2, y, 0), (1, 0, 0))


def vessel():
    body = box(0, 0, -4.5, 99, 18, 17).cut(
        box(0, 0, H.floor, 96.5, 15.5, H.roof - H.floor)
    )
    for s in (-1, 1):
        # The lumen connects to the room at each end. The glass tube wall
        # separates it from the intended enclosed test atmosphere.
        body = body.cut(rod(1.5 * s, 0.5, 102))
        yield Body(
            "tube" + str(s), "tube", rod(1.5 * s, 1.0, 96.5).cut(rod(1.5 * s, 0.5, 102))
        )
        yield Body("insert" + str(s), "core", rod(1.5 * s, 0.4, 100.6))
    yield Body("cell", "window", body)


def housing():
    # Short arcs supply two feet. The radius is measured from the contact
    # at z = -18.5 mm. A chock or hand must restrain its angular travel.
    yield Body("plinth", "wood", roundbox(0, 7, -12, 126, 45, 5.5, 5))
    yield Body("trim", "gold", roundbox(0, 7, -6.5, 124, 43, 0.5, 4))
    yield Body("seat", "base", roundbox(0, 7, -6.0, 124, 43, 1.5, 4))
    for sign in (-1, 1):
        side = str(sign)
        y = 7 + sign * 14
        arc = cq.Solid.makeCylinder(312.5, 6.0, (0, y - 3, 294.0), (0, 1, 0))
        yield Body("rock" + side, "base", box(0, y, -19, 114, 6, 7).intersect(arc))
        cover = roundbox(sign * 54.3, 0, -4.5, 9.6, 21.4, 17.2, 1.45)
        for s in (-1, 1):
            cover = cover.cut(rod(1.5 * s, 0.64, 120))
        yield Body("cap" + side, "end", cover)
        yield Body(
            "inlay" + side, "gold", roundbox(sign * 54.3, 0, 12.7, 1.1, 17, 0.15, 0.45)
        )
        yield Body(
            "foot" + side, "base", box(51.4 * sign, 17.85, -4.5, 2.8, 14.3, 21.0)
        )
        yield Body(
            "wall" + side, "black", box(45.65 * sign, 17.0, -4.5, 1.3, 14.0, 21.0)
        )
        yield Body("front" + side, "gold", box(52 * sign, -11.0, -4.5, 3.6, 0.45, 11))
        yield Body(
            "mount" + side, "base", box(52 * sign, -10.7375, -4.5, 3.6, 0.075, 11)
        )
    yield Body("rear", "base", box(0, 26.3, -4.5, 100, 2.6, 21))
    yield Body("lid", "end", roundbox(0, 18.65, 16.5, 109, 19.1, 1.45, 1.1))
    yield Body(
        "lensHood",
        "black",
        box(0, 0.5 * (H.lip + 9.5), H.baffle, 98, 0.5, 16.5 - H.baffle),
    )
    yield Body("shade", "black", box(0, 24.5, -4.5, 100, 1, 14.5))
    yield Body("bar", "black", box(0, 24.5, 15.0, 100, 1, 1.5))
    for i, (k, v) in enumerate([("sky", -30), ("amber", 0), ("jade", 30)]):
        yield Body(k, k, box(v, H.rear + 0.5, H.lower, 30, 1, H.upper - H.lower))
    yield Body("sill", "guard", box(0, H.lip + 0.25, -4.5, 90, 0.5, H.sill + 4.5))

    # Two independent fins meet a continuous, inclined partition.
    def ramp(x, w, start, lo, hi, end0, end1):
        return (
            cq.Workplane("YZ", origin=(x - w / 2, 0, 0))
            .polyline([(start, lo), (H.rear, end0), (H.rear, end1), (start, hi)])
            .close()
            .extrude(w)
            .val()
        )

    t = H.blade / 2
    mid = H.centre + (H.split - H.centre) * (H.fence - H.lip) / (H.rear - H.lip)
    yield Body(
        "blade",
        "blade",
        ramp(0, 90, H.lip, H.centre - t, H.centre + t, H.split - t, H.split + t),
    )
    for i in range(1, 15):
        x = 6 * i - 45
        yield Body(
            f"fin{i:02d}a",
            "fin",
            ramp(x, H.thick, H.fence, 3.0, mid - t, 3.0, H.split - t),
        )
        yield Body(
            f"fin{i:02d}b",
            "fin",
            ramp(x, H.thick, H.fence, mid + t, 16.5, H.split + t, 16.5),
        )
    # A depth scale is projected onto the front flange, away from the glass.
    for i in range(-20, 21):
        h = 3.2 if i % 5 == 0 else 1.4 if i % 2 == 0 else 0.82
        yield Body(
            f"mark{i:+03d}", "mark", box(i * 2.0, -13.2 + h / 2, -4.5, 0.11, h, 0.041)
        )


def verify_step(parts, dst):
    assert all(p.shape.isValid() and len(p.shape.Solids()) == 1 for p in parts)
    cq.exporters.export(
        cq.Compound.makeCompound([p.shape.Solids()[0] for p in parts]), str(dst)
    )
    original = cq.importers.importStep(str(dst)).solids().vals()
    assert len(original) == len(parts)
    for p, x in zip(parts, original):
        assert x.isValid() and abs(x.Volume() / p.shape.Volume() - 1) < 2e-6, p.key
        p.shape = x
    bounds = {p.key: p.shape.BoundingBox() for p in parts}
    keys = {p.key: p.shape for p in parts}
    count = tested = 0
    for a, b in combinations(parts, 2):
        count += 1
        x, y = bounds[a.key], bounds[b.key]
        for dim in "xyz":
            lo = max(getattr(p, dim + "min") for p in (x, y))
            hi = min(getattr(p, dim + "max") for p in (x, y))
            if hi - lo < 1e-6:
                break
        else:
            tested += 1
            vol = sum(abs(v.Volume()) for v in a.shape.intersect(b.shape).Solids())
            assert vol < 1e-8, (a.key, b.key, vol)
    return count, tested, keys


def inspect(parts):
    count, tested, keys = verify_step(parts, LAB / "metal-rail-cell.step")
    gaps = {
        key: keys[m].distance(keys[n])
        for key, m, n in [
            ("bore", "tube1", "insert1"),
            ("slit", "tube1", "tube-1"),
            ("shade", "lensHood", "cell"),
            ("clear", "fin01a", "fin02a"),
        ]
    }
    assert np.allclose(list(gaps.values()), [0.1, 1.0, 0.5, 5.72])
    return dict(pairs=count, tests=tested, gaps=gaps)


def convert(p):
    v, f = p.shape.tessellate(0.004, 0.048)
    t = trimesh.Trimesh([q.toTuple() for q in v], f, process=True)
    t.update_faces(t.nondegenerate_faces(height=1e-8))
    t.remove_unreferenced_vertices()
    assert t.is_volume and abs(t.volume / p.shape.Volume() - 1) < 0.003, p.key
    return t


def bead(g, z, n, m, k):
    a, b = shell(g, z, n, m, k)
    obj = trimesh.Trimesh(
        vertices=a[:, [1, 0, 2]] * [1.0, -1.0, 1.0], faces=b, process=False
    )
    assert (
        obj.is_volume
        and obj.euler_number == 2
        and abs(obj.volume / g.p.target - 1) < 0.004
    )
    return obj


COLORS = dict(
    wood=0x704839,
    base=0x344251,
    gold=0xE4AE69,
    end=0x1A3640,
    mark=0xFFE498,
    guard=0x273138,
    blade=0x484950,
    window=0xABDBFA,
    core=0x8198A6,
    tube=0xB8EEF9,
    black=0x202533,
    fin=0x3E4753,
    sky=0x3D90FF,
    amber=0xFF852A,
    jade=0x28FCC3,
    drop=0xE2ECFA,
)


def entry(name, group, t):
    return dict(name=name, group=group, v=t.vertices.tolist(), t=t.faces.tolist())


def export(model, items, mesh, name, group, palette=COLORS):
    items[name] = group
    mesh = mesh.copy()
    mesh.apply_transform(
        [[0.001, 0, 0, 0], [0, 0, 0.001, 0], [0, -0.001, 0, 0], [0, 0, 0, 1]]
    )
    rgb = [
        round(255 * ((((palette[group] >> s) % 256) / 255 + 0.055) / 1.055) ** 2.4)
        for s in [16, 8, 0]
    ]
    alpha = {"window": 36, "tube": 140}.get(group, 255)
    m = trimesh.visual.material.PBRMaterial(
        name=group,
        baseColorFactor=rgb + [alpha],
        roughnessFactor=0.08 if group == "drop" else 0.34,
        metallicFactor=1.0 if group in ("gold", "drop", "mark", "wire", "left", "right", "shield", "channelA", "channelB") else 0.15,
        alphaMode="BLEND" if alpha < 255 else "OPAQUE",
    )
    mesh.visual = trimesh.visual.TextureVisuals(material=m)
    model.add_geometry(mesh, node_name=name, geom_name=name)


def main(folder):
    parts = list(vessel()) + list(housing())
    LAB.mkdir(parents=True, exist_ok=True)
    stats = inspect(parts)
    print("hardware", len(parts), stats, flush=True)
    manifest = {}
    logs = []
    bodies = []
    scene = trimesh.Scene()
    for p in parts:
        t = convert(p)
        a, b = t.bounds
        logs.append(
            dict(
                name=p.key,
                group=p.group,
                xmin=a[0],
                xmax=b[0],
                ymin=a[1],
                ymax=b[1],
                zmin=a[2],
                zmax=b[2],
                volume=p.shape.Volume(),
                relative=t.volume / p.shape.Volume() - 1,
            )
        )
        bodies.append(entry(p.key, p.group, t))
        export(scene, manifest, t, p.key, p.group)
    table("parts", logs)
    g = Tracks(n=32, m=96)
    z = g.solve(cycles=9)
    export(scene, manifest, bead(g, z, 32, 128, 12), "bead", "drop")
    dest = LAB.parent / "optics/rail-cell.glb"
    dest.parent.mkdir(parents=True, exist_ok=True)
    scene.export(str(dest))
    read = trimesh.load_scene(dest)
    assert set(manifest) == set(read.geometry)
    for name, t in read.geometry.items():
        assert t.is_watertight and t.volume > 0, name
    save("pack", dict(**stats, parts=manifest, colors=COLORS))
    if folder:
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "rail-cell.json").write_text(json.dumps(bodies))

        def sculpt(name, g, z):
            t = bead(g, z, 72, 288, 22)
            np.savez(folder / ("rail-" + name + ".npz"), v=t.vertices, t=t.faces)

        sculpt("level", g, z)
        z, angle = slide(g, "af", 0.3)
        print("moving tilt", angle, flush=True)
        sculpt("moving", g, z)
        g = Tracks(water(28.0, 2.7, 108.0), n=32, m=96)
        sculpt("water", g, g.solve(cycles=9))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("work", type=Path, nargs="?")
    main(parser.parse_args().work)
