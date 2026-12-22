"""First generation and ion return between two detached metal drops.

The split charges are independent of the walls, and can be varied at fixed
shape. Both induction pads are now held at zero. Only the right (negative)
drop emits, with surface sampling on its piecewise-linear interface.
"""

from __future__ import annotations
import numpy as np
from scipy.stats import qmc

from .split import Twins, Modes, Cell, Grid
from .distribution import execute
from .feedback_report import bootstrap, survival
from .polarity import triangles


class Flight:
    def __init__(self, c=Cell(), g=Grid(), y=10.0, opening=4.0, offset=0.0):
        if opening < 2 * g.step - 1e-8:
            raise ValueError("unresolved post-separation gap")
        twin = Twins(Modes(c, g), y, opening, offset)
        total, half, _, err = twin.solve(1.0, 0.0)
        v, metal = twin.gas(half)
        self.y, self.k = y, c.radius + opening / 2
        self.h, self.dz = g.step, twin.m.z[1]
        self.cell, self.grid = c, g
        self.cmm, self.cd = total
        self.error = err
        # Shift to the maximum potential before particle tracking.
        self.v = v
        self.metal = metal
        self.x = (np.arange(metal.shape[2]) - metal.shape[2] // 2) * self.h
        self.line = (np.arange(metal.shape[1]) - metal.shape[1] // 2) * self.h
        self.z = np.linspace(0, c.height, len(metal))
        assert np.allclose(self.z[1], self.dz)
        self.shell = {}

    def sample(self, cutoff=0.995, rows=3, cols=6):
        key = cutoff, rows, cols
        if key in self.shell:
            return self.shell[key]
        n = self.metal.shape[2] // 2
        # Only generate faces of the negative (right-hand) drop.
        v, normal, areas = triangles(self.metal[:, :, n:], self.h, self.dz, cutoff)
        v[:, :, 0] += n * self.h
        angle = np.arctan2(
            np.abs(self.line[:, None] - self.y), self.k - self.x[None, :]
        )
        sectors = np.minimum(cols - 1, np.floor(angle * cols / np.pi)).astype(int)
        levels = np.minimum(
            rows - 1, np.floor(self.z * rows / self.cell.height)
        ).astype(int)
        label = np.ascontiguousarray(levels[:, None, None] * cols + sectors, np.int32)
        label[:, :, : n + 1] = -1
        u, b, c = qmc.Sobol(3, scramble=True, seed=93251).random_base2(17).T
        idx = np.searchsorted(np.cumsum(areas), u * areas.sum())
        a = np.sqrt(b)
        weights = np.stack([1 - a, a * (1 - c), a * c], axis=1)
        loc = np.einsum("ijk,ij->ik", v[idx], weights)
        normals = normal[idx]
        i, j, k = (
            np.floor(loc / np.array([self.h, self.h, self.dz]) + 0.5).astype(int).T
        )
        code = label[k, j, i]
        classes = [np.flatnonzero(code == i) for i in range(rows * cols)]
        if min(map(len, classes)) == 0 or min(code) < 0:
            raise ValueError("empty launching bin")
        mass = np.bincount(code) / len(code)
        result = label, loc, normals, classes, mass, float(areas.sum())
        self.shell[key] = result
        return result

    def count(
        self,
        folder,
        q,
        torr,
        repeat=400,
        seed=617,
        rows=3,
        cols=6,
        cutoff=0.995,
        spacing=0.2,
        stop=320.0,
        observer=None,
        **options,
    ):
        if not 0 < q < 345 * self.cmm or min(repeat, torr) <= 0:
            raise ValueError("transport range")
        label, loc, normals, classes, mass, area = self.sample(cutoff, rows, cols)
        groups = rows * cols
        rng = np.random.default_rng(seed)
        pick = np.column_stack(
            [rng.choice(ids, size=repeat) for ids in classes]
        ).ravel()
        u = np.ascontiguousarray(normals[pick])
        origins = np.ascontiguousarray(loc[pick] + u * 1e-7)
        volts = q / self.cmm
        v = self.v * (-volts)
        v -= v.max()
        assert np.ptp(v) < 695
        gz, gy, gx = np.gradient(v, self.dz, self.h, self.h)
        field = (
            v,
            self.metal,
            np.stack([gx, gy, gz], axis=-1),
            label,
            origins,
            self.h,
            groups,
        )
        out, events, _ = execute(
            folder,
            len(pick),
            seed,
            torr,
            self.cell.height,
            0.0,
            stop=stop,
            normals=u,
            field=field,
            cutoff=cutoff,
            spacing=spacing,
            exact=True,
            **options,
        )
        assert out[:, 9].sum() == 0 and out[:, 10].max() < 1e-6
        events = events.reshape(repeat, groups, groups)
        if observer is not None:
            observer(events, mass)
        idx = np.arange(groups)
        M, rho, low, high = bootstrap(events, idx, seed, b=256)
        records = out.reshape(repeat, groups, -1).mean(0)
        means = mass @ records
        limit = 1 + means[3]
        final = np.array([means[0], means[1], means[2], means[8], means[12]]) / limit
        if abs(final.sum() - 1) > 1e-7:
            raise ArithmeticError("electron tally")
        chance = survival(events, idx)
        beginning = mass @ chance[:, :, 0].T
        end = mass @ chance[:, :, -1].T
        state = dict(
            torr=torr,
            q=q,
            potential=2 * volts,
            seed=seed,
            cutoff=cutoff,
            spacing=spacing,
            stop=stop,
            rows=rows,
            cols=cols,
            area=area,
            samples=len(pick),
            ions=means[3],
            light=means[5],
            returned=mass @ M.sum(1),
            rho=rho,
            low=low,
            high=high,
            metalStop=final[0],
            lowerStop=final[1],
            upperSideStop=final[2],
            timeout=final[3],
            cold=final[4],
            peakIon=out[:, 3].max(),
            survival1=beginning[1],
            survival6=end[1],
            error=out[:, 10].max(),
        )
        return state, dict(
            M=M.round(7).tolist(),
            ions=records[:, 3].round(7).tolist(),
            light=records[:, 5].round(7).tolist(),
            fraction=mass.round(8).tolist(),
            alive=chance,
        )
