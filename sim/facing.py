"""Two charged glass faces behind a liquid bridge.

Charge sign is a free experimental input, not inferred from wetting. The
droplet is an equipotential whose net charge cancels both glass charges.
The liquid can therefore remain neutral with a strong transverse field.
"""

from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path
from functools import partial
from concurrent.futures import ThreadPoolExecutor
import argparse
import hashlib
import json
import math

import numpy as np
from scipy.linalg import cho_factor, cho_solve
from scipy.ndimage import binary_erosion
from .bridge import bridge, cases
from .contact3d import solve_volume
from .distribution import buckets, execute
from .feedback_report import bootstrap, survival
from .gallium import EPS0, G, Stack
from .pickup3d import Window


@dataclass(frozen=True)
class Pair:
    name: str = "base"
    gap: float = 3.0
    h: float = 0.2
    shape: str = "clean"
    gravity: float = G
    x: float = 2.0
    offset: float = 0.0
    width: float = 4.0
    wide: bool = False
    glass: float = 1.0
    permittivity: float = 4.6
    backing: tuple[float, float, float] | None = None
    boundary: float | None = None


def models():
    return [
        Pair(),
        Pair("start", x=0.0),
        Pair("more", x=4.0),
        Pair("small", gap=2.4),
        Pair("large", gap=3.2),
        Pair("shift1", offset=1.0),
        Pair("shift2", offset=2.0),
        Pair("shiftBack", offset=-2.0),
        Pair("thin", glass=0.25),
        Pair("thick", glass=2.0),
        Pair("wide", wide=True),
        Pair("even", gravity=0.0),
        Pair("coarse", h=0.25),
        Pair("fine", h=0.125),
        Pair("finer", h=0.1),
        Pair("narrow", width=3.2),
        Pair("different", shape="upper", width=3.2),
        Pair("different2", shape="lower", width=3.2),
        Pair("af", shape="af", width=3.2),
        Pair("recede", shape="recede"),
        Pair("advance", shape="advance"),
        *[
            Pair(f"pane{t}", glass=t / 1000)
            for t in (150, 250, 400, 600, 800, 1000, 1500, 2000)
        ],
        Pair("pane125grid", h=0.125, glass=0.25),
        Pair("pane100grid", h=0.1, glass=0.25),
        Pair("panewide", wide=True, glass=0.25),
        Pair("panethinwide", wide=True, glass=0.15),
        Pair("panethickwide", wide=True, glass=2.0),
        Pair("panestart", x=0.0, glass=0.25),
        Pair("paneshift", offset=2.0, glass=0.25),
    ]


def node_plane(m, z, w, offset):
    x, y = m.x[:, None], m.y[None, :]
    plane = (abs(x + 4.8 - offset) < 2.0 - 1e-8) & (y < 0.0) & (y > -0.5 * w + 1e-8)
    i, j = np.where(plane)
    if abs(len(i) * 2 * m.step**2 - 4 * w) > 1.0e-7:
        raise ArithmeticError("unresolved area")
    return np.c_[i, j, i * 0 + z]


def count_energy(m, phi):
    h = np.diff(m.z)
    normal = (
        np.einsum("ijk,ijk->i", np.diff(phi, axis=0), np.diff(phi, axis=0))
        * m.step**2
        / h
    )
    lateral = 0
    for dim in (1, 2):
        change = np.diff(phi, axis=dim)
        lateral = lateral + np.einsum("ijk,ijk->i", change, change)
    return (
        0.5
        * EPS0
        * (normal + 0.5 * h * (lateral[:-1] + lateral[1:]))
        * m.interval_epsilon
    )


class Facing:
    def __init__(self, c, *, dividers=()):
        self.c = c
        low, high = cases()[c.shape]
        self.shape = bridge(c.gap, low, high, gravity=c.gravity)
        if min(self.shape[k] for k in ("base_width", "upper_width")) < c.width:
            raise ValueError("outside track")
        distance = 9.0 if c.wide else 5.0
        if c.boundary is not None:
            distance = c.boundary - c.glass
        stack = Stack(
            half=24.0 if c.wide else 17.4,
            below=c.glass + distance,
            above=c.gap + c.glass + distance,
            glass=c.glass,
            eps=c.permittivity,
        )
        self.m = m = Window(
            c.h,
            16.0 if c.wide else 12.4,
            stack,
            roof=(c.gap, c.glass, stack.eps),
            backing=c.backing,
            cap=c.backing,
            dividers=dividers,
        )
        roof = m.wall + int(round(c.gap / c.h))
        self.roof = roof
        assert abs(m.z[roof] - c.gap) < 1.0e-8
        self.slice = slice(m.wall, roof + 1)
        # Clip the whole analytic body before taking the shell so that both
        # flat contacts are represented even though the radial field is nonzero there.
        r, z = self.shape["points"].T
        radii = np.interp(m.z[self.slice], z, r)
        body = (
            np.hypot(m.x[:, None] - c.x, m.y[None, :])[None, :, :]
            <= radii[:, None, None]
        )
        shell = body & ~binary_erosion(body)
        layers = []
        for k, s in enumerate(shell):
            a, b = np.nonzero(s & (m.y < 0))
            layers.append(np.c_[a, b, a * 0 + k + m.wall])
        self.metal = np.ascontiguousarray(body.transpose(0, 2, 1), dtype=np.uint8)
        self.boundary = np.vstack(layers)
        self.labels = [
            node_plane(m, m.wall, c.width, 0.0),
            node_plane(m, roof, c.width, c.offset),
        ]
        self.free = np.zeros((2, m.ny + 1, m.nx + 1), bool)
        for d, e in enumerate(self.labels):
            i, j, _ = e.T
            self.free[d, j, i] = self.free[d, m.ny - j, i] = True
            assert not (self.metal[d * -1] & self.free[d]).any()
        Gm = np.block([[m.block(a, t) for t in layers] for a in layers])
        src = np.column_stack(
            [
                np.concatenate([m.block(a, t).mean(1) for a in layers])
                for t in self.labels
            ]
        )
        # One pC on each of the two surfaces, compensated on the liquid.
        ans = cho_solve(
            cho_factor(Gm), np.column_stack([np.ones(len(Gm)), -0.5 * src / EPS0])
        )
        unit = ans[:, 0]
        self.vm = (-0.5 / EPS0 - ans[:, 1:].sum(0)) / unit.sum()
        self.charge = ans[:, 1:] + unit[:, None] * self.vm[None, :]
        assert np.max(abs(self.charge.sum(0) * EPS0 + 0.5)) < 1.0e-9
        self.fields = []
        for d in range(2):
            lab = self.labels[d]
            phi = solve_volume(
                m,
                np.vstack([self.boundary, lab]),
                np.r_[self.charge[:, d], np.full(len(lab), 0.5 / (EPS0 * len(lab)))],
            )
            i, j, k = self.boundary.T
            assert abs(phi[k, i, j] - self.vm[d]).max() < 1.0e-8
            self.fields.append(phi)
        self.H = np.empty((2, 2))
        for d, (i, j, k) in enumerate([a.T for a in self.labels]):
            self.H[d] = [f[k, i, j].mean() - v for f, v in zip(self.fields, self.vm)]
        assert (
            abs(self.H - self.H.T).max() < 1e-9 and np.linalg.eigvalsh(self.H)[0] > 0.0
        )

    def at(self, ratio=1.0):
        q = np.array([-1.0, ratio])
        u = self.fields[0] * q[0] + self.fields[1] * q[1]
        energy = 0.5 * q @ self.H @ q
        levels = count_energy(self.m, u)
        mismatch = abs(levels.sum() - energy)
        assert mismatch < 1.0e-8
        phi = np.ascontiguousarray(u[self.slice].transpose((0, 2, 1)))
        vm = float(self.vm @ q)
        dv = self.H @ q
        summary = dict(
            ratio=ratio,
            energy=energy,
            error=mismatch,
            share=levels[self.m.wall : self.roof].sum() / energy,
            metal=vm,
            low=dv[0],
            high=dv[1],
            vertical=dv[1] - dv[0],
            peak=np.ptp(phi),
            high_over=np.max(phi) - vm,
            low_under=vm - np.min(phi),
        )
        if (
            self.c.gravity == 0
            and self.c.offset == 0
            and self.c.shape == "clean"
            and ratio == 1.0
        ):
            assert np.max(abs(phi + phi[::-1])) < 1.0e-8
        phi -= phi.max()
        return phi, summary


def carriers(folder, s, phi, q, p, n, seed, rows=3, cols=5, fine=False, cube=None):
    size = rows * cols
    codes = np.stack([buckets(a, rows, cols) for a in s.free])
    codes[1, s.free[1]] += size
    h = s.c.h
    gas = np.ascontiguousarray(phi * q)
    if fine:
        resolution = 0.1
        stop = 800.0
    else:
        resolution = 0.2
        stop = 320.0
    dz = s.c.gap / (len(gas) - 1)
    gz, gy, gx = np.gradient(gas, h if abs(h - dz) < 1e-12 else dz, h, h)
    grad = np.stack([gx, gy, gz], axis=-1)
    k, j, i = np.where(s.free)
    pts = np.c_[i * h, j * h, k * s.c.gap]
    count = len(i) * math.ceil(n / len(i))
    result, returns, image = execute(
        folder,
        count,
        seed,
        p,
        s.c.gap,
        0.0,
        field=(gas, s.metal, grad, codes, pts, h, 2 * size),
        cube=cube,
        cutoff=0.995,
        spacing=resolution,
        stop=stop,
        exact=True,
        double_wall=True,
    )
    assert result[:, 9].sum() == 0 and result[:, 10].max() < 1.0e-6
    return (
        result.reshape(-1, len(i), result.shape[1]),
        returns.reshape(-1, len(i), 2 * size),
        codes[k, j, i],
        image,
    )


def survey(s):
    """Predefined scans. The independent variable is the magnitude on
    the LOWER glass. The upper sheet carries the ratio times this value."""
    k = s.c.name
    if k.startswith("pane"):
        u = s.at(1.0)[1]["energy"]
        qeq = math.sqrt(9000.0 / u)
        for q in (40.0, 45.0, 50.0, 55.0, 60.0):
            if k[4:].isdigit() or q in (45.0, 55.0):
                yield ("panes", q, 1.0, 20, 9600, 3, 5, False)
        yield ("iso9", qeq, 1.0, 20, 12800, 3, 5, False)
        yield ("oneglass", 70.0, 0.0, 20, 9600, 3, 5, False)
        if k in ("pane250", "pane125grid", "pane100grid", "panewide"):
            for p in (10, 14, 20, 30, 40):
                yield ("window", 45.0, 1.0, p, 19200, 3, 5, True)
        if k in ("pane250", "pane100grid"):
            for r, q in ((1.0, 45.0), (1.0, 50.0), (0.0, 70.0)):
                yield ("subdivide", q, r, 20, 25600, 5, 10, False)
        return
    if k == "base":
        for p in [8, 12, 16, 20, 25, 30, 40, 60]:
            for q in (45.0, 50.0, 55.0, 60.0, 65.0, 70.0):
                yield ("p", q, 1.0, p, 6400, 3, 5, False)
        for r in (-1.0, -0.5, 0.0, 0.25, 0.5, 0.75, 1.0):
            for q in (60.0, 75.0, 90.0):
                yield ("ratio", q, r, 20, 9600, 3, 5, False)
        for half in (45.0, 60.0, 75.0):
            energy = half**2 * s.at(1.0)[1]["energy"]
            for r in (-1.0, -0.5, 0.0, 0.5, 1.0):
                q = math.sqrt(energy / s.at(r)[1]["energy"])
                yield ("energy" + str(int(half)), q, r, 20, 12800, 3, 5, False)
        # Fix the sum of absolute charges left on both contacts.
        # A different resource than the separated charge of the whole cell.
        for gross in (70, 95):
            for r in (-1.0, -0.5, 0.0, 0.5, 1.0):
                yield (
                    "gross" + str(gross),
                    gross / (1 + abs(r)),
                    r,
                    20,
                    16000,
                    3,
                    5,
                    False,
                )
        # Fix the total amount separated (half the sum of absolute charges).
        for r in (-1.0, -0.5, 0.0, 0.5, 1.0):
            yield ("amount", 70.0 / max(1.0, 1.0 - r), r, 20, 16000, 3, 5, False)
        for r, q in [
            (1.0, 60.0),
            (1.0, 70.0),
            (0.0, 95.0),
            (1.0, 95.0),
            (1.0, 78.0),
            (-1.0, 35.0),
        ]:
            for tag, rows, cols, accurate in (
                ("extended", 3, 5, True),
                ("groups", 5, 10, False),
            ):
                yield (tag, q, r, 20, 19200, rows, cols, accurate)
        return
    for q in (60.0, 70.0):
        density = q / 16
        yield ("shape", s.c.width * 4 * density, 1.0, 20, 8000, 3, 5, False)
    if k in ("fine", "finer", "coarse", "wide", "small", "large"):
        yield ("shape", 95.0, 0.0, 20, 8000, 3, 5, False)
    if k in ("start", "more"):
        yield ("shape", 95.0, 0.0, 20, 9600, 3, 5, False)


def output(folder, s, t):
    tag, q, r, p, n, rows, cols, control = t
    idx = f"{s.c.name}-{tag}-{q:.5f}-{r}-{p}"
    path = folder / ("facing-" + idx + ".npz")
    if path.is_file():
        with np.load(path) as f:
            return json.loads(str(f["row"]))
    seed = int(hashlib.sha256(idx.encode()).hexdigest()[:8], 16)
    phi, a = s.at(r)
    assert q * a["peak"] < 695
    c = s.c
    count, events, sites, hist = carriers(
        folder, s, phi, q, p, n, seed, rows, cols, control
    )
    m, rho, lo, hi = bootstrap(events, sites, seed)
    size = len(sites) // 2
    half = rows * cols
    masses = np.bincount(sites, minlength=len(m)) / len(sites)
    alive = survival(events, sites, gammas=(0.03,), steps=6)[0]
    w = masses[:half] * 2
    c0 = count[:, :size].mean((0, 1))
    c1 = count[:, size:].mean((0, 1))
    row = dict(
        case=c.name,
        tag=tag,
        ratio=r,
        lower=-q,
        upper=q * r,
        droplet=q * (1 - r),
        separated=q * max(1.0, 1.0 - r),
        area=4 * c.width,
        pressure=p,
        step=c.h,
        gap=c.gap,
        x=c.x,
        offset=c.offset,
        energy=a["energy"] * q * q,
        frac=a["share"],
        peak=q * a["peak"],
        vertical=q * a["vertical"],
        glass_low=q * a["low"],
        glass_high=q * a["high"],
        metal=q * a["metal"],
        balance=a["error"] * q * q,
        n=len(sites) * len(count),
        seed=seed,
        groups=len(m),
        reps=len(count),
        ticks=800 if control else 320,
        rho=rho,
        low=lo,
        high=hi,
        ions_low=c0[3],
        ions_high=c1[3],
        direct_low=c0[5],
        direct_high=c1[5],
        bottom_bottom=w @ m[:half, :half].sum(1),
        bottom_top=w @ m[:half, half:].sum(1),
        top_bottom=w @ m[half:, :half].sum(1),
        top_top=w @ m[half:, half:].sum(1),
        sixth_low=w @ alive[:half, -1],
        sixth_high=w @ alive[half:, -1],
        lost=(c0[8] + c1[8]) / (2 + c0[3] + c1[3]),
        error=count[:, :, 10].max(),
    )
    np.savez_compressed(
        path, row=json.dumps(row), events=events, sites=sites, hist=hist, matrix=m
    )
    print(
        idx, *(round(row[k], 4) for k in ("rho", "ions_low", "direct_low")), flush=True
    )
    return row


def batch(folder, subset, jobs=1):
    table = []
    for c in models():
        if subset and c.name not in subset:
            continue
        s = Facing(c)
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            table.extend(pool.map(partial(output, folder, s), survey(s)))
        del s
    return table


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("keys", nargs="*")
    cli.add_argument("--jobs", type=int, default=2)
    a = cli.parse_args()
    batch(a.folder, a.keys, a.jobs)
