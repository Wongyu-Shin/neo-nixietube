"""Open cup electrical diagnostic for a connected pool, millimetres and pC.

No pickup, lid or impressed voltage. An isolated, neutral system. Signed
charge is deposited at a receding contact and erased on rewetting.
"""

from math import pi
import json
import numpy as np
from .quadrant import Surface, Barrel, Pickup, axis, far, check_linear
from . import PLANS, DATA, save
from .rockstudy import numbers
from .swirlcheck import sheet


def measured(idx=0, n=48, fourier=False):
    films = np.fromfile(PLANS / "single-surface.f32", dtype="<f4").reshape(4, 96, 24, 97)
    info = json.loads((DATA / "single.json").read_text())["cases"][idx]
    # Retain the true contact constraints at the 48 angular midpoints.
    # Interpolate the samples linearly in angle onto finer grids. No
    # manufactured extra wetting near a boundary that is fixed.
    assert n % 48 == 0
    phi = 2 * pi * (np.arange(48) + 0.5) / 48
    h = np.cos(np.outer(phi, np.arange(24))) @ films[idx].astype(float)
    np.testing.assert_allclose(h[:, :24, -1], info["data"]["exposed"], atol=1e-6)
    t = np.arange(n) * 48.0 / n
    if fourier:
        h = np.cos(np.outer(2 * pi * (t + 0.5) / 48, np.arange(24))) @ films[idx].astype(float)
    elif n != 48:
        i = np.floor(t).astype(int)
        a = (t - i)[None, :, None]
        h = h[:, i] * (1.0 - a) + h[:, (i + 1) % 48] * a
    r = np.linspace(0, info["radius"], 97)
    s = Surface(n, (r, h), dt=1 / (48 * info["main"]["speed"]))
    return s


class Vessel(Barrel):
    def __init__(self, *a, outer=True, **kw):
        self.shroud = outer
        super().__init__(*a, **kw)

    def dielectric(self, rr, zz):
        # Both necks and cap omitted. Open inner 26x60 straight cup and
        # open outer 56x100 straight shell. Independent liquid floor at z=0.
        r = self.radius
        inner = (rr < 13) & (zz >= -2) & (zz < 58) & ~((rr < r) & (zz >= 0))
        outer = (rr < 28) & (zz >= -6) & (zz < 94) & ~((rr < 26) & (zz >= -2.5))
        volume = pi * (13**2 * 60 - r**2 * 58)
        if self.shroud:
            return inner | outer, volume + pi * (28**2 * 100 - 26**2 * 96.5)
        return inner, volume

    def geometry(self, scale, reach):
        R = self.s.r[-1]
        WALL = 13 - R
        OUT = 13.0
        TOP = 58.0
        BASE = 4.2
        r = axis(
            [
                (0.0, 4),
                (R - 3, 4),
                (R - 1, 4),
                (R - 0.22, 4),
                (R - 0.042, 5),
                (R, 5),
                (R + 0.042, 4),
                (R + 0.22, 6),
                (OUT, 3),
                (16.0, 5),
                (26.0, 2),
                (28.0, 0),
            ],
            scale,
        )
        z = axis(
            [
                (-6.0, 3),
                (-2.5, 1),
                (-2.0, 3),
                (0.0, 3),
                (2.0, 3),
                (3.5, 3),
                (BASE, 5),
                (BASE + 0.05, 5),
                (4.45, 4),
                (5.0, 4),
                (6.0, 3),
                (7.0, 4),
                (14.2, 0),
            ],
            scale,
        )
        assert reach > 28
        r = np.r_[r, far(28.0, reach, scale)]
        z = np.r_[
            far(-6.0, -reach, scale)[::-1],
            z,
            far(14.2, 58.0, scale),
            np.linspace(58.0, 94.0, max(3, int(5 * scale)))[1:],
            far(94.0, 94 + reach, scale),
        ]
        return R, OUT, WALL, TOP, BASE, r, z


def fields(
    idx,
    n,
    scale,
    frame,
    relax=(np.inf, 0.01, 0.001),
    fourier=False,
    reach=75,
    eps=4.6,
    outer=True,
    surface=None,
):
    s = measured(idx, n, fourier) if surface is None else surface
    g = Vessel(s, frame, scale, eps=eps, reach=reach, outer=outer)
    test = check_linear(g)
    assert abs(test[0]) < 1e-8 and max(abs(test[1:])) < 0.002
    h = Pickup(g, 0.0)
    out = []
    for tau in relax:
        data, v = h.measure(tau)
        i, j = np.unravel_index(v[:, g.band].argmax(), v[:, g.band].shape)
        # A finite element maximum away from the charged wall would
        # invalidate the voltage diagnostic. Check all gas vertices.
        gap = (g.X <= g.radius) & (g.Z >= g.base) & (g.Z <= g.top)
        above = v[:, gap].max()
        assert abs(above - data["volts"]) < 0.1 * data["volts"]
        out.append(
            dict(
                case=idx,
                n=n,
                scale=scale,
                frame=frame,
                tau=0 if np.isinf(tau) else tau,
                fourier=int(fourier),
                reach=reach,
                eps=eps,
                outer=int(outer),
                xerr=test[1],
                zerr=test[0],
                phi=(i * 360 / n + 3.75) % 360,
                height=g.y[i, g.band[j]],
                maxGas=above,
                **{k: data[k] for k in ("pC", "volts", "energy", "nodes", "work", "err", "steps")},
            )
        )
    return out


def run(idx):
    out = []
    for j in range(48):
        out += fields(idx, 48, 0.9, j)
        if j % 8 == 7:
            print(idx, j, flush=True)
    peaks = [
        max((r for r in out if r["tau"] == tau), key=lambda r: r["maxGas"])["frame"]
        for tau in (0, 0.01, 0.001)
    ]
    for j in sorted(set(peaks)):
        out += fields(idx, 96, 1.1, j)
    j = peaks[0]
    for n, k, opts in [
        (48, 0.60, {}),
        (96, 1.5, {}),
        (144, 1.1, {}),
        (96, 1.1, dict(fourier=True)),
        (96, 1.1, dict(outer=False)),
        (96, 1.1, dict(eps=7.0)),
        (96, 1.1, dict(reach=150)),
    ]:
        out += fields(idx, n, k, j, (np.inf,), **opts)
    return out


def publish():
    rows = []
    for i in range(4):
        rows += run(i)
    rows = numbers(rows)
    header = "case angular_nodes resolution frame tau_s_0_means_no_leak fourier far_mm epsilon outer_shell horizontal_error vertical_error deg wall_mm max_gas_V pC max_wall_V pJ nodes energy_error charge_error iterations"
    assert len(rows[0]) == len(header.split())
    sheet("single-charge", header, (r.values() for r in rows))
    tracks = [
        {k: r[k] for k in ["case", "frame", "tau", "maxGas", "energy", "pC"]}
        for r in rows
        if r["n"] == 48 and r["scale"] == 0.9
    ]
    extra = [r for r in rows if not (r["n"] == 48 and r["scale"] == 0.9)]
    save("singleCharge", dict(tracks=tracks, checks=extra))
    for i in range(4):
        print(i, "Voltage per microC/m2", max(r["maxGas"] for r in tracks if r["case"] == i), flush=True)


if __name__ == "__main__":
    publish()
