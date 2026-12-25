"""Reproduce the actuator comparison and its limits. See workshop/README.md."""

import csv
from dataclasses import replace
from pathlib import Path
import numpy as np
from . import PLANS, save
from .swirlcheck import sheet
from .swirl import Domain, MU0, loads
from .column import cycle, HARMONICS, coupled, C
from .under import Petal, couple, phase_inductance
from .winding import supply, inductance
from .poles import Rod, cloud, solve, linkage, field, direct, terms
from .poleflow import A, F, COIL
from .polereaction import Feedback
from .poleseek import sample, LIMITS, SAMPLES
from .meniscus import Glass
from .sessile import profile

GAPS = (3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 12.0, 16.0)
EXTRA = (*HARMONICS, -11, 13)


def pools():
    result = []
    rows = []
    for mass in [1.0, 5.0, 10.0, 15.0, 20.0, 25.0, 29.498, 35.0, 40.0, 50.0]:
        for angle in (121.5, 146.8):
            a = profile(mass, angle)
            rows.append([mass, angle, a.foot, a.radius, a.height, a.shoulder, a.pressure, a.force_error])
            result.append(
                dict(
                    mass=mass,
                    angle=angle,
                    foot=a.foot,
                    radius=a.radius,
                    height=a.height,
                    shoulder=a.shoulder,
                    points=a.points.tolist(),
                )
            )
    sheet(
        "footprint",
        "mass_g angle_deg base_radius_mm max_radius_mm height_mm overhang_level_mm bottom_Pa imbalance_N",
        rows,
    )
    return result


def factory_check():
    # Fair-Rite catalogue: 25 x 3 mm rod, 30 AWG. No fit to either reading.
    rows = []
    for n, target in [(80, 66.95), (50, 39.50)]:
        for bore in (1.51, 1.58, 1.65):
            c = Rod(
                radius=1.5,
                length=25.0,
                gap=0.0,
                bore=bore,
                wire=0.254,
                pitch=25.0 / 80 if n == 80 else 15.0 / 50,
                setback=0.0 if n == 80 else 5.0,
                layers=n,
                rows=1,
            )
            for res in [(12, 16, 3), (16, 32, 4), (20, 48, 4), (24, 62, 4)]:
                g, v, e = solve(c, res, False)
                L = (
                    linkage(c, *c.wind(), offset=c.offset * 0.001, nt=96, core=cloud(g, v), ring=False)
                    * 1e6
                )
                rows.append([n, bore, *res, target, L, 100 * (L / target - 1), e])
    sheet(
        "rod-reference",
        "turns bore_radius_mm sides levels bands observed_uH predicted_uH percent_error flux_constraint",
        rows,
    )
    return [row for row in rows if row[1] == 1.58 and row[2] == 24]


def shortlist():
    out = []
    with (PLANS / "rod-screen.csv").open() as fp:
        reader = csv.DictReader(fp)
        data = [{k: float(v) for k, v in row.items()} for row in reader]
    for radius, _ in SAMPLES:
        for voltage, current in LIMITS:
            for L in [25.4, 70.0]:
                selected = [
                    r
                    for r in data
                    if r["radius_mm"] == radius
                    and r["max_V"] == voltage
                    and r["max_A"] == current
                    and r["length_mm"] == L
                ]
                out.append(max(selected, key=lambda x: x["torque_uNm"]))
    return dict(rows=len(data), coils=len(data) // (len(SAMPLES) * len(LIMITS)), best=out)


def location():
    # Compare at the same copper loss. Do not impose the lower V/A limits here.
    b = sample(9.0, 29.498, 12, 24)
    out = []

    def add(name, dist, coil, p, L, f):
        amps = np.sqrt(15.0 / (4 * coil.R))
        q = supply(coil, L, p, f, amps)
        out.append([name, dist, f, amps, q["voltage"], q["VA"], q["metal"], q["torque"] * 1e6])

    for radius in [12.5, 35.0]:
        c = replace(C, radius=radius, top=15.0)
        _, p = coupled(c, b.c, nr=12)
        add("side", radius, c, p, inductance(c), 2500.0)
    for shape in ["round", "corner"]:
        c = Petal(kind=shape, side=12.0)
        p = couple(b, c, HARMONICS, q=3, n=9)
        add(shape, c.gap, c, p, phase_inductance(c), 6200.0)
    c = Rod()
    fb = Feedback(b, c, res=(16, 22, 4))
    amps, U, V = fb.supply(2500.0, 15.0)
    torque, heat = loads(fb.modes, 2500.0, amps)
    out.append(["rod216", c.gap, 2500.0, amps, U, V, heat, torque * 1e6])
    sheet("rod-position", "layout offset_or_gap_mm Hz I_A V_pair VA_total metal_W torque_uNm", out)
    return out


def simulate(b, c, fb, amps=A, f=F, ratio=1.0, glass=None):
    power = 4 * c.R * amps**2
    q = cycle(b, fb.modes, power, f, 3.0, 6.0, coil=c, ratio=ratio, dt=0.25, glass=glass)
    omega = q["omega"]
    v = omega.max()
    volt = max(fb.supply(f, power, r)[1] for r in [0.0, v])
    T, H = loads(fb.modes, f, amps)
    return dict(
        gap=c.gap,
        radius=b.c.radius,
        grams=b.mass * 1e3,
        height=b.c.height,
        torque=T * 1e6,
        heat=H,
        volts=volt,
        VA=volt * amps * 2,
        current=amps,
        copper=power,
        L=fb.L * 1e3,
        peak=v,
        coast=omega.min(),
        edge=q["delta"],
        center=q["sag"],
        upper=b.c.height + max(q["edge"]),
        lower=b.c.height + min(q["edge"]),
        axis=b.c.height + min(q["center"]),
        joule=q["joule"],
        work=q["work"],
    )


def points(d, c, amps):
    g, x, e = solve(c, (18, 24, 5))
    pos = np.array([[0.0, 0.0, 0.0], [0.0, 0.0, 0.005], [0.0, 0.0, 0.010]])
    h = field(pos, c)
    u = direct(pos, cloud(g, x, 2))
    scale = amps * MU0 * 1000
    top = g.N[:, 2] > 0.99
    tip = abs(g.area[top] @ x[top]) / g.area[top].sum() * c.mu / (c.mu - 1) * np.sqrt(2) * scale
    assert abs(g.area @ x) < 1.0e-10
    return [d, *abs(h[:, 0]) * scale, *abs(h[:, 0] + u[:, 0]) * scale, tip, e]


def responses():
    out = []
    sensors = []
    for d in GAPS:
        c = replace(COIL, gap=d)
        sensors.append(points(d, c, A))
        for r, m in [(9.0, 10.0), (13.0, 20.0), (13.0, 29.498), (14.0, 29.498)]:
            b = sample(r, m, 18, 10 if r > 10 else 12)
            fb = Feedback(b, c, orders=HARMONICS, res=(16, 20, 4), nt=64)
            q = simulate(b, c, fb)
            print(d, r, m, q["edge"], q["center"], q["volts"], flush=True)
            assert q["volts"] < 12
            out.append(q)
    for k in ("volts", "torque", "VA", "heat", "edge", "center", "axis"):
        assert min(a[k] for a in out) >= 0.0
    sheet(
        "rod-field",
        "gap_mm air_Bx0_mTrms air_Bx5_mTrms air_Bx10_mTrms core_Bx0_mTrms core_Bx5_mTrms core_Bx10_mTrms tip_mean_peak_mT flux_constraint",
        sensors,
    )
    columns = "gap_mm radius_mm mass_g depth_mm torque_uNm alloy_W pair_V total_VA current_A copper_W L_mH peak_rad_s slow_rad_s stroke_mm center_mm high_mm low_mm min_center_mm mean_metal_W work_W"
    sheet("rod-cycle", columns, [list(r.values()) for r in out])
    return out, sensors


def variations():
    cases = []
    b = sample(13.0, 20.0, 18, 10)
    for d in (3.0, 5.0, 8.0):
        for k, change in [
            ("nominal", {}),
            ("mu30", dict(mu=30.0)),
            ("mu60", dict(mu=60.0)),
            ("mu250", dict(mu=250.0)),
            ("thin", dict(radius=4.60, length=24.6)),
            ("wide", dict(radius=4.90, length=26.2)),
            ("pitch", dict(pitch=0.55, clearance=1.8)),
        ]:
            c = replace(COIL, gap=d, **change)
            fb = Feedback(b, c, res=(14, 18, 4), nt=64)
            options = [(k, 1.0, A, None)]
            if not change:
                options += [
                    ("current-10", 1.0, 2.7, None),
                    ("low-drag", 0.75, A, None),
                    ("high-drag", 2.0, A, None),
                    ("small-window", 1.0, A, Glass(radius=13.0, advance=139.0, recede=128.0)),
                    ("wide-window", 1.0, A, Glass(radius=13.0, advance=155.0, recede=110.0)),
                ]
            for name, loss, amp, glass in options:
                z = simulate(b, c, fb, amps=amp, ratio=loss, glass=glass)
                cases.append(
                    [
                        name,
                        d,
                        c.radius,
                        c.length,
                        c.mu,
                        c.pitch,
                        loss,
                        amp,
                        z["volts"],
                        z["torque"],
                        z["edge"],
                        z["center"],
                        z["axis"],
                    ]
                )
    sheet(
        "rod-sensitivity",
        "change gap_mm rod_radius_mm length_mm mu_r pitch_mm drag I_A V_pair torque_uNm edge_mm center_mm min_center_mm",
        cases,
    )
    return cases


def curved():
    rows = []
    # One-way check of the torque when the upper wall has a convex profile.
    for d in (3.0, 5.0, 8.0):
        c = replace(COIL, gap=d)
        for n in (18, 30, 42):
            b = sample(13.0, 20.0, n, n // 2)
            q = cycle(
                b, terms(b, c, res=(16, 20, 4), nt=64), 4 * c.R * A * A, F, 3.0, 6.0, dt=0.25, coil=c
            )
            for name, h in [
                ("level", b.c.height + q["y"][0] * 0),
                ("start", b.c.height + q["y"][0]),
                ("peak", b.c.height + q["y"][12]),
            ]:
                if name == "level":
                    body = b
                else:

                    def shape(r, z):
                        return z * 1000 < np.interp(r * 1000, q["x"], h)

                    top = max(h)
                    body = Domain(replace(b.c, height=top), n, int(np.ceil(top * n / 13.0)), shape=shape)
                modes = terms(body, c, res=(16, 20, 4), nt=64)
                tq, w = loads(modes, F, A)
                rows.append([d, n, name, body.mass * 1000, tq * 1e6, w])
    sheet("rod-surface", "gap_mm radial shape mesh_mass_g torque_uNm heat_W", rows)
    return rows


def convergence():
    rows = []
    for d in (3.0, 5.0, 8.0):
        c = replace(COIL, gap=d)
        for n, res, nt, k in [
            (12, (12, 16, 3), 48, 5),
            (18, (16, 20, 4), 64, 5),
            (24, (16, 20, 4), 80, 7),
            (24, (20, 26, 5), 96, 7),
        ]:
            b = sample(13.0, 20.0, n, n // 2)
            fb = Feedback(b, c, orders=EXTRA[:k], res=res, nt=nt)
            T, W = loads(fb.modes, F, A)
            t0, w0 = loads(terms(b, c, order=EXTRA[:k], res=res, nt=nt), F, A)
            U = fb.supply(F, 4 * c.R * A**2)[1]
            err, power = fb.residual(F, 20.0)
            assert err < 0.002 and abs(power) < 1.0e-10
            rows.append(
                [
                    d,
                    n,
                    *res,
                    nt,
                    k,
                    T * 1e6,
                    W,
                    U,
                    t0 * 1e6,
                    w0,
                    err,
                    power,
                    fb.bias,
                    fb.reciprocity,
                    fb.perturbation,
                ]
            )
            print("convergence", d, n, res[0], T * 1e6, err, flush=True)
    sheet(
        "rod-mesh",
        "gap_mm radial sectors heights bands azimuth modes torque_uNm heat_W pair_V no_feedback_uNm no_feedback_W residual energy_error_W flux_constraint asymmetry reaction_ratio",
        rows,
    )
    return rows


def flowdata(folder):
    from .poleflow import Observed

    result = []
    raw = []
    v = []
    tracks = []
    b = sample(13.0, 20.0, 96, 48)
    h = b.c.height
    pool = Observed(Glass(radius=13.0))
    pool.radius = b.fullr
    for n in (20, 32, 48, 64, 80, 96):
        for d in (3, 5, 8):
            for factor in (1, 2, 4):
                with np.load(folder / f"rod-{n}-{d}-{factor}.npz") as data:
                    q = data["info"]
                    assert q.shape == (360, 12) and abs(q[-1, 0] - 18.0) < 1.0e-8
                    history = q[180:]
                    p = data["pressure"]
                    e = data["error"]
                    z = h + q[:, 9:11]
                    passing = z.min() > 0.0
                    metrics = dict(
                        gap=d,
                        grid=n,
                        viscosity=factor,
                        floor=z.min(),
                        omega=history[:, 3].max(),
                        center=np.ptp(history[:, 9]),
                        edge=np.ptp(history[:, 10]),
                        pressure=history[:, 4].max(),
                        shear=history[:, 6].max(),
                        accepted=bool(passing),
                    )
                    result.append(metrics)
                    raw.append(
                        [d, n, factor, h, *list(metrics.values())[3:-1], int(passing), e, q[:, 2].max()]
                    )
                    if n != 96:
                        continue
                    assert passing
                    samples = []
                    for j in range(179, 360):
                        r = q[j]
                        vals = pool.solve(p[j], pin=q[j - 1, 10])
                        assert np.min(vals["y"]) + h > 0.0
                        np.testing.assert_allclose([vals["center"], vals["edge"]], r[9:11], atol=2.0e-8)
                        v.append([d, factor, r[0] - 9.0, *r[3:9], h + r[9], h + r[10], r[11]])
                        if j % 2 == 1:
                            # Endpoints are the extrapolated axis and the instantaneous contact line.
                            samples.append(
                                [
                                    r[0] - 9.0,
                                    r[3],
                                    r[4],
                                    r[11],
                                    r[9] + h,
                                    *(h + vals["y"][1::4]),
                                    r[10] + h,
                                ]
                            )
                    tracks.append(dict(gap=d, viscosity=factor, frames=samples))
    sheet(
        "rod-pressure",
        "gap_mm radial viscosity_ratio depth_mm min_edge_or_center_mm peak_rad_s center_mm wall_mm peak_wall_minus_center_Pa max_tangential_m_s nonnegative residual max_div_s",
        raw,
    )
    sheet(
        "rod-trace",
        "gap_mm viscosity_ratio second_cycle_s rad_s wall_minus_axis_Pa spread_Pa tangential_m_s radial_m_s vertical_m_s axis_mm wall_mm angle_deg",
        v,
    )
    linear = []
    for d in (3, 5, 8):
        for factor in (1, 2, 4):
            with np.load(folder / f"rod-96-{d}-{factor}-linear.npz") as data:
                q = data["info"]
                h0 = h + q[:, 9:11].min()
                a = q[180:]
                linear.append([d, factor, h0, a[:, 3].max(), *np.ptp(a[:, 9:11], axis=0), a[:, 4].max()])
    sheet(
        "rod-shear",
        "gap_mm viscosity_ratio min_edge_or_center_mm peak_rad_s center_mm wall_mm peak_wall_minus_center_Pa",
        linear,
    )
    return dict(linear=linear, grid=result, track=tracks, r=[0.0, *(pool.x[1::4] * 1e3), 13.0], height=h)


def scan():
    # No metal above the rods. Local fields on the x-z plane per ampere.
    c = replace(COIL, gap=0.0)
    g, v, _ = solve(c, (18, 24, 5))
    sources = cloud(g, v, 2)
    x, z = np.meshgrid(np.arange(0.0, 24.1, 0.5), np.arange(1.0, 21.1, 1.0))
    points = np.stack([x.ravel(), x.ravel() * 0, z.ravel()], 1) * 0.001
    base = field(points, c)
    full = base + np.vstack([direct(t, sources) for t in np.array_split(points, 50)])

    def components(f):
        return np.column_stack([f[:, 0].real, f[:, 1].imag, f[:, 2].real]) * MU0 * 1000

    data = np.column_stack([x.ravel(), z.ravel(), components(base), components(full)])
    sheet("rod-scan", "x_mm z_mm air_Bx air_By air_Bz core_Bx core_By core_Bz", data)
    return dict(map=data.tolist(), nx=x.shape[1], nz=x.shape[0])


def assemble(folder, one, two, three):
    from .wire import standard
    from .meniscus import Pool

    pool = Pool(Glass(radius=13.0))
    m = pool.solve(0.0, s=pool.R)
    depth = sample(13.0, 20.0).c.height
    x = np.r_[0.0, m["x"], 13.0]
    y = np.r_[m["center"], m["y"], m["edge"]] + depth
    coarse, reference, placement, puddles = one
    (cycle_table, sensors), variations = two
    refine, shapes = three
    flow = flowdata(folder)
    save(
        "baseplate",
        standard(
            dict(
                coarse=coarse,
                reference=reference,
                placement=placement,
                puddles=puddles,
                cycles=cycle_table,
                sensors=sensors,
                variations=variations,
                mesh=refine,
                shapes=shapes,
                flow=flow,
                section=np.column_stack([x, y]),
                field=scan(),
            )
        ),
    )


if __name__ == "__main__":
    import sys

    PLANS.mkdir(exist_ok=True, parents=True)
    assemble(
        Path(sys.argv[1]),
        [shortlist(), factory_check(), location(), pools()],
        [responses(), variations()],
        [convergence(), curved()],
    )
