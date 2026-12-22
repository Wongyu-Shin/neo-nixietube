"""Optical axes and keep-out volumes for the folded contact imager (mm).
A layout for lab review. No seal, source internals, lens prescription or
pressure vessel. Optical faces and barrel axes match sim/porro.py.
"""

from itertools import combinations
from pathlib import Path
import math
import csv
import json
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/public/lab"
HALF = 50 / math.sqrt(2)
THETA = math.radians(72.0)
EXT = math.asin(1.515 * math.sin(THETA - math.pi / 4))
SLOPE = math.pi / 4 - EXT
D = np.array([math.cos(SLOPE), -math.sin(SLOPE)])
T = np.array([-D[1], D[0]])
G = np.array([math.sin(THETA), -math.cos(THETA)])
EXIT = G * HALF / (G[0] - G[1])
OFFSET = 14.5
AIR = 102.0
ENTER = EXIT + D * AIR
CENTRE = ENTER - OFFSET * T
FLIP = np.array([-1.0, 1.0])
SOURCES = FLIP * (EXIT + D * 85.0)
RETURN = ENTER - 2 * OFFSET * T
SENSOR = RETURN - D * 52.0
PRIMARY = np.array([[-HALF, 0], [0, -HALF], [HALF, 0]])
FOLD = np.array([CENTRE - HALF * T, CENTRE + HALF * D, CENTRE + HALF * T])
OBJECTS = {
    "lamp": (SOURCES, -FLIP * D, 25.0, 11.0),
    "polarizer": (FLIP * (EXIT + D * 40), -FLIP * D, 4.0, 12.0),
    "analyzer": (RETURN - D * 22, D, 4.0, 12.0),
    "camera": (SENSOR, D, 28.0, 11.5),
}


def axis(x=0.0):
    # Parallel input rays selected to visit a particular x coordinate.
    pick = np.array([float(x), 0.0])
    entry = pick + G * FLIP * ((HALF + x) / (G[0] - G[1]))
    exit = pick + G * ((HALF - x) / (G[0] - G[1]))
    fold = exit + D * ((CENTRE - exit) @ D)
    height = (fold - CENTRE) @ T
    top = fold + D * (HALF - height)
    bottom = top - 2 * height * T
    back = fold - 2 * height * T
    sensor = back - D * ((back - SENSOR) @ D)
    lamp = entry + D * FLIP * ((SOURCES - entry) @ (D * FLIP))
    return np.asarray([lamp, entry, pick, exit, fold, top, bottom, back, sensor])


def field(path, depth=0):
    ray = np.diff(path, axis=0)
    ray /= np.linalg.norm(ray, axis=1)[:, None]
    # Verify tangential Snell components and specular reflection independently.
    etas = [1, 1.515, 1.515, 1, 1.49, 1.49, 1.49, 1]
    tangents = np.array([[1, -1], [1, 0], [1, 1], T, D - T, D + T, T])
    tangents /= np.linalg.norm(tangents, axis=1)[:, None]
    mismatch = np.abs(
        np.einsum("ij,ij->i", np.diff(ray * np.array(etas)[:, None], axis=0), tangents)
    )
    assert max(mismatch) < 1e-12
    p = path
    width = np.linalg.norm(p[-1] - SENSOR)
    limits = []
    for name, (c, n, _, r) in OBJECTS.items():
        i = 0 if name in ("lamp", "polarizer") else -1
        center = p[i] + n * ((c - p[i]) @ n)
        limits.append(r - math.hypot(np.linalg.norm(center - c), depth))
    upper, lower = [(p[i] - CENTRE) @ T for i in (4, 7)]
    assert upper > 0 > lower and abs(upper + lower) < 1.0e-9 and upper < HALF
    assert np.linalg.norm(ray[-1] + D) < 1e-10
    return dict(
        x=p[2, 0],
        y=depth,
        displacement=width,
        fold=upper,
        setback=HALF - upper,
        clearance=min(limits),
        snell=max(mismatch),
    )


def check():
    rows = [
        field(axis(x), y)
        for x in np.linspace(-3.0, 3.0, 61)
        for y in np.linspace(-6.0, 6.0, 13)
    ]
    assert min(r["clearance"] for r in rows) > 4
    names = [
        "LED envelope",
        "Glass entry",
        "Sample",
        "Glass exit",
        "Return block",
        "Reflection 1",
        "Reflection 2",
        "Exit to analyser",
        "Receiver",
    ]
    p = axis()
    with (OUT / "metal-beam.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["name", "x_mm", "z_mm"])
        writer.writerows([[n, *pt] for n, pt in zip(names, p)])
    data = dict(
        glass=PRIMARY.tolist(),
        fold=FOLD.tolist(),
        axis=p.tolist(),
        bounds=[axis(x).tolist() for x in (-3.0, 3.0)],
        mounts={
            k: [c.tolist(), n.tolist(), h, r] for k, (c, n, h, r) in OBJECTS.items()
        },
        span=len(rows),
        ext=math.degrees(EXT),
        tilt=math.degrees(SLOPE),
        clearance=min(r["clearance"] for r in rows),
        edge=min(r["setback"] for r in rows),
        maxshift=max(r["displacement"] for r in rows),
        error=max(r["snell"] for r in rows),
    )
    return data


def steps():
    import cadquery as cq

    def xyz(c):
        return (float(c[0]), 0.0, float(c[1]))

    def prism(corners):
        return (
            cq.Workplane("XZ", origin=(0, 25, 0))
            .polyline(corners.tolist())
            .close()
            .extrude(50)
            .val()
        )

    stage = cq.Workplane("XY").rect(58, 48).rect(42, 34).extrude(8).val()
    cover = cq.Solid.makeBox(58, 48, 2, cq.Vector(-29, -24, 8))
    shapes = [prism(PRIMARY), prism(FOLD), stage, cover]
    for c, n, h, r in OBJECTS.values():
        shapes.append(cq.Solid.makeCylinder(r, h, xyz(c - h * n), xyz(n)))
    file = OUT / "metal-porro.step"
    cq.exporters.export(cq.Compound.makeCompound(shapes), str(file))
    cells = cq.importers.importStep(str(file)).val().Solids()
    assert len(cells) == len(shapes)
    assert all(v.isValid() for v in cells)
    gaps = []
    for i, j in combinations(range(len(cells)), 2):
        a, b = cells[i], cells[j]
        dist = a.distance(b)
        assert a.intersect(b).Volume() < 1.0e-6
        if dist < 1e-6:
            assert (i, j) in [(0, 2), (2, 3)]
        else:
            gaps.append(dist)
    return min(gaps)


if __name__ == "__main__":
    d = check()
    d["closest"] = steps()
    file = ROOT / "web/app/gallium/beam.json"
    file.write_text(json.dumps(d, separators=(",", ":")) + "\n")
    print(d["span"], d["edge"], d["clearance"], d["maxshift"], d["closest"])
