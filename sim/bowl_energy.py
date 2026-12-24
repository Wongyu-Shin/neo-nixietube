"""Test four passive force laws against the motion in S3.

All four use exactly the same initial angle, radius and late reference.
No force is inferred from differentiating the noisy contours. The state
uses time divided by sqrt(ell/g), angle in radians, and force in mg.
"""

from dataclasses import dataclass, replace, asdict

import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import least_squares

from .bowl_sources import time_ms

G = 9.80665
DENSITY = 6400.0  # kg/m^3, nominal Galinstan
START = 42
STOP = 96
FAMILIES = {
    "speed": ([0], [[0.9]]),
    "time": ([1, 2], [[2.0, 2.0], [0.4, 0.35]]),
    "path": ([1, 3], [[3.0, 8.0], [1.0, 3.0]]),
    "both": ([1, 2, 3], [[3.0, 0.6, 7.0], [1.5, 2.0, 1.0]]),
}


@dataclass(frozen=True)
class Setup:
    # begin in ms. first and ref in degrees. len_mm and vol_ul are conditional.
    begin: float
    first: float
    ref: float
    len_mm: float
    vol_ul: float
    inertia: float = 1.0
    initial: float = 0.0

    @property
    def mass(self):
        return self.vol_ul * DENSITY * 1e-9

    @property
    def length(self):
        return 1e-3 * self.len_mm

    @property
    def clock(self):
        return np.sqrt(self.length / G)

    @property
    def energy(self):
        return self.mass * G * self.length

    def scale(self):
        return dict(
            **asdict(self),
            mg=self.mass * 1e6,
            unitMs=1000 * self.clock,
            nJ=self.energy * 1e9,
        )


def observed(records, wall, key="phi"):
    t = np.array([d["ms"] for d in records])
    x = np.array([d.get(key, np.nan) for d in records])
    # Late record is used for a conditional reference, not determined vertical.
    ref = x[96:].mean()
    peaks = []
    for j, k in [(38, 46), (55, 63), (67, 76), (77, 86)]:
        u = j + np.argmax(abs(x[j:k] - ref))
        pts = np.arange(u - 2, u + 3)
        c = np.polyfit(t[pts] - t[u], x[pts], 2)
        dt = -c[1] / (2 * c[0])
        peaks.append([t[u] + dt, np.polyval(c, dt)])
    length = np.median([d["length"] for d in records[96:]]) / wall.ppm
    volume = np.median([d["volume"] for d in records[96:]]) / wall.ppm**3
    return x, Setup(*peaks[0], ref, length, volume), peaks


def advance(s, pars, times, initial=None, tol=8e-9):
    """One effective internal length for the unconnected experiment."""
    b, k, lam, mu = pars

    def ode(t, z):
        x, v, u = z
        return v, (-np.sin(x) - b * v - k * u) / s.inertia, v - (lam + mu * abs(v)) * u

    if initial is None:
        initial = [np.radians(s.first - s.ref), 0, s.initial]
    t = times / (1000 * s.clock)
    sol = solve_ivp(
        ode, [0, t[-1]], initial, t_eval=t, method="DOP853", rtol=tol, atol=tol * 0.1
    )
    if not sol.success:
        raise ArithmeticError(sol.message)
    return sol.y


def rms(a):
    return np.sqrt(np.mean(a**2))


def fit(s, measured, family, until=69):
    indexes = np.arange(START, STOP)
    times = time_ms(93, indexes) - s.begin
    target = measured[indexes]
    n = until + 1 - START
    cols, starts = FAMILIES[family]

    def par(q):
        b = np.zeros(4)
        b[cols] = q
        return b

    def fun(q):
        line = advance(s, par(q), times[:n])[0]
        return np.degrees(line) + s.ref - target[:n]

    # The outer optimization is local. Compare starts on the same fitting interval.
    results = [
        least_squares(
            fun,
            a,
            bounds=(0, np.array([5.0, 40.0, 40.0, 40.0])[cols]),
            diff_step=2e-5,
            xtol=1e-6,
            ftol=1e-7,
            max_nfev=110,
        )
        for a in starts
    ]
    best = min(results, key=lambda f: f.cost)
    sol = par(best.x)
    curve = s.ref + np.degrees(advance(s, sol, times)[0])
    err = curve - target
    return dict(
        law=family,
        until=until,
        pars=sol,
        train=rms(err[:n]),
        test=rms(err[n:]),
        largest=np.max(abs(err[n:])),
        pred=curve,
        atBound=bool(best.active_mask.any()),
    )


def compare(records, wall):
    observed_phi, s, peaks = observed(records, wall)
    variants = []
    for name, config, values in [
        ("main", s, observed_phi),
        ("vertical", replace(s, ref=0), observed_phi),
        ("ball", replace(s, inertia=1.4), observed_phi),
        ("preload", replace(s, initial=0.10), observed_phi),
        ("reverse", replace(s, initial=-0.10), observed_phi),
        ("short", replace(s, len_mm=s.len_mm * 0.9), observed_phi),
        ("long", replace(s, len_mm=s.len_mm * 1.1), observed_phi),
    ]:
        for k in FAMILIES if name == "main" else ["speed", "both"]:
            for end in (59, 69, 79) if name == "main" else (69,):
                variants.append(dict(case=name, **fit(config, values, k, end)))
    for key in ["axis", "horizontal", "plane"]:
        y, c, _ = observed(records, wall, key)
        variants.append(dict(case=key, **fit(c, y, "both", 69)))
    par = next(
        x["pars"]
        for x in variants
        if x["case"] == "main" and x["law"] == "both" and x["until"] == 69
    )
    return dict(setup=s.scale(), peaks=peaks, variants=variants), s, par
