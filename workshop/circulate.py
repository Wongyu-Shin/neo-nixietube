"""Axisymmetric finite volumes, pressure projection and a fixed top stress test.

u(r,z), w(r,z), v(r,z) denote radial, vertical and tangential velocities.
The transported scalar is r v, not v. Both viscosity and inertia exchange
angular momentum through shared faces. No fitted wall drag or vertical
mixing time. The lid blocks normal flow. Compare the pressure on a closed
reference vessel before attempting to infer any free-surface movement.
"""

from ctypes import CDLL, c_double, c_int
from pathlib import Path
from hashlib import sha256
import subprocess
from math import pi
import numpy as np
from scipy.sparse import diags
from scipy.sparse.linalg import splu
from .column import VISC


def compile_solver(folder):
    path = Path(__file__).with_name("current.cpp")
    file = folder / ("current-" + sha256(path.read_bytes()).hexdigest()[:12] + ".so")
    if not file.is_file():
        subprocess.run(
            ["c++", "-std=c++17", "-O3", "-fPIC", "-shared", str(path), "-o", str(file)], check=True
        )
    module = CDLL(str(file.resolve()))
    ints = np.ctypeslib.ndpointer(dtype=np.int32, flags="C_CONTIGUOUS")
    real = np.ctypeslib.ndpointer(dtype=np.float64, flags="C_CONTIGUOUS")
    module.axis_rhs.argtypes = (
        [c_int] * 3 + [ints, ints, real] + [c_double] * 3 + [c_int, c_int, c_double] + [real] * 4
    )
    module.axis_rhs.restype = c_double
    return module


class Flow:
    def __init__(self, folder, b, forcing, lid=False, nu=None, limiter=1.0, wall=False):
        self.b = b
        self.f = compile_solver(folder)
        # Pressure and angular momentum at cell centers; two normal velocities on faces.
        self.S = S = len(b.fullr) + 4
        self.size = size = S * (b.iz.max() + 5)
        self.cid = idx = np.int32((b.iz + 2) * S + b.ir + 2)
        self.r = np.zeros(size)
        self.r[idx] = b.rc
        wet = self.wet = np.zeros((3, size), np.int32)
        wet[2, idx] = 1
        self.i = i = idx[wet[2, idx - 1] == 1]
        self.j = j = idx[wet[2, idx - S] == 1]
        wet[0, i] = 1
        wet[1, j] = 1
        # D stores r div. The pressure operator is symmetric; remove the
        # single arbitrary constant in a connected liquid volume.
        L = b.d @ diags(1 / b.r[: b.cut[2]]) @ b.d.T
        # Gauge at a fully wetted, large-radius cell, away from the axis.
        self.factor = splu(L[:-1, :-1].tocsc(), permc_spec="MMD_AT_PLUS_A", diag_pivot_thresh=0.0)
        self.p = np.zeros(size)
        self.poisson = np.zeros(b.n)
        self.nu = VISC / b.c.rho if nu is None else nu
        self.lid = lid
        self.limiter = limiter
        self.args = (size, S, b.n, idx, wet, self.r, b.dr, b.dz, self.nu, int(lid), int(wall), limiter)
        tau, heat, ar, az = forcing
        self.heat = heat.sum()
        self.net = tau.sum()
        self.scale = 2 * pi * b.dr * b.dz * b.c.rho
        self.mass = b.c.rho * b.vol
        self.motor = np.zeros((3, size))
        self.idle = np.zeros_like(self.motor)
        a = np.zeros(size)
        a[idx] = ar
        self.motor[0, i] = 0.5 * (a[i - 1] + a[i])
        a[idx] = az
        self.motor[1, j] = 0.5 * (a[j - S] + a[j])
        self.motor[2, idx] = tau / self.mass
        self.state = np.zeros_like(self.motor)
        self.rate = np.zeros_like(self.motor)
        self.dt_limit = 0.24 / (self.nu * (b.dr**-2 + b.dz**-2)) if self.nu > 0 else np.inf

    def project(self, state, force):
        rate, p = self.rate, self.p
        i, j = self.i, self.j
        speed = self.f.axis_rhs(*self.args, state, force, rate, self.poisson)
        p[self.cid[:-1]] = self.factor.solve(self.poisson[:-1])
        rate[0, i] -= (p[i] - p[i - 1]) / self.b.dr
        rate[1, j] -= (p[j] - p[j - self.S]) / self.b.dz
        return rate, speed

    def divergence(self, state):
        # Faces in D are sorted along z then r.
        f = np.concatenate([state[0, self.i], state[1, self.j]])
        return self.b.d @ f / self.b.rc

    def spin(self, state):
        return state[2, self.cid] / self.b.rc

    def properties(self, state):
        b = self.b
        u, w, q = state
        vt = q[self.cid] / b.rc
        vr = (u[self.cid] + u[self.cid + 1]) * 0.5
        vz = (w[self.cid] + w[self.cid + self.S]) * 0.5
        return vr, vz, vt

    def simulate(self, duration, on=True, sample=24, cfl=0.44, dtmax=0.001, field_hz=0.0):
        """Second-order explicit midpoint, divergence projection on both stages."""
        force = self.motor if on else self.idle
        count = round(duration * sample)
        assert count > 0
        stride = duration / count
        state = self.state
        limit = min(self.dt_limit, dtmax)
        t = 0.0
        n = 0
        weight = self.b.vol / (self.b.vol @ self.b.rc**2)
        for j in range(1, count + 1):
            # Uniform time-averaged slip, updated once per output interval.
            # For a weak homogeneous two-pole field torque varies as slip.
            if field_hz and on:
                omega = np.dot(weight, state[2, self.cid])
                slip = 1.0 - omega / (2 * pi * field_hz)
                force = self.motor * slip
                force[:2] *= slip
            end = stride * j
            while end > t + 1.0e-12:
                s, u = self.project(state, force)
                dt = min(end - t, limit, cfl / (u + 1.0e-12))
                if not np.isfinite(u) or dt < 1.0e-8 and end - t > 1.0e-7:
                    raise ArithmeticError((u, t))
                rate, _ = self.project(state + 0.5 * dt * s, force)
                state += dt * rate
                t += dt
                n += 1
            yield end, n
