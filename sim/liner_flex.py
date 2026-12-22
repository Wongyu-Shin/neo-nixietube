"""Geometrically nonlinear, isotropic Föppl-von Kármán plate screening.

Out-of-plane simple supports. In-plane displacements vanish at all edges.
The capillary loads come from a fixed flat parallel-plate liquid shape.
The membrane cannot decide where a moving contact line is pinned.
"""

import argparse
import json
from functools import lru_cache
import numpy as np
from numpy.polynomial.legendre import leggauss
from scipy.optimize import minimize
from .distribution import WEB
from .liner_plate import Plate
from .gallium import G
from .pulse_report import write
from .feedback_report import csvfile

E0, NU0, RHO_F = 480e6, 0.45, 2150.0


@lru_cache(maxsize=8)
def shape(name, gap):
    data = json.loads((WEB / "bridge.json").read_text())
    return next(
        z
        for group in data["shapes"]
        if group["label"] == name
        for z in group["rows"]
        if z["gap"] == gap
    )


class Expansion:
    def __init__(self, n, quad=None):
        self.n = n
        self.plate = p = Plate(n)
        q, w = leggauss(quad or 4 * n + 2)
        phase = np.pi * 0.5 * (q[:, None] + 1) * np.arange(1, n + 1)
        self.s = np.sin(phase)
        self.dx = np.cos(phase) * p.ax
        self.dy = self.dx * p.A / p.B
        self.area = p.A * p.B / 4
        self.dA = np.outer(w, w) * self.area
        self.k2 = p.ax[:, None] ** 2 + (p.ax[None, :] * p.A / p.B) ** 2
        self.k = np.sqrt(self.k2)

    def spatial(self, x, y, w):
        return self.plate.evaluate(w[:, ::2], x, y)


@lru_cache(maxsize=4)
def basis(n, quad):
    return Expansion(n, quad)


class System:
    def __init__(
        self,
        n,
        h,
        T,
        side="lower",
        label="clean",
        x=2.0,
        dp=0.0,
        g=3.0,
        E=E0,
        nu=NU0,
        sag=True,
        quad=None,
    ):
        self.b = b = basis(n, quad)
        self.h = h
        self.nu = nu
        self.side = side
        self.x = x / 1000
        self.mass = (
            RHO_F * G * h * 0.001 * (1 if side == "lower" else -1) if sag else 0.0
        )
        self.tension = T
        self.pressure = dp + self.mass
        self.C = E * h * 0.001 / (1.0 - nu**2)
        self.D = self.C * (h * 0.001) ** 2 / 12.0
        self.plate = b.area * (self.D * b.k2 * b.k2 + T * b.k2)
        self.Q = np.zeros((n, n))
        rhs = self.pressure * b.plate.uniform
        if label is not None:
            (disc, ring), _ = b.plate.deposit(shape(label, g), side, self.x)
            rhs = rhs + disc + ring
        self.Q[:, ::2] = rhs * b.area
        # Parameters are amplitudes in units of sqrt(1 microjoule/stiffness).
        self.ref = 1e-6
        H = self.C * b.area * b.k2
        self.scale = np.sqrt(self.ref / np.stack([H, H, self.plate]))
        self.zeros = np.zeros(n * n * 3)
        self.flat = self.Q / self.plate

    def physical(self, q):
        return self.scale * q.reshape(self.scale.shape)

    def energy(self, q, **kwargs):
        b = self.b
        s, dx, dy = b.s, b.dx, b.dy
        u, v, w = self.physical(q)
        a = dx @ w @ s.T
        c = s @ w @ dy.T
        ex = dx @ u @ s.T + 0.5 * a * a
        ey = s @ v @ dy.T + 0.5 * c * c
        shear = s @ u @ dy.T + dx @ v @ s.T + a * c
        nx = self.C * (ex + self.nu * ey)
        ny = self.C * (ey + self.nu * ex)
        nxy = 0.5 * self.C * (1 - self.nu) * shear
        stretch = 0.5 * np.sum(b.dA * (nx * ex + ny * ey + nxy * shear))
        if kwargs.get("detail"):
            mean = (nx + ny) * 0.5 + self.tension
            radius = np.sqrt(0.25 * (nx - ny) ** 2 + nxy**2)
            return dict(
                stretch=stretch / self.ref,
                bend=0.5 * b.area * self.D * np.sum(b.k2**2 * w * w) / self.ref,
                tension=0.5 * b.area * self.tension * np.sum(b.k2 * w * w) / self.ref,
                external=np.sum(w * self.Q) / self.ref,
                minimum=(mean - radius).min(),
                maximum=(mean + radius).max(),
                slope=np.hypot(a, c).max(),
                strain=np.maximum(abs(ex), abs(ey)).max(),
            )
        nx *= b.dA
        ny *= b.dA
        nxy *= b.dA
        du = dx.T @ nx @ s + s.T @ nxy @ dy
        dv = s.T @ ny @ dy + dx.T @ nxy @ s
        dw = (
            self.plate * w
            - self.Q
            + dx.T @ (a * nx + c * nxy) @ s
            + s.T @ (c * ny + a * nxy) @ dy
        )
        grad = (np.stack([du, dv, dw]) * self.scale).ravel() / self.ref
        value = (np.sum((0.5 * self.plate * w - self.Q) * w) + stretch) / self.ref
        return value, grad

    def solve(self):
        sol = minimize(
            self.energy,
            self.zeros,
            jac=True,
            method="L-BFGS-B",
            options=dict(maxiter=900, ftol=2e-15, gtol=1e-9, maxcor=12),
        )
        grad = np.linalg.norm(sol.jac)
        assert grad < 1e-5, (sol.message, grad)
        w = self.physical(sol.x)[2]
        self.coefficients = w
        # Symmetry around y=0; v is antisymmetric, w is symmetric.
        assert abs(w[:, 1::2]).max() < 1e-11
        d = self.energy(sol.x, detail=True)
        # Scale u,v by t² and w by t. At a stationary solution the derivative
        # of the total potential with respect to t must vanish.
        residual = abs(
            4 * d["stretch"] + 2 * (d["tension"] + d["bend"]) - d["external"]
        )
        assert residual < 2e-5
        axis = np.linspace(-0.0175, 0.0175, 141)
        yy = np.linspace(0, 0.0125, 51)
        field = self.b.spatial(axis, yy, w)
        d.update(
            center=self.b.spatial(self.x, 0.0, w).item(),
            flat=self.b.spatial(self.x, 0.0, self.flat).item(),
            peak=abs(field).max(),
            high=field.max(),
            low=field.min(),
            pressure=self.pressure,
            residual=residual,
            grad=grad,
            iterations=sol.nit,
        )
        return d, field[:, 0]


def slope_test():
    s = System(8, 0.1, 0)
    rng = np.random.default_rng(521)
    v = rng.normal(size=s.zeros.shape) * 0.03
    e = rng.normal(size=v.shape)
    diff = (s.energy(v + 1e-6 * e)[0] - s.energy(v - 1e-6 * e)[0]) / 2e-6
    exact = s.energy(v)[1] @ e
    assert abs(diff - exact) < 1e-6 * max(1.0, abs(exact))
    return abs(diff - exact)


def samples(n=23):
    for h in (0.05, 0.1, 0.25):
        for T in (0.0, 5.0, 20.0, 50.0):
            for dp in (-10.0, -2.0, 0.0, 2.0, 10.0):
                yield dict(n=n, h=h, T=T, dp=dp)
    for label in ("af", "advance", "recede"):
        for T in (0.0, 20.0):
            yield dict(n=n, h=0.1, T=T, label=label)
    for x in (0.0, 8.0):
        for T in (0.0, 20.0):
            yield dict(n=n, h=0.1, T=T, x=x)
    for E, nu in [(300e6, 0.45), (700e6, 0.45), (E0, 0.36), (E0, 0.49)]:
        yield dict(n=n, h=0.1, T=0, E=E, nu=nu)
    for g in (2.8, 2.9, 3.1, 3.2):
        for T in (0.0, 20.0):
            yield dict(n=n, h=0.1, T=T, g=g)
    for n1 in (7, 11, 15, 31, 39):
        for T in (0.0, 20.0):
            yield dict(n=n1, h=0.1, T=T)
    for T in (0.0, 20.0):
        yield dict(n=n, h=0.1, T=T, sag=False)
        yield dict(n=n, h=0.1, T=T, quad=6 * n)
        yield dict(n=n, h=0.1, T=T, label=None)


def execute(config):
    items = (
        dict(label="clean", x=2.0, dp=0.0, g=3.0, E=E0, nu=NU0, sag=True, quad=None)
        | config
    )
    info = {}
    profiles = {}
    for side in ("lower", "upper"):
        body = System(side=side, **items)
        d, axis = body.solve()
        info[side] = d
        profiles[side] = np.round(axis, 4).tolist()
    return items | info | {
        "gap_um": info["lower"]["center"] + info["upper"]["center"]
    }, profiles


def main():
    from concurrent.futures import ThreadPoolExecutor

    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=1)
    cli.add_argument("--probe", action="store_true")
    a = cli.parse_args()
    error = slope_test()
    cases = list(samples())
    if a.probe:
        cases = [cases[i] for i in (2, 22, 27, 32, 37, 42, 86, 88, 90)]
    rows = []
    profiles = []
    flat = []
    with ThreadPoolExecutor(max_workers=a.jobs) as pool:
        for j, (row, p) in enumerate(pool.map(execute, cases)):
            rows.append(row)
            profiles.append(p)
            flat.append(
                {k: v for k, v in row.items() if not isinstance(v, dict)}
                | {
                    f"{side}_{k}": v
                    for side in ("lower", "upper")
                    for k, v in row[side].items()
                }
            )
            print(
                j,
                row["n"],
                row["h"],
                row["T"],
                round(row["gap_um"], 3),
                *(
                    round(row["lower"][k], 4)
                    for k in (
                        "center",
                        "flat",
                        "minimum",
                        "maximum",
                        "slope",
                        "iterations",
                    )
                ),
                flush=True,
            )
    if not a.probe:
        write("liner-flex", dict(rows=rows, profiles=profiles, diff=error))
        csvfile("liner-flex", flat)


if __name__ == "__main__":
    main()
