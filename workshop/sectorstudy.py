"""Reproducible wall-pattern experiment, including mirror and matched controls."""

from dataclasses import replace
from pathlib import Path
import json
import sys
import numpy as np
from . import PLANS, save
from .sectors import Trial, Wall, run, prepare
from .single import MID, FINE, HIGH
from .poles import Winding
from .rockstudy import numbers
from .swirlcheck import sheet

BASE = Trial(cycles=72)
SHOW = ("tilt", "mirror", "axis", "glass", "low")
REFINE = dict(samples=16, cut=11, nt=64, res=(16, 18, 4))
HZ = range(745, 821, 5)


def sets(family):
    def at(**changes):
        return replace(BASE, **changes)

    if family == "tracks":
        yield (
            FINE,
            dict(samples=12),
            dict(tilt=BASE, mirror=at(axis=-30), axis=at(axis=0), glass=at(width=0), low=at(peaks=True)),
        )
    elif family == "accuracy":
        yield (
            FINE,
            dict(samples=12),
            dict(
                short=at(cycles=24), long=at(cycles=144), time=at(double=True), point=at(midpoint=True)
            ),
        )
    elif family == "controls":
        yield (
            FINE,
            dict(samples=12),
            dict(
                quarter=at(axis=90), coated=at(width=180), reserve=at(reserve=0.25), loss=at(loss=0.02)
            ),
        )
        for key, coil in [("largegap", Winding(gap=10)), ("weak", Winding(mu=30))]:
            yield FINE, dict(samples=12, coil=coil), {key: BASE}
    elif family == "resolution":
        yield HIGH, REFINE, dict(refined=BASE)
    elif family == "frequency":
        yield (
            MID,
            {},
            {
                ("cap" if p else "hz") + str(hz): at(hz=hz / 100, peaks=p)
                for p in [False, True]
                for hz in HZ
            },
        )
    elif family == "finish":
        yield (
            MID,
            {},
            {
                f"mask{a}_{w}": at(axis=a, width=w)
                for a in [25, 30, 35]
                for w in [65, 70, 75]
                if (a, w) != (30, 70)
            },
        )
        for rest in [0.125, 0.25, 0.75, 0.875]:
            yield MID, dict(rest=rest), {f"init{int(1000 * rest)}": BASE}
        for i, (da, dr) in enumerate(
            [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, 1), (1, -1), (-2, 0), (0, 2)]
        ):
            yield MID, dict(wall=Wall((146.8 + da, 121.5), (161.2, 144.4 + dr))), {f"angle{i}": BASE}
    else:
        raise KeyError(family)


FAMILIES = ("tracks", "accuracy", "controls", "resolution", "frequency", "finish")


def reconstruct(x, coeff):
    # Independent volume and first moments by angular quadrature and
    # two-point Gauss integration on every linear radial segment.
    m = len(coeff[0]) // 2
    phi = (np.arange(4 * m + 3) + 0.271) * 2 * np.pi / (4 * m + 3)
    arg = np.outer(phi, np.arange(1, m + 1))
    basis = np.column_stack([np.ones(len(phi)), np.cos(arg), np.sin(arg)])
    data = np.einsum("an,tnr->tar", basis, coeff, optimize=True)
    volume = np.zeros(len(data))
    moments = np.zeros((len(data), 2))
    unit = np.column_stack([np.cos(phi), np.sin(phi)])
    dx = np.diff(x)
    for u in [0.5 - 1 / np.sqrt(12), 0.5 + 1 / np.sqrt(12)]:
        r = x[:-1] + u * dx
        h = (1 - u) * data[:, :, :-1] + u * data[:, :, 1:]
        weight = np.pi * dx * r / len(phi)
        volume += (h @ weight).sum(1)
        moments += (h @ (weight * r)) @ unit
    return volume, moments / volume[:, None]


def process(folder, family):
    target = folder / "sectors"
    target.mkdir(parents=True, exist_ok=True)
    rows = {}
    for mesh, options, group in sets(family):
        q = prepare(folder, mesh, **options)
        for key, t in group.items():
            try:
                result = run(q, t)
            except ArithmeticError:
                if t.double:
                    raise
                t = replace(t, double=True)
                result = run(q, t)
            info, h, xy, line, f, width = result
            per = info["per"]
            print(
                family,
                key,
                *[round(info[k], 6) for k in ("major", "minor", "ratio", "mean", "peak", "repeat")],
                flush=True,
            )
            coil = q.cyl.base.c
            rec = dict(
                axis=t.axis,
                width=t.width,
                hz=t.hz,
                loss=t.loss,
                cycles=t.cycles,
                peaks=t.peaks,
                midpoint=t.midpoint,
                initial=q.initial,
                glassA=q.wall.first[0],
                afR=q.wall.second[1],
                mu=coil.mu,
                gap=coil.gap,
                **info,
            )
            if key in (*SHOW, "refined", "hz785"):
                idx = np.arange(0, len(h), per // 48)
                a = np.einsum("tnk,nrk->tnr", h[idx], q.modes) * 1000
                a[:, 0] += q.top * 1000
                v, cm = reconstruct(q.x * 1000, a)
                np.testing.assert_allclose(v, 16e6 / q.metal.rho, rtol=2e-10)
                np.testing.assert_allclose(cm, xy[idx], atol=2e-10)
                np.testing.assert_allclose(
                    a[:, :, -1] @ q.phase.T - q.top[-1] * 1000, line[idx], atol=2e-10
                )
                np.savez(
                    target / (key + ".npz"),
                    a=a,
                    xy=xy,
                    line=line,
                    f=f,
                    width=width,
                    idx=idx,
                    wall=q.top[-1] * 1000,
                    phi=np.rad2deg(q.angles),
                    res=q.x * 1000,
                )
            rows[key] = numbers(rec)
        del q
    (target / (family + ".json")).write_text(json.dumps(rows, allow_nan=False) + "\n", encoding="utf-8")


FIELDS = """axis width hz loss cycles peaks midpoint initial glassA afR mu gap arcs per areaShare frequency rest
work heat friction stored bias balance err mean peak whole repeat active edgeMinor edgeRatio major minor ratio turns step radius meanoffset residual
length extra reserve watts lead total amps volts peakA boundV boundB""".split()
UNITS = """axis_deg band_width_deg pulse_Hz damping cycles peak_limited sample_centers rest_fraction advance_glass_deg recede_coating_deg relative_mu gap_mm arcs steps coated_fraction pinned_Hz rest_deg
input_uJ damping_uJ symmetric_wall_uJ stored_uJ bias_uJ balance_error slip_error_J two_cycle_mean_mm two_cycle_peak_mm smaller_cycle_min_mm cycle_change_mm active_above_10um_fraction edge_minor_mm edge_ratio cm_major_mm cm_minor_mm cm_signed_ratio turns max_step_deg min_radius_mm mean_offset_mm harmonic_residual
wire_m extra_ohm reserve_W loop_W leads_W total_W rms_A rms_V peak_A peak_limit_V face_bound_mT""".split()


def pack(folder):
    target = folder / "sectors"
    records = {}
    rows = []
    assert len(FIELDS) == len(UNITS)
    for family in FAMILIES:
        table = json.loads((target / (family + ".json")).read_text())
        for key, v in table.items():
            assert key not in records and set(v) == set(FIELDS)
            records[key] = v
            rows.append([family, key, *[v[k] for k in FIELDS]])
    tracks = []
    movies = []
    series = []
    for key in SHOW:
        rec = records[key]
        with np.load(target / (key + ".npz")) as q:
            xy, f, width, idx, a, line = [q[k] for k in ("xy", "f", "width", "idx", "a", "line")]
            u = np.deg2rad(q["phi"])
            edge = line @ np.column_stack((np.cos(u), np.sin(u))) * 2 / len(u)
            weights = q["res"][-1] * 2 * np.pi / len(u)
            coated = (f @ width) * weights
            bare = ((1 - f) @ width) * weights
            data = dict(
                key=key,
                xy=xy[idx],
                edge=edge[idx],
                rise=line[idx],
                fraction=f,
                wall=float(q["wall"]),
                width=width,
                coated=coated,
                bare=bare,
                start=(rec["cycles"] - 2 + 1 / rec["per"]) / rec["hz"],
            )
            tracks.append(data)
            movies.append(a)
            for j, x in enumerate(xy):
                t = (rec["cycles"] - 2 + (j + 1) / rec["per"]) / rec["hz"]
                series.append([key, j + 1, t, *x, *edge[j], *(line[j] + q["wall"])])
    np.testing.assert_allclose(tracks[0]["xy"] * [1, -1], tracks[1]["xy"], atol=1e-10)
    np.testing.assert_allclose(tracks[0]["rise"][:, ::-1], tracks[1]["rise"], atol=1e-10)
    for i in [2, 3]:
        np.testing.assert_allclose(tracks[i]["xy"][:, 1], 0, atol=1e-10)
    for k in ["tilt", "mirror", "refined", "long", "time"]:
        assert abs(records[k]["turns"]) == 2
    a = np.array(movies, dtype="<f4")
    assert a.shape == (len(SHOW), 96, 47, 97)
    sheet("sectors", "group id " + " ".join(UNITS), rows)
    sheet(
        "sectors-wall",
        "id step_in_two_cycles time_s cm_x_mm cm_y_mm edge_cos_mm edge_sin_mm "
        + " ".join(f"h{j}_mm" for j in range(47)),
        series,
    )
    a.tofile(PLANS / "sectors-surface.f32")
    save("sectors", numbers(dict(tracks=tracks, records=records, frequencies=[k / 100 for k in HZ])))
    print(len(rows), len(series), a.shape)


def publish(folder, family=None):
    if family == "pack":
        pack(folder)
    elif family:
        process(folder, family)
    else:
        for group in FAMILIES:
            process(folder, group)
        pack(folder)


if __name__ == "__main__":
    publish(Path(sys.argv[1]), *sys.argv[2:])
