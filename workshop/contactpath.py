"""Can the lower footprint stay put during a single touch?

Quasistatic test of a necessary, NOT sufficient, condition. Prescribe the
radius and liquid-side contact angle on top. Hold the lower radius at the
value for the initial free sessile profile. Solve for the bottom angle and
plate spacing at fixed volume. A required bottom angle outside the
hysteresis window falsifies this pinned branch. Neither a pinned contact
line nor a clean break is imposed on real data.

All lengths in mm, tension N/m, forces mN. z points up. theta is the angle
of the tangent traced from the lower rim toward the upper one, measured
from the outward horizontal. Hence theta(0)=pi-beta, theta(1)=alpha.
"""

from dataclasses import dataclass, replace
from math import pi, radians, degrees, sin
from functools import lru_cache
import numpy as np
from scipy.integrate import solve_bvp
from . import save
from .swirl import RHO, G
from .swirlcheck import sheet
from .sessile import profile


@dataclass(frozen=True)
class Trial:
    mass: float = 1.0
    static: float = 142.0
    radius: float = 2.5
    advancing: float = 146.8
    receding: float = 121.5
    tension: float = 0.535

    @property
    def free(self):
        return rest(self.mass, self.static, self.tension)


@lru_cache(maxsize=64)
def rest(m, b, sigma):
    return profile(m, b, sigma=sigma)


def solve(mass, bottom, top, angle, tension=0.535, gravity=G, seed=None, tol=2.0e-7):
    """A radial graph in height. Independent unknowns: H and bottom curvature."""
    if min(mass, bottom, top, tension) <= 0 or not 0 < angle < 180:
        raise ValueError("positive dimensions, tension and nondegenerate angle required")
    a = radians(angle)
    c = RHO * gravity * 1.0e-6 / tension
    volume = mass * 1.0e6 / RHO

    def ode(x, y, p):
        k, h = p
        r, t, _ = y
        u = np.sin(t)
        return h * np.array([np.cos(t) / u, (k - c * h * x) / u - 1 / r, pi * r * r])

    def ends(y0, y1, _):
        return np.array([y0[2], y1[2] - volume, y1[1] - a, y1[0] - top, y0[0] - bottom])

    x = np.linspace(0, 1, 41)
    if seed is None:
        b = pi - a
        mid = (top + bottom) * 0.5
        h = volume / (pi * (mid + 0.25) ** 2)
        k = 1 / mid + (np.cos(b) - np.cos(a)) / h + c * h / 2
        v = np.array([bottom + (top - bottom) * x + 0.3 * np.sin(x * pi), b + (a - b) * x, volume * x])
        p = [k, h]
    else:
        v, p = seed.sol(x), seed.p
    q = solve_bvp(ode, ends, x, v, p=p, tol=tol, max_nodes=2600)
    if not q.success or q.p[1] <= 0 or q.y[0].min() <= 0 or q.y[1].min() <= 0 or q.y[1].max() >= pi:
        raise ValueError("no admissible profile on the selected branch")
    return q


def pose(trial, rt, angle, prev=None):
    rb = trial.free.foot
    s = trial.tension
    q = solve(trial.mass, rb, rt, angle, s, seed=prev)
    k, h = q.p
    beta = 180 - degrees(q.y[1, 0])
    top_force = s * pi * rt * (rt * (k - RHO * G * 1.0e-6 * h / s) - 2 * sin(radians(angle)))
    base_force = s * pi * rb * (rb * k - 2 * sin(radians(beta)))
    error = abs(base_force - top_force - G * trial.mass)
    assert error < 1.0e-5
    return q, dict(rt=rt, angle=angle, beta=beta, h=h, force=top_force, error=error)


def sweep(t, step=0.05):
    """Increasing footprint, fixed-radius unloading, then receding branch.

    Exclude advancing states above the free height (before first touch).
    End the receding trace at the largest sampled height; extrapolate neither
    the unstable branch nor the transient pinch-off.
    """
    assert 0 < t.receding <= t.static <= t.advancing < 180
    assert step > 0 and t.radius >= 1.5
    rb = t.free.foot
    data = []

    def span(a, b, delta):
        return np.linspace(a, b, int(np.ceil(abs(b - a) / delta)) + 1)

    def point(r, angle, prev, stage):
        q, item = pose(t, r, angle, prev)
        item["stage"] = stage
        return q, item

    q = None
    for r in span(t.radius, 0.35, step):
        q, item = point(r, t.advancing, q, 0)
        if item["h"] > t.free.height:
            break
        data.append((q, item))
    if not data or item["h"] <= t.free.height:
        raise ValueError("no first-touch crossing")
    data.reverse()
    q, touch = data[-1]
    # A ceiling for the first jump is not a dynamic prediction.
    for a in span(t.advancing, t.receding, step * 26)[1:]:
        q, item = point(t.radius, a, q, 1)
        data.append((q, item))
    for r in span(t.radius, 0.35, step)[1:]:
        q, item = point(r, t.receding, q, 2)
        if item["h"] < data[-1][1]["h"]:
            break
        data.append((q, item))
    assert data[-1][1]["rt"] > 0.35
    low = min(item["beta"] for _, item in data)
    high = max(item["beta"] for _, item in data)
    margin = min(low - t.receding, t.advancing - high)
    return data, dict(
        bottom=rb,
        free=t.free.height,
        compressed=touch["h"],
        beta=touch["beta"],
        low=low,
        high=high,
        margin=margin,
        release=data[-1][1]["h"],
        steps=len(data),
    )


def runs():
    n = Trial()
    return [
        ("reference", n),
        ("small", Trial(0.32, 122)),
        ("narrow", Trial(0.32, 142, 1.5)),
        ("angle138", replace(n, static=138)),
        ("angle145", replace(n, static=145)),
        ("mass090", replace(n, mass=0.9)),
        ("mass110", replace(n, mass=1.1)),
        ("radius240", replace(n, radius=2.4)),
        ("radius260", replace(n, radius=2.6)),
        ("radius275", replace(n, radius=2.75)),
        ("tension_low", replace(n, tension=0.524)),
        ("tension_high", replace(n, tension=0.545)),
        ("angles_shift", replace(n, advancing=143.8, receding=124.5)),
    ]


def summarize():
    rows = []
    summary = []
    cases = []
    for key, t in runs():
        q, v = sweep(t)
        frames = []
        for prof, item in q:
            rows.append([key, *[item[i] for i in ("stage", "rt", "angle", "h", "beta", "force", "error")]])
            if key in ("reference", "small", "narrow"):
                curve = prof.sol(np.linspace(0, 1, 61))[0]
                frames.append(
                    dict(
                        **{k: round(float(y), 5) for k, y in item.items() if k != "error"},
                        shape=curve.round(5).tolist(),
                    )
                )
        settings = [t.mass, t.static, t.radius, t.advancing, t.receding, t.tension]
        summary.append([key, *settings, *v.values()])
        cases.append(
            dict(
                key=key,
                mass=t.mass,
                static=t.static,
                diameter=t.radius * 2,
                first=t.advancing,
                last=t.receding,
                **{k: round(float(y), 6) for k, y in v.items()},
                frames=frames,
            )
        )
    sheet(
        "contact-bridge",
        "case stage top_radius_mm top_deg height_mm bottom_deg upper_force_mN balance_error_mN",
        rows,
    )
    sheet(
        "contact-limits",
        "case mass_g initial_deg top_radius_mm advancing_deg receding_deg tension_N_m bottom_radius_mm free_mm pressed_mm pressed_bottom_deg low_deg high_deg margin_deg max_mm count",
        summary,
    )
    save("contactPath", cases)


if __name__ == "__main__":
    summarize()
