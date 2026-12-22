"""A short active stripe and an electrically quiet continuation.

All dimensions in mm. A neutral floating system separates a prescribed
charge on newly uncovered points of one rectangle. After clearing it,
the *same* free charges are held fixed for the virtual work test.
"""

import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.linalg import cho_factor, cho_solve
from scipy.ndimage import binary_fill_holes

from .contact3d import solve_volume
from .gallium import EPS0, Stack, drop
from .pickup3d import Window


@dataclass(frozen=True)
class Board:
    step: float = 0.2
    half: float = 18.0
    side: float = 12.0
    above: float = 9.0
    below: float = 6.0
    glass: float = 1.0
    gap: float | None = None
    surface: str = "soda"
    length: float = 4.0
    width: float = 4.0
    # Edge of the active patch, distance to the initial centre of the drop.
    # Fixed across mesh refinements. Report actual centroid coordinates.
    end: float = 2.6

    def domain(self):
        back = None if self.gap is None else (self.gap, 0.85, 4.6)
        return Window(
            self.step,
            self.side,
            Stack(half=self.half, above=self.above, below=self.below, glass=self.glass),
            back,
        )


def mask(m, board, centre, shape):
    h = m.step
    if abs(centre / h - round(centre / h)) > 1.0e-7:
        raise ValueError("use an integral step")
    if board.width > shape["width"] or board.width <= 0:
        raise ValueError("outside swept strip")
    x, y = m.x[:, None], m.y[None, :]
    plate = (
        (x < -board.end)
        & (x > -board.end - board.length)
        & (y < 0)
        & (y > -0.5 * board.width)
    )
    if abs(2 * plate.sum() * h * h - board.width * board.length) > 1e-7:
        raise ValueError("resolve the rectangle")
    cleared = x < centre - np.sqrt(np.maximum(0.0, (0.5 * shape["width"]) ** 2 - y**2))
    return plate & cleared


def lattice_energy(m, volts):
    """Sum the three-dimensional edge capacitances, independent of Q times V."""
    h = np.diff(m.z)
    eps = np.where((m.z[:-1] + m.z[1:]) * 0.5 < 0.0, m.stack.eps, 1.0)
    eps[(m.z[:-1] + m.z[1:]) * 0.5 < -m.stack.glass] = 1.0
    normal = (np.diff(volts, axis=0) ** 2).sum((1, 2)) * m.step**2 / h
    lateral = sum((np.diff(volts, axis=i) ** 2).sum((1, 2)) for i in [1, 2])
    return 0.5 * EPS0 * (normal + h * (lateral[:-1] + lateral[1:]) * 0.5) * eps


def solve(m, board, centre, shape, save=None):
    h = m.step
    free = mask(m, board, centre, shape)
    a, b = np.nonzero(free)
    area = 2 * h * h * len(a)
    if not len(a):
        return dict(x=centre, area=0.0, energy=0.0, v=0.0, peak=0.0, err=0.0, range=0.0)
    charge = np.c_[a, b, a * 0 + m.wall]
    layers = m.body(shape["points"], centre)
    metal = np.vstack(layers)
    # Every point carries negative h² pC, with its mirror included in the Green function.
    wall = -np.full(len(a), h * h / EPS0)
    matrix = np.block([[m.block(i, j) for j in layers] for i in layers])
    rhs = np.concatenate([m.block(i, charge) @ wall for i in layers])
    response = cho_solve(cho_factor(matrix), np.c_[np.ones(len(rhs)), -rhs])
    v = float((-wall.sum() - response[:, 1].sum()) / response[:, 0].sum())
    mobile = response[:, 1] + response[:, 0] * v
    err = max(abs(mobile.sum() + wall.sum()), abs(matrix @ mobile + rhs - v).max())
    # No volume grid is needed to compute stored energy.
    potential = m.block(charge, charge) @ wall
    p = 0
    for layer in layers:
        potential += m.block(charge, layer) @ mobile[p : p + len(layer)]
        p += len(layer)
    energy = float(EPS0 * (wall @ (potential - v)))
    if err > 1e-7 or energy <= 0:
        raise ArithmeticError("charge balance")
    result = dict(
        x=centre,
        area=area,
        energy=energy,
        v=v,
        peak=float(v - potential.min()),
        err=float(err),
        range=float(np.ptp(potential)),
    )
    if save is not None:
        full = solve_volume(m, np.vstack([metal, charge]), np.r_[mobile, wall])
        i, j, k = metal.T
        assert (
            np.max(abs(full[k, i, j] - v)) < 1e-7
            and np.max(abs(full[m.wall, a, b] - potential)) < 1e-7
        )
        if board.gap is None:
            levels = lattice_energy(m, full)
            assert abs(energy - levels.sum()) < 1.0e-6
            result["balance"] = float(abs(energy - levels.sum()))
            result["above"] = float(levels[m.wall :].sum() / energy)
        gas = np.ascontiguousarray((full[m.wall :] - v).transpose(0, 2, 1))
        assert np.max(gas) < 1e-7 and np.ptp(np.diff(m.z[m.wall :])) < 1e-8
        obj = np.zeros_like(gas, dtype=np.uint8)
        obj[k - m.wall, j, i] = obj[k - m.wall, m.ny - j, i] = 1
        obj[:] = binary_fill_holes(obj.astype(bool))
        sites = free.T.copy()
        sites |= sites[::-1].copy()
        assert not (obj[0] & sites).any()
        np.savez(save, gas=gas, metal=obj, free=sites, x=m.x, y=m.y, z=m.z[m.wall :])
    return result


def variants():
    return dict(
        base=Board(),
        near=Board(glass=0.15, gap=0.05),
        far=Board(glass=0.15, gap=1.6),
        fine=Board(step=0.125),
        finer=Board(step=0.1),
        large=Board(half=30, side=18, above=15, below=10),
        short=Board(length=2),
        long=Board(length=6),
        af=Board(surface="af", end=2.2),
    )


def key(label, x):
    return f"patch-{label}-{round(1000 * x)}"


def study(folder, label, positions, save=True):
    board = variants()[label]
    m = board.domain()
    shape = drop(0.5, board.surface)
    out = []
    for x in positions:
        name = key(label, x)
        selected = save if isinstance(save, bool) else x in save
        result = solve(
            m, board, x, shape, folder / ("drop-" + name + ".npz") if selected else None
        )
        out.append(result)
        print(
            label,
            x,
            round(result["area"], 4),
            round(result["energy"], 4),
            round(result["peak"], 2),
            round(result["v"], 2),
            flush=True,
        )
    return out


def trajectory(folder, label):
    board = variants()[label]
    if label == "base":
        positions = [round(i * board.step, 6) for i in range(-28, 41)]
        samples = [0, 0.4, 1, 2, 3, 4, 6, 8]
    elif label == "finer":
        positions = [0, 0.1, 0.2, 1, 2, 3, 4]
        samples = []
    else:
        positions = sorted({0, board.step, 1, 2, 3, 4, 6, 8})
        samples = [0, 2, 4] if label in ("fine", "large", "near", "far", "af") else []
    rows = study(folder, label, positions, samples)
    (folder / (label + "-work.json")).write_text(json.dumps(rows, allow_nan=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("labels", choices=variants(), nargs="+")
    args = parser.parse_args()
    for label in args.labels:
        trajectory(args.folder, label)
