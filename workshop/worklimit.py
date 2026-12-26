"""Mean-work budget for a slow single-frequency coil plus a fixed magnet.

Use the quasi-static reference volume of the 16 g pool and constant linear
permeability. At fixed boundaries the electrostatic gradient contributes no
net power to insulated, divergence-free currents. The periodic average of
magnetic self-storage vanishes. In the square-root-of-volume coordinates
of swirl.Pool, Pmech <= sigma ||P E_source||_rms^2 / 4. The RHS involves
the projected *incident* potential without eddy-current shielding.
"""

from math import pi
from pathlib import Path
import sys
import numpy as np

from . import save
from .meniscus import Glass
from .polebeat import domain
from .polereaction import Feedback
from .poles import Winding, MU0
from .rock import Slosh
from .rockstudy import numbers
from .swirlcheck import sheet
from .liner import PAIRS


SIZES = {
    "rough": (18, 6, 36, (10, 12, 3)),
    "mid": (26, 9, 48, (12, 14, 3)),
    "fine": (36, 10, 56, (12, 16, 4)),
    "high": (48, 12, 68, (16, 18, 4)),
}
FREQ = 8.20
PEAK = 3.0


def sweep_wall(g, span=1.0):
    advance, recede = np.deg2rad([g.advance, g.recede])
    return 2 * pi * g.radius * 0.001 * g.sigma * (np.cos(recede) - np.cos(advance)) * span * 0.001


def projected_power(b, peak=PEAK, hz=FREQ):
    omega = 2 * pi * hz
    y = np.concatenate(b.source)
    scale = b.b.c.sigma * (omega * peak) ** 2 / 2
    total = scale * np.vdot(y, y).real
    # The input in the reduced basis has all impressed directions.
    np.testing.assert_allclose(scale * np.vdot(b.input, b.input).real, total, rtol=3e-12, atol=0.0)
    rest = b.match(hz)["watts"].sum() * peak**2 / 2
    assert rest <= total * (1 + 1e-10)
    # For an air coil on the axis, Faraday's law integrates around
    # each circular streamline. It requires no electric potential solve.
    check = None
    if b.c.mu == 1 and b.c.offset == 0:
        r, z = b.b.rc, b.b.zc
        a, h = b.c.wind()
        v = np.zeros_like(r)
        # Direct quadrature of the vector potential around each turn.
        u = np.cos(2 * pi * (np.arange(100) + 0.5) / 100)
        for R, H in zip(a, h):
            dist = np.sqrt(((R - r) ** 2 + (z - H) ** 2)[:, None] + 2 * R * r[:, None] * (1 - u))
            v += 0.5 * MU0 * R * np.mean(u / dist, axis=1)
        check = scale * (b.b.vol @ (v * v))
        np.testing.assert_allclose(total, check, rtol=3e-9, atol=0)
    return total / 4, rest, check


def compare(q, coil, label, mesh):
    n, cut, nt, res = SIZES[mesh]
    b = domain(q, n)
    modes = list(range(-cut, cut + 1)) if coil.offset else [0]
    c = Feedback(b, coil, orders=modes, nt=nt, res=res, ring=False)
    cap, rest, check = projected_power(c)
    required = sweep_wall(q.metal) * FREQ
    return dict(
        mesh=mesh,
        gap=coil.gap,
        offset=coil.offset,
        mu=coil.mu,
        wall=label,
        hz=FREQ,
        peak=PEAK,
        mass=b.mass * 1.0e3,
        conductivity=b.c.sigma,
        power=cap * 1.0e6,
        rest=rest * 1.0e6,
        dry=required * 1.0e6,
        width=cap / required,
        rings=None if check is None else check * 1.0e6,
    )


def publish(path):
    data = []
    for surface in ["glass", "muscovite"]:
        A, R = PAIRS[surface]
        r = 11.5 if surface == "glass" else 11.475
        g = Glass(radius=r, advance=A, recede=R)
        depth = 16.0e6 / (pi * g.rho * r * r)
        q = Slosh(n=96, metal=g, height=depth)
        for gap in [4.0, 8.0]:
            for offset in [0.0, 10.0]:
                for mu in [1.0, 125.0]:
                    if surface == "muscovite" and mu == 1:
                        continue
                    for mesh in SIZES:
                        if mesh != "fine" and (mu == 1 or surface != "glass"):
                            continue
                        result = compare(q, Winding(gap=gap, shift=offset, mu=mu), surface, mesh)
                        print(
                            surface,
                            gap,
                            offset,
                            mu,
                            mesh,
                            *(round(result[k], 6) for k in ["power", "dry", "width"]),
                            flush=True,
                        )
                        data.append(numbers(result))
    save("workLimit", data)
    sheet(
        "work-limit",
        "mesh gap_mm offset_mm mu_r wall Hz I_peak_A mass_g conductivity_S_m cap_uW stationary_Joule_uW dry_1mm_uW width_mm air_formula_uW",
        (v.values() for v in data),
    )


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
