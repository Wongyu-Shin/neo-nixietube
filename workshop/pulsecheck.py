"""Household-scale round winding: screen, then integrate the exact beat force.

No controller, voltage command or signal is emitted. Electrical limits are
comparison points at the coil terminals. Calculations use SI internally.
"""

from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict, replace
from math import pi
from pathlib import Path
import numpy as np

from . import save
from .bandsearch import run as catalog
from .induction import Reaction, DEFAULT, power, bound
from .release import integrate, measure
from .ripple import Basin, Glass, Winding
from .swirlcheck import sphere, sheet
from .wire import standard

SMALL = Winding(layers=8, turns=8)
BACK = replace(DEFAULT, top=10.5, turns=3)
FILM = Glass(advance=161.2, recede=144.4)
# No reverse section unless specified. Current is RMS over a beat period.
CANDIDATES = {
    "short": (SMALL, 4500.0, 0.5, None, Glass()),
    "plain": (DEFAULT, 3500.0, 0.90, None, Glass()),
    "back": (DEFAULT, 3500.0, 1.94, BACK, Glass()),
    "film": (DEFAULT, 3500.0, 0.90, None, FILM),
}
N, STEPS, CYCLES, TAIL = 64, 240, 240, 12
LOSS = 0.005
CASE = 19.5


def schedule():
    # First results populate the winding comparison, the rest probe the
    # dependence on dissipation, detuning, initial interface and resolution.
    rows = [(tag, N, STEPS, CYCLES, LOSS, CASE) for tag in CANDIDATES]
    rows.extend([("film", N, STEPS, CYCLES, LOSS, 0.0)])
    for tag in ("plain", "back"):
        for f in (18.5, 19.0, 19.3, 19.4, 19.6, 19.7, 20.0, 20.5):
            rows.append((tag, N, STEPS, CYCLES, LOSS, f))
        for damp in (0.0, 0.002, 0.01, 0.02):
            rows.append((tag, N, STEPS, CYCLES, damp, CASE))
        for nr, k, periods in [
            (32, 240, 240),
            (48, 240, 240),
            (80, 240, 240),
            (64, 480, 240),
            (64, 240, 480),
        ]:
            rows.append((tag, nr, k, periods, LOSS, CASE))
    rows += [(tag, N, STEPS, CYCLES, LOSS, CASE) for tag in ("up2", "up4")]
    return rows


def response(args):
    tag, n, per, cycles, loss, hz = args
    lift = {"up2": 2, "up4": 4}.get(tag, 0)
    c, fc, rms, back, metal = CANDIDATES["plain" if lift else tag]
    c = replace(c, top=c.top - lift)
    b = Basin(n, metal=metal)
    field = Reaction(b)
    mean, ac, result = power(field, c, fc, hz, rms, reverse=back)
    hz = result["hz"]
    work, ratio = bound(b, ac, hz, loss)
    a = (np.arange(per) + 0.5) * 2 * pi / per
    loads = mean - ac.real * np.cos(a[:, None]) - ac.imag * np.sin(a[:, None])
    profile = np.empty((per, n + 1))
    out = integrate(b, hz, per, np.tile(loads, (cycles, 1)), b.drag(2 * pi * hz, loss), profiles=profile)
    checks = measure(out, per, TAIL)
    # per-cycle angular sampling and the underlying trace use endpoint t.
    np.testing.assert_allclose(profile[:, 0], out[-per:, 1], atol=1e-9)
    np.testing.assert_allclose(profile[:, -1], out[-per:, 2], atol=1e-9)
    trace = np.roll(out[-per:, [1, 2, 3]], 1, axis=0)
    needed = b.load.sum() * 1000.0
    return dict(
        tag=tag,
        n=n,
        per=per,
        cycles=cycles,
        loss=loss,
        **result,
        meters=c.length + (back.length if back else 0.0),
        **checks,
        first_Hz=b.pinned[0] / (2 * pi),
        upper_uJ=work,
        ratio=ratio,
        one_mm_uJ=needed,
        travel_um=work / needed * 1e3,
        release_mN=b.limits * 1000.0,
        Rmm=b.x * 1e3,
        rest=b.top * 1e3,
        trace=trace,
        profiles=np.roll(profile, 1, axis=0),
        history=np.array(
            [
                [np.ptp(part[:, 1]), np.ptp(part[:, 2]), np.mean(part[:, 2])]
                for part in out.reshape(cycles, per, -1)
            ]
        ),
    )


def run_sample(index):
    case = schedule()[index]
    result = response(case)
    print(index, *case, round(result["center_pp"], 4), round(result["span_pp"], 5), flush=True)
    return result


def verification():
    rows = []
    metal = Glass(advance=90.0, recede=90.0)
    for n in (12, 24, 36, 48):
        b = Basin(n, metal=metal, height=18.0, angle=90.0, round_end=False)
        for far in (6.0, 12.0, 24.0) if n == 36 else (12.0,):
            a = Reaction(b, far, mask=lambda p: np.hypot(p[:, 0], p[:, 1] - 0.009) <= 0.009)
            for hz in (500, 3500, 4500, 30000):
                a.factor(hz)
                force, heat, _ = a.result(0.5 * a.point[:, 0])
                ref = sphere(hz) / 2
                err = 100 * (heat / ref - 1)
                rows.append([n, far, hz, heat, ref, err, force[:, 1].sum() / abs(force[:, 0]).sum()])
    sheet(
        "band-sphere",
        "nr outer_extension_R Hz heat_W_per_T2 exact_W_per_T2 error_percent axial_fraction",
        rows,
    )
    # Independent reference, Chino, Iwai & Asai (1999), Table 1 mode (0,1).
    b = Basin(
        36,
        metal=Glass(radius=23, rho=6095, sigma=0.708, advance=90, recede=90),
        height=75,
        angle=90,
        round_end=False,
    )
    k = b.k[0]
    return dict(
        sphere=[r[5] for r in rows if r[0] == 48 and r[2] == 3500][0],
        gravity=np.sqrt(9.80665 * k * np.tanh(k * 0.075)) / (2 * pi),
        analytic=b.theoretical(0.075)[0] / (2 * pi),
        triangular=b.freq[0] / (2 * pi),
        pinned=b.pinned[0] / (2 * pi),
    )


def assemble(results):
    assert len(results) == len(schedule())
    keys = [k for k in results[0] if k not in {"Rmm", "rest", "trace", "profiles", "history"}]
    summary = [{k: v[k] for k in keys} for v in results]
    units = {
        "fc": "centre_Hz",
        "hz": "beat_Hz",
        "rms": "rms_A",
        "heat": "alloy_W",
        "wire": "copper_dc_W",
        "extra": "extra_copper_W",
        "peakV": "peak_ideal_V",
        "peakWithCu": "peak_estimate_V",
        "L": "air_uH",
        "R": "dc_ohm",
        "effL": "loaded_uH",
        "center_pp": "centre_pp_mm",
        "wall_pp": "wall_range_final12_mm",
        "span_pp": "wall_all_mm",
        "contact": "max_final12_mN",
        "slope": "max_final12_dSlope",
        "avg_pp": "wall_average_pp_mm",
        "drift": "dE_per_cycle_uJ",
        "mean_wall": "mean_wall_mm",
        "ratio": "linear_holding_fraction",
        "per": "steps_per_period",
        "loss": "added_damping",
        "energy_uJ": "peak_energy_uJ",
        "friction_uJ": "friction_per_cycle_uJ",
        "err_nJ": "balance_error_nJ",
    }
    sheet(
        "band-motion", " ".join(units.get(k, k) for k in keys), [[r[k] for k in keys] for r in summary]
    )

    def short(v, k):
        return [v["tag"], v["hz"], k / v["per"], *v["trace"][k]]

    sheet(
        "band-time",
        "case beat_Hz period_fraction center_mm wall_mm holding_mN",
        [short(v, k) for v in results[:5] for k in range(v["per"])],
    )
    plain = results[1]
    profile = plain["profiles"]
    views = [plain, results[-2], results[-1]]
    assert [v["tag"] for v in views] == ["plain", "up2", "up4"]
    sheet(
        "band-surface",
        "lift_mm period_fraction radius_mm rest_mm displacement_mm absolute_mm",
        [
            [2 * lift, k / len(profile), x, h, d, h + d]
            for lift, r in enumerate(views)
            for k, row in enumerate(r["profiles"])
            for x, h, d in zip(plain["Rmm"], plain["rest"], row)
        ],
    )
    bests = catalog()

    def pick(v, two):
        r = max((r for r in bests if r[1] == v and r[3] == two), key=lambda r: r[-1])
        return r[-1]

    save(
        "induction",
        standard(
            dict(
                cases=summary,
                coil=asdict(DEFAULT),
                sampleCount=TAIL,
                screening=[[v, pick(v, False), pick(v, True)] for v in (5, 12, 24)],
                check=verification(),
                trace=[v["trace"][::4] for v in results[:5]],
                Rmm=plain["Rmm"],
                rest=plain["rest"],
                profiles=[v["profiles"][::4] for v in views],
                history=[v["history"] for v in results[:5]],
            )
        ),
    )


def run(folder):
    folder.mkdir(exist_ok=True, parents=True)
    results = []
    with ProcessPoolExecutor(max_workers=3) as pool:
        for i, data in enumerate(pool.map(run_sample, range(len(schedule())))):
            results.append(data)
            np.savez_compressed(folder / f"beat{i}.npz", **data)
    assemble(results)


if __name__ == "__main__":
    import sys

    run(Path(sys.argv[1]))
