"""Gravity load and oil drainage after a display has stopped.

An axisymmetric local test on a flat witness surface. Gravity sets the
total normal load. The default matches to a volume-conserving hydrostatic
cap. An optional fixed curvature supplies a simpler control. Lengths
in the solver are normalized by sphere radius, pressure by gamma/a,
time by 12 mu a/gamma (no slip at both interfaces). Positive load presses
the drop down. No solid contact, rupture, adhesion or oxide rheology.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
import numpy as np
from scipy.linalg import solve_banded

from .orbit import G, RHO
from .orbit_cap import Cap, limit
from .orbit_season import fluid


@dataclass(frozen=True)
class Seat:
    d: float = 4.0
    oil: int = 10
    t: float = 25.0
    gamma: float = 0.52
    mobile: bool = False

    def scales(self):
        rho, mu = fluid(self.oil, self.t)
        a = self.d * 0.0005
        g = G * 0.001
        force = 4 * math.pi / 3 * a**3 * (RHO["metal"] - rho) * g
        if self.gamma <= 0 or a <= 0 or force <= 0:
            raise ValueError("interfacial or gravity scales")
        load = force / (2 * math.pi * a * self.gamma)
        return {
            "a": a,
            "rho": rho,
            "mu": mu,
            "speed": force / (6 * math.pi * a * mu),
            "force": force,
            "load": load,
            "clock": 12 * mu * a / (self.gamma * (4 if self.mobile else 1)),
            "scale": self.gamma / a,
        }


class Film:
    """Annular finite volumes, implicit in both pressure and gap.

    The outer curvature flux fixes the pressure integral exactly. Use
    mixed unknowns to avoid cancellation of a fourth-order stencil in
    the open part of the domain. No differencing of the remote contact
    angle in time is required.
    """

    def __init__(self, n=360, b=0.85, curved=True, kappa=2.0, bo=None, catalog_size=33):
        if not isinstance(n, int) or n < 16 or not 0 < b < 1 or kappa <= 0:
            raise ValueError("grid")
        self.n = n
        self.b = b
        self.k = kappa
        self.dr = b / n
        self.face = np.arange(1, n) * self.dr
        self.r = (np.arange(n) + 0.5) * self.dr
        self.v = self.r * self.dr
        self.curved = curved
        self.cap = Cap(bo, b, self.dr, catalog_size) if bo is not None else None

    def init(self, load, height=0.05, core=0.78):
        # Compatible, smooth initial pressure vanishing at the edge.
        p = (1.0 - (self.r / self.b) ** 2) / (1.0 + (self.r / core) ** 2) ** 2
        p *= load / (self.v @ p)
        s = np.cumsum((self.k - p) * self.v)[:-1] / self.face
        if self.curved:
            if np.any(abs(s) >= 1):
                raise ValueError("initial slope")
            s = s / np.sqrt(1 - s * s)
        h = np.r_[0.0, self.dr * np.cumsum(s)]
        h += height - h.min()
        if self.cap:
            for _ in range(40):
                K = self.cap.boundary(h, self.v)[0]
                s = np.cumsum((K - self.cap.bo * h - p) * self.v)[:-1] / self.face
                if self.curved:
                    if np.any(abs(s) >= 1):
                        raise ValueError("initial slope")
                    s = s / np.sqrt(1 - s * s)
                fresh = np.r_[0.0, self.dr * np.cumsum(s)]
                fresh += height - fresh.min()
                error = np.max(abs(fresh - h))
                h = fresh
                if error < 1e-12:
                    break
            else:
                raise ArithmeticError("hydrostatic initial constraint")
        return h, p

    def surface(self, h):
        grad = np.diff(h) / self.dr
        if not self.curved:
            return grad, np.ones_like(grad)
        a = 1 / np.sqrt(1 + grad**2)
        return grad * a, a**3

    def step(self, h0, p0, dt, load, old=None, dtprev=None, stress=None):
        # BDF2 on the nonuniform time grid, with a first-order start.
        if dt <= 0 or h0.min() <= 0:
            raise ValueError("step")
        if old is None:
            alpha = 1.0
            ref = h0
        else:
            k = dt / dtprev
            alpha = (1 + 2 * k) / (1 + k)
            ref = h0 + k * k / (1 + 2 * k) * (h0 - old)
        n = self.n
        h = h0.copy()
        p = p0.copy()
        vf = self.face / self.dr
        v = self.v
        out = self.b**2 * self.k / 2 - load
        if self.curved and abs(out) >= self.b:
            raise ValueError("outer matching circle")
        K = self.k
        # In the coupled problem the cap depends only on the last
        # height and the volume integral of the entire film.
        bo = self.cap.bo if self.cap else 0.0
        if self.cap:
            sensitivity = np.zeros((2, n))
            sensitivity[0] = 2 * v
            sensitivity[0, -1] -= self.b**2
            sensitivity[1, -1] = 1.0
            rhs = np.zeros((2 * n, 3))
        mat = np.zeros((6, 2 * n))
        res = np.empty((n, 2))
        c = v * alpha / dt
        for iteration in range(30):
            tilt, tan = self.surface(h)
            curvature = self.face * tilt
            left, right = h[:-1], h[1:]
            # Exact resistance integral across a linearly varying gap.
            inv = 1 / (left + right)
            strength = vf * 2 * left**2 * right**2 * inv
            flux = strength * np.diff(p)
            q = -2 * n * h[-1] ** 3 * p[-1]
            if self.cap:
                K, out, dK, dout, *_ = self.cap.boundary(h, v)
            res[:, 0] = v * (K - bo * h - p)
            if stress is not None:
                attraction, gradient = stress(h)
                res[:, 0] += v * attraction
            res[:-1, 0] -= curvature
            res[1:, 0] += curvature
            res[-1, 0] -= out
            res[:, 1] = c * (h - ref)
            res[:-1, 1] -= flux
            res[1:, 1] += flux
            res[-1, 1] -= q

            # Row at radial node i is (curvature, volume balance).
            # Interleaved H,P unknowns have 3 lower and 2 upper bands.
            stiff = vf * tan
            H = mat[2, ::2]
            H[0] = 0
            H[1:] = stiff
            H[:-1] += stiff
            H -= bo * v
            if stress is not None:
                H += v * gradient
            mat[4, :-2:2] = -stiff
            mat[0, 2::2] = -stiff
            mat[1, 1::2] = -v
            a = flux * (2 / left - inv)
            b = flux * (2 / right - inv)
            dh = mat[3, 0::2]
            dh[:] = c
            dh[:-1] -= a
            dh[1:] += b
            dh[-1] -= 3 * q / h[-1]
            mat[5, :-2:2] = a
            mat[1, 2::2] = -b
            dp = mat[2, 1::2]
            dp[0] = 0.0
            dp[1:] = strength
            dp[:-1] += strength
            dp[-1] += 2 * n * h[-1] ** 3
            mat[4, 1:-2:2] = -strength
            mat[0, 3::2] = -strength
            # Scale volume equations by a local inverse conductance
            # through row scaling so curvature cannot drown thin-film flux.
            weights = 1 / np.maximum(dp + c * h, 1.0e-30)
            mat[3, ::2] *= weights
            mat[2, 1::2] *= weights
            mat[5, :-2:2] *= weights[1:]
            mat[1, 2::2] *= weights[:-1]
            mat[4, 1:-2:2] *= weights[1:]
            mat[0, 3::2] *= weights[:-1]
            res[:, 1] *= weights
            if self.cap:
                # A rank-two update restores global volume and curvature
                # coupling to a banded mixed system (Woodbury identity).
                rhs[:, 0] = -res.ravel()
                rhs[::2, 1] = v * dK
                rhs[-2, 1] -= dout
                rhs[::2, 2] = v * bo
                tmp = solve_banded((3, 2), mat, rhs, check_finite=False)
                z = sensitivity @ tmp[::2, :]
                delta = tmp[:, 0] - tmp[:, 1:] @ np.linalg.solve(
                    np.eye(2) + z[:, 1:], z[:, 0]
                )
            else:
                delta = solve_banded((3, 2), mat, -res.ravel(), check_finite=False)
            rh = delta[::2] / h
            slow = max(1.0, -2 * rh.min())
            h += delta[::2] / slow
            p += delta[1::2] / slow
            if max(abs(rh).max(), abs(delta[1::2]).max() / (1 + abs(p).max())) < 2e-9:
                return h, p, iteration + 1
        raise ArithmeticError("Newton did not converge")


def lateral(f, h):
    i = int(h.argmin())
    if i == 0 or i == len(h) - 1:
        return h[i], 0.0 if not i else f.r[i]
    a, b, c = h[i - 1 : i + 2]
    k = a + c - 2 * b
    dx = 0.5 * (a - c) / k if k > 0 else 0.0
    return b - 0.5 * k * dx * dx, f.r[i] + dx * f.dr


def solve(
    seat=Seat(),
    n=360,
    *,
    b=None,
    curved=True,
    kappa=None,
    height=0.05,
    core=3.0,
    catalog_size=33,
    times=(0.0, 0.01, 0.1, 1.0, 10.0, 60.0, 600.0, 3600.0, 28800.0),
    fraction=0.04,
    stop=0.0,
):
    sc = seat.scales()
    load = sc["load"]
    bo = 1.5 * load
    shape = limit(bo)
    if b is None:
        b = min(0.91, shape["r"] + 0.27)
    f = Film(
        n,
        b,
        curved,
        shape["k"] if kappa is None else kappa,
        bo if kappa is None else None,
        catalog_size,
    )
    h, p = f.init(load, height, core)
    t = 0.0
    clock = sc["clock"]
    maxiter = 0
    steps = 0
    dt0 = None
    old = None
    saves = []
    for end in times:
        if end < t:
            raise ValueError("time samples")
        while end - t > 1.0e-12 * max(1, end):
            available = end - t
            dt = min(fraction * (t + 0.01), available)
            if dt0:
                dt = min(dt, 1.9 * dt0)
            if 0.5 * available < dt < available * 0.99999:
                dt = 0.5 * available
            if dt > available * 0.99999:
                dt = available
            while True:
                try:
                    a1, p1, it = f.step(
                        h,
                        p,
                        dt / clock,
                        load,
                        old,
                        None if dt0 is None else dt0 / clock,
                    )
                    break
                except ArithmeticError:
                    if dt < 1.0e-10:
                        raise
                    dt *= 0.5
            steps += 1
            maxiter = max(maxiter, it)
            dt0 = dt
            old, h, p = h, a1, p1
            t += dt
        hmin, pos = lateral(f, h)
        row = dict(
            time=end,
            center=h[0] * sc["a"] * 1e6,
            gap=hmin * sc["a"] * 1e6,
            r=pos * sc["a"] * 1e3,
            peak=p.max() * sc["scale"],
            force=f.v @ p / load,
            steps=steps,
            maxiter=maxiter,
        )
        if f.cap:
            K, out, _, _, volume, k, z, hb = f.cap.boundary(h, f.v)
            row.update(
                curvature=K,
                apex=k,
                height=z * sc["a"] * 1000,
                volumeError=volume + b * b * hb - 2 * f.v @ h - 4 / 3,
                edgeError=out + f.cap.bo * (f.v @ h) + load - 0.5 * f.b**2 * K,
            )
        saves.append((row, h.copy(), p.copy()))
        if row["gap"] <= stop:
            break
    return f, saves
