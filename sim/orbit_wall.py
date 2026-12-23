"""Mobility of a torque-free sphere inside a finite no-slip drum.

Solve a steady exterior Stokes problem by point forces in the excluded
solid regions. Coordinates in mm. Force units are 6*pi*mu*a, so that
unit forcing gives unit speed for an unconfined no-slip sphere. A shear-free
spherical boundary is a second limiting case with zero inner viscosity.
"""

from __future__ import annotations
import math
import numpy as np
from scipy.linalg import cho_factor, cho_solve, solve
from .orbit import L, R, material
from .pulse_report import write
from .feedback_report import csvfile


def walls(n, offset=0.0, phase=0.0, caps_only=False):
    """Collocation points on radial and axial surfaces. Sources outside."""
    if n < 1:
        return np.empty((0, 3))

    def ring(k, r, z):
        q = np.arange(k) * (2 * np.pi / k) + phase
        return np.stack((r * np.cos(q), r * np.sin(q), z + q * 0.0), axis=1)

    rows = []
    if not caps_only:
        for k in range(n):
            rows.append(ring(6 * n, R + offset, (k + 0.5 - n / 2) * L / n))
    for sign in (1.0, -1.0):
        for k in range(n):
            rows.append(ring(6 * k + 3, R * (k + 0.5) / n, sign * (L / 2 + offset)))
    return np.vstack(rows)


def sphere(n):
    """Fibonacci lattice."""
    j = np.arange(n) + 0.5
    angle = math.pi * (3 - math.sqrt(5)) * j
    z = 1.0 - 2 * j / n
    r = np.sqrt(1.0 - z * z)
    return np.stack((r * np.cos(angle), r * np.sin(angle), z), axis=1)


def green(p, q, normals=None, a=1.0):
    """Stokeslets and (optionally) normal velocity + tangential traction.

    For each source F use (I/|r| + rr^T/|r|^3)F, without 1/(8*pi*mu).
    Traction divided by mu uses -6 (n.r) rr^T F / |r|^5.
    """
    out = np.empty((len(p) * 3, len(q) * 3))
    for i in range(0, len(p), 96):
        v = p[i : i + 96, None, :] - q[None, :, :]
        w = 1.0 / np.sqrt(np.einsum("ijk,ijk->ij", v, v))
        u = v * w[:, :, None]
        tensor = u[:, :, :, None] * u[:, :, None, :]
        g = (tensor + np.eye(3)) * w[:, :, None, None]
        if normals is not None:
            normal = normals[i : i + 96]
            projection = normal[:, None, :, None] * normal[:, None, None, :]
            h = (
                -6.0
                * a
                * tensor
                * (w * w * np.einsum("ijd,id->ij", u, normal))[:, :, None, None]
            )
            g = projection @ (g - h) + h
        out[3 * i : 3 * (i + len(v))] = g.transpose(0, 2, 1, 3).reshape(len(v) * 3, -1)
    return out


def cross(x):
    """Matrix C with C @ v = x cross v."""
    return np.cross(x[:, None, :], np.eye(3)).transpose(0, 2, 1).reshape(-1, 3)


class Chamber:
    def __init__(self, n=6, offset=1.35, extra=2, penalty=3e-5, shape=None):
        self.n = n
        self.offset = offset
        self.penalty = penalty
        self.shape = shape or (lambda p: p)
        self.p = self.shape(walls(n + extra if n else 0))
        self.q = self.shape(walls(n, offset * R / max(n, 1)))
        if n:
            self.coeff = green(self.p, self.q)
            gram = self.coeff.T @ self.coeff
            gram.flat[:: 1 + len(gram)] += penalty**2
            self.system = cho_factor(gram, overwrite_a=True, check_finite=False)

    def driving(self, func):
        # Additional velocity fields induced by prescribed wall motion,
        # in the same collocation system as the force mobility solve.
        self.wall_speed = func
        self.forcing = cho_solve(
            self.system, self.coeff.T @ func(self.p), check_finite=False
        )
        return self

    def mobility(
        self,
        a,
        r=0.0,
        z=0.0,
        nodes=88,
        gap=0.44,
        free=False,
        audit=True,
        *,
        y=0.0,
        full=False,
    ):
        if min(R - math.hypot(r, y), L / 2 - abs(z)) <= a or not 0 < gap < 1:
            raise ValueError("location")
        center = np.array([r, y, z])
        unit = sphere(nodes)
        p = center + a * unit
        q = center + gap * a * unit
        norm = unit if free else None
        block = green(p, q, norm, a)
        if self.n:
            response = cho_solve(
                self.system, self.coeff.T @ green(self.p, q), check_finite=False
            )
            block -= green(p, self.q, norm, a) @ response
        columns = 3 if free else 6
        N = 3 * nodes
        system = np.zeros((N + columns, N + columns))
        system[:N, :N] = 0.75 * a * block
        ident = np.tile(np.eye(3), (nodes, 1))
        system[N : N + 3, :N] = ident.T
        if free:
            system[:N, N:] = -(unit[:, :, None] * unit[:, None, :]).reshape(-1, 3)
        else:
            system[:N, N : N + 3] = -ident
            system[:N, N + 3 :] = cross(unit)
            system[N + 3 :, :N] = -cross(unit).T
        extra = getattr(self, "forcing", None)
        rhs = np.zeros((N + columns, 3 + (extra.shape[1] if extra is not None else 0)))
        rhs[N : N + 3, :3] = np.eye(3)
        if extra is not None:
            rhs[:N, 3:] = -green(p, self.q, norm, a) @ extra
        sol = solve(system, rhs, check_finite=False)
        M = sol[N : N + 3]
        if not audit:
            return M
        # Independent points. Measure both boundary errors relative to the
        # unbounded no-slip translation speed and use mu*U/a for stress.
        strengths = sol[:N]

        def check(points, normal=None):
            answer = green(points, q, normal, a) @ strengths
            if self.n:
                answer -= green(points, self.q, normal, a) @ response_force
            answer *= 0.75 * a
            if extra is not None:
                answer[:, 3:] += green(points, self.q, normal, a) @ extra
            return answer

        if self.n:
            response_force = response @ strengths
            test = self.shape(walls(self.n + 4, phase=0.057))
            errors = check(test)
            wall = abs(errors[:, :3]).max()
            if extra is not None:
                driven = errors[:, 3:] - self.wall_speed(test)
        else:
            wall = 0.0
        u2 = sphere(nodes * 2 + 1)
        surface = check(center + a * u2, u2 if free else None)
        if free:
            surface -= (u2[:, :, None] * u2[:, None, :]).reshape(-1, 3) @ M
        else:
            surface -= np.tile(M, (len(u2), 1)) - cross(u2) @ sol[N + 3 :]
        residual = abs(surface[:, :3]).max()
        other = {}
        if extra is not None:
            other = dict(
                response=M[:, 3:].T.flatten(),
                wallDrive=abs(driven).max(),
                rmsDrive=float(np.sqrt(np.mean(driven * driven))),
                boundaryDrive=abs(surface[:, 3:]).max(),
            )
            M = M[:, :3]
        if full:
            outside = (
                -0.75 * a * response_force
                if self.n
                else np.empty((0, strengths.shape[1]))
            )
            if extra is not None:
                outside[:, 3:] += extra
            other.update(
                matrix=M,
                sources=np.vstack((q, self.q)),
                forces=np.vstack((0.75 * a * strengths, outside)),
            )
        return dict(
            **other,
            n=self.n,
            nodes=nodes,
            nouter=len(self.p),
            offset=self.offset,
            penalty=self.penalty,
            gap=gap,
            r=r,
            z=z,
            a=a,
            free=free,
            rx=M[0, 0],
            ry=M[1, 1],
            rz=M[2, 2],
            xz=M[0, 2],
            zx=M[2, 0],
            reciprocity=abs(M - M.T).max(),
            wall=wall,
            boundary=residual,
            total=abs(strengths).max(),
            magnitude=float(abs(sol).max()),
        )


POSITIONS = (0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 13.0, 14.0, 15.0, 16.0)


def run():
    from scipy.optimize import brentq
    from .orbit_flow import factors

    def speed(d, kind="air"):
        return abs(material(kind, d)["u"])

    samples = []
    summary = []
    errors = []

    def plate(wall, free):
        v = speed(2.0, "metal") * factors(1.0, 0.0, 0.0, wall)[0]
        d = brentq(
            lambda d: (
                speed(d) * factors(d / 2, 0.0, 0.0, wall)[0] * (1 + 0.5 * free) - v
            ),
            2.0,
            5.0,
        )
        return dict(wall=wall, free=free, value=v, d=d)

    comparisons = [plate(w, f) for w in range(3) for f in (False, True)]
    for res in (6, 8, 10):
        chamber = Chamber(res, 2.25)
        checked = {}

        def get(d, r, free):
            key = (d, r, free)
            if key not in checked:
                row = chamber.mobility(d / 2, r, nodes=144, gap=0.34, free=free)
                checked[key] = row
                samples.append(row)
            return checked[key]

        target = get(2.0, 0.0, False)["ry"] * speed(2.0, "metal")
        catalog = [("metal", 2.0, False), ("air", 4.0, False)]
        for free in (False, True):

            def func(d):
                return (
                    0.5
                    * np.trace(
                        chamber.mobility(
                            d / 2, 0.0, nodes=144, gap=0.34, free=free, audit=False
                        )[:2, :2]
                    )
                    * speed(d)
                    - target
                )

            match = (
                brentq(func, 3.1, 3.45, xtol=0.000002)
                if free
                else brentq(func, 4.2, 4.4, xtol=0.000002)
            )
            catalog.append(("clean" if free else "match", match, free))
            errors.append(dict(n=res, free=free, u=target, d=match))
            if res == 8:
                comparisons.append(dict(wall=3, free=free, value=target, d=match))
        print(res, target, catalog, flush=True)
        for kind, d, free in catalog:
            rows = []
            v = speed(d, "metal" if kind == "metal" else "air")
            for r in POSITIONS if res == 8 else (0.0, 14.0, 16.0):
                row = get(d, r, free)
                rows.append(
                    dict(
                        r=r,
                        radial=row["rx"],
                        tangent=row["ry"],
                        axial=row["rz"],
                        wall=row["wall"],
                        sphere=row["boundary"],
                        reciprocity=row["reciprocity"],
                    )
                )
            if res == 8:
                summary.append(dict(name=kind, d=d, u=v, free=free, profile=rows))
    csvfile("orbit-mobility", samples)
    csvfile("orbit-diameter", errors)
    csvfile("orbit-walls", comparisons)
    write(
        "orbit-wall",
        dict(profiles=summary, calibrations=errors, comparison=comparisons),
    )
    print(
        "non-collocation errors",
        max(x["wall"] for x in samples),
        max(x["boundary"] for x in samples),
    )


if __name__ == "__main__":
    run()
