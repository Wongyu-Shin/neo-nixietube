"""Independent initial-rate checks and time-resolved ion and director data."""

import numpy as np
from .tilt_static import Cell, EPS, EC, response, desk
from .tilt_cell import Section
from .tilt_paths import OPT
from .tilt_prism import pair_image, A, B
from .tilt_light import buckets
from .tilt_runs import store, write


def slope(c, n):
    # Strong anchoring and no pretilt. The mixed derivative of angular
    # velocity can be computed without integrating the ion dynamics.
    g = Section(c, n=n, m=80, film=1e-9)
    t, h = g.state()
    z = (g.z[:-1] + g.z[1:]) / 2
    mid = (g.x / c.pitch > 0.1875) & (g.x / c.pitch < 0.3125)
    q0 = 1.0e-6
    _, px, pz = response(c, n, z, bias=c.bias)
    _, qx, qz = response(c, n, z, charge=q0)
    rate = (px.real * qz.real + pz.real * qx.real) * EPS * c.delta / c.drag
    exact = (rate[:, mid] * g.dz / c.d).sum(axis=0).mean()

    def initial(q, bias):
        v = g.field(t, h, q, bias)
        return g.torque(t, v)[1:-1][:, mid].sum(axis=0).mean() / (c.drag * c.d)

    value = 0.5 * (initial(q0, c.bias) - initial(-q0, c.bias))
    return dict(n=n, exact=exact, initial=value, ratio=value / exact)


def transfer():
    sweep = []
    for t in [100, 155, 170, 300, 500, 700]:
        c = Cell(front=t * 1.0e-6)
        x, fn = desk(c)
        band = abs(x / c.pitch - 0.25) < 0.0625
        base = fn()[band].mean()
        for w in [0.2, 0.3, 0.4, 0.45, 0.5, 0.6, 0.8, 1.0, 1.5, 2.0, 3.0, 5.0, 10.0]:
            val = fn(2e3 * np.pi / w)[band].mean() / base
            sweep.append(
                dict(t=t, w=w, rate=base.real, cos=val.real, sin=val.imag, amp=abs(val))
            )
    return sweep


def history():
    g, q = OPT.build()
    t = [
        0,
        0.25,
        0.5,
        1,
        1.5,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9,
        10,
        11,
        12,
        13,
        14,
        16,
        18,
        20,
        24,
        28,
        36,
        48,
    ]
    rows = []
    profiles = []
    for r in OPT.run(g, q, t):
        tt = r["time"]
        h = r["theta"]
        ions = r["ions"]
        v = g.field(h, ions, q, 5.0, gap=0.01 * tt)
        i = g.per // 4
        height = np.gradient(v, g.z, axis=0)
        slope = (np.roll(v, -1, 1) - np.roll(v, 1, 1)) / (2 * g.dx)
        a, b = [buckets(g, pair_image(g, h, cam), cam) for cam in (A, B)]
        j = np.array([i - 1, i])

        def centre(u, shift=0):
            return u[:, j + shift].mean(axis=1)

        def tilt(shift):
            return np.rad2deg(centre(h - g.c.pretilt, shift) @ g.w[:, 0] / g.c.d)

        rho = centre(ions[0] - ions[1]) * EC * g.c.conc
        rows.append(
            dict(
                ms=tt * 1e3,
                gap=0.01 * tt * 1e6,
                Ez=-centre(height)[g.m // 2] * 1e-3,
                Ex=-centre(slope)[g.m // 2] * 1e-3,
                theta=tilt(0),
                other=tilt(g.per // 2),
                low=centre(ions[1])[0],
                high=centre(ions[1])[-1],
                total=(rho @ g.w[:, 0]) * 1e6,
                A=(a[0] - a[1]) * 50,
                B=(b[0] - b[1]) * 50,
            )
        )
        for z, angle, plus, minus, volts, field in zip(
            g.z, centre(h), centre(ions[0]), centre(ions[1]), centre(v), centre(height)
        ):
            profiles.append(
                dict(
                    ms=tt * 1e3,
                    z=z * 1e6,
                    angle=np.rad2deg(angle),
                    plus=plus,
                    minus=minus,
                    potential=volts,
                    normal=-field * 1e-3,
                )
            )
    return rows, profiles


def main():
    c = Cell()
    audit = [slope(c, n) for n in (32, 64, 128, 256, 384)]
    table = transfer()
    rows, profiles = history()
    write("start", audit)
    write("transfer", table)
    write("state", rows)
    write("depth", profiles)
    store(
        "fields",
        dict(
            start=audit,
            transfer=table,
            state=rows,
            depth=profiles,
            maxwell=c.screening * 1000,
            debye=c.debye * 1e9,
            threshold=np.pi * np.sqrt(c.splay / (EPS * c.delta)),
            relaxation=c.drag * c.d**2 / (np.pi**2 * c.splay) * 1000,
        ),
    )


if __name__ == "__main__":
    main()
