"""Electrode and source sweeps for the rigid sphere."""

from itertools import product
from dataclasses import replace
import numpy as np
from .shell_field import Vessel, optimum
from .shell_cap import Pair, Basis, contact
from .shell_stress import evaluate, GAMMA
from .shell_files import K, MG, save, table

NOM = Basis(48, 242, 24, 6, 4, 4096)


def surface(v, sign, theta, sd, quality=(62, 308, 30)):
    a = optimum(v, sign, np.radians(theta), sd, *quality)
    q = np.sqrt(0.1 * K / a.stiffness)
    return dict(
        gap=v.gap,
        wall=v.wall,
        sd=sd,
        deg=theta,
        sign=sign,
        q=q,
        k=a.stiffness,
        volt=q * a.potential,
        field=a.tip * q / 1e3,
        near=a.near * q,
        force=a.force * q**2 / 1e3,
        energy=a.energy * q * q / 1e3,
    )


def sample(
    theta, angle=0.0, sd=0.4, v=Vessel(), pair=Pair(), opts=NOM, sign=-1, epsilon=5e-5
):
    t = np.radians(theta)

    def get(x, full=False):
        return contact(v, pair, x, np.radians(angle), sd, opts, full)

    mid = get(t, True)
    lo, hi = get(t - epsilon), get(t + epsilon)
    w = np.array([1.0, sign])
    state = mid.clamp(w)
    gamma = (hi.short - lo.short) @ w / (2 * epsilon * v.orbit)
    grad = (hi.cap - lo.cap) / (2 * epsilon * v.orbit)
    tang = -0.5 * w @ (hi.rest - lo.rest) @ w / (2 * epsilon * v.orbit)
    sphere = mid.sphere @ state
    resp = evaluate(v, sphere)
    voltage = mid.matrix @ state
    return dict(
        t=theta,
        mark=angle,
        sd=sd,
        sign=sign,
        r=pair.arc,
        d=pair.space,
        gap=v.gap,
        wall=v.wall,
        c=mid.cap,
        pick=state[0],
        g=gamma,
        dc=grad,
        stiffness=gamma**2 / mid.cap,
        metal=voltage[1],
        trace=voltage[2],
        common=mid.common @ state,
        energy=0.5 * voltage @ state,
        force=tang,
        radial=resp.force[1],
        stressForce=resp.force[0],
        tip=resp.apex,
        apex=resp.stress,
        peak=resp.peak,
        um=resp.height,
        reach=resp.reach,
        angleMax=resp.where,
    )


def design():
    a = Vessel()
    rows = []
    for sign, sd in [(0, 0.4), (-1, 0.4), (1, 0.4), (-1, 0.8), (-1, 1.25), (-1, 0.2)]:
        for theta in range(-60, 61, 2):
            s = surface(a, sign, theta, sd)
            rows.append(s)
    table("ideal", rows)
    margins = []
    for gap, wall in product(
        [0.005, 0.01, 0.02, 0.05, 0.10, 0.15, 0.25], [0.05, 0.10, 0.15, 0.30, 0.5, 1.0]
    ):
        for sign in [0, -1]:
            margins.append(
                surface(replace(a, gap=gap, wall=wall), sign, 0.0, 0.4, (82, 420, 3))
            )
    table("cover", margins)
    save(
        "ideal",
        dict(
            vessel=a, base=rows, margins=margins, K=K, mg=MG, laplace=2e3 * GAMMA / a.a
        ),
    )
    pair = []
    for sign, angle, width in [
        (0, 0, 0.4),
        (-1, 0, 0.4),
        (-1, -10, 0.4),
        (-1, -30, 0.4),
        (-1, 0, 1.25),
        (1, 0, 0.4),
    ]:
        # Separate cases are held fixed in the lab for the entire sweep.
        for deg in range(-55, 56):
            pair.append(sample(deg, angle, width, sign=sign))
    save("sweep", dict(entries=pair, K=K, mg=MG))
    table("two", pair)
    grid = []
    for gap, thickness in product(
        [0.005, 0.010, 0.020, 0.050, 0.1, 0.15, 0.25], [0.10, 0.30, 0.5, 1.0]
    ):
        opts = Basis(98, 496, 14, 6, 4, 4096) if gap < 0.025 else NOM
        grid.append(sample(0, v=Vessel(gap=gap, wall=thickness), opts=opts))
    save("contact", grid)
    table("clear", grid)
    steps = []
    for n, opts in enumerate(
        [
            Basis(22, 92, 10, 2, 1, 768),
            Basis(),
            NOM,
            Basis(64, 320, 31, 8, 6, 8192),
            Basis(75, 445, 40, 10, 6, 12000),
        ]
    ):
        for deg, ang in [(0, 0), (0, -10), (17, 5)]:
            row = sample(deg, ang, opts=opts)
            steps.append(dict(n=n, **vars(opts), **row))
    save("orders", steps)
    table("orders", steps)


if __name__ == "__main__":
    design()
