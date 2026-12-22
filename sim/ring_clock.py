"""Contact age on a retreating annulus and non-parametric survival bounds.

The clock is local. A point near the contact line can be fresh even when
the stage has been moving for a long time. This file does not infer actual
Ga charge chemistry from the simulated electrostatic field.
"""

from __future__ import annotations
from dataclasses import replace
from math import pi
import numpy as np
from scipy.optimize import linprog
from .ring_design import PATH, design, departure
from .rim import refined
from .rings import _sample
from .feedback_report import csvfile
from .pulse_report import write


class Clock:
    def __init__(self, cell=PATH, step=0.01, max_h=3.3, first=2.22):
        dep = departure(cell)
        h = np.unique(np.r_[dep, np.arange(first, max_h, step), max_h])
        r = np.array([cell.state(x)["points"][[0, -1], 0] for x in h])
        self.knots = []
        for k in (0, 1):
            valid = h >= dep[k]
            b = r[valid, k]
            b[0] = cell.state(cell.start)["points"][-k, 0]
            if np.any(np.diff(b) >= 0):
                raise ValueError("not a retreating footprint")
            self.knots.append((h[valid], b))
        self.dep = dep


class Segment:
    """A piecewise-linear FE weighting curve integrated with exact 2πr measure."""

    def __init__(self, d, clock, side=0, channel=0):
        m = d.mesh
        self.h = m.cell.height
        self.side = side
        self.channel = channel
        self.alpha = -d.T[channel, 3 * channel]
        self.net = d.neutral[channel] * d.c
        h, b = clock.knots[side]
        if self.h <= h[0]:
            raise ValueError("contact has not retreated")
        a, z = m.cur[side], m.old[side]
        if not a < z:
            raise ValueError("no dry track")
        # Insert the actual mesh endpoint (no interpolation error at age 0).
        h, b = h[(h < self.h - 1e-10) & (b > a)], b[(h < self.h - 1e-10) & (b > a)]
        self.heights = np.r_[h, self.h]
        self.radii = np.r_[b, a]
        face = m.faces[side]
        x = m.r[side]
        wt = d.field[face, :6] @ d.T[channel]
        # Include the zeros to integrate positive and negative parts separately.
        j = np.nonzero(wt[:-1] * wt[1:] < 0)[0]
        zeros = x[j] - wt[j] * np.diff(x)[j] / np.diff(wt)[j]
        r = np.unique(
            np.r_[self.radii, x[(x > a) & (x < z)], zeros[(zeros > a) & (zeros < z)]]
        )
        self.r = r
        self.w = np.interp(r, x, wt)
        self.ages = self.h - np.interp(r, self.radii[::-1], self.heights[::-1])
        self._cache = [self.primitive(sign) for sign in (1, -1)]

    def primitive(self, sign):
        y = np.maximum(0.0, self.w * sign)
        x = self.r[:-1]
        delta = np.diff(self.r)
        slope = np.diff(y) / delta
        # Integral, from x to x+dr, of 2πr [y(x) + slope (r-x)].
        c = 2 * pi * np.array([x * y[:-1], (y[:-1] + x * slope) / 2, slope / 3])
        ends = delta * (c[0] + delta * (c[1] + delta * c[2]))
        return c, np.r_[0.0, np.cumsum(ends)]

    def cumulative(self, age_ms, rate, hold_ms=0.0):
        if not rate > 0 or hold_ms < 0:
            raise ValueError("invalid clock")
        h = self.h - np.maximum(np.array(age_ms) - hold_ms, 0.0) * rate * 0.001
        r = np.interp(h, self.heights, self.radii)
        j = np.clip(np.searchsorted(self.r, r, side="right") - 1, 0, len(self.r) - 2)
        t = r - self.r[j]
        return np.array(
            [
                base[j] + t * (c[0, j] + t * (c[1, j] + t * c[2, j]))
                for c, base in self._cache
            ]
        )

    def prompt(self, limit, rate, hold_ms):
        """K(τ)=aτ²+bτ³ on the very first linear element. Return a·limit².
        The first mass variable counts ∫(τ/limit)² dμ, eliminating the
        artificial freedom to excite every measurement independently near 0."""
        if hold_ms >= limit:
            return 0.0
        if (
            hold_ms > 0
            or self.ages[1] * 1000 / rate < limit
            or abs(self.w[0]) > 1.0e-10
        ):
            raise ArithmeticError("choose a smaller first lifetime interval")
        dx = self.r[1] - self.r[0]
        return (
            pi
            * self.r[0]
            * (self.w[1] / dx)
            * (dx * limit * rate / (1000 * self.ages[1])) ** 2
        )

    def quadrature(self, rate, hold_ms=0.0, n=10):
        x, w = np.polynomial.legendre.leggauss(n)

        def interp(y):
            return y[:-1, None] + (1 + x[None, :]) * 0.5 * np.diff(y)[:, None]

        ages = interp(self.ages) * 1000 / rate + hold_ms
        amounts = pi * interp(self.r) * interp(self.w) * np.diff(self.r)[:, None] * w
        return ages.ravel(), amounts.ravel()


def bound(p, n, signal, noise, edges, at, prompt):
    """Outer LP. Each non-negative monotone decay is a mixture of steps.
    Bin k contains lifetimes (edges[k], edges[k+1]]. Endpoint values bound
    every integral in that bin, including discontinuous survival curves.
    """
    if not (np.all(np.diff(edges) > 0) and edges[0] == 0 and np.isposinf(edges[-1])):
        raise ValueError("lifetime partition")
    if not all(t in edges for t in at):
        raise ValueError("put query dates on bin edges")
    lower = p[:, :-1] - n[:, 1:]
    upper = p[:, 1:] - n[:, :-1]
    end = p[:, 1] - n[:, 1]
    lower[:, 0] = np.minimum(end, prompt)
    upper[:, 0] = np.maximum(end, prompt)
    A = np.vstack((lower, -upper))
    rhs = np.r_[signal + noise, noise - signal]
    magnitude = np.maximum(np.max(abs(A), axis=0), 1.0e-15)

    def extreme(c):
        # For free prompt components scale by signal, never by the large
        # invisible charge. Constrain the objective dynamic range as well.
        scale = 1 / np.maximum(magnitude, abs(c) * 1.0e-5)
        obj, mat = c * scale, A * scale
        for method in ("highs-ds", "highs-ipm"):
            sol = linprog(
                obj,
                mat,
                b_ub=rhs,
                bounds=(0.0, None),
                method=method,
                options={
                    "primal_feasibility_tolerance": 1.0e-8,
                    "dual_feasibility_tolerance": 1.0e-8,
                },
            )
            if sol.status in (0, 2, 3):
                break
        if sol.status == 2:
            return np.nan
        if sol.status == 3:
            return -np.inf
        if not sol.success:
            raise ArithmeticError((sol.message, t, len(p), c.sum()))
        return sol.fun

    out = []
    for t in at:
        cost = (edges[:-1] >= t).astype(float)
        lo = extreme(cost)
        out.append([lo, np.inf if t == 0 and np.isfinite(lo) else -extreme(-cost)])
    return np.array(out)


DATES = np.array([0, 0.1, 0.5, 1, 2, 5, 10, 20, 50, 100, 200.0])
RATES = [2.0, 5.0, 10.0, 20.0, 50.0]
DWELL = [2.0, 10.0, 50.0, 200.0]
POSITIONS = np.round(np.arange(2.25, 3.201, 0.05), 4)


def trajectory(c, step=0.01, depth=10):
    out = []
    clock = Clock(c, step)
    for h in POSITIONS:
        d = refined(replace(c, height=h), depth)
        s = Segment(d, clock)
        witness = Segment(d, clock, 1, 0)
        s.cross = sum(witness.cumulative(np.inf, 1))
        # This is a *conditional* field calculation. Check the integration
        # against independent assembled RHS integrals at every pose.
        p, n = s.cumulative(np.inf, 1)
        m = d.mesh
        direct = (
            d.T[0] @ d.field[m.faces[0], :6].T @ _sample(m.r[0], m.cur[0], m.old[0])
        )
        if abs(p - n - direct) > 1e-8:
            raise ArithmeticError("surface charge mismatch")
        out.append(s)
    return out


def example(t, kind="mix"):
    # Synthetic charge density on the lower glass, never a material constant.
    return {
        "mix": lambda: 4.8 * np.exp(-t / 3) + 1.2 * np.exp(-t / 90),
        "short": lambda: 6 * np.exp(-t / 0.1),
        "weak": lambda: 0.3 * np.exp(-t / 90),
        "slow": lambda: 6 * np.exp(-t / 90),
        "none": lambda: np.zeros_like(t),
    }[kind]()


def replay(
    segments,
    rates,
    edges,
    kind="mix",
    noise=0.1,
    dwell=True,
    skip=0.0,
    gain=0.02,
    drift=1.0,
):
    rows = []
    kernels = []
    leading = []
    for v in rates:
        for seg in segments:
            if seg.h < skip:
                continue
            waits = [0.0] + (DWELL if seg.h == 2.6 and dwell else [])
            for wait in waits:
                t, w = seg.quadrature(v, wait, 20)
                signal = (
                    w
                    @ example(t, kind)
                    * (drift if v == rates[-1] and len(rates) > 1 else 1.0)
                )
                # After metal rejection, the error is on the compensated signal
                # itself. An unknown opposite track and net metal charge are extra.
                err = noise + gain * abs(signal) + 6 * seg.cross + 100 * abs(seg.net)
                kernel = seg.cumulative(edges, v, wait)
                leading.append(seg.prompt(edges[1], v, wait))
                fresh_pos, fresh_neg = seg.cumulative(1.0, v, wait)
                row = dict(
                    v=v,
                    gap=seg.h,
                    hold=wait,
                    signal=signal,
                    err=err,
                    fresh=(fresh_pos - fresh_neg) / w.sum(),
                    age=w @ t / w.sum(),
                    area=w.sum(),
                    mean=signal / w.sum(),
                )
                rows.append(row)
                kernels.append(kernel)
    p, n = np.moveaxis(np.array(kernels), 1, 0)
    y = np.array([a["signal"] for a in rows])
    tol = np.array([a["err"] for a in rows])
    enclosure = bound(p, n, y, tol, edges, DATES, np.array(leading))
    return rows, enclosure


def grid(count=300):
    return np.unique(
        np.r_[
            DATES,
            np.geomspace(1.0e-6, 0.002, count // 4 + 1),
            np.geomspace(0.002, 2200.0, count),
            np.inf,
        ]
    )


SETS = [
    ("slow", [5.0], 0.1, "mix", 0.0, 1.0),
    ("one", [20.0], 0.1, "mix", 0.0, 1.0),
    ("two", [5.0, 20.0], 0.1, "mix", 0.0, 1.0),
    ("three", [5.0, 20.0, 50.0], 0.1, "mix", 0.0, 1.0),
    ("late", [5.0, 20.0, 50.0], 0.1, "mix", 2.85, 1.0),
    ("noisy", [5.0, 20.0, 50.0], 0.5, "mix", 0.0, 1.0),
    ("short", [5.0, 20.0, 50.0], 0.1, "short", 0.0, 1.0),
    ("weak", [5.0, 20.0, 50.0], 0.1, "weak", 0.0, 1.0),
    ("none", [5.0, 20.0, 50.0], 0.1, "none", 0.0, 1.0),
    ("mismatch", [5.0, 20.0], 0.1, "mix", 0.0, 2.0),
]


def export_bound(x):
    return [[float(a) if np.isfinite(a) else None for a in row] for row in x]


def scenario(job):
    from .ring_design import MASKS

    label, level, step, partition, depth, main = job
    segments = trajectory(design(*MASKS[label], level=level), step=step, depth=depth)
    results = []
    checks = []
    traces = []
    area = []
    for name, rates, noise, kind, skip, drift in SETS:
        if not main and name not in ("three", "short"):
            continue
        signal, interval = replay(
            segments, rates, grid(partition), kind, noise, skip=skip, drift=drift
        )
        truth = example(DATES, kind)
        if drift == 1:
            if not (
                np.all(interval[:, 0] <= truth + 2.0e-5)
                and np.all(interval[:, 1] >= truth - 2.0e-5)
            ):
                raise ArithmeticError((label, name, truth, interval))
        for i, t in enumerate(DATES):
            a, b = interval[i]
            checks.append(
                dict(
                    mask=label,
                    test=name,
                    level=level,
                    step=step,
                    partitions=partition + partition // 4,
                    depth=depth,
                    age_ms=t,
                    input=truth[i],
                    lower=a,
                    upper=b,
                )
            )
        results.append(
            dict(
                name=name,
                speeds=rates,
                error=noise,
                kind=kind,
                skip=skip,
                drift=drift,
                truth=truth,
                interval=export_bound(interval),
                rows=signal,
            )
        )
        if main:
            traces.extend(dict(mask=label, test=name, **r) for r in signal)
    if main:
        for s in segments:
            age, w = s.quadrature(1.0, n=24)
            j = np.argsort(age)
            a = age[j]
            cum = np.cumsum(w[j])
            percentiles = np.interp(np.array([0.1, 0.5, 0.9]) * cum[-1], cum, a)
            lifetimes = np.geomspace(0.01, 2000.0, 121)
            # One lookup variable (µm travelled in one decay time) for all speeds.
            values = np.exp(-age[None, :] / lifetimes[:, None]) @ w
            area.append(
                dict(
                    gap=s.h,
                    area=w.sum(),
                    percentiles=percentiles,
                    mean=age @ w / w.sum(),
                    weight=values,
                    peak=w.max(),
                    cross=s.cross,
                    metal=s.net,
                )
            )
    return (
        dict(
            mask=label,
            examples=results,
            travel_um=np.geomspace(0.01, 2000.0, 121),
            age=area,
        ),
        checks,
        traces,
    )


def report(jobs=1):
    from multiprocessing import get_context

    cases = [
        (label, *spec)
        for label in ("fast", "thin", "cover")
        for spec in [
            (3.0, 0.005, 400, 10, True),
            (1.5, 0.02, 400, 10, False),
            (3.0, 0.005, 800, 10, False),
            (3.0, 0.005, 400, 12, False),
        ]
    ]
    bounds = []
    poses = []
    experiments = []
    with get_context("spawn").Pool(jobs) as pool:
        for spec, (data, checks, records) in zip(cases, pool.imap(scenario, cases)):
            bounds.extend(checks)
            poses.extend(records)
            if spec[-1]:
                experiments.append(data)
                print(spec[0], data["examples"][3]["interval"][:7], flush=True)
    csvfile("rings-clock", bounds)
    csvfile("rings-signals", poses)
    write("rings-clock", dict(times=DATES, experiments=experiments))
