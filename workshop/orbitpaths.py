"""Field-line diagnostic in the charged, uninstrumented cylinder.

The gas coefficients are reused only inside their tabulated reduced-field
ranges. Outside we also report a mathematical envelope conditional on the
same exponential law. The integral is a local Townsend test, not a photon
count or a non-local avalanche simulation.
"""

from math import pi
import numpy as np
from scipy.interpolate import RegularGridInterpolator
from .quadrant import R, BASE, Barrel, Surface, Pickup, PER
from .charge import GASES


class Field:
    """Coordinates (theta,r,s) of a point on the warped gas grid, with
    physical height y(theta,r,s). Sample V and grad V on the gas side."""

    def __init__(self, g, v):
        a = g.r <= R
        b = (g.z >= BASE) & (g.z <= 14.2)
        self.r, self.z = g.r[a], g.z[b]
        cells = g.index[a][:, b]
        height = g.y[:, cells]
        pot = v[:, cells]

        def angular(h):
            return (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) / (2 * g.s.step)

        vr, vs = np.gradient(pot, self.r, self.z, axis=(1, 2), edge_order=2)
        yr, ys = np.gradient(height, self.r, self.z, axis=(1, 2), edge_order=2)
        yphi = angular(height)
        vz = vs / ys
        er = -vr + vz * yr
        et = (-angular(pot) + vz * yphi) / np.where(self.r > 0, self.r, 1.0)[None, :, None]
        ez = -vz
        field = np.stack([pot, er, et, ez, yr, yphi, ys, height], -1)
        self.grid = RegularGridInterpolator(
            (np.r_[g.s.phi, 2 * pi], self.r, self.z),
            np.concatenate((field, field[:1])),
            bounds_error=False,
            fill_value=None,
        )
        width = g.s.coverage(g.j)
        self.thick = width / ys[:, -1, 0]
        self.theta = g.s.phi

    def direction(self, x):
        info = self.grid(x)
        V, a, b, c, yr, yt, ys, h = info.T
        L = np.sqrt(a * a + b * b + c * c)
        turn = b / np.maximum(0.01, x[:, 1])
        return (
            np.stack([turn, a, (c - yr * a - yt * turn) / ys], 1) / np.maximum(L, 1.0e-11)[:, None],
            V,
            h,
        )

    def paths(self, count=19, step=0.012, limit=4.0, keep=False):
        phi, z = np.meshgrid(self.theta, (np.arange(count) + 0.5) / count)
        x = np.stack([phi, phi * 0 + R, BASE + z * self.thick], 2).reshape(-1, 3)
        first, w, h = self.direction(x)
        ok = (first[:, 1] < 0) & (x[:, 2] > BASE + 0.004)
        x = x[ok]
        ph0 = x[:, 0].copy()
        track = []
        z0 = z.ravel()[ok]
        v0 = w[ok]
        h0 = h[ok]
        size = len(x)
        pts = np.zeros((int(limit / step) + 1, size))
        drops = np.zeros_like(pts)
        last = np.zeros(size, dtype=bool)
        live = np.arange(size)
        for j in range(len(pts)):
            if not len(live):
                break
            d, V, H = self.direction(x)
            if keep:
                track.append(
                    (
                        live.copy(),
                        np.stack([x[:, 1] * np.cos(x[:, 0]), x[:, 1] * np.sin(x[:, 0]), H, V], 1),
                    )
                )
            mid = x + 0.5 * step * d
            mid[:, 0] %= 2 * pi
            m, _, _ = self.direction(mid)
            f = np.clip((x[:, 2] - BASE) / (-step * np.minimum(m[:, 2], -1.0e-14)), 0, 1)
            y = x + (f * step)[:, None] * m
            y[:, 0] %= 2 * pi
            _, end, _ = self.direction(y)
            stop = (f < 1) | (y[:, 2] <= BASE + 1.0e-9)
            allowed = (
                (y[:, 1] > 1.0) & (y[:, 1] <= R + 1.0e-10) & (y[:, 2] < 13.99) & (end < V + 1.0e-10)
            )
            pts[j, live] = step * f
            drops[j, live] = np.maximum(0.0, V - end)
            last[live[allowed & stop]] = True
            active = ~stop & allowed
            live, x = live[active], y[active]
        length = pts[: j + 1, last]
        dv = drops[: j + 1, last]
        np.testing.assert_allclose(dv.sum(0), v0[last], atol=1.0e-8)
        if keep:
            trace = np.full((len(track), size, 4), np.nan)
            for k, (ix, a) in enumerate(track):
                trace[k, ix] = a
            track = trace[:, last]
        return dict(
            track=track,
            s=length,
            drop=dv,
            phi=ph0[last],
            height=h0[last],
            band=z0[last],
            V=v0[last],
            started=size,
            landed=last.sum(),
        )


def gain(paths, p, sigma, gas="N2"):
    A, B, lo, hi = GASES[gas]
    ds = paths["s"] * 0.1
    dV = paths["drop"] * sigma
    val = dV / np.maximum(p * ds, 1.0e-14)
    hit = (val >= lo) & (val <= hi)
    integral = ds * A * p * np.exp(-B / np.maximum(val, 0.01)) * hit
    return (
        integral.sum(0),
        (integral + ~hit * np.minimum(A * p * ds, A * dV / (B * np.e))).sum(0),
        (ds * hit).sum(0) / ds.sum(0),
    )


DENSITIES = (5.0, 10.0, 20.0, 30.0, 40.0, 50.0, 58.0, 70.0, 90.0)
PRESSURES = (1, 2, 4, 8, 15, 25, 35, 50, 80, 120, 200, 400, 760)
GAMMA = 0.01
TARGET = float(np.log1p(1 / GAMMA))


def inspect(n, scale, j, tau, count, step, store=False):
    g = Barrel(Surface(n), j, scale)
    info, raw = Pickup(g, 0).measure(tau)
    f = Field(g, raw)
    k = f.paths(count, step, keep=store)
    return g, info, k


def report(k, p, d, gas):
    measured, cap, r = gain(k, p, d, gas)
    j = measured.argmax()
    full = measured[r >= 1.0 - 1.0e-10].max(initial=0.0)
    return [
        p,
        d,
        measured[j],
        cap.max(),
        r[j],
        full,
        k["s"][:, j].sum(),
        d * k["V"][j],
        np.rad2deg(k["phi"][j]),
        k["height"][j],
    ]


def track(g, k):
    # One path with a large in-range integral. Store positions in mm with
    # respect to the cylinder's axis, and an actual radial slice of the gas.
    j = gain(k, 35, 58)[0].argmax()
    q = k["track"][:, j]
    q = q[np.isfinite(q[:, 0])]
    t = int(round(k["phi"][j] / g.s.step)) % g.length
    profile = np.column_stack((g.s.r, g.s.h[g.j + PER, t]))
    return dict(
        line=q,
        slice=profile,
        phi=np.rad2deg(k["phi"][j]),
        z=k["height"][j],
        width=g.s.coverage(g.j)[t],
        path=k["s"][:, j].sum(),
        volts=k["V"][j],
        maxArc=R * np.max(abs(np.unwrap(np.arctan2(q[:, 1], q[:, 0])) - np.arctan2(q[0, 1], q[0, 0]))),
    )


def run():
    from .orbitstudy import numbers
    from .orbitfield import TIMES, SELECT
    from .swirlcheck import sheet
    from . import save

    estimates = []
    grid = []
    example = None
    main = []
    for i, tau in enumerate(TIMES):
        g, info, k = inspect(*SELECT, 0, tau, 23, 0.009, i == 0)
        if i == 0:
            example = track(g, k)
        value = 0 if np.isinf(tau) else int(tau * 1000)
        for gas in GASES:
            rows = [report(k, p, d, gas) for p in PRESSURES for d in DENSITIES]
            estimates.append(
                dict(ms=value, gas=gas, first=k["started"], last=k["landed"], rows=[r[:6] for r in rows])
            )
            main.extend([[value, gas, *row] for row in rows])
        print("paths", value, k["started"], k["landed"], flush=True)
    for n, scale, frame, count, step in [
        (48, 0.78, 0, 13, 0.018),
        (72, 1.0, 0, 19, 0.012),
        (96, 1.25, 0, 23, 0.009),
        (120, 1.5, 0, 27, 0.006),
        (144, 1.75, 0, 31, 0.0045),
    ] + [(96, 1.25, j, 23, 0.009) for j in (3, 6, 9, 12, 18, 24, 30, 36, 42)]:
        g, info, k = inspect(n, scale, frame, np.inf, count, step)
        units = report(k, 35, 58, "N2")
        grid.append(
            [
                n,
                scale,
                frame,
                count,
                step,
                k["started"],
                k["landed"],
                info["volts"],
                k["V"].max(),
                *units[2:7],
            ]
        )
        print("step", n, frame, units[2], units[5], flush=True)
    sheet(
        "orbit-gas",
        "decay_ms_zero_is_no_loss gas Torr density_uC_per_m2 in_range envelope coverage_of_best full_path length_mm V angle_deg height_mm",
        main,
    )
    sheet(
        "orbit-paths",
        "angles scale frame bins step_mm launched returned max_node_V max_launch_V in_range envelope coverage_of_best full_path length_mm",
        grid,
    )
    save(
        "orbitGas",
        numbers(
            dict(
                data=estimates,
                example=example,
                grid=grid,
                target=TARGET,
                gamma=GAMMA,
                pressures=PRESSURES,
                densities=DENSITIES,
            )
        ),
    )


if __name__ == "__main__":
    run()
