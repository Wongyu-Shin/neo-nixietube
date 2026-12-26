"""Charge left at the open wall. Reconstruct the unrounded heights."""

from pathlib import Path
import numpy as np
import sys
from .basepulse import MAIN, GRIDS, jobs, source, setup, drive
from .singleq import Vessel
from .quadrant import Pickup, Surface, check_linear
from .swirlcheck import sheet
from .rockstudy import numbers
from . import save


def walls(path, k=1):
    with np.load(path / "pulses" / "main.npz") as s:
        angle = np.pi * (np.arange(48) + 0.5) / 24
        h = np.cos(np.outer(angle, np.arange(24))) @ s["a"]
        np.testing.assert_allclose(h[:, :24, -1], s["height"] + s["line"], atol=1.0e-9)
        # Linear angular interpolation of the contact law for convergence.
        x = np.arange(48 * k) / k
        i = x.astype(int)
        t = (x - i)[None, :, None]
        v = (1 - t) * h[:, i] + t * h[:, (i + 1) % 48]
        return Surface(48 * k, (s["x"], v), dt=1 / (48 * MAIN.speed))


def scan(s, scale, j, outer=False):
    g = Vessel(s, j, scale, outer=outer)
    err = check_linear(g)
    assert abs(err[0]) < 1e-8 and max(abs(err[1:])) < 0.002
    p = Pickup(g, 0.0)
    mask = (g.X <= g.radius) & (g.Z >= g.base) & (g.Z <= g.top)
    for tau in (0.0, 0.01, 0.001):
        q = g.deposit(tau or np.inf)
        if tau == 0:
            high = s.wall[j : j + s.period + 1].max(0)
            expected = (high - s.wall[j + s.period]).sum() * g.radius * s.step
            np.testing.assert_allclose(q.sum(), expected, atol=1.0e-10)
        if q.sum() > 1.0e-9:
            v, F = p.solve(q)
            hi = max(0.0, F[:, mask].max())
            lo = min(0.0, F[:, mask].min())
            E = v["energy"]
            residual = max(v["err"], v["work"])
        else:
            hi = lo = E = residual = 0.0
        yield numbers(
            dict(
                frame=j,
                tau=tau,
                arcs=s.n,
                scale=scale,
                shell=outer,
                pC=q.sum(),
                high=hi,
                low=lo,
                span=hi - lo,
                pJ=E,
                error=residual,
            )
        )


def timing(path, preview):
    grade, c, trials = next(jobs("tracks"))
    mesh, opts = GRIDS[grade]
    q = setup(path, "glass", mesh, c, **opts)
    t = trials["main"]
    C, _ = source(q, t)
    p = q.mesh[-1]
    _, out, _ = drive(q, C, t.speed, "none", cycles=t.cycles, per=p, loss=t.loss, window=t.factor)
    h = q.heights(out[0][-2 * p :]) + q.top * 1000
    s = Surface(48, (q.x * 1000, np.concatenate((h, h[:, ::-1]), axis=1)), dt=1 / (p * t.speed))
    np.testing.assert_allclose(s.h[:: p // 48], preview.h, atol=1.0e-10, rtol=1.0e-11)
    rows = []
    for j in range(p):
        rows.extend(scan(s, 0.9, j))
        if j % 36 == 35:
            print("dense", j, flush=True)
    sheet(
        "cup-timing",
        "frame tau_zero_hold_s angles grid outer_test pC high_V low_V span_V pJ error",
        (r.values() for r in rows),
    )
    save("cupTiming", rows)
    for tau in [0, 0.01, 0.001]:
        best = max((r for r in rows if r["tau"] == tau), key=lambda v: v["span"])
        print(tau, best["frame"], best["span"] * 30, best["pJ"] * 900, flush=True)


def publish(path):
    s = walls(path)
    rows = []
    for j in range(48):
        rows.extend(scan(s, 0.9, j))
        if j % 12 == 11:
            print("fields", j, flush=True)
    base = rows.copy()
    frames = set(
        max((r for r in base if r["tau"] == tau), key=lambda r: r["span"])["frame"]
        for tau in [0, 0.01, 0.001]
    )
    for j in sorted(frames):
        rows.extend(scan(s, 1.35, j))
        rows.extend(scan(walls(path, 2), 1.1, j))
        rows.extend(scan(s, 0.9, j, True))
    sheet(
        "cup-charge",
        "frame tau_zero_hold_s angles grid outer_test pC high_V low_V span_V pJ error",
        (r.values() for r in rows),
    )
    save("cupCharge", rows)
    timing(path, s)
    for tau in [0.0, 0.01, 0.001]:
        best = max((r for r in base if r["tau"] == tau), key=lambda r: r["span"])
        print(tau, best["frame"], best["span"] * 30, best["pJ"] * 900)


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
