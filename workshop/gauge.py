"""Static checks for the upright cell before its motion is calculated.

Length is measured in mm in drawings, in capillary lengths inside contact.py.
Uses the same rho, g, sigma and glass contact-angle interval as the 23 mm model.
"""

from pathlib import Path
from math import cos, radians, pi
import sys
import json
import numpy as np

from . import save
from .contact import R, MID, A, L, first_touch, ring, GLASS
from .swirlcheck import sheet
from .sessile import profile
from .rockstudy import numbers
from .meniscus import Pool, Glass
from .gaugeprint import LEVELS, EDGE, ZERO, WIDTH, HEIGHT, write

MASS = 16.0
BORE = 23.0
WATER = 20.0
FLOOR = 2.0


def density(t):
    """kg/m3, air-saturated pure water. NIST GLP 10, equations 1-2."""
    if not 0 <= t <= 40:
        raise ValueError(t)
    return (
        999.97495 * (1 - (t - 3.983035) ** 2 * (t + 301.797) / (522528.9 * (t + 69.34881)))
        + (-4.612 + 0.106 * t) * 0.001
    )


def water(angle, n=288):
    rho = density(WATER)
    b = Glass(radius=0.5 * BORE, rho=rho, sigma=0.07274)
    v = Pool(b, n).solve(0, s=cos(radians(angle)))
    x = np.r_[0.0, v["x"], b.radius]
    y = np.r_[v["center"], v["y"], v["edge"]] - v["center"]
    return dict(
        angle=angle,
        offset=-v["center"],
        lip=y[-1],
        points=np.stack((x, y), axis=-1),
        masses=np.asarray([pi * b.radius**2 * (h - FLOOR - v["center"]) * rho * 1.0e-6 for h in LEVELS]),
    )


def rounded(radius, f):
    """Loss of volume at the bottom of a filled cylinder, quarter-round fillet."""
    if not 0 <= f < radius:
        raise ValueError(f)
    return pi * ((2 - pi / 2) * radius * f**2 + (pi / 2 - 5 / 3) * f**3)


def section(a):
    flat = profile(MASS, a, samples=161, rtol=2.0e-11)
    base, top, lower = ring(MASS, BORE, a)
    plain = base["edge"] - base["pocket"] / (pi * GLASS.radius**2)
    # Verify against the separate finite-volume meniscus solver on a filled cup.
    raw = Pool(GLASS, 768).solve(0, s=cos(radians(a)))
    target = MASS * 1e6 / (pi * GLASS.radius**2 * GLASS.rho)
    assert abs(plain - target - raw["edge"]) < 0.0001

    def sample(arc, n):
        r, z = arc.sample(n)[:2] * L
        return np.stack((r, base["height"] - z), axis=-1)

    return dict(
        angle=a,
        mass=MASS,
        threshold=first_touch(BORE, a),
        free=dict(
            height=flat.height,
            width=flat.radius * 2,
            foot=flat.foot * 2,
            rise=flat.shoulder,
            points=flat.points,
            pressure=flat.pressure,
        ),
        body=dict(**base, plain=plain, upper=sample(top, 128), lower=sample(lower, 40) if lower else []),
    )


def publish(path):
    sections = [section(a) for a in (R, MID, A)]
    w = [water(t) for t in (10, 30, 60)]
    base = w[1]
    area = pi * GLASS.radius**2
    rounding = [
        [f, rounded(GLASS.radius, f), rounded(GLASS.radius, f) / area] for f in np.arange(0, 3.01, 0.25)
    ]
    # For a given bore the equator of the free drop has one curvature at the
    # apex. Stop the same profile at different contact angles to vary the mass.
    gates = [[d, *[first_touch(d, a) for a in (R, MID, A)]] for d in np.arange(18.0, 28.001, 0.25)]
    sections = numbers(sections)
    data = dict(
        length=L,
        rho=density(WATER),
        levels=LEVELS,
        diameter=BORE,
        mass=MASS,
        sections=sections,
        checks=gates,
        radii=rounding,
        water=[{k: v for k, v in q.items() if k != "points"} for q in w],
    )
    save("gauge", numbers(data))
    sheet("gauge-touch", "bore_mm glass_121p5_g glass_mid_g glass_146p8_g", numbers(gates))
    sheet("gauge-rim", "fillet_mm volume_taken_mm3 rise_if_filled_mm", numbers(rounding))
    records = []
    for s in sections:
        f = s["free"]
        b = s["body"]
        for part, p in [("free", f["points"]), ("upper", b["upper"]), ("lower", b["lower"])]:
            records.extend([s["angle"], part, r, z] for r, z in p)
    sheet("gauge-profile", "theta_deg section r_mm height_over_floor_mm", records)
    summary = []
    for s in sections:
        f = s["free"]
        b = s["body"]
        summary.append(
            [
                s["angle"],
                s["threshold"],
                f["width"],
                f["foot"],
                f["height"],
                b["height"],
                b["edge"],
                b["plain"],
                b["depth"],
                b["lift"],
                b["rim"],
                b["pocket"],
                b["pressure"],
            ]
        )
    sheet(
        "gauge-fit",
        "angle_deg first_touch_g width_mm foot_mm free_top_mm filled_top_mm wall_mm flush_edge_mm wetted_height_mm gas_height_mm gas_width_mm gas_mm3 floor_jump_Pa",
        summary,
    )
    sheet(
        "gauge-water",
        "temperature_C density_kg_m3 contact_deg center_to_mean_mm center_to_wall_mm A_g B_g C_g",
        numbers([[WATER, density(WATER), a["angle"], a["offset"], a["lip"], *a["masses"]] for a in w]),
    )
    write()
    path.mkdir(exist_ok=True, parents=True)
    (path / "gauge.json").write_text(
        json.dumps(
            numbers(
                dict(
                    water=base,
                    levels=LEVELS,
                    diameter=BORE,
                    strips=[EDGE, WIDTH, HEIGHT, ZERO],
                    floor=FLOOR,
                )
            ),
            ensure_ascii=False,
            allow_nan=False,
        )
    )
    for t in summary:
        print(t, flush=True)


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
