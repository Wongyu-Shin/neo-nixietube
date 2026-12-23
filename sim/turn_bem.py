"""Axisymmetric electrostatic check of the local field approximation.

The liquid conductor is a floating closed surface in oil. Glass occupies
the lower half-space. The free charge on the glass is prescribed. Collocate
on conical frusta. Compare shape-derivative interactions with direct
integration of Maxwell stress on the complete drop. All distances in mm.
"""

from __future__ import annotations
import numpy as np
from scipy.special import ellipkm1, ellipe
from scipy.interpolate import CubicSpline
from .turn_field import EPS0, OIL, NU
from .turn_cap import cap_path


def green(r, s, z, vertical=False):
    """Potential (V/pC) or axial derivative from an azimuthally uniform ring."""
    d2 = (r + s) ** 2 + z * z
    a2 = (r - s) ** 2 + z * z
    c = 1 / (2 * np.pi**2 * OIL * EPS0 * np.sqrt(d2))
    if vertical:
        return -c * z * ellipe(1 - a2 / d2) / a2
    return c * ellipkm1(a2 / d2)


def nodes(band, rmax, gap, scale):
    a, b = band.radius - band.width / 2, band.radius + band.width / 2
    if not 0 < a < b < rmax:
        raise ValueError("band crosses cap")
    grid = np.linspace(0, rmax, 60001)
    # Equalize integrated inverse spacing, preserving both band edges.
    dist = np.minimum(abs(grid - a), abs(grid - b))
    step = (
        np.minimum(
            0.060,
            np.minimum(
                0.37 * dist + 0.26 * gap, 0.022 + 0.085 * abs(grid - band.radius)
            ),
        )
        / scale
    )
    t = np.r_[0, np.cumsum(1 / (step[1:] + step[:-1]) * 2 * np.diff(grid))]
    pins = np.interp([0, a, b, rmax], grid, t)
    sets = [
        np.linspace(x, y, int(np.ceil(y - x)) + 1)[1:] for x, y in zip(pins, pins[1:])
    ]
    return np.interp(np.r_[0.0, *sets], t, grid)


def shape(case, profile, band, scale=1.0):
    f = case.f
    mm = case.sc["a"] * 1000
    *_, k, top, hb = f.cap.boundary(profile, f.v)
    X = np.r_[0.0, f.r, f.b] * mm
    height = CubicSpline(X, np.r_[profile[0], profile, hb] * mm)
    gap = min(
        height(
            np.linspace(band.radius - band.width / 2, band.radius + band.width / 2, 129)
        )
    )
    r = nodes(band, X[-1], gap, scale)
    cap = cap_path(f.cap.bo, k, f.b, int(120 * scale) + 1)
    points = np.vstack(
        (
            np.column_stack((r, height(r))),
            mm * np.column_stack((cap[-2::-1, 0], top - cap[-2::-1, 1])),
        )
    )
    points[-1, 0] = 0.0
    return points


def sources(x, weights, segments):
    r, z = segments.T
    ra, rb = r[:-1], r[1:]
    za, zb = z[:-1], z[1:]
    mid = 0.5 * (ra + rb)
    for u, v in zip(x, weights):
        s = (1 - u) * ra + u * rb
        yield s, (1 - u) * za + u * zb, v * s / mid


def panels(surface, band, metal=(40.0, 0.0, -40.0), order=6, nu=NU):
    if surface[:, 1].min() <= 0 or np.any(surface[1:-1, 0] <= 0):
        raise ValueError("surface")
    r, z = (0.5 * (surface[1:] + surface[:-1])).T
    area = 2 * np.pi * r * np.linalg.norm(np.diff(surface, axis=0), axis=1)
    projected = np.pi * np.diff(surface[:, 0] ** 2)
    n = len(r)
    H = np.zeros((n, n))
    derivative = np.zeros_like(H)
    x, w = np.polynomial.legendre.leggauss(order)
    x, w = (1.0 + x) / 2, w / 2
    # The collocation singularity is logarithmic at the middle of each panel.
    # Desingularize the diagonal by mapping each half with u^4.
    u, v = np.polynomial.legendre.leggauss(order * 2)
    u, v = (u + 1) / 2, v / 2
    diagonal = np.zeros(n)
    grad = np.zeros(n)
    for s, t, y in sources(
        np.r_[0.5 * (1 - u**4), 0.5 * (1 + u**4)], np.tile(2 * u**3 * v, 2), surface
    ):
        # Wide bands may span many gap heights. Resolve the narrow
        # image contribution on the same sub-panels as the self term.
        diagonal += y * (green(r, s, z - t) - nu * green(r, s, z + t))
        grad -= y * nu * green(r, s, z + t, True)
    for s, t, y in sources(x, w, surface):
        a = r[:, None]
        c = z[:, None]
        D = green(a, s, c - t)
        np.fill_diagonal(D, 0.0)
        H += y * (D - nu * green(a, s, c + t))
        derivative -= nu * y * green(a, s, c + t, True)
    H[np.diag_indices(n)] = diagonal
    derivative[np.diag_indices(n)] = grad
    a, b = band.radius - band.width / 2, band.radius + band.width / 2
    tr = np.linspace(a, b, max(13, int(np.ceil(band.width / z.min())) + 1))
    sheet = np.column_stack((tr, 0 * tr))
    sheetV = np.zeros(n)
    sheetGrad = np.zeros(n)
    for s, t, y in sources(x, w, sheet):
        q = -band.q * (1 - nu) * y * np.diff(tr**2) / (b * b - a * a)
        sheetV += green(r[:, None], s, z[:, None]) @ q
        sheetGrad += green(r[:, None], s, z[:, None], True) @ q
    # Unit equipotential response plus the grounded solution for the fixed sheet.
    unit, fixed = np.linalg.solve(H, np.column_stack((np.ones(n), -sheetV))).T
    result = []
    for amount in metal:
        potential = (amount - sum(fixed)) / sum(unit)
        Q = potential * unit + fixed
        sigma = Q / area
        stress = 1.0e-3 * sigma**2 / (2 * EPS0 * OIL)
        attraction = 1.0e-3 * Q @ (derivative @ Q + sheetGrad)
        result.append(
            (
                dict(
                    panels=n,
                    charge=amount,
                    V=potential,
                    metalError=abs(sum(Q) - amount),
                    residual=max(abs(H @ Q + sheetV - potential)),
                    force=stress @ projected,
                    energyForce=attraction,
                    peak=max(stress),
                    location=r[np.argmax(stress)],
                    maxField=max(abs(sigma)) * 1.0e-3 / (EPS0 * OIL),
                    cap=sum(unit),
                    grounded=sum(fixed),
                ),
                np.column_stack((r, z, sigma, stress)),
            )
        )
    return result


class Coupling:
    """Advance the electrostatic subproblem once per accepted oil state.

    Use linear extrapolation in time for the new traction. Integrate it
    over the exact projected cell boundaries. Compare the actual and
    predicted forcing after advancing to track the splitting error.
    """

    def __init__(self, case, band, scale=1.0, order=5):
        self.case = case
        self.band = band
        self.scale = scale
        self.order = order
        self.t = None
        self.history = []
        self.zeros = np.zeros_like(case.h)
        self.capture(0.0, case.h)

    def predict(self, t):
        pre = (
            self.value
            if self.old is None
            else np.maximum(
                0.0, self.value + (self.value - self.old) * ((t - self.t) / self.dt)
            )
        )
        return pre * np.exp(-2 * t / self.band.lifetime)

    def __call__(self, t):
        out = self.predict(t)
        return lambda h: (out, self.zeros)

    def capture(self, t, h):
        c = self.case
        f = c.f
        mesh = shape(c, h, self.band, self.scale)
        row, q = panels(mesh, self.band, metal=(self.band.q,), order=self.order)[0]
        n = len(mesh) - (int(120 * self.scale) + 1)
        a = mesh[: n + 1, 0] ** 2
        # All inner projected areas are positive. Use a monotone cumulative
        # interpolant to map constant panel stresses to the finer film grid.
        from scipy.interpolate import PchipInterpolator

        A = (np.arange(f.n + 1) * (f.dr * c.sc["a"] * 1.0e3)) ** 2
        A[-1] = a[-1]
        acc = np.r_[0.0, np.cumsum(q[:n, 3] * np.diff(a))]
        est = np.diff(PchipInterpolator(a, acc)(A)) / np.diff(A)
        new = est / c.sc["scale"]
        delta = 0.0
        fade = np.exp(-2 * t / self.band.lifetime)
        if self.t is not None:
            delta = (f.v @ abs(self.predict(t) - new * fade)) / c.sc["load"]
            self.dt = t - self.t
            self.old = self.value
        else:
            self.old = None
        self.t, self.value = t, new
        lift = c.sc["force"] * 1.0e6
        self.history.append(
            dict(
                t=t,
                n=row["panels"],
                gap=h.min() * c.sc["a"] * 1.0e6,
                front=(f.v @ new) * fade / c.sc["load"],
                whole=row["force"] * fade / lift,
                energy=row["energyForce"] * fade / lift,
                field=row["maxField"] * np.sqrt(fade),
                volts=row["V"] * np.sqrt(fade),
                error=delta,
            )
        )

    def monitor(self, row, f, h, p):
        if row["t"]:
            self.capture(row["t"], h)
