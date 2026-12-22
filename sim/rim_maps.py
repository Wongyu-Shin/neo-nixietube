"""Tabulate the actual gas solution, graded towards both contact lines."""

from dataclasses import replace
from pathlib import Path

import numpy as np

from .feedback_report import csvfile
from .pulse_report import write
from .rim import refined
from .rim_energy import TRAVEL, coupon, load, solve

OPTICS = Path("web/public/optics")
NX, NY = 204, 245
DX = 0.00005


def grids(h, width=NX, height=NY):
    # Gas-side distance from the curved liquid boundary and vertical location.
    x = DX * np.expm1(np.linspace(0, np.log1p(4 / DX), width))
    v = np.linspace(-1, 1, height)
    z = 0.5 * h * (1 + np.sign(v) * (1 - (1 - abs(v)) ** 3))
    return x, z


def sample(d, v):
    import matplotlib.tri as tri

    m = d.mesh
    H = m.cell.height
    x, z = grids(H)
    line = m.points[m.gas[:, 0]]
    wall = np.interp(z, line[:, 1], line[:, 0])
    # Interpolate only *gas* triangles. Never bridge a concave interface.
    mesh = tri.Triangulation(
        m.points[:, 0], m.points[:, 1], d.triangles[d.permittivity == 1]
    )
    locate = mesh.get_trifinder()
    X, Y = np.meshgrid(x, z)
    R = X + wall[:, None]
    R[:, 0] += 1.0e-10
    Y[0] += 1.0e-12
    Y[-1] -= 1.0e-12
    ids = locate(R, Y)
    if np.any(ids < 0):
        raise ArithmeticError(("outside gas", np.argwhere(ids < 0)[:3]))
    corners = mesh.triangles[ids]
    uv = m.points[corners]
    a = uv[:, :, 0, :]
    b = uv[:, :, 1, :] - a
    c = uv[:, :, 2, :] - a
    rel = np.stack([R, Y], axis=-1) - a

    def cross(v, w):
        return v[:, :, 0] * w[:, :, 1] - v[:, :, 1] * w[:, :, 0]

    y = cross(rel, c) / cross(b, c)
    t = cross(b, rel) / cross(b, c)
    g = np.einsum("ijk,ijkl->lij", np.stack([1 - y - t, y, t], axis=-1), v[corners])
    g[:, :, 0] = 0.0
    return g, wall, line


def report():
    output = []
    checks = []
    for H in [2.25, 2.7, 3.2]:
        d = refined(replace(coupon("thin"), height=H), 9, 0.021, False, both=True)
        f = load(d)
        v, _ = solve(d.mesh, f, 5.0)
        data, wall, line = sample(d, 6 * v)
        peak = np.max(abs(data), axis=(1, 2))
        q = np.rint(data / peak[:, None, None] * 32767).astype("<i2")
        name = "rim-map-" + str(round(H * 100)) + ".bin"
        (OPTICS / name).write_bytes(q.tobytes())
        output.append(dict(gap=H, peak=peak, boundary=line, name=name))
        stored = q.astype(float) * peak[:, None, None] / 32767
        p = d.mesh.points
        gas = (p[:, 1] >= 0) & (p[:, 1] <= H)
        for i, dist in enumerate(TRAVEL):
            for k in (0, 1, -1):
                calc = 6 * (v[gas, i] + k * v[gas, i + len(TRAVEL)])
                approx = stored[i] + k * stored[i + len(TRAVEL)]
                checks.append(
                    dict(
                        h=H,
                        upper=k,
                        travel=dist,
                        span=np.ptp(calc),
                        sampled=np.ptp(approx),
                        low=calc.min(),
                        high=calc.max(),
                        rel=1 - np.ptp(approx) / np.ptp(calc),
                    )
                )
        print(name, int(q.size), max(abs(r["rel"]) for r in checks), flush=True)
    write("rim-maps", dict(rows=output, nx=NX, ny=NY, step=DX, reach=4.0))
    csvfile("rim-maps", checks)


if __name__ == "__main__":
    report()
