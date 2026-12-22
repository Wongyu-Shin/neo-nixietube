"""Can contact with a metallic streak matter even after charge transfer?

The shape is held still. Only the resistance connecting a zero-thickness
conducting strip to the floating drop is varied at fixed geometry. First
solve two charge-constrained metal surfaces, then eliminate their common
mode. Gas events are independent tests of selected instants, not an RC
circuit that can keep supplying a discharge.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.linalg import cho_factor, cho_solve
from scipy.ndimage import binary_fill_holes

from .contact3d import solve_volume
from .distribution import go
from .feedback_report import bootstrap, csvfile
from .gallium import EPS0, drop
from .patch import Board, lattice_energy, mask
from .pulse_report import write


@dataclass(frozen=True)
class Shape:
    key: str
    width: float = 0.0
    inside: bool = False
    h: float = 0.2
    conductive: bool = True
    large: bool = False


def group():
    yield Shape("clear", conductive=False)
    for width in (0.4, 0.8, 1.6, 2.0):
        n = round(width * 10)
        yield Shape(f"gap{n}", width)
        yield Shape(f"bare{n}", width, True, conductive=False)
        yield Shape(f"track{n}", width, True)
    for h, k in ((0.125, "fine"), (0.1, "fine2")):
        yield Shape(k + "0", h=h, conductive=False)
        for inside in (False, True):
            yield Shape(k + ("-track" if inside else "-gap"), 2.0, inside, h)
    yield Shape("large0", large=True, conductive=False)
    yield Shape("large-gap", 2.0, large=True)
    yield Shape("large-track", 2.0, True, large=True)


def nodes(m, layer):
    a, b = np.where(layer)
    return np.c_[a, b, a * 0 + m.wall]


class Strip:
    def __init__(self, c):
        self.case = c
        self.board = board = Board(
            step=c.h,
            **(dict(half=24.0, side=16.0, above=12.0, below=8.0) if c.large else {}),
        )
        self.m = m = board.domain()
        self.x = 2.0
        shape = drop(0.5, "soda")
        patch = mask(m, board, self.x, shape)
        xx, yy = m.x[:, None], m.y[None, :]
        # Leave a ~0.42 mm clearance between strip and analytical
        # footprint at the centre. A lumped link spans the gap.
        start = -6.6 if c.inside else -2.6
        mark = (xx > start) & (xx < -1.0) & (yy < 0) & (yy > -0.5 * c.width)
        self.free = patch & ~mark
        self.area = 2 * self.free.sum() * m.step**2
        self.size = round(2 * mark.sum() * m.step**2, 8)
        assert abs(self.area - (16.0 - (4 * c.width if c.inside else 0.0))) < 1.0e-7
        assert abs(self.size - (-1.0 - start) * c.width) <= 0.051 * c.width + 1.0e-7
        self.wall = nodes(m, self.free)
        layers = m.body(shape["points"], self.x)
        self.body = np.vstack(layers)
        if c.conductive:
            layers.append(nodes(m, mark))
        self.boundary = np.vstack(layers)
        self.nt = K = 1 + int(c.conductive)
        b = np.zeros((len(self.boundary), K))
        b[: len(self.body), 0] = 1.0
        b[len(self.body) :, K - 1] = 1.0
        G = np.block([[m.block(a, t) for t in layers] for a in layers])
        source = np.vstack([m.block(a, self.wall) for a in layers])
        # Scale to a *total* free-glass charge -1 pC, both halves together.
        self.q = -np.full(len(self.wall), 0.5 / (EPS0 * len(self.wall)))
        sol = cho_solve(cho_factor(G), np.c_[b, -source @ self.q])
        self.C = 2.0 * EPS0 * b.T @ sol[:, :K]
        self.A = np.linalg.inv(self.C)
        self.b = b
        self.sol = sol
        assert np.allclose(self.C, self.C.T) and np.linalg.eigvalsh(self.C)[0] > 0
        target = np.eye(K)[0] - 2 * EPS0 * b.T @ sol[:, K]
        self.start = self.A @ target
        self.tau = 0.0
        self.end_charge = 0.0
        if K == 2:
            p = np.array([1.0, -1.0])
            self.tau = 1 / (p @ self.A @ p)
            self.end_charge = self.tau * (p @ self.start)
            assert np.allclose(
                self.start - self.A @ p * self.end_charge, target.sum() / self.C.sum()
            )
        self.loss = 0.5 * self.tau * (self.start[0] - self.start[-1]) ** 2

    def field(self, alpha):
        if not (0.0 <= alpha <= 1.0) or (alpha and self.nt == 1):
            raise ValueError("invalid transfer")
        m = self.m
        t = alpha * self.end_charge
        v = self.start.copy()
        if len(v) == 2:
            v += self.A @ np.array([-t, t])
        charges = self.sol @ np.r_[v, 1.0]
        assert np.allclose(
            2.0 * EPS0 * self.b.T @ charges, [1.0 - t, t][: self.nt], atol=1.0e-10
        )
        u = solve_volume(
            m, np.vstack([self.boundary, self.wall]), np.r_[charges, self.q]
        )
        i, j, k = self.boundary.T
        err = abs(u[k, i, j] - self.b @ v).max()
        assert err < 1.0e-7 and abs(charges.sum() + self.q.sum()) < 1.0e-8
        a, b, c = self.wall.T
        energy = EPS0 * (charges @ (self.b @ v) + self.q @ u[c, a, b])
        mismatch = float(abs(energy - lattice_energy(m, u).sum()))
        assert mismatch < 1.0e-7
        gas = np.ascontiguousarray((u[m.wall :] - v[0]).transpose(0, 2, 1))
        assert gas.max() < 1.0e-7
        # The electronic film is a passive termination on the floor.
        # It is not another source of secondary electrons in this test.
        metal = np.zeros_like(gas, dtype=np.uint8)
        i, j, k = self.body.T
        metal[k - m.wall, j, i] = metal[k - m.wall, m.ny - j, i] = 1
        metal[:] = binary_fill_holes(metal)
        free = self.free.T.copy()
        free |= free[::-1].copy()
        assert not (metal[0] & free).any()
        data = dict(gas=gas, metal=metal, free=free, x=m.x, y=m.y, z=m.z[m.wall :])
        initial = energy + self.loss * alpha * (2 - alpha)
        return data, dict(
            alpha=alpha,
            liquid_V=v[0],
            difference_V=v[0] - v[-1],
            moved_pC=t,
            peak_V=-gas[0].min(),
            pJ=energy,
            initial_pJ=initial,
            residual_V=err,
            check_pJ=mismatch,
        )


def image(data):
    x, y = data["x"], data["y"]
    xx, yy = np.flatnonzero((x > -9) & (x < 6)), np.flatnonzero(abs(y) < 4)
    planes = data["gas"]
    z = planes[0][np.ix_(yy, xx)]
    section = planes[:31, len(y) // 2, xx]
    return dict(wall=z, section=section)


def scan(c):
    if not c.conductive:
        return [0.0]
    if c.h == 0.2 and not c.large and not c.inside:
        return [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]
    if c.h == 0.2 and not c.large:
        return [0.0, 0.25, 0.5, 0.75, 1.0]
    return [0.0, 0.5, 1.0]


def launches(folder, c, data, alpha, q, extra=""):
    rows, cols, ticks, reverse, n = 5, 10, 800, False, 12800
    if extra == "bins":
        rows, cols, n = 5, 20, 25600
    if extra == "reflection":
        reverse, n = True, 25600
    if extra == "late":
        ticks, n = 1600, 25600
    if extra == "pressure":
        n = 9600
    p = 40.0 if extra == "pressure" else 20.0
    code = f"{c.key}-{int(round(100 * alpha))}-{int(round(100 * q))}-{extra}"
    tag = f"residue-{code}.npz"
    dispatch = folder / tag
    seed = int(hashlib.sha256(tag.encode()).hexdigest()[:8], 16)
    if dispatch.exists():
        with np.load(dispatch) as f:
            return json.loads(str(f["report"]))
    counts, events, _, sites = go(
        folder,
        c.key,
        density=q,
        p=p,
        repeat=math.ceil(n / data["free"].sum()),
        seed=seed,
        rows=rows,
        cols=cols,
        flip=reverse,
        field_data=data,
        stop=ticks,
        spacing=0.2,
        exact=True,
        cutoff=0.995,
    )
    assert counts[:, :, 9].sum() == 0 and counts[:, :, 10].max() < 1.0e-6
    _, rho, lo, hi = bootstrap(events, sites, seed)
    rec = dict(
        name=c.key,
        width=c.width,
        h=c.h,
        alpha=alpha,
        nominal_pC=q,
        check=extra,
        p=p,
        seed=seed,
        ticks=ticks,
        n=int(np.prod(counts.shape[:2])),
        groups=rows * cols,
        rho=rho,
        low=lo,
        high=hi,
        ions=counts[:, :, 3].mean(),
        returns=events.sum(2).mean(),
        direct=counts[:, :, 5].mean(),
        timeout=counts[:, :, 8].mean(),
    )
    scratch = dispatch.with_suffix(f".{os.getpid()}.npz")
    np.savez_compressed(scratch, report=json.dumps(rec), events=events, sites=sites)
    scratch.replace(dispatch)
    print(
        code,
        len(sites),
        round(0.03 * rho, 4),
        round(rec["ions"], 2),
        round(rec["direct"], 2),
        flush=True,
    )
    return rec


def trial(folder, c):
    s = Strip(c)
    primary = c.h == 0.2 and not c.large
    result = []
    maps = {}
    for alpha in scan(c):
        data, info = s.field(alpha)
        if primary and alpha in (0.0, 1.0):
            maps[str(int(alpha))] = image(data)

        def test(q=95.0, extra=""):
            res = launches(folder, c, data, alpha, q, extra)
            result.append(
                dict(
                    **res,
                    area=s.area,
                    strip=s.size,
                    cap=s.tau,
                    peak=info["peak_V"] * q,
                    metal=info["liquid_V"] * q,
                    difference=info["difference_V"] * q,
                    transferred=info["moved_pC"] * q,
                    energy=info["pJ"] * q * q,
                    pre=info["initial_pJ"] * q * q,
                    electrical_error=info["residual_V"] * q,
                    sum_error=info["check_pJ"] * q * q,
                )
            )

        test()
        if s.area < 15.99:
            test(round(95.0 * s.area / 16.0, 6))
        if (
            primary
            and alpha in (0.0, 0.5, 1.0)
            and c.key in ("clear", "gap4", "gap20", "track4", "track20", "bare4")
        ):
            for extra in ("bins", "reflection", "late", "pressure"):
                test(extra=extra)
        data.clear()
    values = [r["pre"] for r in result if abs(r["nominal_pC"] - 95) < 1.0e-6]
    assert np.ptp(values) < 1.0e-6
    print("done", c.key, len(result), flush=True)
    return result, maps


def report(folder, jobs=1, subset=()):
    from concurrent.futures import ThreadPoolExecutor
    from functools import partial

    options = [c for c in group() if not subset or c.key in subset]
    if subset:
        assert set(subset) == {c.key for c in options}
        options.sort(key=lambda c: list(subset).index(c.key))
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        rows = list(pool.map(partial(trial, folder), options))
    if subset:
        return
    table = [r for block, _ in rows for r in block]
    pictures = {c.key: maps for c, (_, maps) in zip(options, rows) if maps}
    csvfile("streak", table)
    images = {}
    for key, maps in pictures.items():
        images[key] = {
            k: {a: np.round(10000 * b).astype(int) for a, b in m.items()}
            for k, m in maps.items()
        }
    write("streak", dict(table=table, maps=images))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("keys", nargs="*")
    cli.add_argument("--jobs", type=int, default=1)
    args = cli.parse_args()
    report(args.folder, args.jobs, args.keys)
