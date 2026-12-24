"""Horizontal two-mirror viewer and eccentric capsule concept. Coordinates in mm.

Housing envelopes for optical and rotating clearance checks. The fluid
has a different measured silhouette each frame and lives in the GLB only.
The primary and catch volumes still need independent qualification.
"""

from pathlib import Path
import json
import argparse
from math import sqrt, pi, sin, cos
import cadquery as cq
import trimesh

from sim.bowl_aperture import Mirrors, C, HEIGHT, R
from sim.bowl_report import APP, LAB, save, table
from sim.bowl_volume import mesh
from .rail_pack import Body, box, roundbox, verify_step, convert, entry, export

A = Mirrors()
Z = A.width / sqrt(3)
P = A.apex
W = P + HEIGHT
PAL = dict(
    gold=0xCB914F,
    frame=0x225955,
    barrel=0x164443,
    mirror=0xBDD2DF,
    black=0x192332,
    wood=0x815237,
    window=0xC6ECFF,
    face=0xE8E3D5,
    drop=0xF4FDFF,
    liner=0x495460,
    back=0x213343,
    edge=0x4C585C,
    tube=0xB0CCE8,
    band=0xE1B37A,
    warm=0xF8984A,
    cool=0x42D4EB,
    sky=0xF6F3EB,
)


def tube(r, y0, y1, z=Z, x=0.0, bore=0.0):
    q = cq.Solid.makeCylinder(r, y1 - y0, (x, y0, z), (0, 1, 0))
    return q.cut(tube(bore, y0 - 0.5, y1 + 0.5, z, x)) if bore else q


def mirror(angle):
    m = box(0, -A.gap - A.long / 2, Z / 2, A.width - 2 * A.trim, A.long, 0.75)
    # Top edge lies at the inradius. Rotate about the triangle centroid.
    return m.translate((0, 0, Z)).rotate((0, 0, Z), (0, 1, Z), angle)


def sleeve(y0, y1):
    # Separate clear pocket for each plate lies within the support ring.
    skin = tube(16.7, y0, y1)
    d = Z / 2 + 0.75
    verts = [
        (0, y0 - 0.1, Z - 2 * d),
        (2 * d * C, y0 - 0.1, Z + d),
        (-2 * d * C, y0 - 0.1, Z + d),
    ]
    void = cq.Solid.extrudeLinear(
        cq.Wire.makePolygon(verts, close=True), [], (0, y1 - y0 + 0.2, 0)
    )
    return skin.cut(void)


def optic():
    for label, rot in [("left", -120), ("right", 120), ("roof", 0)]:
        yield Body(label, "black" if rot == 0 else "mirror", mirror(rot))
    yield Body("outer", "barrel", tube(18.5, -166, -6, bore=16.7))
    for label, mid in [("eye", -162), ("end", -10)]:
        yield Body(label + "Ring", "gold", tube(22, mid - 4, mid + 4, bore=18.5))
        yield Body(label + "Seat", "black", sleeve(mid - 4, mid + 4))
    yield Body("rim", "black", tube(21, -169, -166, bore=16.55))
    for i, y in enumerate([-150, -147, -25, -22]):
        yield Body("band" + str(i), "band", tube(18.92, y - 0.44, y + 0.44, bore=18.5))


def support():
    # Two posts at the rear keep the illumination gap open.
    for j, x in enumerate((-19.5, 19.5)):
        yield Body("bar" + str(j), "gold", tube(1.8, -6, 3.4, Z, x))
        yield Body("stud" + str(j), "gold", tube(2.15, 6.4, 6.97, Z, x))
    panel = box(0, 4.9, -8, 45, 3, 38).cut(tube(7.42, 3.0, 7.0, P))
    yield Body("bridge", "frame", panel)
    for j, mid in enumerate([-162.0, -10.0]):
        seat = box(0, mid, -21, 29, 8, 22).cut(tube(22, mid - 5, mid + 5))
        yield Body("rest" + str(j), "frame", seat)
        for x in [-1, 1]:
            yield Body(
                "pad" + str(j) + str(x), "black", tube_z(6, -31, -29, 22 * x, mid)
            )
    yield Body("plinth", "wood", roundbox(0, -86, -29, 67, 181, 8, 6))
    yield Body("rail", "gold", roundbox(0, -86, -21, 7, 144, 1.2, 1.4))

    for j in range(-12, 13):
        step = abs(j) % 3
        z = P + 12.0
        size = 2.16 if step == 0 else 1.04
        mark = box(0, 6.439, z, 0.26 if step == 0 else 0.142, 0.078, size)
        yield Body(
            "scale" + str(j),
            "band" if j % 6 else "face",
            mark.rotate((0, 0, P), (0, 1, P), 5 * j),
        )


def tube_z(r, z0, z1, x, y):
    return cq.Solid.makeCylinder(r, z1 - z0, (x, y, z0))


def baffle():
    # End faces of a U-shaped external illumination mask. The supply
    # of radiance at these surfaces is an optical boundary condition.
    plate = box(0, -4.76, 2.54, 11.10, 0.84, 23.32).cut(
        box(0, -4.76, 1.0, 6.78, 1.5, 7.8)
    )
    yield Body("shade", "black", plate)
    for x, z, w, h, g in [
        (-4.17, 5.84, 1.22, 6.04, "warm"),
        (4.17, 5.84, 1.22, 6.04, "cool"),
        (0, 9.7, 6.65, 1.48, "sky"),
    ]:
        yield Body(g + "Guide", g, box(x, -4.25, z - h / 2, w, 0.18, h))
    yield Body("anchor", "black", box(0, -5.59, 23.1, 11.1, 0.82, 2.76))


def rotor():
    # A 4.2 mm radial capsule in a secondary 4.4 mm pocket with centering sleeve.
    yield Body("liner", "liner", tube(4.2, -1.4, 1.4, W, bore=R))
    for label, sign in [("near", -1), ("far", 1)]:
        yield Body(
            label + "Window", "window", tube(4.2, *sorted([1.4 * sign, 2.1 * sign]), W)
        )
        yield Body(
            label + "Stop",
            "edge",
            tube(4.2, *sorted([2.1 * sign, 2.6 * sign]), W, bore=3.91),
        )
    yield Body("gasket", "edge", tube(4.4, -2.6, 2.6, W, bore=4.2))
    yield Body("drum", "frame", tube(9.5, -2.6, 2.6, P).cut(tube(4.4, -3, 3, W)))
    yield Body("guard", "window", tube(9.5, -3.3, -2.6, P))
    yield Body("back", "back", tube(9.5, 2.6, 3.2, P))
    yield Body("axle", "edge", tube(7.30, 3.2, 6.6, P))
    yield Body("knob", "gold", tube(11.5, 6.6, 10.6, P))
    yield Body("knobFace", "frame", tube(10.0, 10.6, 11.1, P))
    yield Body("pointer", "face", tube(0.70, 11.1, 11.32, P + 8.2))
    for j in range(12):
        f = 2 * pi * j / 12
        yield Body(
            "index" + str(j),
            "band",
            tube(0.23, 11.1, 11.15, P + 9.48 * cos(f), 9.48 * sin(f)),
        )


def main(folder):
    parts = list(optic()) + list(support()) + list(baffle())
    pivots = list(rotor())
    fixed = [p.key for p in parts]
    moving = [p.key for p in pivots]
    parts += pivots
    count, tests, allparts = verify_step(parts, LAB / "metal-bowl-view.step")
    # The only fixed parts in the rotor's axial interval are the two bars
    # and bridge. Solids within each axial slab fit the coaxial swept envelope.
    gaps = dict(
        mask=min(
            allparts["guard"].distance(allparts[g + "Guide"])
            for g in ("warm", "cool", "sky")
        ),
        front=allparts["guard"].distance(allparts["left"]),
        journal=allparts["axle"].distance(allparts["bridge"]),
        shoulder=allparts["back"].distance(allparts["bridge"]),
        knob=allparts["knob"].distance(allparts["bridge"]),
        post=sqrt(19.5**2 + (Z - P) ** 2) - 1.8 - 9.5,
    )
    assert min(gaps.values()) > 0.119
    entries = []
    mapping = {}
    scene = trimesh.Scene()
    volumes = []

    def add(n, g, v):
        entries.append(entry(n, g, v))
        export(scene, mapping, v, n, g, PAL)

    for p in parts:
        v = convert(p)
        add(p.key, p.group, v)
        volumes.append(
            dict(
                name=p.key,
                material=p.group,
                moving=int(p.key in moving),
                volume_mm3=p.shape.Volume(),
                min_y_mm=v.bounds[0, 1],
                max_y_mm=v.bounds[1, 1],
            )
        )
    # Include a steady reference shape, in the lab orientation of the camera.
    source = json.loads((APP / "shapes.json").read_text())["forms"][99 - 27]
    v, f = mesh(source)
    drop = trimesh.Trimesh(v + [0.0, 0.0, W], f)
    assert drop.is_volume
    add("bead", "drop", drop)
    dest = LAB.parent / "optics" / "bowl-view.glb"
    scene.export(str(dest))
    scene2 = trimesh.load_scene(dest)
    assert set(scene2.geometry) == set(mapping)
    assert all(x.is_volume for x in scene2.geometry.values())
    stats = dict(
        center=Z,
        apex=P,
        shift=HEIGHT,
        width=A.width,
        length=A.long,
        gap=A.gap,
        trim=A.trim,
        primary=R,
        parts=mapping,
        colors=PAL,
        fixed=fixed,
        moving=moving,
        count=count,
        broad=tests,
        gaps=gaps,
    )
    save("pack", stats)
    table("parts", volumes)
    print("Geometry", len(parts), count, tests, gaps, dest.stat().st_size)
    if folder:
        folder.mkdir(exist_ok=True, parents=True)
        (folder / "bowl-view.json").write_text(json.dumps(entries))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dir", nargs="?", type=Path)
    main(parser.parse_args().dir)
