"""Numerical experiment: gravity-capillary rocking in the existing cylinder."""

from dataclasses import replace
from math import pi
from pathlib import Path
import sys
import numpy as np
from scipy.linalg import eigh
from . import save, PLANS
from .swirlcheck import sheet
from .rim import grid, Rim
from .rock import Slosh, RADIUS, MASS
from .polebeat import Base
from .meniscus import Glass
from .modulate import Signal, analyze, drive, synthesize

# Angular and radial modes, radial elements, EM radial cells, time steps per cycle.
MESH = [
    (8, 10, 40, 16, 96),
    (12, 14, 56, 24, 144),
    (16, 18, 72, 32, 192),
    (20, 22, 80, 40, 240),
    (24, 28, 96, 48, 336),
    (32, 34, 120, 60, 480),
]
SIGNAL = Signal()
FRAMES = 96
ACTIVE = 19


def setup(path, mesh, metal=Glass(radius=RADIUS), grams=MASS):
    n, count, r, _, _ = mesh
    h = grams * 1.0e6 / (pi * metal.radius**2 * metal.rho)
    return Rim(path, n, count, r, metal, h)


def water():
    # Henderson & Miles (1994), Table 1. Nodal diameters / internal nodal
    # circles, measured Hz, reference inviscid Hz and dimensionless damping.
    rows = []
    for m, k, F, om, a in [
        (1, 0, 4.65, 4.677, 1.4),
        (2, 0, 6.32, 6.353, 1.8),
        (3, 0, 7.8, 7.836, 2.2),
        (4, 0, 9.26, 9.289, 2.4),
        (1, 1, 8.57, 8.597, 1.5),
    ]:
        b = Slosh(
            80, m, Glass(radius=27.66, rho=998.0, sigma=0.0724, advance=90.0, recede=90.0), 38.0, 90.0
        )
        u = b.fixed_basis
        d, v = eigh(u.T @ ((b.freq**2)[:, None] * u))
        z = u @ v[:, k]
        omega = np.sqrt(d[k])
        gam = 0.5 * z @ b.drag(omega, visc=0.000998) @ z
        delta = 4 * b.r * gam / np.sqrt(2e-6 * (2 * pi * om))
        rows.append(
            [
                m,
                k,
                F,
                omega / (2 * pi),
                (omega / (2 * pi * F) - 1) * 100,
                a,
                delta,
                (delta / a - 1) * 100,
                b.freq[k] / b.theoretical()[k] - 1,
            ]
        )
    sheet(
        "rock-water",
        "diameters circles measured_Hz model_Hz error_pct measured_delta model_delta delta_relative_error_pct free_check_rel",
        rows,
    )
    return rows


def metrics(q, out, p, steady=2):
    hist, reaction, stats = out
    a = q.examine(out, p * steady)
    assert a[8] < 1.0e-6 and a[9] < 1.0e-7
    data = q.trace(hist[-p * steady :])
    widths = np.ptp(data, axis=0)
    span = np.ptp(data.reshape(steady, p, q.n), axis=1)
    h = q.heights(hist[-p * steady :], np.array([0.0, pi]))
    area = widths.mean() * 2 * pi * q.ref.r * 1.0e3
    _, radial = np.unravel_index(np.ptp(h, axis=0).argmax(), h.shape[1:])
    return dict(
        peak=a[0],
        mean=a[1],
        surface=a[2],
        lowest=a[3],
        center=np.ptp(h[:, 0, 0]),
        area=area,
        farthest=q.x[radial] * 1.0e3,
        portion=np.mean(widths >= 1.0),
        perCycle=span.max(1).min(),
        whole=span.min(1).min(),
        work=a[5],
        heat=a[6],
        friction=a[7],
        energy=a[4],
        err=a[8],
        dual=a[9],
        coverage=np.mean(widths > 0.01),
        force=abs(reaction).max() / q.limit,
    )


def export_movie(q, p, result):
    assert 2 * p % FRAMES == 0
    hist, reaction, _ = result
    frames = (ACTIVE - 2) * p + np.arange(FRAMES) * (2 * p // FRAMES) - 1
    # Real Fourier coefficients of height in mm, including equilibrium.
    # Same data in Cycles and the WebGL view (time, order, radius).
    h = np.einsum("tnk,nrk->tnr", hist[frames], q.modes) * 1000
    h[:, 0] += q.top * 1000
    heights = np.einsum("ij,tjr->tir", q.phase, h)
    # At the angular average, integrate linear radial segments exactly.
    dr = np.diff(q.x) * 1000
    avg = h[:, 0]
    volume = (2 * pi * dr**2) @ (
        (1.0 / 6.0 + 0.5 * np.arange(q.r)) * avg[:, :-1]
        + (1.0 / 3.0 + 0.5 * np.arange(q.r)) * avg[:, 1:]
    ).T
    np.testing.assert_allclose(volume, MASS * 1.0e6 / q.metal.rho, rtol=2.0e-11)
    h.astype("<f4").tofile(PLANS / "rock-surface.f32")
    rows = []
    for i, step in enumerate(frames):
        for j, theta in enumerate(grid(q.n)):
            rows.append(
                [
                    i,
                    (step + 1) / p / SIGNAL.speed,
                    np.rad2deg(theta),
                    heights[i, j, -1],
                    reaction[step, j] / q.limit,
                ]
            )
    sheet("rock-wall", "frame time_s sector_center_deg height_mm reaction_fraction", rows)
    return dict(
        frames=FRAMES,
        angles=q.n,
        radii=q.r + 1,
        span=q.ref.r * 1000,
        start=(ACTIVE - 2) / SIGNAL.speed,
        top=q.top[::4] * 1000,
        ratio=reaction[frames] / q.limit,
        exposed=heights[:, :, -1],
        width=np.ptp(q.trace(hist[-2 * p :]), axis=0),
    )


def fine(path, mesh, loss, render=False):
    q = setup(path, mesh)
    p = mesh[-1]
    q.attach(Base(q.ref, 5, mesh[-2]))
    co, monitor = analyze(q, SIGNAL)
    result = drive(q, co, SIGNAL, p, ACTIVE, loss)
    rec = metrics(q, result, p)
    rec.update(
        n=q.n,
        cells=q.base.b.n,
        mass=q.base.mass,
        loss=loss,
        p=p,
        modes=q.l,
        r=q.r,
        em=mesh[-2],
        free=q.ref.freq[0] / (2 * pi),
        fixed=q.ref.pinned[0] / (2 * pi),
    )
    if render:
        rec["film"] = export_movie(q, p, result)
        rec["monitor"] = monitor
        rec["limit"] = q.limit * q.n / (2 * pi * q.ref.r)
        rec["drift"] = float(
            abs(
                np.ptp(q.trace(result[0][-p:]), axis=0) - np.ptp(q.trace(result[0][-2 * p : -p]), axis=0)
            ).max()
        )
    return rec


def numbers(obj):
    if isinstance(obj, dict):
        return {k: numbers(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple, np.ndarray)):
        return [numbers(t) for t in obj]
    if isinstance(obj, (float, np.floating)):
        return float(f"{obj:.9g}")
    if isinstance(obj, np.integer):
        return int(obj)
    return obj


# Limits below are inputs to a numerical experiment, never commands for the
# 5 V dry loop. Every frequency and loss case starts at rest.
MED = MESH[2]
FREQUENCIES = [5.5, 5.8, 6.0, 6.1, 6.2, 6.3, 6.4, 6.45, 6.55, 6.6, 6.7, 6.8, 6.9, 7.0, 7.2, 7.4]
FIELDS = "peak mean area portion surface center lowest coverage perCycle whole work heat friction energy err dual"
METRIC_UNITS = "peak_mm mean_mm wall_mm2 portion_ge_1 surface_mm center_mm min_height_mm portion_gt_10um peak_min_cycle_mm all_min_cycle_mm work_uJ viscous_uJ rim_uJ stored_uJ relative_energy_error relative_slip_error"


def compact(row):
    return [row[k] for k in FIELDS.split()]


def refine(path):
    mesh_cases = []
    for mesh in MESH[::-1]:
        for loss in (0.005, 0.02):
            flagship = mesh == MESH[-1] and loss == 0.005
            value = fine(path, mesh, loss, flagship)
            if flagship:
                reference = value.copy()
                del value["film"], value["monitor"]
            mesh_cases.append(value)
            print("mesh", mesh[0], loss, value["peak"], flush=True)
    sheet(
        "rock-resolution",
        "half_sectors radial_modes radial_elements EM_radial cells EM_mass_g steps_per_period added_loss free_Hz pinned_Hz "
        + METRIC_UNITS,
        [
            [*(a[k] for k in "n modes r em cells mass p loss free fixed".split()), *compact(a)]
            for a in mesh_cases
        ],
    )
    return reference, mesh_cases


def trial(q, p, settings=SIGNAL, loss=0.005, window=1.0, hold=ACTIVE, **opts):
    coeff, monitor = analyze(q, settings, **opts)
    out = drive(q, coeff, settings, p, hold, loss, window=window)
    row = metrics(q, out, p)
    row.update(
        gap=q.base.c.gap,
        current=settings.current,
        carrier=settings.carrier,
        speed=settings.speed,
        kind=settings.kind,
        window=window,
        loss=loss,
        volts=monitor["peakV"],
        aux=monitor["evenV"],
        heatAlloy=monitor["metal"],
        copper=monitor["copper"],
        va=monitor["va"],
        spec=abs(coeff[1, 1, 0]) * 2,
    )
    return row


def sensitivity(path):
    q = setup(path, MED)
    p = MED[-1]
    experiments = []
    control = []
    for d in [3, 5, 8, 12]:
        q.attach(Base(q.ref, d, MED[-2]))
        for loss in [0.005, 0.02, 0.05]:
            for kind in ["same", "two", "shift"]:
                experiments.append(trial(q, p, replace(SIGNAL, kind=kind), loss))
        print("drive", d, "mm", flush=True)
        if d != 5:
            continue
        for loss in [0.005, 0.02]:
            for speed in FREQUENCIES:
                control.append(trial(q, p, replace(SIGNAL, speed=speed), loss))
        for window in [0.75, 1.25, 1.5, 2.0, 3.0, 4.0, 8.0]:
            control.append(trial(q, p, window=window))
        for amp in [0.24, 1.0, 1.5, 2.0, 2.25, 2.5, 2.75]:
            control.append(trial(q, p, replace(SIGNAL, current=amp)))
        for fc in (700.0, 1000.0, 1300.0, 1600.0, 1800.0):
            control.append(trial(q, p, replace(SIGNAL, carrier=fc)))
        for k in (0.75, 1.5, 2.25):
            row = trial(q, p, replace(SIGNAL, shape=k))
            row.update(shape=k)
            control.append(row)
        print("one-factor sweeps", len(control), flush=True)
    detail = []
    for a in experiments + control:
        detail.append(
            [a[k] for k in "gap kind carrier speed current loss window".split()]
            + [a.get("shape", 3.0)]
            + [a[k] for k in "volts aux heatAlloy copper va spec".split()]
            + compact(a)
        )
    sheet(
        "rock-drive",
        "d_mm mode carrier_Hz slosh_Hz I_pair_A added_loss pinning_factor phase_shape max_A_envelope_V B_V alloy_W copper_W total_VA projection "
        + METRIC_UNITS,
        detail,
    )
    return experiments, control


def repeat(path):
    q = setup(path, MED)
    p = MED[-1]
    q.attach(Base(q.ref, 5, MED[-2]))
    coeff, _ = analyze(q, SIGNAL)
    single = synthesize(coeff, (np.arange(p) + 0.5) * 2 * pi / p)
    n = ACTIVE * p
    loads = np.zeros((3 * n, q.n, q.l))
    loads[:n] = np.tile(single, (ACTIVE, 1, 1))
    hist, rxn, stats = q.advance(1.0 / (SIGNAL.speed * p), np.tile(loads, (3, 1, 1)), SIGNAL.speed)
    values = []
    trace = q.trace(hist)
    for i in range(ACTIVE * 9):
        sl = slice(i * p, (i + 1) * p)
        widths = np.ptp(trace[sl], axis=0)
        values.append(
            [
                i + 1,
                (i + 1) / SIGNAL.speed,
                int(i % (3 * ACTIVE) < ACTIVE),
                widths.max(),
                widths.mean(),
                stats[sl][-1, 0] * 1.0e6,
                *list(stats[sl, 1:4].sum(0) * 1.0e6),
            ]
        )
    sheet(
        "rock-restart",
        "period end_s drive peak_mm mean_mm energy_end_uJ work_uJ viscous_uJ rim_uJ",
        values,
    )
    return np.array(values)


def variations(path):
    results = []
    p = MED[-1]
    for radius, grams, advance, recede in [(r, 20.0, 146.8, 121.5) for r in [12.0, 12.5, 13.5]] + [
        (13.0, 19.0, 146.8, 121.5),
        (13.0, 22.0, 146.8, 121.5),
        (13.0, 25.0, 146.8, 121.5),
        (13.0, 20.0, 161.2, 144.4),
        (13.0, 20.0, 146.8, 121.5),
    ]:
        metal = Glass(radius, advance=advance, recede=recede)
        q = setup(path, MED, metal, grams)
        q.attach(Base(q.ref, 5, MED[-2]))
        speeds = [6.5, q.ref.pinned[0] / (2 * pi) * SIGNAL.speed / 6.92375764]
        for speed in speeds:
            result = trial(q, p, replace(SIGNAL, speed=speed))
            results.append(
                dict(
                    result,
                    diameter=radius * 2,
                    grams=grams,
                    advance=advance,
                    recede=recede,
                    pinned=q.ref.pinned[0] / (2 * pi),
                )
            )
        print("vessel", radius, grams, advance, flush=True)
    sheet(
        "rock-glass",
        "diameter_mm mass_g advancing_deg receding_deg pinned_Hz slosh_Hz " + METRIC_UNITS,
        [
            [*(row[k] for k in "diameter grams advance recede pinned speed".split()), *compact(row)]
            for row in results
        ],
    )
    return results


def adjust(path):
    """Use the same frequencies at every gap to avoid tuning only the 5 mm case."""
    q = setup(path, MED)
    results = []
    for d in (3, 8, 12):
        q.attach(Base(q.ref, d, MED[-2]))
        for loss in (0.005, 0.02):
            for f in FREQUENCIES:
                results.append(trial(q, MED[-1], replace(SIGNAL, speed=f), loss))
        print("scan", d, flush=True)
    sheet(
        "rock-tuning",
        "d_mm speed_Hz added_loss " + METRIC_UNITS,
        [[a["gap"], a["speed"], a["loss"], *compact(a)] for a in results],
    )
    return results


def publish(reference, convergence, sensitivity_rows, adjustment, holding, variations, field):
    tests, control = sensitivity_rows
    rows = [
        "gap",
        "kind",
        "loss",
        "peak",
        "area",
        "portion",
        "surface",
        "center",
        "speed",
        "heatAlloy",
        "mean",
        "perCycle",
    ]

    def select(a):
        return {k: a[k] for k in rows}

    more = [a for a in control if a["speed"] != SIGNAL.speed]
    scan = more + list(adjustment) + [a for a in tests if a["kind"] == "shift" and a["loss"] != 0.05]

    def design(flag, key, base):
        subset = [
            {key: a.get(key, base), "peak": a["peak"], "mean": a["mean"], "area": a["area"]}
            for a in control
            if flag(a)
        ]
        baseline = next(
            a for a in tests if a["kind"] == "shift" and a["gap"] == 5 and a["loss"] == 0.005
        )
        subset.append({key: base, **{k: baseline[k] for k in ["peak", "mean", "area"]}})
        return sorted(subset, key=lambda row: row[key])

    # Rounded values in the interactive report. CSV retains raw precision.
    short = list(convergence)
    for q in short:
        if "film" in q:
            raise RuntimeError("unexpected movie")
    record = dict(
        reference=reference,
        steps=short,
        water=water(),
        field=field,
        signal=vars(SIGNAL),
        active=ACTIVE,
        medium=MED,
        drive=list(map(select, tests)),
        scan=list(map(select, scan)),
        window=design(lambda a: a["window"] != 1, "window", 1.0),
        current=design(lambda a: a["current"] != SIGNAL.current, "current", SIGNAL.current),
        carrier=design(lambda a: a["carrier"] != SIGNAL.carrier, "carrier", SIGNAL.carrier),
        shape=design(lambda a: "shape" in a, "shape", SIGNAL.shape),
        restart=np.array(holding)[:, :5],
        material=[
            {**select(a), **{k: a[k] for k in ["diameter", "grams", "advance", "recede", "pinned"]}}
            for a in variations
        ],
    )
    save("rock", numbers(record))


if __name__ == "__main__":
    from .rockcheck import fieldcheck

    path = Path(sys.argv[1])
    path.mkdir(exist_ok=True, parents=True)
    publish(*refine(path), sensitivity(path), adjust(path), repeat(path), variations(path), fieldcheck())
