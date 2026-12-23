"""Construct a compact trial field. Its validity and value are independently
checked with integer arithmetic in core_certificate, without TetGen or AMG.
Lengths of the public test prisms are in micrometres.
"""

import argparse
import json
import gzip
from pathlib import Path
from .core_certificate import verify, read
from .core_report import LAB, save
import numpy as np
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix, kron, diags


def grid(n=96):
    c, s = np.cos(2 * np.pi * np.arange(n) / n), np.sin(2 * np.pi * np.arange(n) / n)

    def ring(r):
        return np.column_stack([1500 + r * c, r * s]).round().astype(int)

    points = np.vstack(
        [
            ring(r)
            for r in [
                380,
                401,
                450,
                499,
                555,
                645,
                750,
                870,
                997,
                1003,
                1060,
                1140,
                1300,
            ]
        ]
    )
    y = np.unique(
        np.r_[np.arange(0, 3050, 150), 3200, 3420, 3700, 4100, 4600, 5300, 6200, 7400]
    )
    z = np.unique(
        np.r_[
            -3000,
            -2660,
            -2330,
            -2000,
            -1750,
            -1600,
            np.arange(-1500, 3001, 150),
            3300,
            3600,
            3800,
            4000,
            4200,
            4500,
            4900,
            5400,
            6100,
            6900,
            8200,
            9600,
            -50,
        ]
    )
    more = np.stack(np.meshgrid(y, z), axis=-1).reshape(-1, 2)
    more = more[np.linalg.norm(more - [1500, 0], axis=1) > 1390]
    p = np.unique(np.vstack([points, more, [[1500, 0]]]), axis=0)
    f = Delaunay(p).simplices
    x = np.array(
        [
            0,
            600,
            1000,
            1300,
            1600,
            1800,
            2000,
            2200,
            2350,
            2570,
            2800,
            3300,
            4000,
            5000,
            6000,
        ]
    )
    return x, p, f


def cross(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def each(x, p, f):
    a = p[f] - [1500, 0]
    b = np.roll(a, -1, axis=1)
    d = b - a
    edge = np.sum(d * d, axis=2)
    dot = -np.sum(a * d, axis=2)
    e = cross(a, b)
    r2 = np.sum(a * a, axis=2)

    def under(r):
        return (
            (np.min(r2, 1) <= r**2)
            | np.all(e >= 0, 1)
            | np.any((dot >= 0) & (dot <= edge) & (e * e <= edge * r * r), axis=1)
        )

    high = np.max(r2, 1)
    glass = under(1001) & (high >= 500**2)
    wall = under(1000) & (high >= 1000**2)
    y, z = p[f].transpose(2, 0, 1)
    ok = (z.max(1) > -50) & (z.min(1) < 4100) & (y.min(1) < 2100) & (high >= 1000**2)
    keep = (x[:-1, None] < 2350) & ok[None, :]
    one = np.zeros((len(x), len(p)), bool)
    u, v = np.where(keep)
    one[u[:, None], f[v]] = True
    one[u[:, None] + 1, f[v]] = True
    zero = np.zeros_like(one)
    zero[:, np.unique(f[under(400)])] = True
    zero[:, (p[:, 0] == 7400) | (p[:, 1] == -3000) | (p[:, 1] == 9600)] = True
    zero[-1] = True
    return glass, np.unique(f[wall]), one, zero


def block(v):
    h = np.diff(v) / 1000
    return diags([np.r_[h, 0] * 2 + np.r_[0, h] * 2, h, h], [0, -1, 1]) / 6, diags(
        [np.r_[1 / h, 0] + np.r_[0, 1 / h], -1 / h, -1 / h], [0, -1, 1]
    )


def construct(n=96, er=9.0):
    import pyamg

    x, p, f = grid(n)
    glass, _, one, zero = each(x, p, f)
    t = p[f]
    det = cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    if min(det) <= 0:
        raise ArithmeticError("orientation")
    r, s = np.broadcast_arrays(f[:, :, None], f[:, None, :])

    def form(vals):
        return coo_matrix(
            (vals.ravel(), (r.ravel(), s.ravel())), shape=(len(p), len(p))
        ).tocsr()

    e = (glass * (er - 1.01) + 1.01) * det / 2
    m = form(e[:, None, None] * ((np.eye(3) + np.ones((3, 3))) / 12.0e6))
    dy = (np.roll(t, -1, axis=1) - np.roll(t, 1, axis=1)) / det[:, None, None]
    k = form(e[:, None, None] * (dy @ dy.transpose(0, 2, 1)))
    M, D = block(x)
    P = kron(M, k, format="csr") + kron(D, m, format="csr")
    good = ~(one | zero).ravel()
    a = P[good][:, good]
    b = (-P @ one.ravel().astype(float))[good]
    sol = pyamg.ruge_stuben_solver(a)
    v = one.astype(float).ravel()
    v[good] = sol.solve(b, tol=1.0e-8, maxiter=90, accel="cg")
    v = np.round(np.clip(v, 0, 1) * 10000).astype(int)
    cap = 4 * 0.008855 * (v / 1.0e4) @ (P @ (v / 1.0e4))
    return dict(
        x=x.tolist(),
        vertices=p.tolist(),
        faces=f.tolist(),
        values=v.reshape(one.shape).tolist(),
    ), float(cap)


def main(output):
    trial, goal = construct()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(
        gzip.compress(json.dumps(trial, separators=(",", ":")).encode(), mtime=0)
    )
    result = verify(read(output))
    if not goal <= result["cap"] < goal + 1.0e-5:
        raise ArithmeticError("prism integral")
    print(result)
    save("certificate", result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output", type=Path, default=LAB / "metal-core-witness.json.gz"
    )
    main(parser.parse_args().output)
