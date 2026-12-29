"""Fibre experiment. Interfaces and units for the browser and raw downloads."""

from pathlib import Path
import json
import sys
import numpy as np

from . import save
from .annulus import Section
from .contact import A, R
from .strand import dead, james
from .rockstudy import numbers
from .swirlcheck import sheet
from .stemtrials import GROUPS, group, FREQ, DIAMETERS
from .stemmesh import export
from .stemflex import screen
from .stempaths import trace, GAS
from .stemgas import domain
from .wetcharge import TRACES, TIMES, Trace, frame, outfile

UNITS = {
    "hz": "Hz",
    "offset": "mm",
    "x": "mm",
    "a": "mm",
    "gap": "mm",
    "level": "mesh",
    "peak": "A",
    "volts": "V",
    "carrier": "Hz",
    "watts": "W",
    "ohm": "ohm",
    "p": "steps",
    "copper": "W",
    "pool": "W",
    "total": "W",
    "boundV": "V",
    "boundA": "A",
    "rms": "A",
    "hinge": "Hz",
    "peakZ": "mN",
    "flux": "mT",
    "compliance": "m_N",
    "near": "m_N",
    "drive": "mm",
    "line": "mm",
    "minimum": "mm",
    "maximum": "mm",
    "drift": "mm",
    "share": "mm",
    "swept": "mm2",
    "area": "mm2",
    "pin": "uJ",
    "budget": "uJ",
    "outer": "uJ",
    "work": "uJ",
    "heat": "uJ",
    "friction": "uJ",
    "energy": "uJ",
    "balance": "uJ",
    "err": "uJ",
    "correction": "uJ",
    "change": "uJ",
    "height": "mm",
    "reference": "mm",
    "lower": "mm",
}


def motion(work):
    raw = {}
    for part in GROUPS:
        vals = json.loads((work / "stem" / (part + ".json")).read_text())
        assert vals.keys() == group(part).keys()
        assert not raw.keys() & vals.keys()
        raw.update(vals)
    keys = list(raw["deep820"])
    for name, m in raw.items():
        assert m.keys() == raw["deep820"].keys(), name
        assert m["boundV"] <= m["volts"] + 1.0e-7 and m["boundA"] <= m["peak"] + 1.0e-7
        assert abs(m["work"] - m["friction"] - m["heat"] - m["energy"] - m["change"]) < 1.0e-5
    header = " ".join(k + ("_" + UNITS[k] if k in UNITS else "") for k in keys)
    sheet("fiber-cases", "case " + header, ([k, *[v[j] for j in keys]] for k, v in raw.items()))
    fields = "x a gap hz offset line minimum maximum drive share area pin drift budget height total rms pool copper boundA boundV flux work heat friction energy change error".split()
    return {key: {j: m[j] for j in fields} for key, m in raw.items()}


def calibration():
    return [dict(level=k, **Section(level=k).compare()) for k in (1.0, 2.0, 3.0, 4.0)]


def history(work, s, z):
    with np.load(work / "stem/main.npz") as d:
        t, line, load, wave = (d[k][288:] for k in ("time", "line", "angular", "lifted"))
    t = (t - t[0]) * 1000
    height = z[288:] @ s.ins / s.ins.sum()
    np.testing.assert_allclose(height, line.mean(1) + s.rest @ s.ins / s.ins.sum(), atol=1.0e-8)
    cols = np.c_[np.arange(288), t, height, wave.mean(1), line.mean(1), load.mean(1), line, load]
    sheet(
        "fiber-cycle",
        "sample t_ms level_mm wave_mm line_mm reaction "
        + " ".join(f"{k}{j}" for k in ("patch_mm_", "force_ratio_") for j in range(6)),
        numbers(cols),
    )
    return dict(time=t, level=height, load=load.mean(1), wave=wave.mean(1))


def levels(work):
    rows = []
    peaks = {}
    tracks = {}
    for key, (radius, res) in TRACES.items():
        series = json.loads(outfile(work, key).read_text())
        t = Trace.load(work, key)
        peak = []
        for tau in TIMES:
            line = [u for u in series if u["tau"] == tau]
            assert [u["j"] for u in line] == list(range(t.per))
            maxv = max(line, key=lambda u: u["peak"])
            energy = max(u["pJ"] for u in line)
            assert all(abs(u["leak"]) < 1.0e-8 and abs(u["peak"] - u["gas"]) < 1.0e-8 for u in line)
            rows.extend(
                [
                    key,
                    radius,
                    res,
                    tau,
                    u["j"],
                    u["time"],
                    u["theta"],
                    u["top"],
                    u["peak"],
                    u["pC"],
                    u["pJ"],
                ]
                for u in line
            )
            peak.append(
                dict(
                    tau=tau,
                    index=maxv["j"],
                    step=t.per,
                    v=maxv["peak"],
                    q=maxv["pC"],
                    e=maxv["pJ"],
                    energy=energy,
                )
            )
            if key in ("main", "deep820"):
                tracks.setdefault(key, []).append([m["peak"] for m in line])
        peaks[key] = peak
    sheet(
        "fiber-voltage",
        "case radius_mm res decay_s_zero_meaning_no_leak sample time_s theta_deg at_mm V_at_unit_density pC_at_unit_density pJ_at_unit_density",
        rows,
    )
    return peaks, tracks


def field_test(work):
    t = Trace.load(work)
    out = []
    for res, extra in (
        [(m, {}) for m in (8, 12, 16, 20, 24, 32, 48)]
        + [(16, {"far": r}) for r in (3.0, 12.0)]
        + [(16, {"eps": k}) for k in (3.0, 6.0, 10.0)]
        + [(16, {"ground": True}), (16, {"depth": 3.8})]
    ):
        m, d, _, _ = next(frame(t, 73, res=res, taus=(0.0,), **extra))
        out.append(
            dict(
                res=res,
                far=d.far,
                depth=extra.get("depth", 3.0),
                eps=d.eps,
                n=len(d.xyz),
                ground=d.ground,
                peak=m["peak"],
                pJ=m["pJ"],
            )
        )
    return out


def report(work):
    s, z, force, mesh = export(work)
    peaks, tracks = levels(work)
    out = dict(
        mesh=mesh,
        stiffness=screen(s, z, force),
        path=history(work, s, z),
        static=calibration(),
        isolated=dead(0.15),
        asymptote=james(0.15, A) - james(0.15, R),
        cases=motion(work),
        frequencies=FREQ,
        sizes=DIAMETERS,
        peaks=peaks,
        tracks=tracks,
        field=field_test(work),
    )
    save("fiber", numbers(out))
    return out


def fields(work):
    # Pick the time of maximum voltage for each case, not the most
    # favourable voltage for each trajectory or the entire half-cycle.
    peaks = levels(work)[0]
    rows = []
    lines = []
    checks = []
    pressures = np.unique(np.r_[np.arange(4, 43), 1.0, 60.0, 100.0, 160.0, 300.0, 760.0])
    for key in ("main", "deep820", "space9f820", "outer835"):
        t = Trace.load(work, key)
        for point in peaks[key]:
            tau, j = point["tau"], point["index"]
            if tau not in (0.0, 0.1, 0.01):
                continue
            for n, res, step in [(64, 16, 0.002)] + (
                [(64, 16, 0.001), (96, 32, 0.001)] if key == "main" and tau == 0.0 else []
            ):
                paths = trace(t, j, tau, n, res, step)
                d = domain(work, j, tau, res, key)
                starts = paths.points[0, :, 1] * 1.0e3
                psi = np.interp(starts, *d["glass"].T)
                expect = np.interp(psi, *d["surface"][:, ::-1].T) * 0.001
                delta = abs(expect - paths.end[:, 0])[paths.hit]
                assert paths.error < 0.01
                stats = dict(
                    key=key,
                    tau=tau,
                    n=n,
                    res=res,
                    step=step,
                    count=int(paths.hit.sum()),
                    voltage=paths.error,
                    flux=d["ratio"],
                    offset=delta.max(),
                    median=np.median(delta),
                )
                for gas in GAS:
                    out = paths.gain(gas, 30.0, pressures)
                    for r in out:
                        assert r["valid"] <= r["alpha"] + 1.0e-10
                        assert r["alpha"] < r["bound"] + 0.01
                    best = max(out, key=lambda a: a["alpha"])
                    checks.append(dict(gas=gas, peak=best["alpha"], pressure=best["p"], **stats))
                    if n != 64 or step != 0.002:
                        continue
                    rows.extend(
                        [
                            key,
                            tau,
                            j,
                            gas,
                            *[
                                u[f]
                                for f in (
                                    "p",
                                    "alpha",
                                    "valid",
                                    "inRange",
                                    "index",
                                    "height",
                                    "drop",
                                    "dist",
                                    "bound",
                                )
                            ],
                        ]
                        for u in out
                    )
                    if gas == "air":
                        curves = [paths.curve(i) for i in range(3, len(paths.hit), 6) if paths.hit[i]]
                        # Cross-section of the local metal up to 2.3 mm from rod axis
                        metal = d["metal"][:, :, :] * 0.001
                        cut = metal[metal.mean(1)[:, 0] < 2.4]
                        indices = sorted(list(set(range(0, len(cut), 2)) | {len(cut) - 1}))
                        lip = cut[indices, 0, :]
                        lip = lip[np.argsort(lip[:, 0])]
                        lines.append(
                            dict(
                                key=key,
                                tau=tau,
                                j=j,
                                paths=curves,
                                lip=lip,
                                focus=paths.curve(best["index"]),
                                sweep=[dict(p=r["p"], alpha=r["alpha"], valid=r["valid"]) for r in out],
                                best=best,
                            )
                        )
                print(stats, flush=True)
    sheet(
        "fiber-paths",
        "case tau_s_zero_no_leak sample gas torr alpha_ds at_tabulated_E_p best_valid_part path start_mm drop_V length_mm ceiling",
        numbers(rows),
    )
    save("fiberPaths", numbers(dict(lines=lines, checks=checks)))


if __name__ == "__main__":
    (fields if sys.argv[2:] == ["fields"] else report)(Path(sys.argv[1]))
