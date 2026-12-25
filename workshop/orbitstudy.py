"""Travelling liquid-metal crest, deterministic inputs and falsification tests."""

from dataclasses import replace
from math import pi
from pathlib import Path
import sys

import numpy as np

from . import PLANS, save
from .meniscus import Glass
from .polebeat import Base
from .rock import MASS, RADIUS
from .rockstudy import ACTIVE, FRAMES, metrics, numbers
from .orbit import Complete, Orbit, projection, cycle
from .swirlcheck import sheet

# max angular order, modes per order, surface strips, EM radial cells, steps per period
MESH = [
    (8, 12, 48, 24, 120),
    (12, 16, 60, 28, 160),
    (15, 20, 72, 36, 192),
    (19, 24, 88, 44, 240),
    (23, 28, 96, 48, 288),
    (28, 32, 112, 56, 384),
    (31, 34, 120, 60, 480),
]
MED = (11, 15, 56, 24, 144)
TARGET = Orbit()


def setup(path, mesh, r=RADIUS, grams=MASS):
    metal = Glass(radius=r)
    depth = grams * 1.0e6 / (pi * r * r * metal.rho)
    return Complete(path, *mesh[:3], metal, depth)


def attach(q, mesh, gap=5, **kw):
    q.attach(Base(q.ref, gap, mesh[-2], **kw))


def observe(q, signal, p, loss=0.005, window=1.0, duration=ACTIVE):
    coeff, power = projection(q, signal)
    out = cycle(q, signal, p, duration, loss, window, coeff=coeff)
    record = metrics(q, out, p)
    # 'farthest' in the rocking comparison only searches two directions.
    del record["farthest"]
    record.update(gap=q.base.c.gap, loss=loss, window=window, **vars(signal), **power)
    assert abs(record["integral"] - record["metal"]) < 1.0e-5
    return record, out


def scan(path):
    q = setup(path, MED)
    p = MED[-1]
    runs = []

    def trial(name, s=TARGET, loss=0.005, window=1.0):
        a, _ = observe(q, s, p, loss, window)
        runs.append(dict(name=name, **a))

    for gap in (4, 5, 6, 8, 12):
        attach(q, MED, gap)
        for speed in (5.8, 6.0, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 7.0, 7.1, 7.2):
            trial("speed", replace(TARGET, speed=speed))
        print("gap", gap, flush=True)

    attach(q, MED)
    for loss in (0.005, 0.01, 0.02, 0.05):
        for window in (0.75, 1.0, 1.25, 1.5, 2.0):
            trial("pin", loss=loss, window=window)
    for field, values in {
        "current": [1.5, 2.0, 2.25, 2.5, 2.75, 3.0],
        "carrier": [1900.0, 2400.0, 3000.0, 3500.0, 4000.0, 4500.0],
        "phase": [0, pi / 3, pi / 2, 2 * pi / 3, pi],
        "balance": [0.0, 0.25, 0.5, 0.75, 1.0],
        "east": [0.8, 0.9, 0.95, 1.0, 1.05, 1.1],
        "reverse": [-1, 1],
    }.items():
        for v in values:
            trial(field, replace(TARGET, **{field: v}))
        print(field, flush=True)
    for hz in (1900.0, 2400.0, 3000.0, 3500.0, 4000.0):
        for speed in (6.3, 6.4, 6.5, 6.6, 6.7):
            trial("retune", replace(TARGET, carrier=hz, speed=speed))

    for diameter, grams in [
        (25.0, 20.0),
        (25.5, 20.0),
        (26.0, 20.0),
        (26.5, 20.0),
        (27.0, 20.0),
        (26.0, 19.0),
        (26.0, 22.0),
        (26.0, 25.0),
    ]:
        q = setup(path, MED, diameter * 0.5, grams)
        attach(q, MED)
        for speed in (TARGET.speed, round(q.ref.pinned[0] / (2 * pi) * TARGET.speed / 6.924, 2)):
            trial("vessel", replace(TARGET, speed=speed))
            runs[-1].update(diameter=diameter, grams=grams)
    keys = "name gap speed carrier current phase balance reverse east loss window diameter grams amps peakA volts peakV va copper metal torque whole peak mean surface lowest area portion work heat friction energy err dual".split()
    units = "group gap_mm speed_Hz carrier_Hz nominal_A phase_rad fraction direction east_gain loss pinning_factor inner_diameter_mm mass_g max_rms_A max_envelope_A max_rms_V max_envelope_V total_VA copper_W alloy_W torque_Nm worst_arc_per_cycle_mm peak_mm mean_mm surface_mm lowest_mm swept_mm2 fraction_over_1mm work_uJ viscous_uJ contact_uJ stored_uJ energy_relative complementarity_relative"
    assert len(keys) == len(units.split())
    sheet("orbit-scan", units, [[a.get(k, 26 if k == "diameter" else MASS) for k in keys] for a in runs])
    return [
        {
            k: a[k]
            for k in keys
            if k in a
            and k
            not in (
                "amps",
                "peakA",
                "volts",
                "peakV",
                "work",
                "heat",
                "friction",
                "energy",
                "err",
                "dual",
                "torque",
            )
        }
        for a in runs
    ]


def export_film(q, p, result):
    """Last two cycles. Use identical 32 cosine + 31 sine coefficients for
    both Cycles and WebGL. Include the absolute reference meniscus."""
    assert 2 * p % FRAMES == 0
    hist = result[0]
    frames = (ACTIVE - 2) * p + np.arange(FRAMES) * (2 * p // FRAMES) - 1
    h = np.einsum("tnk,nrk->tnr", hist[frames], q.modes) * 1.0e3
    h[:, 0] += q.top * 1.0e3
    dr = np.diff(q.x) * 1.0e3
    mean = h[:, 0]
    volume = (2 * pi * dr**2) @ (
        (1.0 / 6.0 + 0.5 * np.arange(q.r)) * mean[:, :-1]
        + (1.0 / 3.0 + 0.5 * np.arange(q.r)) * mean[:, 1:]
    ).T
    np.testing.assert_allclose(volume, MASS * 1.0e6 / q.metal.rho, rtol=2.0e-11)
    h.astype("<f4").tofile(PLANS / "orbit-surface.f32")
    y = h[:, :, -1] @ q.phase.T
    tr = q.trace(hist[-2 * p :])
    data = []
    for i, step in enumerate(frames):
        for j, alpha in enumerate(q.angles):
            data.append(
                [
                    i,
                    (step + 1) / p / TARGET.speed,
                    np.rad2deg(alpha),
                    y[i, j],
                    result[1][step, j] / q.limit,
                ]
            )
    sheet("orbit-wall", "frame time_s arc_center_deg height_mm reaction_fraction", data)

    # The first circular moment is well defined even on a flat-topped crest.
    # Positive angular progression is counter-clockwise looking down.
    angle = np.unwrap(np.angle(tr @ np.exp(1j * q.angles)))
    turns = (angle[-1] - angle[0]) / (2 * pi)
    assert 1.98 < turns < 2.02
    return dict(
        frames=FRAMES,
        angles=q.n,
        radii=q.r + 1,
        span=q.ref.r * 1.0e3,
        top=q.top[::4] * 1.0e3,
        start=(ACTIVE - 2) / TARGET.speed,
        exposed=y,
        width=np.ptp(tr, axis=0),
        turns=turns,
        phase=angle[:: 2 * p // FRAMES] * 180 / pi,
        volume=np.mean(volume) * 0.001,
    )


def convergence(path):
    rows = []
    for mesh in MESH:
        q = setup(path, mesh)
        attach(q, mesh)
        a, out = observe(q, TARGET, mesh[-1])
        a.update(mesh=mesh, cells=q.base.b.n, mass=q.base.mass)
        rows.append(a)
        print("refinement", mesh[0], a["whole"], a["mean"], a["metal"], flush=True)
    header = "max_m radial_modes surface_strips field_radial steps_per_period volume_cells volume_mass_g min_arc_per_period_mm max_mm mean_mm range_mm lowest_mm swept_mm2 metal_W work_uJ loss_uJ contact_uJ store_uJ energy_relative contact_relative"
    sheet(
        "orbit-grid",
        header,
        [
            [
                *a["mesh"],
                *[
                    a[k]
                    for k in "cells mass whole peak mean surface lowest area metal work heat friction energy err dual".split()
                ],
            ]
            for a in rows
        ],
    )
    film = export_film(q, MESH[-1][-1], out)
    return rows, film


def refined(path):
    mesh = MESH[-1]
    q = setup(path, mesh)
    r = []
    settings = [
        (5, 1900, 6.5, 0.005, 1, 3),
        (5, 4000, 6.2, 0.02, 1, 3),
        (5, 4000, 6.2, 0.005, 1.5, 3),
        (5, 4000, 6.2, 0.005, 2.0, 3),
        (5, 4000, 6.2, 0.005, 1, 2.75),
        (8, 4000, 6.6, 0.005, 1, 3),
        (8, 4000, 6.2, 0.005, 1, 3),
        (12, 4000, 7.0, 0.005, 1, 3),
    ]
    for gap, hz, spd, loss, window, amps in settings:
        if not hasattr(q, "base") or q.base.c.gap != gap:
            attach(q, mesh, gap)
        row, _ = observe(q, replace(TARGET, carrier=hz, speed=spd, current=amps), mesh[-1], loss, window)
        r.append(row)
        print("refined", gap, hz, spd, loss, window, amps, row["whole"], flush=True)
    return r


def report_refined(data):
    keys = "gap carrier speed current loss window whole peak mean area va copper metal".split()
    sheet(
        "orbit-refined",
        "gap_mm carrier_Hz wave_Hz rms_A loss pinning min_mm max_mm mean_mm swept_mm2 apparent_VA copper_W metal_W",
        [[row[k] for k in keys] for row in data],
    )
    save("orbitFine", numbers([{k: row[k] for k in keys} for row in data]))


def publish(rows, film, tests, check, probe):
    save(
        "orbit",
        numbers(
            dict(
                reference=rows[-1],
                grid=rows,
                medium=MED,
                film=film,
                scan=tests,
                check=check,
                probe=probe,
            )
        ),
    )


if __name__ == "__main__":
    from .orbitcheck import checks, force_audit

    path = Path(sys.argv[1])
    path.mkdir(parents=True, exist_ok=True)
    q0 = setup(path, MED)
    attach(q0, MED)
    publish(*convergence(path), scan(path), checks(q0, TARGET, MED[-1]), force_audit())
    report_refined(refined(path))
