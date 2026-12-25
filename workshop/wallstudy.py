"""Sensitivity of the side-wall camera to glass size, wetting, and source placement."""

from dataclasses import asdict, replace
from itertools import product
import numpy as np
from .wallray import Scope, sample, scene, rand
from .swirlcheck import sheet
from . import save

SCOPES = (Scope(), Scope(inner=10.0, width=8.0), Scope(outer=12.0, inner=11.0, width=8.0))
# The film separation is a uniform, locally parallel gas gap in nm.
LAYERS = (
    ("air", 0),
    ("water", 0),
    *(("alloy", gap) for gap in (0, 10, 30, 50, 100, 150, 200, 300, 500)),
)
ANGLES = (-12, -9, -6, -3, 0, 3, 6, 9, 12)


def screen(rig, q, beta=None, b=None, angles=(0,), cases=LAYERS, skin=3.0, cycles=3):
    a = sample(rig, q, b=b, width=0.18)
    beta = rig.beta if beta is None else beta
    for kind, gap in cases:
        seq = dict(scene(rig, a, q[:, 2], kind, gap=gap, skin=skin, maxbounce=cycles))
        for angle in angles:
            per = {s: v.brightness(rig, beta + angle).mean(axis=0) for s, v in seq.items()}
            power = sum(per.values())
            yield dict(
                medium=kind,
                gap=gap,
                angle=angle,
                signal=power.tolist(),
                front=per["front"].tolist(),
                target=per["inside1"].tolist(),
                spill=(power - per["inside1"] - per["front"]).clip(0.0).tolist(),
            )


def precision(rig):
    q = rand(12)
    z = 5.0
    a = sample(rig, q, z=z, width=0.18)
    glass = a.bounce(rig.outer, 1.0, rig.n)
    bounce = glass.bounce(rig.inner, rig.n, 1.0, reflection=True)
    leave = bounce.bounce(rig.outer, rig.n, 1.0, out=True)
    _, ok = leave.lamp(rig, rig.beta)
    wall = bounce.p[ok]
    arc = rig.inner * np.arctan2(wall[:, 0], -wall[:, 1])
    return dict(
        scale=float(wall[:, 2].mean() / z),
        sigmaZ=float(wall[:, 2].std() * 1e3),
        arc=float(np.ptp(arc)),
        coverage=float(np.mean(ok)),
    )


def calibration(index, rig, rows):
    # Select the middle of columns within 0.5% of the largest predicted
    # dry-minus-water response. Use no information about the metal in choosing.
    positions = np.arange(-7, 8) * 0.05
    widths = (8, 10, 12, 14, 16)
    q = rand(9)
    readings = {w: [] for w in widths}
    for dr, err in product((-0.1, 0.0, 0.1), (-3.0, -1.0, 0.0, 1.0, 3.0)):
        v = replace(rig, inner=rig.inner + dr)
        a = sample(
            v, np.tile(q, (len(positions), 1)), b=rig.aim + np.repeat(positions, len(q)), width=0.18
        )
        st = []
        for medium in ("air", "water", "alloy"):
            paths = list(scene(v, a, np.tile(q[:, 2], len(positions)), medium, maxbounce=3))
            power = []
            for w in widths:
                b = sum(p.brightness(replace(v, width=w), rig.beta + err) for _, p in paths)
                power.append(b.reshape(len(positions), len(q), 3).mean(1))
            st.append(power)
        for w, (air, water, metal) in zip(widths, zip(*st)):
            score = air[:, 0] - water[:, 0]
            loc = np.flatnonzero(score >= 0.995 * score.max())
            j = loc[len(loc) // 2]
            ratio = air[:, 1] / np.maximum(metal[:, 1], 1.0e-12)
            item = [score[7], score[j], ratio[7], ratio[j]]
            rows.append([index, w, dr, err, positions[j], *item])
            readings[w].append(item)
    return [[w, *np.min(readings[w], axis=0).tolist()] for w in widths]


def run():
    rows = []
    checks = []
    results = []
    detail = []
    for k, rig in enumerate(SCOPES):
        series = list(screen(rig, rand(11), angles=ANGLES))
        checks1 = []
        for row in series:
            rows.append(
                [
                    k,
                    rig.outer,
                    rig.inner,
                    rig.n,
                    rig.aim,
                    rig.beta,
                    row["medium"],
                    row["gap"],
                    row["angle"],
                    *row["signal"],
                    *row["target"],
                    *row["front"],
                    *row["spill"],
                ]
            )
        # Independent pupil, wavelength and position samples, three additional reflections.
        center = [s for s in series if s["angle"] == 0]
        refined = list(screen(rig, rand(14, 9532), cycles=6))
        err = max(
            float(np.max(np.abs(np.subtract(a["signal"], b["signal"])))) for a, b in zip(center, refined)
        )
        variants = [
            ("base", rig, rig.aim, 3.0),
            ("glass-1.515", replace(rig, n=1.515), rig.aim, 3.0),
            ("angle-low", replace(rig, source=42, analyzer=-48), rig.aim, 3.0),
            ("angle-high", replace(rig, source=48, analyzer=-42), rig.aim, 3.0),
            ("skin-1", rig, rig.aim, 1.0),
            ("skin-5", rig, rig.aim, 5.0),
            ("point", replace(rig, pupil=0.0), rig.aim, 3.0),
            ("broad", replace(rig, pupil=4.5), rig.aim, 3.0),
            ("ideal-film", replace(rig, leak=0.0), rig.aim, 3.0),
            ("weak-film", replace(rig, leak=0.05), rig.aim, 3.0),
        ]
        variants.extend(
            (
                f"aim{offset:+.2f}-inner{err:+.2f}",
                replace(rig, inner=rig.inner + err),
                rig.aim + offset,
                3.0,
            )
            for offset, err in product((-0.15, 0.0, 0.15), (-0.1, 0.0, 0.1))
            if offset or err
        )
        for tag, v, aim, skin in variants:
            a, b, c = screen(v, rand(11), beta=rig.beta, b=aim, cases=LAYERS[:3], skin=skin)
            values = np.array([a["signal"], b["signal"], c["signal"]])
            visible = values[0, 1]
            ratio = visible / values[2, 1] if values[2, 1] > 0 else 0.0
            checks.append(
                [
                    k,
                    tag,
                    v.outer,
                    v.inner,
                    v.n,
                    aim,
                    v.pupil,
                    v.source,
                    v.analyzer,
                    v.leak,
                    skin,
                    rig.beta,
                    *values.ravel(),
                    ratio,
                ]
            )
            checks1.append(dict(tag=tag, dry=float(visible), ratio=float(ratio)))
        a, b, c = center[:3]
        print(
            "rig",
            k,
            rig.beta,
            "coverage",
            precision(rig),
            "diff",
            err,
            "ratios",
            np.divide(a["signal"], c["signal"]),
            "range",
            min(i["ratio"] for i in checks1),
            flush=True,
        )
        results.append(
            dict(
                **asdict(rig),
                aim=rig.aim,
                angles=rig.polar(rig.aim).tolist(),
                series=series,
                checks=checks1,
                error=err,
                calibration=calibration(k, rig, detail),
                **precision(rig),
            )
        )
    cols = "bare bright swapped"
    per = " ".join(key + "_" + c for key in ["total", "first", "front", "other"] for c in cols.split())
    check = " ".join(key + "_" + c for key in ["air", "water", "alloy"] for c in cols.split())
    sheet("wall-light", "tube R_mm r_mm n b_mm source_deg medium gap_nm error_deg " + per, rows)
    sheet(
        "wall-error",
        "tube setting R_mm r_mm n b_mm pupil_mm source_polar_deg camera_polar_deg leak oxide_nm source_deg "
        + check
        + " dry_metal_ratio",
        checks,
    )
    sheet(
        "wall-scan",
        "tube width_mm radius_shift_mm lamp_offset_deg picked_offset_mm water_center water_scan alloy_center alloy_scan",
        detail,
    )
    save("wall", dict(offsets=ANGLES, tubes=results))


if __name__ == "__main__":
    run()
