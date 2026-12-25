"""Cross-check the electromagnetic and capillary solvers without the artwork."""

import csv
from math import pi
import numpy as np
from scipy.special import spherical_jn
from scipy.integrate import quad
from .swirl import Domain, Series, Liquid, MU0, SIGMA, driven, loads
from .column import C, F, cycle, coupled, BODY, critical
from .meniscus import Pool
from .winding import inductance
from . import PLANS


def sheet(name, header, rows):
    PLANS.mkdir(parents=True, exist_ok=True)
    with open(PLANS / (name + ".csv"), "w", encoding="utf-8", newline="") as fp:
        w = csv.writer(fp)
        w.writerow(header.split())
        w.writerows(rows)


def sphere(f, r=0.009):
    """Uniform horizontal field. Inside, A=(B cross x)*3*j1(kr)/(2kr*j0(kR)).
    Integrate Joule dissipation analytically in both angles; B=(1,i,0) T RMS.
    """
    k = np.sqrt(1j * SIGMA * MU0 * 2 * pi * f) * r

    def integrand(t):
        return t**4 * abs(3 * spherical_jn(1, k * t) / (k * t * spherical_jn(0, k))) ** 2

    return 4 * pi * r**5 / 3 * quad(integrand, 0, 1)[0] * SIGMA * (2 * pi * f) ** 2


def check_sphere(grids=(8, 16, 24, 32)):
    r = 0.009
    rows = []
    for n in grids:
        b = Domain(Liquid(height=18.0), n, shape=lambda x, z: x**2 + (z - r) ** 2 < r**2)
        s = Series(b, 1, b.uniform(), 9)
        assert s.diverr < 1.0e-10
        for f in (1, 500, 2500, 5000, 15000):
            x = sphere(f)
            t, y = s.power(f)
            assert abs(y - t * 2 * pi * f) < 1.0e-11 * y
            rows.append([n, b.n, f, x, y, (y / x - 1) * 100, s.diverr])
    return rows


def fieldcheck():
    # Independent integration over physical coil paths in Cartesian space.
    # Check each Fourier component, including opposite rotation of m=-3.
    b = Domain(BODY, nr=7, nz=17)
    n = 128
    phi = np.arange(n) * 2 * pi / n
    co, si = np.cos(phi), np.sin(phi)
    out = []
    x, y, z, u, v = C.quadrature(3, n=7).T
    for i in (0, 1, 2):
        j0, j1 = b.cut[i : i + 2]
        for j in np.linspace(j0 + 2, j1 - 2, 3, dtype=int):
            r, z0 = b.r[j], b.z[j]
            ar = np.zeros(n, dtype=complex)
            for k in range(4):
                a = pi * k / 2
                c, s = np.cos(a), np.sin(a)
                X, Y = x * c - y * s, x * s + y * c
                den = np.sqrt((r * co[:, None] - X) ** 2 + (r * si[:, None] - Y) ** 2 + (z0 - z) ** 2)
                direction = [-s * co + c * si, co * 0 + 1, s * si + c * co][i]
                ar += 1j**k * direction * ((1 / den) @ (v if i == 1 else u)) * MU0 * C.turns / (4 * pi)
            actual = np.fft.fft(ar) / n
            for m in (1, -3, 5):
                reference = actual[m]
                calc = driven(b, C, m, 3, 7)[j] / b.sq[j]
                err = abs(reference - calc) / np.abs(actual).max()
                assert err < 1.0e-8, err
                out.append(err)
    return max(out)


def check_shape():
    r = []
    for n in (24, 48, 96, 192, 384):
        p = Pool(n=n)
        # Perfectly flat interface at neutral contact and no spin.
        assert np.max(np.abs(p.solve(0, s=0.0)["y"])) < 1.0e-10
        for w in (0.0, 30.0, 50.0, 70.0):
            a = p.solve(w, s=p.R)
            b = p.solve(w, s=p.A)
            m = abs(a["y"] @ p.area) / np.sum(p.area)
            r.append([n, w, a["center"], a["edge"], b["center"], b["edge"], m, b["res"]])
        r[-1].extend([critical(p), critical(p, 1)])
    return r


def convergence(grids=(8, 12, 16, 20, 24, 30)):
    rows = []
    for grid in grids:
        b, p = coupled(nr=grid)
        u = cycle(b, p, 10.0)
        v = cycle(b, p, 15.0, on=3.0, off=6.0)
        rows.append(
            [
                grid,
                b.n,
                b.mass * 1.0e3,
                b.inertia,
                loads(p, F, 1)[0] * 1.0e6,
                u["delta"],
                v["delta"],
                max(v["omega"]),
                v["sag"],
            ]
        )
    return rows


def check():
    err = fieldcheck()
    print("relative to largest Fourier coefficient", err, flush=True)
    s = check_sphere()
    print("sphere errors", np.round(np.array(s)[-5:, 5], 4), flush=True)
    sheet(
        "sphere", "radial_cells cells Hz reference_W calculated_W error_percent projection_residual", s
    )
    y = check_shape()
    print("contact speeds", np.array(y[-1][-2:]), flush=True)
    sheet(
        "pinning",
        "cells rad_s recede_center_mm recede_edge_mm advance_center_mm advance_edge_mm mean_mm residual_Pa critical_rad_s for_one_mm_rad_s",
        y,
    )
    a = convergence()
    print("column limit", a[-1], flush=True)
    sheet(
        "spin-mesh",
        "radial_cells cells g kg_m2 uNm_A2 4s_4s_10W_mm 3s_6s_15W_mm peak_rad_s center_travel_mm",
        a,
    )
    rows = []
    for m, q, n, k in [
        (1, 3, 8, 8),
        (2, 3, 8, 8),
        (3, 3, 8, 8),
        (5, 3, 8, 8),
        (7, 3, 8, 8),
        (5, 2, 6, 4),
        (5, 4, 10, 10),
    ]:
        modes = [1 + 4 * (-1) ** i * ((i + 1) // 2) for i in range(m)]
        b, p = coupled(nr=12, modes=modes, q=q, n=n, steps=k)
        t, V = loads(p, 2500.0, 1.0)
        rows.append([m, q, n, k, t * 1.0e6, V, max(z.diverr for z in p)])
    print("harmonics", np.array(rows)[:, 4], flush=True)
    sheet(
        "spin-modes",
        "harmonics pack_quadrature line_quadrature krylov torque_uNm_A2 heating_W_A2 projected_error",
        rows,
    )
    a = []
    for q in (3, 4, 5, 6, 8, 10, 12):
        a.append([q, q + 2, inductance(C, q, q + 2) * 1.0e6])
    sheet("coil-pair", "pack_order line_order opposed_pair_uH", a)
    print("pair inductance uH", a[-1][-1])


if __name__ == "__main__":
    check()
