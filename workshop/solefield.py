"""Does the printed path reproduce the prescribed field from ideal rings?

Static, one ampere, with no conducting sample. The three paths are each
closed at the rear exit. A separate stress case puts the closure farther
away. The result is not a recalculation of liquid motion or of the core loss.
"""

from math import pi
from pathlib import Path
import subprocess
import sys
import numpy as np

from .poles import panels, normal_drive, response, field, direct, cloud, norm, Winding
from .swirl import MU0
from .sole import double, OFFSET
from . import save
from .swirlcheck import sheet
from .rockstudy import numbers


def binary(path):
    exe = path / "linefield"
    source = Path(__file__).with_name("linefield.cpp")
    subprocess.run(["c++", "-std=c++17", "-O3", str(source), "-o", str(exe)], check=True)
    return exe


def apply(exe, edges, points):
    raw = np.asarray(edges, dtype=np.float64).tobytes() + np.asarray(points, dtype=np.float64).tobytes()
    result = subprocess.check_output([str(exe), str(len(edges)), str(len(points))], input=raw)
    return np.frombuffer(result, dtype=np.float64).reshape(len(points), 3)


def lines(c, res, wire, far=0.0, offset=OFFSET):
    if wire:
        for k in range(3):
            row = double(k, res)
            row[:, 0] += OFFSET - offset
            row[:, 2] -= 9.0
            a, b = row[-1], row[0]
            if far > 0:
                row = np.vstack([row, a - [far, 0, 0], b - [far, 0, 0]])
            yield row * 0.001
    else:
        theta = np.arange(res) * 2 * pi / res
        for a, h in zip(*c.wind()):
            yield np.column_stack(
                [c.offset * 0.001 + a * np.cos(theta), a * np.sin(theta), np.full(res, h)]
            )


def segments(*args, **kwargs):
    rows = []
    for line in lines(*args, **kwargs):
        rows.append(np.stack([line, np.roll(line, -1, axis=0)], axis=1))
    return np.vstack(rows)


def panel_points(g, n):
    # Bilinear maps include the triangles at the two centres.
    t, w = np.polynomial.legendre.leggauss(n)
    p, v = np.meshgrid((1 + t) / 2, (1 + t) / 2)
    p, v = p.reshape(1, -1, 1), v.reshape(1, -1, 1)
    weights = np.outer(w, w).reshape(1, -1) * 0.25
    a, b, c, d = (u[:, None, :] for u in np.moveaxis(g.points, 1, 0))
    q = (a * (1 - p) + b * p) * (1 - v) + (d * (1 - p) + c * p) * v
    dx = (b - a) * (1 - v) + (c - d) * v
    dy = (d - a) * (1 - p) + (c - b) * p
    normal = weights[:, :, None] * np.cross(dx, dy) / g.area[:, None, None]
    np.testing.assert_allclose(normal.sum(1), g.N, atol=2.0e-12)
    return q.reshape(-1, 3), normal


def source(exe, g, edges, n):
    pts, normals = panel_points(g, n)
    H = apply(exe, edges, pts)
    return np.sum(H.reshape(normals.shape) * normals, axis=(1, 2))


def points(height):
    # Area-midpoint rule. Same 12 radial x 36 angular points for all cases.
    phi = (np.arange(36) + 0.5) * 2 * pi / 36
    r = 11.5 * np.sqrt((np.arange(12) + 0.5) / 12)
    x = np.outer(r, np.cos(phi)).ravel()
    y = np.outer(r, np.sin(phi)).ravel()
    return np.column_stack([x, y, np.full(len(x), height)]) * 0.001


def strength(H):
    return np.sqrt(np.mean(norm(H) ** 2))


def solve(exe, res=(16, 18, 4)):
    c = Winding()
    g = panels(c, *res)
    R = response(g, c.mu, False)
    normal = normal_drive(g, c, False).real
    heights = (0.0, 3.0, 6.0)
    pts = np.vstack([points(z) for z in heights])
    ideal = field(pts, c, False).real
    area = g.area[g.N[:, 2] > 0.99]

    def completed(base, d):
        charge = (R @ d).real[:-1]
        axial = area @ charge[g.N[:, 2] > 0.99] / area.sum() * 1.0e3 * MU0 * c.mu / (c.mu - 1)
        magnet = cloud(g, charge, 2)
        full = base.copy()
        for k in range(0, len(full), 36):
            chunk = slice(k, k + 36)
            full[chunk] += direct(pts[chunk], magnet, ring=False).real
        return full, axial

    exact, b0 = completed(ideal, normal)
    for name, wire, resolution, quad, far, offset in [
        ("rings", False, 96, 5, 0.0, 0.0),
        ("path", True, 64, 4, 0.0, OFFSET),
        ("fine", True, 144, 7, 0.0, OFFSET),
        ("dense", True, 192, 10, 0.0, OFFSET),
        ("long", True, 144, 7, 30.0, OFFSET),
        ("centred", True, 144, 7, 0.0, 0.0),
    ]:
        edges = segments(c, resolution, wire, far, offset)
        drive = source(exe, g, edges, quad)
        air = apply(exe, edges, pts)
        H, b = completed(air, drive)
        for j, h in enumerate(heights):
            sl = slice(j * 432, (j + 1) * 432)
            true = exact[sl]
            picked = H[sl]
            rms = strength(true)
            diff = norm(picked - true)
            avg = 1.0e3 * MU0
            yield [
                name,
                resolution,
                quad,
                h,
                b0,
                b,
                strength(air[sl] - ideal[sl]) / strength(ideal[sl]),
                avg * rms,
                avg * strength(picked),
                strength(picked - true) / rms,
                diff.max() / rms,
                np.mean(norm(picked) ** 2) / np.mean(norm(true) ** 2) - 1.0,
            ]


def main(folder):
    exe = binary(folder)
    rows = []
    for r in solve(exe):
        print(numbers(r), flush=True)
        rows.append(r)
    save("soleField", numbers(rows))
    sheet(
        "sole-field",
        "case segments_per_turn quadrature z_mm tip_ring_mT tip_path_mT air_relative_error rms_ring_mT rms_path_mT relative_vector_error peak_error_over_rms relative_energy_density_change",
        numbers(rows),
    )


if __name__ == "__main__":
    main(Path(sys.argv[1]))
