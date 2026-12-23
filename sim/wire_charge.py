"""Monte Carlo residence coupled back into the retainer-panel Poisson solve.

The source is the number of electrons leaving all faces of the hot
filaments per second multiplied by e, *before* space-charge return.
"""

import ctypes as ct
from pathlib import Path
from dataclasses import dataclass
from functools import lru_cache, cached_property
import numpy as np
from scipy.integrate import cumulative_trapezoid
from scipy.constants import epsilon_0

from .filament import emission, Wire
from .wire_grid import Layout
from .wire_view import Cloud
from .electron import data, DENSITY
from .wire_trace import glyphs


@lru_cache(maxsize=2)
def native(folder):
    f = ct.CDLL(str(Path(folder).resolve() / "steady.so")).steady_paths
    f.argtypes = [ct.c_int, ct.c_uint64] + [ct.c_void_p] * 18
    f.restype = ct.c_int
    xs = np.fromfile(folder / "wide.bin").reshape(70001, 50)
    loss = np.fromfile(folder / "loss.bin").reshape(48)
    return f, xs, loss


@dataclass(frozen=True)
class Beam:
    torr: float = 12.0
    digit: int = 4
    current: float = 175.0  # peak emitted microampere during read
    stop: float = 650.0  # ns
    mobility: float = 1.0
    diffusion: float = 1.0
    age: float = 20000.0  # ns after front
    size: float = 1.0
    copies: int = 24
    mode: int = 0
    layout: Layout = Layout(count=3, pitch=2.4, feet="rail", lip=15.3)

    def __post_init__(self):
        a = self.layout
        if not (
            0 <= self.digit <= 9
            and 0 < self.torr <= 100
            and self.current >= 0
            and self.stop > 0
            and self.mobility > 0
            and self.diffusion >= 0
            and self.age > 0
            and self.size > 0
            and self.copies >= 0
            and self.mode in (0, 1)
            and a.vertical
            and 0 <= a.bias <= a.volt <= 30
        ):
            raise ValueError("invalid source")

    @cached_property
    def wire(self):
        a = self.layout
        width = a.rear + a.gap + a.after
        height = a.after - a.width / 2
        radius = 2 * width / np.pi * np.sin(np.pi * height / width)
        return Wire(
            length_mm=a.span[1] * 2,
            core_um=round(1000 * a.width - 2, 5),
            cells=a.span[1] * 20,
            torr=self.torr,
            radius_mm=radius if a.wall is not None else 1.5,
        )

    @cached_property
    def thermal(self):
        a = self.layout
        w = self.wire
        t, _ = w.steady()
        T = np.interp(a.domain()[1], w.x * 1000, t)
        cdf = cumulative_trapezoid(emission(T), x=a.domain()[1], initial=0)
        return T, cdf / cdf[-1]

    def paths(self, folder, s, phi, n, seed, launch=None):
        a = self.layout
        group = a.select(self.digit)[0]
        if n < 1 or s.a != a or s.inv.shape != phi.shape:
            raise ValueError("particle grid")
        start = (
            np.flatnonzero(s.filaments).astype(np.int32).reshape(a.centers.shape)[group]
        )
        if launch is None:
            T, cdf = self.thermal
            count, fraction = a.count, 0.5
        else:
            T, cdf, fraction = launch
            if (
                a.count != 2
                or not 0 < fraction < 1
                or T.shape != (2, s.ny)
                or cdf.shape != T.shape
                or not np.all(cdf[:, -1] == 1.0)
                or not np.all(cdf[:, 0] == 0.0)
                or np.any(np.diff(cdf, axis=1) < 0)
            ):
                raise ValueError("unbalanced launch")
            count = -a.count
        f, xs, loss = native(folder)
        grid = np.zeros(s.inv.shape)
        ions = np.zeros_like(grid)
        metal = np.zeros(grid.shape, dtype=np.uint8)
        metal[s.planes[:2]] = s.anode >= 0
        log = np.zeros((n, 26))
        scores = np.empty((22 * n + 4096, 7))
        rate = np.zeros(2)
        shape = np.array(
            [
                s.nx,
                s.ny,
                s.nz,
                s.planes[2],
                s.side,
                s.roof,
                s.planes[0],
                count,
                self.copies,
                self.mode,
                len(scores),
            ],
            np.int32,
        )
        params = np.array(
            [
                s.h,
                self.torr,
                self.stop,
                self.mobility,
                self.diffusion,
                self.age,
                self.size,
                fraction,
            ]
        )
        args = [
            shape,
            params,
            s.x,
            s.z,
            s.filaments,
            metal,
            phi,
            start,
            cdf,
            T,
            xs,
            loss,
            grid,
            ions,
            log,
            scores,
            rate,
            s.bars,
        ]
        assert all(
            x.flags.c_contiguous
            and (
                x.dtype == float
                or x is shape
                or x is start
                or x is s.filaments
                or x is metal
                or x is s.bars
            )
            for x in args
        )
        code = f(n, seed, *(x.ctypes.data for x in args))
        if code or not np.isfinite(log).all():
            raise ArithmeticError(
                f"path {code} invalid, scores {rate[1]}/{len(scores)}, {log[code - 1, :14] if code > 0 else code}"
            )
        log[:, 8] += s.y[0]
        log[:, 1] += s.y[0]
        # time conservation in ns per primary
        ion = log[:, 6] == 17
        total = log[:, 14:19].sum(axis=1)
        if np.any(total != 1 + ion) or log[:, 11].max() > 1.0e-6:
            raise ArithmeticError("electron conservation")
        t0, t1 = grid.sum() / n, ions.sum() / n
        err = max(abs(t0 - log[:, 4].mean()), abs(t1 - log[:, 19].mean()))
        if err > 1.0e-7 or grid.min() < -1.0e-5 or ions.min() < -1.0e-5:
            raise ArithmeticError(f"residence {err:g}")
        visible = (log[:, 6] >= 6) & (log[:, 6] <= 15)
        events = log[visible][:, [0, 1, 2, 6, 7, 8]]
        analog = Cloud(a, self.digit, self.torr, n, events, data(folder)[1])
        direct, _ = analog.project().capture()
        scored = scores[: int(rate[1])]
        scored[:, [1, 5]] += s.y[0]
        energy = scored[:, 3]
        probs = (
            xs[(energy * 100).astype(int), 6:16]
            * (self.torr * DENSITY * np.sqrt(energy) / rate[0])[:, None]
        )
        weights = probs @ analog.levels[6:16]
        scene = Cloud(
            a, self.digit, self.torr, n, scored[:, :6], analog.levels, weights
        )
        view = scene.project()
        metrics, front = view.capture()
        core = metrics["core"]
        bysource = np.bincount(
            scored[:, 6].astype(int), view.flux * view.core, minlength=n
        )
        sem = np.std(bysource, ddof=1) * np.sqrt(n) if n > 1 else 0.0
        lum = self.current * core / (8 * np.pi * glyphs()[self.digit].area)
        r = dict(
            n=n,
            seed=seed,
            ns=t0,
            ions=t1,
            birth=int(ion.sum()),
            estimated=log[:, 24].sum(),
            seeds=log[:, 25].sum(),
            rear=log[:, 21].mean(),
            face=log[:, 22].mean(),
            side=log[:, 23].mean(),
            analog=direct["core"],
            scores=len(scored),
            tails=log[:, 20].sum(),
            energy=log[:, 11].max(),
            residual=err,
            hits=log[:, 14:19].mean(axis=0),
            trials=len(events),
            cd=lum,
            sem=sem,
            ne=self.current * t0 * 0.001,
            ni=self.current * t1 * 0.001,
            back=grid[: s.planes[0]].sum() / max(1.0, n * t0),
            **metrics,
        )
        # uA times ns is 10^-15 C. Volumes are in mm.
        ions -= grid
        ions *= self.current * 1.0e-12 / (n * epsilon_0)
        return ions, r, scene, front, analog
