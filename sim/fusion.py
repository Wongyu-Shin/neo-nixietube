"""Constrained capillary relaxation of two equal, already touching metal drops.

Distances in mm. Quarter symmetry, cell-centred finite volumes, no imposed
time scale. This is the gradient path of a free energy, not a Navier-Stokes
prediction of coalescence speed. The metallic bridge is an initial condition.
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from scipy.ndimage import laplace, label
from scipy.spatial import cKDTree
from scipy.special import expit

if __package__:
    from .gallium import ANGLES, G, GAMMA, RHO, profile
else:
    from gallium import ANGLES, G, GAMMA, RHO, profile


def fraction(u):
    return u * u * (3 - 2 * u)


class Capillary:
    """Ginzburg–Landau energy, Young wall term and hydrostatic potential."""

    def __init__(self, dx=0.1, eps=None, mass=0.5, surface="soda", gravity=G):
        self.dx = dx
        self.eps = eps if eps else dx
        self.mass = mass
        self.theta = sum(ANGLES[surface]) / 2
        self.cos = math.cos(math.radians(self.theta))
        self.k = RHO * gravity / GAMMA * 1.0e-6
        self.target = 1.0e6 * mass / RHO
        self.x, self.y, self.z = [
            (np.arange(round(edge / dx)) + 0.5) * dx for edge in (6.6, 4.4, 5.6)
        ]
        self.offset = -self.k * self.z
        self.offset[0] += self.cos / dx
        self.dt = 0.135 * dx**2 / self.eps
        self.gravity = gravity

    def initial(self, pair=True):
        r, z, _, _ = profile(
            self.mass / (2 if pair else 1), self.theta, gravity=self.gravity, count=2401
        )
        # Bare metal bridge. Both interfaces of a hypothetical oxide film
        # have already failed. Do not use this as a test for skin rupture.
        p = r.max() - 0.12 if pair else 0
        radial = np.hypot(self.x[:, None] - p, self.y)
        tree = cKDTree(np.c_[r, z])
        points = np.array(np.broadcast_arrays(radial[:, :, None], self.z))
        distance = tree.query(np.moveaxis(points, 0, -1))[0]
        inside = (radial[:, :, None] < np.interp(self.z, z[::-1], r[::-1])) & (
            self.z <= z[0]
        )
        distance[inside] *= -1
        lo, hi = -0.5, 0.5
        for _ in range(34):
            shift = (lo + hi) / 2
            u = expit((shift - distance) / self.eps)
            if self.volume(u) > self.target:
                hi = shift
            else:
                lo = shift
        return u

    def volume(self, u):
        return fraction(u).sum() * 4 * self.dx**3

    def energy(self, u):
        # In units of gamma * mm^2. For the planar logistic solution
        # integral(6 [eps |grad u|²/2 + u²(1-u)²/(2 eps)]) = 1.
        grad = sum((np.diff(u, axis=i) ** 2).sum() for i in range(3)) / self.dx**2
        surface = 3 * (self.eps * grad + ((u * (1 - u)) ** 2).sum() / self.eps)
        external = -(fraction(u) * self.offset).sum()
        return (surface + external) * 4 * self.dx**3 * GAMMA  # microjoules

    def advance(self, u):
        # Natural boundary condition: zero exterior flux plus the variation
        # of -cos(theta) h(u) integrated over the solid wall.
        q = u * (1 - u)
        v = u + self.dt * (
            self.eps * laplace(u, mode="nearest") / self.dx**2
            + q * ((2 * u - 1) / self.eps + self.offset)
        )
        # A scalar pressure multiplier enforces the nonlinear volume
        # constraint to floating point accuracy after every step.
        p = 0.0
        for _ in range(6):
            residual = self.target / (4 * self.dx**3) - fraction(v).sum()
            if abs(residual) < 1.0e-11 * self.target / (4 * self.dx**3):
                break
            correction = residual / (6 * (v * (1 - v) * q).sum())
            v += correction * q
            p += correction
        else:
            raise ArithmeticError("volume constraint did not converge")
        if v.min() < -1.0e-8 or v.max() > 1 + 1.0e-8:
            raise ArithmeticError("phase outside physical bounds")
        return v, p / self.dt

    def dimensions(self, u):
        def axis_extent(values, axis):
            j = np.where(values >= 0.5)[0]
            if not j.size:
                return 0.0
            i = j[-1]
            return axis[i] + self.dx * (values[i] - 0.5) / (values[i] - values[i + 1])

        return dict(
            volume=self.volume(u),
            energy=self.energy(u),
            length=2 * axis_extent(u[:, 0].max(axis=1), self.x),
            width=2 * axis_extent(u.max(axis=(0, 2)), self.y),
            height=axis_extent(u.max(axis=(0, 1)), self.z),
            neck=2 * axis_extent(u[0].max(axis=1), self.y),
            pieces=int(label(u > 0.5)[1]) * (1 if u[0].max() > 0.5 else 2),
        )

    def benchmark(self):
        r, z, vol, b = profile(self.mass, self.theta, gravity=self.gravity)
        return dict(
            height=z[0],
            diameter=2 * r.max(),
            foot=2 * r[-1],
            volume=vol,
            pressure=2 / b + self.k * z[0],
        )


def run(directory, dx=0.1, eps=None, steps=4000, count=145, **kw):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    model = Capillary(dx, eps, **kw)
    out = dict(
        dx=model.dx,
        eps=model.eps,
        dt=model.dt,
        theta=model.theta,
        mass=model.mass,
        reference=model.benchmark(),
        steps=steps,
        frames=[],
    )
    u = model.initial()
    pressure = 0.0
    report = np.unique(np.rint(np.linspace(0, 1, count) ** 1.9 * steps).astype(int))
    old = model.energy(u)
    worst = 0.0
    i = 0
    for n in range(steps + 1):
        if n:
            u, pressure = model.advance(u)
        if n % 10 == 0 or n in report:
            e = model.energy(u)
            assert e <= old + 1.0e-9
            old = e
            worst = max(worst, abs(model.volume(u) / model.target - 1))
        if n in report:
            data = dict(i=i, step=n, pressure=pressure, **model.dimensions(u))
            out["frames"].append(data)
            if i % 20 == 0 or n == steps:
                print(n, {k: round(float(v), 5) for k, v in data.items()}, flush=True)
            np.save(directory / f"u-{i:03d}.npy", np.asarray(u, dtype=np.float32))
            i += 1
    out["drift"] = worst
    (directory / "run.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print("Reference", model.benchmark(), "drift", worst, flush=True)
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder")
    parser.add_argument("--steps", type=int, default=4000)
    parser.add_argument("--frames", type=int, default=145)
    parser.add_argument("--dx", type=float, default=0.1)
    parser.add_argument("--eps", type=float)
    parser.add_argument("--surface", choices=list(ANGLES), default="soda")
    a = parser.parse_args()
    run(a.folder, a.dx, a.eps, a.steps, a.frames, surface=a.surface)
