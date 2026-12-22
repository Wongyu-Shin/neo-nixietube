"""How much of an exponentially fading glass track can any pickup see?

One sign on the lower face, ideal metal, no precharge drift. All six
pickups are at virtual ground during the passive charge measurement.
The pointwise aperture argument is independent of the relaxation law.
"""

from __future__ import annotations

from dataclasses import replace
from functools import lru_cache
from itertools import product
from math import pi

import numpy as np
from scipy.special import gamma

from .feedback_report import csvfile
from .rim import corner, refined
from .ring_clock import Clock, Segment
from .ring_design import PATH, departure, design


@lru_cache(maxsize=24)
def path(
    step=0.005,
    mass=PATH.mass,
    angles=PATH.start_angles,
    lo=PATH.angle,
    hi=PATH.top_angle,
    start=PATH.start,
):
    if (mass, angles, lo, hi, start) == (
        PATH.mass,
        PATH.start_angles,
        PATH.angle,
        PATH.top_angle,
        PATH.start,
    ):
        return Clock(step=step)
    c = replace(
        PATH, mass=mass, start_angles=angles, angle=lo, top_angle=hi, start=start
    )
    onset = min(departure(c))
    return Clock(
        c, step=step, first=onset + 0.0001, max_h=2.45 if start == 2 else onset + 0.24
    )


def timing(c, step):
    if not 0 < step < np.inf:
        raise ValueError("positive history spacing")
    if c.gravity != PATH.gravity:
        raise ValueError("unexpected history")
    clock = path(step, c.mass, c.start_angles, c.angle, c.top_angle, c.start)
    if c.height > min(k[0][-1] for k in clock.knots) + 1.0e-10:
        raise ValueError("history too short")
    return clock


def weighted(d, side=0, step=0.005, n=14):
    """Quadrature with explicit physical radius and six grounded-metal weights."""
    s = Segment(d, timing(d.mesh.cell, step), side, 0)
    g, w = np.polynomial.legendre.leggauss(n)
    t = (g + 1) / 2
    r = (s.r[:-1, None] + np.diff(s.r)[:, None] * t).ravel()
    age = (s.ages[:-1, None] + np.diff(s.ages)[:, None] * t).ravel() * 1000
    area = pi * (np.diff(s.r)[:, None] * w).ravel() * r
    m = d.mesh
    W = d.field[m.faces[side], :6]
    U = np.column_stack([np.interp(r, m.r[side], col) for col in W.T])
    # U assumes M clamped at zero. For floating metal with the opposite charge,
    # the potential shift multiplies the vector of coupling fractions.
    total = U.sum(axis=1)
    z = U - np.outer(total, d.coupling)
    if (
        np.max(abs(z.sum(axis=1))) > 1.0e-8
        or np.min(U) < -5.0e-5
        or total.max() > 1.0001
    ):
        raise ArithmeticError("power partition")
    return s, age, area, U, z


def signals(d, travel, step=0.005, n=14):
    s, t, a, u, z = weighted(d, step=step, n=n)
    values = np.exp(-t[None, :] / np.atleast_1d(travel)[:, None]) * a
    q = values @ z
    any_port = np.sum(abs(q), axis=1) * 0.5
    return dict(
        free=values.sum(axis=1),
        external=values @ u.sum(axis=1),
        best=any_port,
        ring=q @ d.T[0],
        pads=q,
    )


def shot(c, h, depth=10, flip=False, rad=0.025):
    return refined(replace(c, height=h), depth, rad, flip)


def near(d):
    s = Segment(d, timing(d.mesh.cell, 0.005))
    r = s.r - s.r[0]
    return r, s.w, -np.diff(s.radii)[-1] / np.diff(s.heights)[-1]


def local(d, r, slope, factor):
    """Leading-exponent comparison. SI prefix conversion happens at the end."""
    lam = corner(d.angle, d.mesh.cell.k)
    wt = np.interp(0.0001, r, slope)
    scale = wt / 0.0001**lam
    beta = lam + 1
    return 2 * pi * d.mesh.cur[0] * scale * gamma(beta) * (factor * 0.001) ** beta


def candidate(t=0.03, width=0.2, reach=0.08, ref=2.55, level=2.0, k=4.6, slot=0.02):
    c = design(t, slot, -reach, width + slot, level, k)
    return replace(c, lower=replace(c.lower, ref=ref), upper=replace(c.upper, ref=ref))


def test_port(
    d, travel=5.0, f=0.0005, e=0.05, pre=30.0, max_upper=6.0, sigma=6.0, step=0.005
):
    """Bound y=alpha*qref-qring for a lower-face null and a finite lifetime.
    The unknown upper glass can have any density of either sign under the cap.
    Noise on the two charges and two signed mutual coefficients is bounded.
    """
    a = -d.T[0, 0]
    denominator = abs(d.F[0, 3])
    if denominator <= f:
        raise ValueError("weak reference")
    error = (1 + abs(a)) * f / (denominator - f)
    s, t, area, _, z = weighted(d, step=step)
    from .rim_bounds import upper

    _, U = upper(d)
    free = np.exp(-t / travel) * sigma * area
    q = free @ z
    signal = q[1] - a * q[0]
    offset = d.coupling[1] - a * d.coupling[0]
    # Include worst contributions of the upper face and net precharge.
    cross = max_upper * abs(U[:, 1] - a * U[:, 0]).sum()
    bias = cross + abs(offset) * pre
    ref0 = pre * abs(d.coupling[0]) + max_upper * abs(U[:, 0]).sum()
    base = bias + error * ref0
    extra = error * abs(q[0])
    gain = 1 + abs(a) + error
    allowed = (signal - 2 * base - extra) / (2 * gain)
    return dict(
        h=s.h,
        alpha=a,
        ref_c=denominator,
        alpha_error=error,
        signal=signal,
        bias=bias,
        cross=cross,
        ref0=ref0,
        base=base,
        extra=extra,
        noise=e * gain,
        headroom=2 * gain * (allowed - e),
        allowed=allowed,
        radial=-np.diff(s.radii)[-1] / np.diff(s.heights)[-1],
    )


MATERIALS = {"sheet": (0.025, 5.3), "af": (0.03, 5.1), "soda": (0.05, 4.6)}
PEAKS = np.arange(222, 233, 1) / 100
MASKSET = list(
    product(
        [0.09, 0.12, 0.15, 0.18, 0.22, 0.26],
        [0.04, 0.06, 0.08, 0.1, 0.12, 0.14],
        [2.0, 2.60, 2.85],
    )
)


def stamp(job):
    label, mask = job
    t, k = MATERIALS[label]
    c = candidate(t, *mask, level=1.25, k=k)
    if min(c.lower.inner, c.upper.inner) <= mask[2] + 0.020001:
        return []
    data = []
    for h in PEAKS:
        d = shot(c, h, 7, rad=0.010)
        z = test_port(d)
        data.append(dict(label=label, width=mask[0], reach=mask[1], ref=mask[2], **z))
    return data


def screen(jobs):
    from multiprocessing import get_context

    cases = list(product(MATERIALS, MASKSET))
    data = []
    with get_context("spawn").Pool(jobs) as pool:
        for i, rows in enumerate(pool.imap(stamp, cases)):
            if i % 30 == 0:
                print(i, len(cases), flush=True)
            data.extend(rows)
    csvfile("rim-screen", data)
    return data
