"""Small-deflection limit for a spread glass coupon (open on both sides).

Navier expansion, SI internally. The downward liquid pressure acts on a
disk. The vertical component of the surface tension pulls up at the rim.
Do not extrapolate these deflections to failure or vacuum ratings.
"""

from functools import lru_cache
import json

import numpy as np
from scipy.special import j0, j1

from .gallium import ROOT, G, GAMMA, RHO, drop


@lru_cache
def normal(mass=0.5, surface="soda"):
    info = drop(mass, surface)
    a = 0.5e-3 * info["width"]
    pressure = 2.0e3 * GAMMA / info["apexRadius"] + RHO * G * info["height"] * 0.001
    downward = np.pi * a**2 * pressure
    rim = 2 * np.pi * a * GAMMA * np.sin(np.deg2rad(info["theta"]))
    assert abs(downward - rim - G * mass * 0.001) < 1.0e-10
    return dict(pressure=pressure, radius=a, down=downward, up=rim)


def modes(length=0.030, width=0.020, x=0.0, n=81, **kwargs):
    """Fourier coefficients for load components and response per unit D."""
    assert n > 0
    f = normal(**kwargs)
    assert abs(x) + f["radius"] < length / 2 and f["radius"] < width / 2
    k = np.pi * np.arange(1, n + 1)
    kx = k[:, None] / length
    ky = k[None, :] / width
    wave = np.hypot(kx, ky)
    phase = np.sin(kx * (x + length / 2)) * np.sin(ky * width / 2)
    radial = wave * f["radius"]
    area = 4 / (length * width)
    force = phase * area
    uniform = (
        (4 / kx / ky)
        * area
        * (np.arange(n)[:, None] % 2 == 0)
        * (np.arange(n)[None, :] % 2 == 0)
    )
    return (
        kx,
        ky,
        np.stack(
            [
                uniform,
                force * f["down"] * 2 * j1(radial) / radial,
                -force * f["up"] * j0(radial),
                force * (f["down"] - f["up"]),
            ]
        )
        / wave**4,
    )


def stiffness(t):
    return 72.9e9 * t**3 / (12 * (1 - 0.21**2))


def analyse(thickness=0.15, offset=0.0, n=81):
    t = thickness * 0.001
    kx, ky, m = modes(x=offset * 0.001, n=n)
    b = m / stiffness(t) * 1.0e6
    p = np.sin(np.linspace(0, 0.030, 301)[:, None] * kx.T)
    q = np.sin(ky.T * np.linspace(0, 0.020, 201)[None, :])
    u, down, rim, point = p @ b @ q
    weight = u * 2510 * G * t
    total = weight + down + rim
    i, j = np.unravel_index(np.argmax(total), total.shape)
    # The isolated sheet can be compared with the point-weight and
    # one-dimensional infinite-strip solutions under uniform load.
    return dict(
        t=thickness,
        offset=offset,
        n=n,
        x=float(i * 0.1 - 15),
        y=float(j * 0.1 - 10),
        sag=total[i, j],
        gravity=weight[i, j],
        down=down[i, j],
        rim=rim[i, j],
        weightOnly=(point + weight).max(),
        perPa=u.max(),
        perPaStrip=5 * 0.020**4 / (384 * stiffness(t)) * 1.0e6,
    )


if __name__ == "__main__":
    results = [
        analyse(t, x) for t in [0.13, 0.145, 0.15, 0.16] for x in [0.0, -2.0, -4.0]
    ]
    checks = [analyse(0.15, 0.0, n) for n in [11, 21, 41, 121, 161]]
    print(normal())
    print(*[r for r in results if r["offset"] == 0.0], sep="\n")
    print([r["sag"] for r in checks])
    (ROOT / "web/app/gallium/sag.json").write_text(
        json.dumps(
            dict(forces=normal(), rows=results, checks=checks), separators=(",", ":")
        )
        + "\n"
    )
