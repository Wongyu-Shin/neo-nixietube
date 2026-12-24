"""Tolerance study of the eccentric cell and two optical edges."""

from dataclasses import asdict, replace
import json
import numpy as np

from .bowl_aperture import (
    Mirrors,
    HEIGHT,
    acrylic,
    coverage,
    disk,
    meeting,
    position,
    separation,
    sweep,
)
from .bowl_report import APP, table, save


def inverse(m, d, deg):
    c = np.cos(np.radians(deg + 60)) + (m.apex - d) / (2 * HEIGHT)
    if c > 1 or c < -1:
        return None
    return np.degrees(np.arccos(c)) - 60


def run(m=Mirrors()):
    data = json.loads((APP / "shapes.json").read_text())
    d = (6 * data["ul"] / np.pi) ** (1 / 3)
    one = disk(11)
    angles = []
    for lag in [0.0, 3.0, 10.0, 15.0, 17.4, 20.0, 25.0, 30.0, 35.0]:
        close = meeting(m, lag, d)
        for deg in [0.0, 15.0, 27.0, 30.0, 44.0, 60.0, close]:
            result = coverage(m, deg, one, lag=lag)
            center, ball = position(m, deg, lag=lag)
            spacing = separation(m, deg, lag)
            # A virtual image can run into the seam before the mechanical stop.
            # The signed coordinate remains a bookkeeping value past a crossing.
            angles.append(
                dict(
                    lag_deg=lag,
                    command_deg=deg,
                    first_deg=close,
                    x_mm=ball[0],
                    z_mm=ball[1],
                    spacing_mm=spacing,
                    edge_mm=spacing - d,
                    worst=result["minimum"],
                    mean=result["mean"],
                    obstructed=result["obstructed"],
                    folded=result["folded"],
                    bore=result["bore"],
                )
            )

    grid = []
    cases = dict(
        reference={},
        center=dict(side=0),
        left=dict(side=-2.8),
        right=dict(side=2.8),
        far=dict(dist=370),
        close=dict(dist=186),
        high=dict(eye=16),
        low=dict(eye=6),
        seam=dict(trim=0.30),
        thin=dict(trim=0.025),
        short=dict(long=125.0),
        wider=dict(width=30.0),
        longerGap=dict(gap=10.0),
    )
    for key, params in cases.items():
        for deg in [-30, -25, -15, 0, 15, 25, 30]:
            row = coverage(replace(m, **params), deg, one)
            grid.append(dict(setting=key, **row))
    table(
        "visibility",
        [
            dict(
                setting=v["setting"],
                angle_deg=v["deg"],
                minimum=v["minimum"],
                mean=v["mean"],
                obstructed=v["obstructed"],
                folded=v["folded"],
                bore=v["bore"],
                **{f"view{j}": y for j, y in enumerate(v["profile"])},
            )
            for v in grid
        ],
    )
    table("approach", angles)
    ghosts = [
        acrylic(inc, mm)
        for mm in (0.5, 0.75, 1.0, 1.5)
        for inc in (65, 75, 80, 83, 85, 87, 88, 89)
    ]
    table("ghost", ghosts)
    trajectory = []
    for h in [0, 3, 10, 15, 17.4, 20, 25, 30, 35]:
        for r in sweep(m, np.r_[0:61:1, 59:-61:-1, -59:1:1], h):
            trajectory.append(dict(setting_deg=h, **r))
    table("hysteresis", trajectory)
    # Overlay the center of the filmed shape at multiple scale factors,
    # to bound the dependence of the ideal meeting on assumed diameter.
    alternatives = []
    for lag in (0, 15.0, 17.4, 25.0):
        for shift in [-0.20, 0, 0.20]:
            for width in [d * 0.9, d, d * 1.1]:
                n = replace(m, apex=m.apex + shift)
                alternatives.append(
                    dict(lag=lag, offset=shift, d=width, angle=meeting(n, lag, width))
                )
    convergence = []
    for deg in (0.0, -15.0, 30.0):
        for j in (8, 10, 11, 13, 15):
            v = coverage(m, deg, disk(j))
            convergence.append(
                dict(deg=deg, n=2**j, minimum=v["minimum"], mean=v["mean"])
            )
    save(
        "aperture",
        dict(
            spec=asdict(m),
            cases=cases,
            points=grid,
            angles=angles,
            alternatives=alternatives,
            ghost=ghosts,
            n=len(one),
            d=d,
            maximumLag=inverse(m, d, 60.0),
            convergence=convergence,
        ),
    )


if __name__ == "__main__":
    run()
