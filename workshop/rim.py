"""DCT-Galerkin rocking test. Local dry-friction constraints at equal arcs.

Nonlinear capillary area and linear potential-flow inertia on the reference
meniscus. Fully resolved electrical body forces at rest. Static skin strength
and motion of the electrical domain are not silently fitted into this model.
"""

from ctypes import c_double, c_int, CDLL
from hashlib import sha256
from math import pi
from pathlib import Path
import subprocess
import os
import numpy as np
from .meniscus import Glass
from .rock import Slosh, RADIUS, DEPTH
from .ripple import Basin
from .polebeat import project, remap, product


def compile_solver(folder):
    path = Path(__file__).with_name("rimstick.cpp")
    file = folder / ("rock-" + sha256(path.read_bytes()).hexdigest()[:12] + ".so")
    if not file.exists():
        tmp = file.with_suffix("." + str(os.getpid()) + ".so")
        subprocess.run(
            ["c++", "-std=c++17", "-O3", "-fPIC", "-shared", str(path), "-o", str(tmp)], check=True
        )
        tmp.replace(file)
    module = CDLL(str(file.resolve()))
    real = np.ctypeslib.ndpointer(dtype=np.float64, flags="C_CONTIGUOUS")
    module.rock_step.argtypes = [c_int] * 6 + [c_double] * 2 + [real] * 16
    module.rock_step.restype = c_int
    return module


def grid(n):
    return (np.arange(n) + 0.5) * pi / n


class Rim:
    def __init__(self, folder, n=8, count=10, r=40, metal=Glass(radius=RADIUS), height=DEPTH):
        self.n = n
        self.l = count
        self.r = r
        self.t = 2 * n
        self.metal = metal
        self.solver = compile_solver(folder)
        self.waves = [Basin(r, metal, height, round_end=False)]
        self.waves.extend(Slosh(r, m, metal, height) for m in range(1, n))
        self.ref = g = self.waves[1]
        self.modes = np.array([b.modes[:, :count] for b in self.waves])
        self.freq = np.array([b.freq[:count] for b in self.waves])
        self.x = g.x
        self.top = g.top
        self.limit = g.limit[0] * 2 / n
        assert self.limit > 0 and abs(g.limit[0] - g.limit[1]) < 1.0e-12
        D = grid(n)
        self.phase = np.cos(np.outer(D, np.arange(n)))
        self.E = (self.phase[:, :, None] * self.modes[None, :, -1]).reshape(n, n * count)
        theta = np.outer(grid(self.t), np.arange(n))
        x = self.x
        rad = 0.5 * (x[1:] + x[:-1])
        dr = np.diff(x)
        slope = np.diff(self.modes, axis=1) / dr[None, :, None]
        arc = (self.modes[:, 1:] + self.modes[:, :-1]) * (
            -0.5 * np.arange(n)[:, None, None] / rad[None, :, None]
        )
        self.area = [
            slope.transpose(1, 0, 2),
            arc.transpose(1, 0, 2),
            np.cos(theta),
            np.sin(theta),
            np.diff(self.top) / dr,
            2 * pi / self.t * metal.sigma * rad * dr,
        ]

    def attach(self, base):
        self.base = base
        self.projection = []
        b = base.b
        contact_map = remap(b, self.ref)
        for i, g in enumerate(self.waves):
            if i == 0:
                vel = np.stack([g.u[:, 0], 0 * g.u[:, 1], g.u[:, 1]], axis=1)
                # The zero-order domain has a small height offset at finite n.
                op = remap(b, g)
            else:
                vel = g.u
                op = contact_map
            self.projection.append(
                np.array([op.T @ (g.dv[:, None] * vel[:, k, : self.l]) for k in range(3)])
            )

    def loads(self, f=1800.0, difference=6.8, A=3.0, V=12.0):
        a, z1 = self.base.odd(f)
        b, z2 = self.base.even(f - difference)
        drive, mon = self.base.force(f, f - difference, A, V)
        a = {k: v * mon[0] for k, v in a.items()}
        b = {k: v * mon[1] for k, v in b.items()}
        self.dc = np.zeros((self.n, self.l))
        self.beat = np.zeros_like(self.dc, complex)
        for m, W in enumerate(self.projection):
            if m == 0:
                F = (product(a, a, 0, False) + product(b, b, 0, False)).real
                F[:, 1] = 0.0
            elif m % 2 == 0:
                F = (project(a, a, m, False) + project(b, b, m, False)).real
            else:
                F = project(a, b, m)
            if not np.any(F):
                continue
            value = np.einsum("dij,id->j", W, F)
            if m % 2:
                self.beat[m] = value
            else:
                self.dc[m] = value
        np.testing.assert_allclose(drive[: self.l], self.beat[1], rtol=1.0e-9, atol=1.0e-16)
        return mon

    def advance(self, dt, drive, hz, loss=0.005, nonlinear=True, window=1.0):
        n, count = self.n, self.l
        length = len(drive)
        assert drive.shape == (length, n, count)
        drag = np.array([g.drag(2 * pi * hz, loss)[:count, :count] for g in self.waves])
        inv = np.linalg.inv(
            drag + np.array([np.diag(2.0 / dt + 0.5 * dt * omega**2) for omega in self.freq])
        )
        et = self.E.T.reshape(n, count, n)
        dual = (inv @ et).reshape(n * count, n)
        mat = self.E @ dual
        assert np.linalg.eigvalsh(mat).min() > 0
        args = [self.freq**2, inv, self.E, dual, mat, drag, *self.area, drive]
        hist = np.empty((length, n, count))
        reaction = np.empty((length, n))
        stats = np.empty((length, 8))
        status = self.solver.rock_step(
            n,
            count,
            self.r,
            self.t,
            length,
            int(nonlinear),
            dt,
            self.limit * window,
            *(np.ascontiguousarray(a, dtype=float) for a in args),
            hist,
            reaction,
            stats,
        )
        if status != 0:
            raise ArithmeticError(
                (
                    "slip" if status < 0 else "area",
                    abs(status),
                    np.max(stats[: abs(status) - 1, 6:], initial=0),
                )
            )
        return hist, reaction, stats

    def drive(self, hz, per=96, cycles=20, loss=0.005, nonlinear=True, window=1.0, phase=0.0, dc=True):
        t = (np.arange(per * cycles) + 0.5) / per
        loads = (np.exp(-2j * pi * t + phase * 1j)[:, None, None] * self.beat).real
        if dc:
            loads += self.dc
        return self.advance(1 / (hz * per), loads, hz, loss, nonlinear, window)

    def heights(self, hist, theta=None):
        """Surface heights in mm relative to the equilibrium meniscus."""
        phi = self.phase if theta is None else np.cos(np.outer(theta, np.arange(self.n)))
        surfaces = np.einsum("tnk,nrk->ntr", hist, self.modes)
        return np.einsum("an,ntr->tar", phi, surfaces) * 1000

    def trace(self, hist):
        return hist.reshape(-1, self.n * self.l) @ self.E.T * 1000

    def examine(self, solution, samples):
        hist, reaction, stats = solution
        y = self.trace(hist[-samples:])
        p = self.heights(hist[-samples:])
        work = stats[:, 1:4].sum(0)
        err = abs(stats[:, 4:6]).sum(0)
        total = work[0]
        check = err / max(abs(total), 1.0e-15)
        span = np.ptp(y, axis=0)
        return np.r_[
            span.max(),
            span.mean(),
            np.ptp(p, axis=0).max(),
            np.min(self.top * 1000 + p),
            stats[-1, 0] * 1.0e6,
            work * 1.0e6,
            check,
            stats[:, 6:].max(0),
        ]
