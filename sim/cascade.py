"""Gravity-fed glycerol bridge between prisms. This is not the metal model.
Gap-averaged two-phase Darcy flow, balanced surface force and geometric VOF.
Coordinates in mm with y down. Movable liquid occupies fraction f of a cell.
"""

from __future__ import annotations

from dataclasses import dataclass, asdict
from pathlib import Path
import argparse
import json
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

G = 9.80665
WIDTH, HEIGHT = 40.0, 42.0


@dataclass(frozen=True)
class Cell:
    dx: float = 0.4
    gap: float = 2.0
    rho: float = 1260.0
    mu: float = 1.41
    gamma: float = 0.0634
    volume: float = 320.0
    post: float = 4.0
    offset: float = 0.0
    smoothing: float = 0.45
    ratio: float = 0.02
    diamond: bool = False
    funnel: bool = True

    @property
    def speed(self):
        return self.rho * G * self.gap**2 / (12000 * self.mu)

    @property
    def capillary2(self):
        return 1e6 * self.gamma / (self.rho * G)


def aperture(x, y, cell):
    edge = np.minimum(y, HEIGHT - y)
    obstacle = (
        np.abs(x) + np.abs(y - HEIGHT / 2)
        if cell.diamond
        else np.hypot(x, y - HEIGHT / 2)
    )
    return (
        (edge > 0)
        & (np.abs(x) < (np.minimum(20, 6.0001 + edge) if cell.funnel else 20))
        & (obstacle >= cell.post - 1e-7)
    )


def piece(alpha, a, b):
    """Area of the part of a unit square with a*x + b*y <= alpha (a,b>=0)."""
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    c = np.maximum(0, np.minimum(alpha, a + b - alpha))
    area = np.where(
        c < lo,
        0.5 * c * c / np.maximum(1e-30, lo * hi),
        (c - lo / 2) / np.maximum(1e-30, hi),
    )
    return np.where(alpha > (a + b) * 0.5, 1 - area, area)


def sweep(f, normal, tangent, courant):
    """Area cut from the donor cell by a moving face. Positive normal points out of the liquid."""
    a, b = abs(normal), abs(tangent)
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    frac = np.minimum(f, 1 - f)
    alpha = np.where(
        frac * hi < 0.5 * lo, np.sqrt(2 * frac * hi * lo), frac * hi + 0.5 * lo
    )
    alpha = np.where(f > 0.5, a + b - alpha, alpha)
    width = abs(courant)
    q = alpha - np.where(normal * courant > 0, a * (1 - width), 0)
    return courant * np.where(hi < 1e-10, f, piece(q, a * width, b))


class Bridge:
    def __init__(self, cell: Cell):
        self.cell = cell
        self.dx = cell.dx
        ny, nx = round(HEIGHT / self.dx), round(WIDTH / self.dx)
        if abs(ny * self.dx - HEIGHT) + abs(nx * self.dx - WIDTH) > 1e-8:
            raise ValueError("dx must divide both 40 and 42 mm")
        iy, ix = np.indices((ny, nx))
        self.y, self.x = (iy + 0.5) * self.dx, (ix + 0.5) * self.dx - WIDTH / 2
        self.open = aperture(self.x, self.y, cell)
        self.near = tuple(
            nd.distance_transform_edt(
                ~self.open, return_distances=False, return_indices=True
            )
        )
        self.f = np.zeros(self.x.shape)
        self.t = 0.0
        self.steps = 0
        self.max_residual = self.drift = self.clipped = 0.0
        self.initialize()
        self.initial = self.f.sum()
        # Fixed graph of all faces between open cells, zero flux elsewhere.
        index = np.full(self.x.shape, -1)
        index[self.open] = np.arange(self.open.sum())
        self.edges = []
        for axis in (0, 1):
            a, b = np.nonzero(self.open & np.roll(self.open, -1, axis))
            mask = (a + 1 < ny) if axis == 0 else (b + 1 < nx)
            p = (a[mask], b[mask])
            q = (p[0] + int(axis == 0), p[1] + int(axis == 1))
            self.edges.append((p, q))
        self.left = np.concatenate([index[p] for p, q in self.edges])
        self.right = np.concatenate([index[q] for p, q in self.edges])
        self.nodes = int(self.open.sum())
        self.row = np.r_[np.arange(self.nodes), self.left, self.right]
        self.col = np.r_[np.arange(self.nodes), self.right, self.left]
        self.cut = len(self.edges[0][0][0])

    def initialize(self):
        # Match the requested volume including the discretised circular rim.
        radial = np.hypot(self.x - self.cell.offset, self.y - 8.5)
        a, b = 0.0, 15.0
        for _ in range(44):
            r = (a + b) / 2
            self.f = self.open * np.clip(0.5 + (r - radial) / self.dx, 0, 1)
            if self.f.sum() * self.dx**2 * self.cell.gap < self.cell.volume:
                a = r
            else:
                b = r

    def velocity(self):
        # Pressure is measured in equivalent mm of liquid head. Air density
        # is neglected. Its relative viscosity is a numerical regularizer.
        length = self.cell.smoothing / self.dx
        smoothed = nd.gaussian_filter(self.f[self.near], length, mode="nearest")
        y, x = np.gradient(-smoothed, self.dx)
        norm = np.maximum(1e-6, np.hypot(x, y))
        curvature = np.gradient(x / norm, self.dx, axis=1) + np.gradient(
            y / norm, self.dx, axis=0
        )
        curvature = nd.gaussian_filter(curvature, length * 0.45, mode="nearest")[
            self.open
        ]
        wet = self.f[self.open]
        l, r = self.left, self.right
        phi = (wet[l] + wet[r]) * 0.5
        w = 1 / (self.cell.ratio + (1 - self.cell.ratio) * phi)
        drive = (
            (wet[r] - wet[l])
            * self.cell.capillary2
            * (curvature[l] + curvature[r])
            * 0.5
        )
        drive[: self.cut] += self.dx * phi[: self.cut]

        def add(a, b):
            return np.bincount(l, a, self.nodes) + np.bincount(r, b, self.nodes)

        diag = add(w, w)
        diag[0] += 1  # fix one pressure gauge
        matrix = coo_matrix(
            (np.r_[diag, -w, -w], (self.row, self.col)), shape=(self.nodes, self.nodes)
        ).tocsc()
        rhs = add(-w * drive, w * drive)
        head = spsolve(matrix, rhs, permc_spec="MMD_AT_PLUS_A")
        u = w * (drive + head[l] - head[r]) * self.cell.speed / self.dx
        self.max_residual = max(self.max_residual, float(abs(add(u, -u)).max()))
        return (u[: self.cut], u[self.cut :])

    def advect(self, axis, speed, dt, color):
        # Directional splitting with a common central-cell compression
        # coefficient (Weymouth & Yue). Each internal face contributes a
        # single shared liquid flux. Wall fluxes are identically zero.
        p, q = self.edges[axis]
        c = dt / self.dx * speed
        gradients = np.gradient(-nd.gaussian_filter(self.f[self.near], 0.72))
        donor = tuple(np.where(c > 0, a, b) for a, b in zip(p, q))
        wet = self.f[donor]
        mixed = (wet > 1e-11) & (wet < 1 - 1e-11)
        m = tuple(i[mixed] for i in donor)
        flow = c * wet
        flow[mixed] = sweep(
            wet[mixed], gradients[axis][m], gradients[1 - axis][m], c[mixed]
        )
        self.f[p] -= flow - c * color[p]
        self.f[q] += flow - c * color[q]

    def advance(self, target):
        while self.t < target - 1e-10:
            v = self.velocity()
            vmax = max(float(abs(v[0]).max()), float(abs(v[1]).max()), 0.1)
            dt = min(
                0.45 * self.dx / vmax,
                target - self.t,
                0.41
                * self.cell.smoothing**3
                / (max(1e-8, self.cell.capillary2 * self.cell.speed)),
            )
            color = self.f >= 0.5
            for axis in (self.steps % 2, 1 - self.steps % 2):
                self.advect(axis, v[axis], dt, color)
            clipped = np.clip(self.f, 0, 1)
            self.clipped += float(abs(clipped - self.f).sum() / self.initial)
            self.f = clipped
            self.drift = max(self.drift, float(abs(self.f.sum() / self.initial - 1)))
            self.t += dt
            self.steps += 1
            if not np.isfinite(self.f).all() or self.drift > 1e-5:
                raise ArithmeticError("volume conservation failed")

    def measure(self):
        f = self.f
        labels, _ = nd.label(f >= 0.5)
        pieces = np.sort(np.bincount(labels.ravel(), f.ravel())[1:])[::-1] * self.dx**2
        return dict(
            time=round(self.t, 6),
            volume=round(float(f.sum() * self.dx**2 * self.cell.gap), 6),
            center=round(float((self.y * f).sum() / f.sum()), 4),
            left=round(float(f[self.x < 0].sum() / f.sum()), 4),
            areas=np.round(pieces[:5], 4).tolist(),
        )


def simulate(cell, duration, fps, directory):
    model = Bridge(cell)
    directory.mkdir(parents=True, exist_ok=True)
    frames, records = [], []
    for n in range(round(duration * fps) + 1):
        model.advance(n / fps)
        frames.append(np.where(model.open, 0.5 - model.f, 50).astype(np.float32))
        records.append(model.measure())
        if n % fps == 0:
            print(n, records[-1], model.steps, model.drift, flush=True)
    np.savez_compressed(
        directory / "field.npz", frames=frames, dx=cell.dx, gap=cell.gap, fps=fps
    )
    (directory / "measure.json").write_text(
        json.dumps(
            dict(
                settings=asdict(cell),
                maxResidual=model.max_residual,
                steps=model.steps,
                drift=model.drift,
                clipped=model.clipped,
                frames=records,
            ),
            indent=2,
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    for name, default in asdict(Cell()).items():
        if name == "diamond":
            parser.add_argument("--diamond", action="store_true")
        elif name == "funnel":
            parser.add_argument("--rectangle", action="store_false", dest="funnel")
        else:
            parser.add_argument("--" + name, type=float, default=default)
    parser.add_argument("--duration", type=float, default=14)
    parser.add_argument("--fps", type=int, default=12)
    args = vars(parser.parse_args())
    simulate(
        Cell(**{k: args[k] for k in asdict(Cell())}),
        args["duration"],
        args["fps"],
        args["directory"],
    )
