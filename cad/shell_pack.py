"""Reference solids and display meshes in millimetres. The STEP sphere
measures the undeformed clearance. The GLB uses the field solution."""

import json
from math import sin, cos, pi
import numpy as np
import cadquery as cq
import trimesh
from sim.shell_files import APP, LAB, table, save
from optics.shell_mesh import metal
from .rail_pack import Body, box, verify_step, export, convert

PAL = dict(window=0xBEDEEF, gold=0xE7A647, drop=0xE5F3FF)


def cap(a, t, psi, centre, tilt):
    def xy(r, u):
        return (r * sin(u), -r * cos(u))

    g = (
        cq.Workplane("XZ")
        .moveTo(0, -a)
        .threePointArc(xy(a, psi / 2), xy(a, psi))
        .lineTo(*xy(a + t, psi))
        .threePointArc(xy(a + t, psi / 2), (0, -a - t))
        .close()
        .revolve(360, (0, 0), (0, 1))
        .val()
    )
    return g.rotate((0, 0, 0), (0, 1, 0), -tilt * 180 / pi).translate(
        (0.0, 0.0, centre)
    )


def parts(s):
    a = s["a"]
    h = a + s["gap"]
    r = s["r"]
    t = s["wall"]
    b = h + s["ell"]
    flat = s["flat"]
    if flat:
        yield Body("slide", "window", box(0, 0, -t, 6.65, 6, t))
    else:
        yield Body("glass", "window", cap(b, t, 0.51 * pi, b, 0))
    for sign in [-1, 1]:
        d = sign * (r + s["space"] * 0.5)
        piece = (
            cq.Solid.makeCylinder(r, 0.006, (d, 0.0, -t - 0.006))
            if flat
            else cap(b + t, 0.006, r / (b + t), b, d / (b + t))
        )
        yield Body("left" if sign < 0 else "right", "gold", piece)
    yield Body(
        "gauge", "drop", cq.Solid.makeSphere(a, (0.0, 0.0, h), angleDegrees1=-90)
    )


def drop(s):
    v, f = metal(s, n=160, k=120)
    indices = np.array(
        [[row[0], row[j], row[j + 1]] for row in f for j in range(1, len(row) - 1)]
    )
    m = trimesh.Trimesh(v, indices, process=False)
    assert m.is_volume and abs(m.volume / (4 * pi * s["a"] ** 3 / 3) - 1) < 0.00055
    assert abs(v[:, 2].min() - s["gap"] + s["depth"] / 1000) < 1e-8
    return m


def main():
    cells = json.loads((APP / "shapes.json").read_text())
    results = []
    directory = LAB.parent / "optics"
    directory.mkdir(exist_ok=True, parents=True)
    for slug, key in [
        ("point", "point406"),
        ("wide", "wide100"),
        ("sheet", "sheet100"),
        ("early", "early100"),
    ]:
        s = cells[key]
        bodies = list(parts(s))
        a, b, obj = verify_step(bodies, LAB / ("metal-shell-" + slug + ".step"))
        gap = obj["gauge"].distance(obj[bodies[0].key])
        separation = obj["left"].distance(obj["right"])
        assert abs(gap - s["gap"]) < 1.0e-6
        radius = s["a"] + s["gap"] + s["ell"] + s["wall"]
        edge = s["space"] if s["flat"] else 2 * radius * sin(s["space"] / (2 * radius))
        assert abs(separation - edge) < 1.0e-7
        scene = trimesh.Scene()
        mapping = {}
        for p in bodies[:-1]:
            export(scene, mapping, convert(p), p.key, p.group, PAL)
        liquid = drop(s)
        export(scene, mapping, liquid, "metal", "drop", PAL)
        dest = directory / ("shell-" + slug + ".glb")
        scene.export(str(dest))
        saved = trimesh.load_scene(dest)
        assert set(saved.geometry) == set(mapping) and all(
            m.is_volume for m in saved.geometry.values()
        )
        results.append(
            dict(
                name=slug,
                state=key,
                solids=len(bodies),
                pairs=a,
                tested=b,
                gap=gap,
                space=separation,
                area=obj["left"].Volume() / 0.006,
                glass=obj[bodies[0].key].Volume(),
                ul=liquid.volume,
                centreError=np.linalg.norm(
                    liquid.center_mass - [0, 0, s["gap"] + s["a"]]
                ),
                bytes=dest.stat().st_size,
            )
        )
        print(results[-1], flush=True)
    table("geometry", results)
    save("solids", results)


if __name__ == "__main__":
    main()
