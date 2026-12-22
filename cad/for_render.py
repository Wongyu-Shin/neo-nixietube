"""Triangulate the released CAD and reconstruct optical interfaces from VOF.
Run after cad/folio.py, cad/cassettes.py and sim/cascade.py.
"""

from pathlib import Path
import sys
import json
import csv
import cadquery as cq
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
from contourpy import contour_generator
from shapely import Polygon, Point
from shapely.ops import orient
from shapely import constrained_delaunay_triangles
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/public/lab"


def mesh(part):
    vs, fs = part.tessellate(0.005)
    coords = np.round([tuple(i) for i in vs], 6)
    verts, indices = np.unique(coords, axis=0, return_inverse=True)
    faces = indices.flatten()[np.array(fs)]
    return [verts.tolist(), faces.tolist()]


def export(folder):
    for name in ("p10", "p10-jig", "p10-carrier", "metal-cell", "prism"):
        parts = cq.importers.importStep(str(OUT / (name + ".step"))).val().Solids()
        info = [mesh(part) for part in parts]
        (folder / (name + ".json")).write_text(
            json.dumps(info, separators=(",", ":")) + "\n"
        )
        print(name, len(info), sum(len(i[0]) for i in info))


def interface(frame, dx, gap):
    # Interpolate cell fractions before the 0.5 isocontour. The face-normal
    # contact angle is unresolved, so use a vertical extruded interface.
    wet = np.clip(0.5 - frame, 0.0, 1.0)
    f = zoom(gaussian_filter(np.pad(wet, 6), 0.36 / dx), 4, order=3)
    step = dx * (wet.shape[1] + 11) / (f.shape[1] - 1)
    x = (np.arange(f.shape[1]) - (f.shape[1] - 1) / 2) * step
    y = np.linspace(-21 - 5.5 * dx, 21 + 5.5 * dx, len(f))
    iso = contour_generator(x=x, y=y, z=f, fill_type="OuterOffset")
    mask = Polygon(
        [(-6, 21), (6, 21), (20, 7), (20, -7), (6, -21), (-6, -21), (-20, -7), (-20, 7)]
    ).difference(Point(0, 0).buffer(4, quad_segs=24))
    target = wet.sum() * dx**2
    # Preserve the integrated volume when suppressing grid-scale ripples.
    lo, hi = 0.15, 0.85
    for _ in range(14):
        level = (lo + hi) / 2
        bodies = []
        paths = iso.filled(level, 2.0)
        for group, start in zip(*paths):
            rings = [group[a:b] for a, b in zip(start, start[1:])]
            area = Polygon(rings[0], rings[1:]).buffer(0).intersection(mask)
            for piece in getattr(area, "geoms", [area]):
                if piece.area >= 0.05 and piece.geom_type == "Polygon":
                    bodies.append(orient(piece.simplify(0.016)))
        actual = sum(g.area for g in bodies)
        if actual > target:
            lo = level
        else:
            hi = level
    assert abs(actual / target - 1) < 0.002
    return bodies


def contours(folder, flow):
    table = json.loads((flow / "measure.json").read_text())
    data = np.load(flow / "field.npz")
    dx, gap, fps = map(float, [data["dx"], data["gap"], data["fps"]])
    times = []
    for i, frame in enumerate(data["frames"]):
        bodies = interface(frame, dx, gap)
        allrings = [
            np.array(r.coords)[:-1].round(5).tolist()
            for g in bodies
            for r in [g.exterior, *g.interiors]
        ]
        triangles = [
            np.array(tri.exterior.coords)[:-1].round(5).tolist()
            for g in bodies
            for tri in constrained_delaunay_triangles(g).geoms
        ]
        detail = dict(rings=allrings, tris=triangles)
        (folder / f"interface-{i:03d}.json").write_text(
            json.dumps(detail, separators=(",", ":"))
        )
        # Physical wall coordinates cover 50 sqrt(2) by 50 mm. This texture
        # changes IOR at a dielectric interface only. It is never a colour map.
        from PIL import ImageDraw

        image = Image.new("L", (1414, 1000))
        draw = ImageDraw.Draw(image)
        for p in bodies:
            for ring, code in [(p.exterior, 255), *((hole, 0) for hole in p.interiors)]:
                draw.polygon(
                    [(707 + 20 * u, 500 + 20 * v) for u, v in ring.coords], fill=code
                )
        image.save(folder / f"wet-{i:03d}.png")
        r = table["frames"][i]
        times.append(
            [
                i,
                r["time"],
                r["center"],
                r["left"],
                r["volume"],
                round(sum(p.area for p in bodies) * gap, 4),
                sum(a > 16 for a in r["areas"]),
            ]
        )
    with (OUT / "prism-flow.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "frame",
                "time_s",
                "centroid_down_mm",
                "left_fraction",
                "volume_uL",
                "visual_volume_uL",
                "large_regions",
            ]
        )
        w.writerows(times)
    print("Visual volume range", min(r[5] for r in times), max(r[5] for r in times))
    sub = ROOT / "web/app/prism"
    sub.mkdir(parents=True, exist_ok=True)
    (sub / "flow.json").write_text(
        json.dumps(
            dict(
                steps=table["steps"],
                residual=table["maxResidual"],
                drift=table["drift"],
                settings=table["settings"],
                fps=fps,
                frames=times,
            ),
            separators=(",", ":"),
        )
        + "\n"
    )


if __name__ == "__main__":
    directory = Path(sys.argv[1])
    directory.mkdir(parents=True, exist_ok=True)
    export(directory)
    if len(sys.argv) > 2:
        contours(directory, Path(sys.argv[2]))
