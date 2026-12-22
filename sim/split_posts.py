"""Perturbation of opposed-pad capacitance by dielectric supports.

For any pair of unit-boundary solutions u_i in the reference cell let
G_ij = eps0 integral_D (grad u_i dot grad u_j) dV, with the same symmetry
factor as the terminal capacitance matrix. Replacing air in D by dielectric
with relative permittivity k>=1 gives the quadratic form inequalities
(1-1/k) G <= C_new - C_old <= (k-1) G. The lower bound follows by completing
the square in the energy difference and the upper by keeping trial fields.
Neither controls changes of shape. G is itself a numerical quadrature.
"""

from __future__ import annotations
import argparse
from multiprocessing import get_context
from dataclasses import replace

import numpy as np
from scipy.fft import dstn
from numpy.polynomial.legendre import leggauss

from .split_bend import X, Y, shift, BUTTON, PATTERNS, plate
from .split import Twins, Modes, EPS0
from .split_path import PLATES, MAIN, FINAL, opening
from .feedback_report import csvfile


def bilinear(a, b, dx):
    """Edge-gradient energy, apportioned to adjacent nodes."""
    out = np.zeros((3, *a.shape))
    for j in [0, 1]:
        da = np.diff(a, axis=j) / dx
        db = np.diff(b, axis=j) / dx
        v = np.stack([da * da, db * db, da * db])
        p = [(0, 0)] * 3
        p[j + 1] = (0, 1)
        out += 0.5 * np.pad(v, p)
        p[j + 1] = (1, 0)
        out += 0.5 * np.pad(v, p)
    return out


def exterior(m, a, b, n=8):
    """Areal energy density integrated through the back air layer."""
    h = m.g.step

    def k2(size):
        return (2 * np.sin(np.arange(1, size) * np.pi / (2 * size)) / h) ** 2

    k = np.sqrt(k2(m.nx)[:, None] + k2(2 * m.ny)[None, :])
    top = m.g.cover
    u = m.transform(np.stack((a[-1], b[-1])))
    base = u / (-np.expm1(-2 * k * top))
    energy = np.zeros((3, m.nx + 1, 2 * m.ny + 1))
    x, w = leggauss(n)
    pts = np.unique(np.clip([0.0, 0.1, 0.4, 1.0, 3.0, 7.0, top], 0, top))
    for z0, z1 in zip(pts, pts[1:]):
        for z, wt in zip(z0 + 0.5 * (x + 1) * (z1 - z0), w * (z1 - z0) / 2):
            left = np.exp(-k * z)
            right = np.exp(-k * (2 * top - z))
            pair = base * (left - right)
            derivative = base * (left + right) * k
            va, vb, da, db = dstn(
                np.concatenate((pair, derivative)),
                type=1,
                norm="ortho",
                axes=(1, 2),
                overwrite_x=True,
            )
            energy += wt * bilinear(np.pad(va, 1), np.pad(vb, 1), h)
            energy[:, 1:-1, 1:-1] += wt * np.stack([da**2, db**2, da * db])
    exact = 2 * EPS0 * h * h * np.sum(u**2 * (k / np.tanh(k * top)), axis=(1, 2))
    energy *= 2 * EPS0 * h * h
    err = np.max(abs(energy[:2].sum((1, 2)) - exact))
    if err > 5e-6:
        raise ArithmeticError(f"exterior integral discrepancy {err}")
    return energy, err


def window(G, eps):
    if eps < 1 or np.linalg.eigvalsh(G).min() < -1.0e-9:
        raise ValueError("positive perturbation")
    lo, hi = (1 - 1 / eps) * G, (eps - 1) * G
    center = (lo[0, 1] + hi[0, 1]) / 2
    outer = 0.5 * np.sqrt(max(0.0, np.prod(np.diag(hi - lo))))
    return dict(dm0=lo[0, 0], dm1=hi[0, 0], dt0=-center - outer, dt1=-center + outer)


def places(m, key, r=0.35):
    # Disks centred on nodes, or on a fraction of the central grid square.
    h = m.g.step
    x = np.arange(m.nx + 1)[:, None] * h
    y = np.arange(-m.ny, m.ny + 1)[None, :] * h
    points = plate(m.c.thickness, key).points
    mask = np.zeros((len(x), y.size))
    for a, b in points:
        if a < X / 2 - 1e-6:
            continue
        d2 = (x - a + X / 2) ** 2 + (y - b + Y / 2 - shift) ** 2
        mask[d2 < r * r + 1.0e-9] = 1.0
    return mask


def compute(job):
    tag, y, step, n = job
    c = PLATES[tag]
    m = Modes(c, replace(MAIN, step=step))
    twin = Twins(m, y, opening(y))
    C, a, b, _ = twin.matrix()
    g, err = exterior(m, a, b, n)
    records = []
    for name in [*PATTERNS, "all"]:
        for pad in [0.0, step]:
            shape = (
                places(m, name, BUTTON + pad) if name != "all" else np.ones_like(g[0])
            )
            d, e, cross = (shape * g).sum((1, 2))
            for eps in [2.1, 6.7]:
                records.append(
                    dict(
                        tag=tag,
                        y=y,
                        h=step,
                        n=n,
                        support=name,
                        eps=eps,
                        buffer=pad,
                        err=err,
                        mm=C[0, 0],
                        tm=-C[0, 1],
                        gmm=d,
                        gpp=e,
                        gmp=cross,
                        **window(np.array([[d, cross], [cross, e]]), eps),
                    )
                )
    return records


def run(jobs):
    paths = [
        (tag, y, 0.1, 8)
        for tag in ["base", "large", "light", "tall"]
        for y in (0.0, FINAL)
    ]
    paths += [
        ("large", y, h, n)
        for h, n in [(0.1, 14), (0.08, 8), (0.05, 8)]
        for y in (0.0, FINAL)
    ]
    rows = []
    with get_context("spawn").Pool(jobs) as pool:
        for job, result in zip(paths, pool.imap(compute, paths)):
            print(job, len(result), flush=True)
            rows.extend(result)
    csvfile("split-posts", rows)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    run(p.parse_args().jobs)
