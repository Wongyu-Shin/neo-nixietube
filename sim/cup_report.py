"""Build reproducible figures and tables for the opposed charge collectors."""

from pathlib import Path
import argparse
import numpy as np
from .cup_bound import Passage, certificate
from .cup_runs import load, SCANS, CHECKS, REFINE, program
from .cup_shape import LAB
from .cup_files import save, table
from .cup_filter import read_all, library, fit, PROBES, HOLDOUT, STOPS, audit
from .cup_motion import modes_test, travel, vibration, Beam
from .cup_trace import check_spice, simulate, times, convert, queries
from .cup_noise import budgets, disturbances
from .cup_inverse import write_matrices, read, ingest, invert
from .cup_cycle import packets, matched_fem
from .cup_maps import maps
from .cup_codes import report as clock_report


def electrical(b):
    t, analog, q, vi = simulate(b)
    raw = analog[0]
    exact = q[0]
    calibrate = ingest(LAB / "metal-cups-leg-out.csv")
    y = []
    for j, c in enumerate("GM"):
        at = times(j)
        data, clipped = convert(t, raw[:, j], at)
        assert not clipped
        for u, z in zip(at, data):
            y.append(
                dict(
                    t_s=u,
                    channel=c,
                    actual_fC=np.interp(u, t, exact[:, j]),
                    analog_V=np.interp(u, t, raw[:, j]),
                    out_V=z,
                )
            )
    table("analog", sorted(y, key=lambda r: r["t_s"]))
    records = []
    for j, c in enumerate("GM"):
        for i, mm in enumerate(STOPS):
            records.append(
                dict(
                    mm=mm,
                    channel=c,
                    time_s=queries()[i],
                    estimated_fC=calibrate[i, j],
                    exact_fC=np.interp(queries()[i], t, exact[:, j]),
                )
            )
    table("stops", records)
    return dict(
        axis=STOPS,
        clock=queries(),
        observations=calibrate,
        analog=records,
        maxInput_uV=vi[0] * 1.0e6,
        maxOutput_mV=np.max(abs(raw)) * 1000.0,
    )


def standard(b, c):
    a = b["pad"][:, 0] if c == 0 else b["metal"][:, 1]
    support = b["lower" if c == 0 else "upper"][:, c]
    other = b["metal" if c == 0 else "pad"][:, c]
    return dict(
        head=a,
        other=other,
        stem=support[:, [0, 8, 20, 40, 44, 60, 80, 100]].T,
        drive=b["drive"][:, c, c],
        net=b["K"][:, c, c],
    )


def variations(folder, b):
    rows = []
    for p in REFINE:
        sub = (
            load(folder, str(p))
            if p != 1.35
            else {k: v[np.isin(b["x"], CHECKS)] for k, v in b.items()}
        )
        assert np.array_equal(CHECKS, sub["x"])
        for i, x in enumerate(CHECKS):
            rows.append(
                dict(
                    scale=p,
                    x_mm=x,
                    vertices=sub["mesh"][i],
                    G=sub["pad"][i, 0],
                    M=sub["metal"][i, 1],
                    G_pF=sub["K"][i, 0, 0],
                    M_pF=sub["K"][i, 1, 1],
                    G_chuck_pF=sub["drive"][i, 0, 0],
                    M_chuck_pF=sub["drive"][i, 1, 1],
                    Cmm_pF=sub["voltage"][i],
                    residual=sub["residual"][i],
                )
            )
    table("mesh", rows)
    diffs = []
    for i in range(3):
        pairs = zip(
            rows[7 * i : 7 * i + 7], rows[7 * (i + 1) : 7 * (i + 2)], strict=True
        )
        d = {
            k: max(
                abs(a[k] - b[k])
                for a, b in zip(
                    rows[7 * i : 7 * i + 7], rows[7 * (i + 1) : 7 * (i + 2)]
                )
            )
            for k in ("G", "M", "G_chuck_pF", "M_chuck_pF", "G_pF", "M_pF")
        }
        assert all(a["x_mm"] == b["x_mm"] for a, b in pairs)
        diffs.append(d)
    return dict(nodes=[min(b["mesh"]), max(b["mesh"])], examples=rows, delta=diffs)


def responses(b):
    bare = read_all(b)
    g = library(bare, 0, distance=5.0)
    sol = fit(g, noise=2.0)
    q = np.zeros(len(g.rows))
    for m, t, x, f in sol["glass_or_metal"]:
        q[g.rows.index((m, t, x))] = f
    u = np.zeros(len(g.sites))
    for m, t, x, f in sol["rod"]:
        u[g.sites.index((m, t, x))] = f
    head, rod = g.head @ q, g.rod @ u
    assert np.allclose(head + rod, sol["uncompensated"])
    table(
        "hidden",
        [
            dict(mm=x, front_fC=a, shaft_fC=b, total_fC=a + b)
            for x, a, b in zip(STOPS, head, rod)
        ],
    )
    return dict(
        mm=STOPS,
        front=head,
        stem=rod,
        net=head + rod,
        headSites=sol["glass_or_metal"],
        places=sol["rod"],
        hidden=sol["hidden"],
        loss=sol["score"],
    )


def sensitivity(d, b):
    axes = [standard(b, i) for i in (0, 1)]
    rows = []
    for c, a in enumerate(axes):
        for j, x in enumerate(b["x"]):
            rows.append(
                dict(
                    channel="GM"[c],
                    mm=x,
                    head=a["head"][j],
                    opposite=a["other"][j],
                    self_pF=a["net"][j],
                    socket_pF=a["drive"][j],
                    Cmm_pF=b["voltage"][j],
                    **{
                        "post_" + str(dist) + "mm": w[j]
                        for dist, w in zip((0, 2, 5, 10, 11, 15, 20, 25), a["stem"])
                    },
                )
            )
    table("weights", rows)
    validation = []
    weights = []
    for c in (0, 1):
        for near in (0.0, 2.0, 5.0, 8.0, 12.0):
            bank = library(d, c, PROBES, (-0.25, 0.0, 0.25), near, far=26.0, whole=True)
            fit0 = fit(bank, noise=5.0)
            r = fit0["score"]
            validation.append(
                dict(
                    channel="GM"[c],
                    near_mm=near,
                    name="training",
                    alias_fC=fit0["hidden"],
                    **r,
                )
            )
            for x, w in zip(STOPS, fit0["w"]):
                weights.append(dict(channel="GM"[c], near_mm=near, mm=x, weight=w))
            for k in HOLDOUT:
                other = library(
                    d, c, (k,), (-0.25, 0.0, 0.25), near, far=26.0, whole=True
                )
                r = audit(fit0["w"], other, noise=5.0)
                validation.append(
                    dict(channel="GM"[c], near_mm=near, name=k, alias_fC=None, **r)
                )
    table("linear", validation)
    table("filter", weights)
    return dict(
        mm=b["x"],
        channels=axes,
        validation=validation,
        models=SCANS,
        fit=PROBES,
        test=HOLDOUT,
        summary={k: dict(res=v["residual"].max(), n=len(v["x"])) for k, v in d.items()},
    )


def bound_results():
    plain = Passage(stem=0.0)
    out = []
    for label, p in [
        ("air", plain),
        ("narrow", Passage(3.1, 0.5, 3.8)),
        ("wide", Passage()),
    ]:
        for err in (0.01, 0.001, 0.0001):
            k, d = p.required(err)
            out.append(dict(case=label, eta=err, k_invmm=k, length_mm=d))
    table("limit", out)
    data = certificate()
    table("proof", data["limits"])
    return dict(**data, design=out)


def lp_tests(u, calibrate):
    configs = [
        ("single", 17.0, (400.0, 200.0, 100.0)),
        ("strict", 5.0, (400.0, 200.0, 100.0)),
        ("normal", 51.0, (800.0, 50.0, 200.0)),
        ("offset", 51.0, (800.0, 50.0, 200.0)),
        ("smudge", 51.0, (800.0, 50.0, 200.0)),
        ("corner", 51.0, (800.0, 50.0, 200.0)),
        ("fast", 51.0, (800.0, 50.0, 200.0)),
        ("normal", 51.0, (800.0, 400.0, 200.0)),
    ]
    rows = []
    for name, error, budget in configs:
        y = calibrate if name in ("single", "strict") else u["cases"][name]["delta"]
        for c in (0, 1):
            a = invert(read(c), y[:, c], error, budget)
            rows.append(
                dict(
                    case=name,
                    channel="GM"[c],
                    eta_fC=error,
                    H_fC=budget[0],
                    B_fC=budget[1],
                    U_mV=budget[2],
                    **a,
                )
            )
    table("intervals", rows)
    return rows


def build(socket, bare, spice=None):
    d = read_all(socket)
    b = d["base"]
    assert b["drive"].shape == (197, 2, 2)
    assert len(list(program(True))) == len(list(program(False))) == 878
    write_matrices(d)
    print("Packets", flush=True)
    u = packets(b)
    electrical_data = electrical(b)
    save("trace", electrical_data)
    clock_report(b)
    noise = budgets(b)
    scan = disturbances(b)
    save("noise", dict(cases=noise, stress=scan))
    table(
        "noise",
        [
            dict(
                test=k,
                johnson_fA_sqrtHz=v["johnson"],
                tau_s=v["tau"],
                sample_uV=v["sample_uV"],
                end_G_fC=v["channels"][0]["end"],
                end_M_fC=v["channels"][1]["end"],
                guard95_fC=v["union"],
                peak95_fC=v["quantiles"][1],
                stress95_fC=v["example"][1],
                phase_fC=v["deterministic"],
                stress5=v["fraction"],
            )
            for k, v in noise.items()
        ],
    )
    table("stress", [dict(case=k, **v) for k, v in scan.items()])
    print("Electronics", check_spice(b, spice), flush=True)
    save(
        "motion",
        dict(
            travel=[travel(t) for t in (0.24, 0.27, 0.4, 0.67, 0.8)],
            tests=modes_test(),
            mesh=[dict(n=n, **vibration(Beam(), n=n)) for n in (5, 8, 12, 18, 24)],
        ),
    )
    save("proof", bound_results())
    save("hidden", responses(bare))
    print("Mesh and filters", flush=True)
    save("weights", dict(refine=variations(socket, b), **sensitivity(d, b)))
    print("Reference linear programs", flush=True)
    u["tests"] = lp_tests(u, electrical_data["observations"])
    print("Endpoint changes", flush=True)
    u["fem"] = matched_fem()
    table("cycle", u["fem"])
    save("return", u)
    print("Field map", maps(b), flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("socket", type=Path)
    ap.add_argument("bare", type=Path)
    ap.add_argument("--spice", type=Path)
    a = ap.parse_args()
    build(a.socket, a.bare, a.spice)
