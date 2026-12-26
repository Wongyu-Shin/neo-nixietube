"""Passive metal target. All winding current amplitudes are RMS.

An isolated 100-won piece is approximated by a uniform *mass-equivalent*
CuNi disc centred between its two faces. The end-to-end spacing between
pieces is the nominal rim thickness. Axisymmetry eliminates the need for
current flow between pieces. No lateral offset or ferromagnetic materials.
"""

from dataclasses import replace
from math import pi

import numpy as np
from scipy.optimize import minimize_scalar

from . import save
from .diffusion import (
    WON,
    METAL,
    Disc,
    primary,
    passive,
    conductor,
    rest,
    couple,
    decay,
    links,
)
from .poles import circular
from .rockstudy import numbers
from .swirl import SIGMA, MU0
from .swirlcheck import sheet

RIM = 1.60
STAND = 9.6
GAPS = [6.6, 7.6, 8.6, 9.6, 10.6, 11.6, 12.6, 15.6, 19.6, 24.6, 39.6]
HZ = (4500.0, 35000.0)
ANGLE = (121.5, 146.8)
MAT = (2.3e6, 3.46e6)
# Rows of the comparison table in the order: fluid, one ... six coins.
LABELS = ["pool"] + [str(i) for i in range(1, 7)]


def target(count, rows=54, conductivity=None, angle=None, rim=RIM):
    if count == 0:
        return conductor(rest(rows, replace(METAL, conductivity=conductivity or SIGMA), angle)), 0.0
    assert count > 0 and rim >= WON.depth
    d = replace(WON, clearance=rim - WON.depth, conductivity=conductivity or WON.conductivity)
    return passive(d, rows, count), 0.5 * d.clearance


def derivative(a, b, gap):
    """dM/dg in H/m. Fz of a positively directed loop in radial H
    is -2 pi r mu0 Hr I, using the axial distance measured upwards."""
    out = np.empty((len(a), len(b)))
    for j in range(0, len(a), 48):
        i = slice(j, j + 48)
        h = circular(b.r, b.z + gap * 0.001 - a.z[i, None], a.r[i, None])[0]
        out[i] = -2 * pi * MU0 * b.r * h
    return out


def difference(a, b, gap, step=1.0e-6):
    left = links(a, b.moved(gap * 0.001 - step))
    right = links(a, b.moved(gap * 0.001 + step))
    return (right - left) / (2 * step)


def field_sample(q, empty, grad, hz):
    s = 2j * pi * hz
    current, induced, cu, loss = q.currents(s)
    force = (current.conj() @ (grad @ induced)).real
    diff = q.net.impedance(s) - empty.net.impedance(s)
    return [1.0e3 * force, loss, cu, diff.real, 1.0e6 * diff.imag / s.imag]


class Rig:
    def __init__(self, scale=2, order=20):
        self.order = order
        self.coil = primary(scale)
        self.empty = couple(self.coil, order=order)
        self.pole = decay(self.empty.net)[0]

    def measure(self, body, gap):
        b, offset = body
        q = couple(self.coil, b, gap + offset, order=self.order)
        grad = derivative(self.coil.cells, b.cells, gap + offset)
        d = decay(q.net)[0] - self.pole
        return [
            d.imag / (2 * pi),
            -d.real,
            *[x for f in HZ for x in field_sample(q, self.empty, grad, f)],
        ]


def spectrum(radius, depth, sigma, rows=90, order=18):
    """Magnetic polarizability, uniform excitation H in the axial direction.
    Moment = sum of loop current times its area. exp(+iwt) convention.
    """
    b = passive(Disc(radius, depth, sigma), rows)
    area = pi * b.cells.r**2 * b.scale
    basis = np.empty((len(area), order))
    basis[:, 0] = area / np.linalg.norm(area)
    for j in range(1, order):
        x = b.G @ basis[:, j - 1]
        for _ in range(2):
            x -= basis[:, :j] @ (basis[:, :j].T @ x)
        basis[:, j] = x / np.linalg.norm(x)
    t, U = np.linalg.eigh(basis.T @ b.G @ basis)
    weight = U.T @ (basis.T @ area)
    assert t.min() > 0.0

    def loss(khz):
        s = 2j * pi * 1000 * khz
        return MU0 * (np.sum(weight**2 * s / (1 + s * t))).imag * 1.0e6

    best = minimize_scalar(lambda k: -loss(k), bounds=(0.01, 100.0), method="bounded")
    return best.x, -best.fun


def paper():
    # Davidson et al. Tables 1, 2 and 9. Use the metal in their model 1.
    for d, rim, mass, density, sigma, observed in [
        (21.21, 1.95, 5.0, 8.9, 3.19, 18.0),
        (19.05, 1.55, 2.5, 7.134, 16.7, 5.0),
        (24.0, RIM, 5.42, 8.9, 3.1, None),
    ]:
        depth = 1.0e3 * mass / (density * pi * (d / 2) ** 2)
        full = spectrum(d / 2, rim, sigma * 1.0e6)[0]
        reduced = spectrum(d / 2, depth, sigma * 1.0e6)[0]
        yield dict(
            diameter=d,
            rim=rim,
            mass=mass,
            density=density,
            sigma=sigma,
            depth=depth,
            full=full,
            reduced=reduced,
            observed=observed,
        )


def resolution():
    for scale, rows, order in [(1, 36, 12), (2, 54, 20), (3, 72, 24)]:
        rig = Rig(scale, order)
        for n in [0, 2, 5]:
            metrics = rig.measure(target(n, rows), STAND)
            yield [scale, rows, order, n, rig.pole.imag / (2 * pi), *metrics]


def scenarios(n):
    if n:
        for f in [0.9, 1.1]:
            for rim in [1.50, 1.70]:
                yield f * WON.conductivity, None, rim
    else:
        for sig in MAT:
            for theta in ANGLE:
                yield sig, theta, None


def main():
    rig = Rig()
    base = rig.pole.imag / (2 * pi)
    rows = []
    stress = []
    for n in range(7):
        b = target(n)
        for gap in GAPS:
            rows.append([n, gap, *rig.measure(b, gap)])
        for sig, angle, rim in scenarios(n):
            v = target(n, 54, sig, angle, rim)
            for gap in [8.6, 9.6, 10.6]:
                stress.append([n, sig, angle, rim, gap, *rig.measure(v, gap)])
        print(LABELS[n], numbers(rows[3 - len(GAPS)][:5]), flush=True)
    header = "delta_Hz delta_decay_per_s"
    for hz in HZ:
        header += " " + " ".join(
            f"{k}_{int(hz)}Hz"
            for k in ["axial_mN_per_A2", "target_W_per_A2", "coil_W_per_A2", "delta_R_ohm", "delta_L_uH"]
        )
    sheet("coin", "count_0_pool gap_mm " + header, numbers(rows))
    sheet(
        "coin-sensitivity",
        "count_0_pool conductivity_S_per_m angle_deg rim_mm gap_mm " + header,
        numbers(stress),
    )
    mesh = list(resolution())
    sheet("coin-mesh", "wire_scale target_rows modes count_0_pool empty_Hz " + header, numbers(mesh))
    # Find how often each candidate is closest among the paired *scenarios*.
    # Pair a given stand height and alloy/coin assumption across all counts.
    stress = np.asarray(numbers(stress), dtype=float).reshape(7, 4, 3, -1)

    def nearest(i):
        ranks = []
        for j in range(3):
            fluid = stress[0, :, j, i]
            solid = stress[1:, :, j, i]
            error = abs(solid[:, :, None] - fluid)
            ranks.extend((1 + np.argmin(error, axis=0)).ravel().tolist())
        return [ranks.count(i) for i in range(1, 7)]

    summary = dict(
        hz=base,
        alpha=-rig.pole.real,
        depth=WON.depth,
        rim=RIM,
        sigma=WON.conductivity,
        liquidDepth=METAL.depth,
        gaps=GAPS,
        source=list(paper()),
        rankHz=nearest(5),
        rankForce=nearest(7),
        mesh=mesh,
        low=stress[:, :, :, [5, 7]].min(axis=(1, 2)),
        high=stress[:, :, :, [5, 7]].max(axis=(1, 2)),
        table=rows,
    )
    save("coin", numbers(summary))
    print(numbers({k: v for k, v in summary.items() if k not in ["mesh", "table"]}))


if __name__ == "__main__":
    main()
