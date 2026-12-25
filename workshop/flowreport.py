"""What fraction of the acceleration happens *above* the hidden coils?

Reproduce with 'python -m workshop.reproduce flow <empty-work-directory>'.
The inductive and hydrodynamic meshes share the rounded bottom stair steps.
Flat top, unrestricted slip, zero penetration. No free-surface motion assumed.
"""

from pathlib import Path
from dataclasses import replace
from math import pi
import numpy as np
from . import save
from .column import BODY, C, REFERENCE, VISC, F, cycle, coupled
from .swirl import Domain, Series
from .swirlcheck import sheet
from .transfer import winding_field, force
from .circulate import Flow
from .wire import standard

# Uniform-field test. Metals 14 (2024) 368 Table 3, first non-zero row.
# Field readings at four ports were close, but not identical. Average the
# pressure over each opening and test sensitivity to side port location.
RADII = np.array([5.0, 7.5, 10.0, 12.5])
MT = np.array([14.7, 14.72, 14.7, 14.66])
PRESSURE = np.array([320.0, 480.0, 440.0, 460.0])
CHECKS = [(50, 1), (60, 1), (75, 1), (90, 1), (60, 2)]
MESH = [27, 36, 45, 54]
MODELS = [(1, MESH), (2, MESH), (4, [36, 54])]


def stator(n):
    domain = Domain(BODY, n)
    return domain, winding_field(domain)


def ports(b):
    """Read the end pressure over the five 2 mm openings in figures 10–12.

    Point -> 1 mm radius disk, uniform area, centers r=0,5,7.5,10 on
    the cover. Approximate the top side port by its tangent plane with
    the upper rim flush against the lid. Also move it down by 1 mm to
    test sensitivity. We sample pressure without modeling the capillaries.
    """
    rr = np.sqrt((np.arange(16) + 0.5) / 16)[:, None]
    theta = (np.arange(64) + 0.5) * 2 * pi / 64
    dx, dy = rr * np.cos(theta), rr * np.sin(theta)
    r = np.hypot(np.r_[0.0, RADII[:-1]][:, None, None] + dx, dy)
    z = np.array([1.0, 2.0])[:, None, None] + dy
    radius = b.fullr * 1000
    depth = (np.arange(b.iz.max() + 1) + 0.5) * b.dz * 1000

    def read(p):
        def disk(x, y, values):
            return np.interp(x, y, values).mean(axis=(-1, -2))

        cover = disk(r, radius, p[-1])
        side = disk(z, depth, p[::-1, -1])
        return np.r_[cover[1:], side, p[-1, -1], p[len(p) // 2, -1]] - cover[0]

    return read


def reference(folder, n, ratio, seconds=24.0):
    b = Domain(REFERENCE, n)
    read = ports(b)
    amp = Series(b, 1, b.uniform(1.0 / np.sqrt(2)), steps=0, keep_vectors=True)
    q = force(b, amp, 14.7e-3, 50.0)
    g = Flow(folder, b, q, lid=True, nu=0.002223 / b.c.rho * ratio, wall=ratio == 1)
    out = []
    for t, _ in g.simulate(seconds, sample=12, dtmax=0.002, field_hz=50.0):
        p = g.p[g.cid].reshape(-1, n) * b.c.rho
        mean = (g.state[2, g.cid] @ b.vol) / (b.vol @ b.rc**2)
        out.append([t, mean, *read(p), np.max(abs(g.divergence(g.state)))])
    return np.asarray(out)


def cylinder(folder, b, field, ratio):
    g = Flow(folder, b, field, wall=ratio == 1, nu=VISC / b.c.rho * ratio)
    history = []
    samples = []
    for rep in range(2):
        for length, on in [(3, True), (6, False)]:
            for t, _ in g.simulate(length, on, field_hz=F):
                u, w, v = g.properties(g.state)
                moment = (v @ (b.vol * b.rc)) / (b.vol @ b.rc**2)
                now = t + (0 if on else 3) + 9 * rep
                history.append([now, moment, np.max(abs(g.divergence(g.state)))])
                if round(t * 24) % 6 == 0:
                    samples.append([u, w, v])
    return np.array(history), np.array(samples)


def folded(b, t, h):
    height = b.zc * 1000
    inertia = b.c.rho * b.vol * b.rc**2
    level = np.floor(height + 1.0e-6).astype(int)
    at = height >= C.top
    # All selected flat meshes align the 16 mm cut with a grid face.
    assert np.isclose((C.top * 0.001 / b.dz) % 1, 0.0) or np.isclose((C.top * 0.001 / b.dz) % 1, 1.0)
    table = np.stack(
        [
            np.bincount(level, x, minlength=24)
            for x in [t * 1.0e6, h * 1.0e3, inertia * 1.0e9, b.vol * 1.0e6]
        ],
        axis=1,
    )
    assert np.allclose(
        table.sum(0), [t.sum() * 1e6, h.sum() * 1e3, b.inertia * 1e9, b.mass / b.c.rho * 1e6]
    )
    p = t[at].sum() / t.sum()
    return table, [
        b.mass * 1000,
        t.sum() * 1e6,
        p * 100,
        inertia[at].sum() / b.inertia * 100,
        h[at].sum() / h.sum() * 100,
        t[height >= 18].sum() / t.sum() * 100,
        height @ t / t.sum(),
    ]


def compare_shapes(flat):
    u = cycle(*coupled(nr=30), 15.0, on=3.0, off=6.0)
    mesh = []
    layer = []
    cases = []
    for nr in [18, *MESH]:
        if nr in flat:
            b, q = flat[nr]
        else:
            b, q = stator(nr)
        for step in [-1, 0, 30] if nr <= 36 else [-1]:
            surface = np.zeros(97)
            if step >= 0:
                x = np.r_[0.0, u["x"], BODY.radius]
                y = np.r_[u["center"][step], u["y"][step], u["edge"][step]]
                surface = np.interp(np.linspace(0.0, BODY.radius, 97), x, y)
                liquid = replace(BODY, height=BODY.height + 3.0)
                b = Domain(
                    liquid, nr, shape=lambda r, z: z * 1.0e3 <= BODY.height + np.interp(r * 1.0e3, x, y)
                )
                q = winding_field(b, speed=u["omega"][step])
            table, row = folded(b, *q[:2])
            mode = {-1: "flat", 0: "low", 30: "high"}[step]
            mesh.append([nr, mode, *row])
            for k, values in enumerate(table):
                layer.append([nr, mode, k, k + 1, *values])
            if nr == 36:
                cases.append(dict(model=mode, bands=table, summary=row, surface=surface))
    sheet(
        "drive-height",
        "nr shape mass_g torque_uNm upper16_torque_pct upper16_inertia_pct upper16_heat_pct upper18_torque_pct weighted_z_mm",
        mesh,
    )
    sheet("drive-slices", "nr shape from_mm to_mm torque_uNm loss_mW inertia_g_mm2 volume_mL", layer)
    return cases


def evaluate(b, field, history, samples):
    at = b.zc >= 0.016
    assert history.shape == (432, 3) and len(samples) == 72
    assert np.isfinite(samples).all()
    np.testing.assert_allclose(history[215:288, 0], np.linspace(9.0, 12.0, 73), atol=1.0e-9)
    v = samples[35:, 2]

    def mean(mask):
        w = b.vol[mask] * b.rc[mask]
        return (v[:, mask] @ w) / (w @ b.rc[mask])

    above, below = mean(at), mean(~at)
    overall = history[215::6, 1]
    np.testing.assert_allclose(mean(np.ones_like(at, bool)), overall, rtol=1.0e-11)
    # The global slip is held between samples, so its integral is exactly a
    # left Riemann sum in this model. Positive dL minus direct injection is
    # net mechanical transfer (including the torque of the wall on that region).
    factor = np.sum(1 - history[215:287, 1] / (2 * pi * F)) / 24
    flux = b.c.rho * (b.vol[at] @ b.rc[at] ** 2)
    dL = flux * (above[12] - above[0])
    em = field[0, at].sum() * factor
    total = field[0].sum() * factor
    assert dL > em > 0.0 and b.inertia * (overall[12] - overall[0]) < total
    result = [
        above[1] / below[1],
        above[12] / below[12],
        dL * 1.0e6,
        em * 1.0e6,
        (dL - em) * 1.0e6,
        total * 1.0e6,
        (total - b.inertia * (overall[12] - overall[0])) * 1.0e6,
        max(history[:, 2]),
    ]
    trace = np.column_stack([np.arange(37) * 0.25, below, above, overall])
    return trace, result


def pack(flow, check, flat):
    # Cell-averaged tangential velocity for the graphic. Six radial bands
    # and 21 height intervals; zero-padded outside the curved vessel.
    records = []
    trace = []
    budgets = []
    for ratio, levels in MODELS:
        for n in levels:
            history, snap = flow[n, ratio]
            b, q = flat[n]
            t, row = evaluate(b, q, history, snap)
            trace.extend([[n, ratio, *r] for r in t])
            budgets.append([n, ratio, *row])
            if n == 54:
                grouped = np.floor(1000 * b.zc).astype(int) * 6 + np.floor(b.rc / 0.0015).astype(int)
                mass = np.bincount(grouped, b.vol, minlength=126)
                records.append(
                    dict(
                        viscosity=ratio,
                        trace=t,
                        summary=row,
                        grid=[
                            np.round(
                                1000
                                * np.bincount(grouped, b.vol * v, minlength=126)
                                / np.maximum(mass, 1.0e-30)
                            ).astype(int)
                            for v in snap[35:, 2]
                        ],
                    )
                )
    sheet("drive-time", "nr nu_ratio t_s below16_rad_s above16_rad_s all_rad_s", trace)
    sheet(
        "drive-transport",
        "nr nu_ratio upper_over_lower_0p25s upper_over_lower_3s delta_L_upper_uNms magnetic_upper_uNms other_upper_net_uNms magnetic_total_uNms drag_total_uNms max_div_s-1",
        budgets,
    )
    comparison = []
    pressures = []
    for n, ratio in CHECKS:
        data = check[n, ratio]
        out = data[-144:]
        assert data.shape == (288, 10) and np.isfinite(data).all() and np.isclose(out[-1, 0], 24.0)
        avg = out[:, 2:6].mean(0)
        std = out[:, 2:6].std(0)
        early = out[:72, 2:6].mean(0)
        late = out[72:, 2:6].mean(0)
        low, edge, side = out[:, 6:9].mean(0)
        for i in range(4):
            pressures.append(
                [
                    n,
                    ratio,
                    RADII[i],
                    MT[i],
                    PRESSURE[i],
                    avg[i],
                    std[i],
                    early[i],
                    late[i],
                    *([low, edge, side] if i == 3 else ["", "", ""]),
                    avg[i] - PRESSURE[i],
                    max(data[:, -1]),
                ]
            )
        comparison.append(dict(n=n, ratio=ratio, mean=avg, sd=std, low=low, side=side))
    sheet(
        "drive-pressure",
        "nr nu_ratio radius_mm measured_mT measured_Pa simulated_Pa temporal_sd_Pa mean12to18_Pa mean18to24_Pa side_depth2_Pa cover_edge_Pa side_mid_Pa simulated_minus_measured_Pa max_div_s-1",
        pressures,
    )
    return dict(cases=records, measured=PRESSURE, field=MT, radii=RADII, checks=comparison)


def run(folder):
    folder.mkdir(exist_ok=True, parents=True)
    flat = {n: stator(n) for n in MESH}
    shapes = compare_shapes(flat)
    flow = {}
    for r, levels in MODELS:
        for n in levels:
            print("rounded", n, r, flush=True)
            flow[n, r] = cylinder(folder, *flat[n], r)
    check = {}
    for n, r in CHECKS:
        print("uniform", n, r, flush=True)
        check[n, r] = reference(folder, n, r)
    save("transport", standard(dict(shapes=shapes, **pack(flow, check, flat))))


if __name__ == "__main__":
    import sys

    run(Path(sys.argv[1]))
