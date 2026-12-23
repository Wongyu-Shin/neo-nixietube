"""Generate the public tables, with explicit channel and unit conventions."""

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from .core_runs import (
    read,
    carrier,
    SPAN,
    LEADS,
    PROBES,
    KINDS,
    STAGES,
    OPENINGS,
    windows,
    resolution,
    corner,
    combined,
    refined,
)
from .core_sign import variants, trial_bounds
from .core_inverse import traces, cases, recover
from .core_work import report
from .rail_cases import LAB, APP as RAIL

APP = RAIL.with_name("core")
CHANNEL = dict(wire="C", left="L", right="R")


def save(name, data):
    APP.mkdir(exist_ok=True, parents=True)
    (APP / f"{name}.json").write_text(
        json.dumps(data, allow_nan=False, separators=(",", ":")) + "\n"
    )


def table(name, data):
    LAB.mkdir(exist_ok=True, parents=True)
    with (LAB / f"metal-core-{name}.csv").open("w", newline="") as out:
        writer = csv.DictWriter(out, fieldnames=list(data[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(data)


def reduce_case(r):
    return dict(
        x=r["sample"]["x"],
        width=r["width"],
        area=r["area"],
        cap=r["cap"],
        volt=r["volt"],
        energy=r["energy"],
        body=r["body"],
        surface=r["surface"],
        signal=r["signal"],
        cin=r.get("input"),
    )


def flat(r):
    out = dict(r["sample"])
    out.update(
        error_bore=r["volume"][0],
        error_glass=r["volume"][1],
        error_chamber=r["volume"][2],
        minimum_C=r.get("arrival", [None, None])[0],
        maximum_C=r.get("arrival", [None, None])[1],
        nodes=r["nodes"],
        tetrahedra=r["elements"],
        Cdrop_pF=r["cap"],
        sweptWidth_mm=r["width"],
        area_mm2=r["area"],
        drop_V=r["volt"],
        U_pJ=r["energy"],
        Cin_pF=r.get("input"),
    )
    for i, key in enumerate(LEADS):
        out.update(
            {
                "body_" + CHANNEL[key]: r["body"][i],
                "wall_" + CHANNEL[key] + "_pC": r["surface"][i],
                "paired_" + CHANNEL[key] + "_pC": r["signal"][i],
            }
        )
    out.update(
        balance_pC=r["chargeBalance"],
        balance_pJ=r["energyBalance"],
        residual=r["residual"],
        reciprocity=r.get("reciprocity"),
        excursion=r.get("overshoot"),
    )
    return out


def sweep(work):
    marks = []
    details = []
    for w in OPENINGS:
        runs = [read(work, p, u) for p, u in windows() if p.opening == w]
        base = runs[1]
        left, right = (
            max(abs(r["body"][0]) for r in runs if r["sample"]["x"] * s > 0)
            for s in (-1, 1)
        )
        # Positions -32..+32 are only used to test body coupling.
        marks.append(
            dict(
                length=w,
                c0=left,
                c1=right,
                paired=base["signal"][0],
                wall=base["surface"][0],
                fraction=base["surface"][0] / base["area"],
            )
        )
        details.extend(flat(r) for r in runs)
    save("widths", marks)
    table("widths", details)


def modes(work, kind):
    return {m: [read(work, carrier(kind, m, x), True) for x in SPAN] for m in PROBES}


def samples(work, kind, source):
    return [read(work, p, q) for p, q in source() if p.kind == kind]


def kernels(rows):
    return [
        dict(
            body=r["body"],
            signals=[
                [round(v * r["width"], 11) for v in r["bands"][key]]
                for key in ("wire", "right")
            ],
        )
        for r in (rows[0], rows[37], rows[60])
    ]


def rod_kernels(rows):
    return [
        dict(
            body=r["body"][0],
            signals=[round(v * r["width"], 11) for v in r["bands"]["wire"]],
        )
        for r in (rows[0], rows[37], rows[60])
    ]


def bands(rows):
    for r in rows[1:]:
        for i in range(len(r["bands"]["wire"])):
            yield dict(
                kind=r["sample"]["kind"],
                h_mm=r["sample"]["h"],
                X_mm=r["sample"]["x"],
                left_mm=i - 30,
                right_mm=i - 29,
                **{CHANNEL[key]: r["bands"][key][i] for key in LEADS},
            )


def bridges(rows, delta=1e-4):
    t = np.arange(-30, 30)
    pos = ((t >= -9) & (t < 1)).astype(float)
    neg = ((t >= 1) & (t < 11)).astype(float)
    for name, profile in [
        ("neutral", np.zeros(60)),
        ("pair", pos - neg),
        ("reverse", neg - pos),
        ("positive", pos + neg),
        ("negative", -pos - neg),
        ("uniform", np.ones(60)),
    ]:
        for life in (None, 600, 120, 60, 30, 10, 5, 2):
            y, q = traces(rows, profile, lifetime=life)
            mid, late = y[36, [0, 2]], y[-1, 0]
            a, b = trial_bounds(
                0.13, 0.4, mid, 0.0002, 0.000002, 300.0, delta, 40.0, 0.1
            )
            u = 0.1 + 0.0002 * (40 + 400)
            yield dict(
                kind=rows[0]["sample"]["kind"],
                h_mm=rows[0]["sample"]["h"],
                profile=name,
                life_mm=life or "infinite",
                q7_pC=q[37],
                q30_pC=q[60],
                C7_pC=mid[0],
                R7_pC=mid[1],
                C30_pC=late,
                low7_pC=a,
                high7_pC=b,
                low30_pC=late - u,
                high30_pC=late + u,
                mixed=bool(a > 0 and late + u < 0 or b < 0 and late - u > 0),
            )


def resolution_audit(rows, other, rs):
    results = []
    for r in rs:
        p = r["sample"]
        results.append(
            dict(
                x=p["x"],
                h=p["h"],
                depth=p["depth"],
                ratio=p["ratio"],
                elements=r["elements"],
                nodes=r["nodes"],
                cap=r["cap"],
                energy=r["energy"],
                y=r["signal"][0],
                cin=r["input"],
                b=r["body"][0],
            )
        )

    def diff(key):
        return np.abs(
            np.array([r[key] for r in rows]) - np.array([a[key] for a in other])
        )

    return dict(
        grid=results,
        maxDifference=dict(
            cap=float(max(diff("cap"))),
            energy=float(max(diff("energy"))),
            b=diff("body").max(axis=0).tolist(),
            signal=diff("signal").max(axis=0).tolist(),
            input=float(max(diff("input"))),
        ),
    )


def mount(work, k):
    aux = []
    for group, p in variants(k):
        r = read(work, p, "probe")
        v = r["probe"]
        if not (
            abs(v["zero"]) < 1e-10 and v["low"] >= -1.0e-4 and 0.13 <= v["beta"] <= 0.4
        ):
            raise ArithmeticError("inspect projection limits")
        aux.append({"group": group, **flat(r), **v})
    data = samples(work, k, corner) + samples(work, k, combined)
    guard = [
        max(abs(r["body"][i]) for r in data if r["sample"]["x"] * s > 0)
        for i, s in ((0, -1), (2, -1), (0, 1))
    ]
    if not np.all(np.asarray(guard) < [0.0002, 0.000002, 0.0002]):
        raise ArithmeticError("inspect endpoint limits")
    values = [
        dict(
            group=g,
            n=len(seq),
            low=min(r["beta"] for r in seq),
            high=max(r["beta"] for r in seq),
            minimum=min(r["low"] for r in seq),
            peak=max(r["high"] for r in seq),
        )
        for g in dict.fromkeys(r["group"] for r in aux)
        for seq in [[r for r in aux if r["group"] == g]]
    ]
    limits = [r["arrival"] for r in data if "arrival" in r]
    return dict(
        groups=values,
        guard=guard,
        minimum=min(p[0] for p in limits),
        peak=max(p[1] for p in limits),
    ), aux


def write(work):
    angles = {
        s["material"]: s["tilt"]
        for s in json.loads((RAIL / "stroke.json").read_text())["states"]
        if s["state"] == "round"
    }
    paths = {}
    tests = {}
    signatures = {}
    limits = {}
    pulses = {}
    projection = []
    spreads = []
    responses = []
    strips = []
    diagnostics = []
    for k in KINDS:
        groups = modes(work, k)
        rows = groups["window"]
        other = samples(work, k, refined)
        rs = samples(work, k, resolution)
        paths[k] = {m: [reduce_case(r) for r in group] for m, group in groups.items()}
        limits[k] = dict(
            nominal=report(k, rows, angles[k]),
            refined=report(k, other, angles[k]),
            empty=report(k, groups["empty"], angles[k]),
        )
        inv = {
            m: [
                recover(groups[m], other if m == "window" else None, edges)
                for edges in cases()
            ]
            for m in ("window", "split")
        }
        check, extra = mount(work, k)
        tests[k] = dict(**resolution_audit(rows, other, rs), inverse=inv, **check)
        signatures[k] = dict(
            nominal=kernels(rows),
            refined=kernels(other),
            whole=rod_kernels(groups["whole"]),
        )
        paths_pc = {}
        t = np.arange(-30, 30)
        pair = ((t >= -9) & (t < 1)).astype(float) - ((t >= 1) & (t < 11)).astype(float)
        for name, d in (("pair", pair), ("uniform", np.ones(60))):
            leads, _ = traces(rows, d)
            paths_pc[name] = np.vstack([np.zeros((1, 3)), leads]).tolist()
        pulses[k] = paths_pc
        projection.extend(extra)
        for source in (rows, other):
            spreads.extend(bridges(source))
            strips.extend(bands(source))
        for m, group in groups.items():
            responses.extend(flat(r) for r in group)
        responses.extend(flat(r) for r in other)
        diagnostics.extend(flat(r) for r in rs)
    all_cases = list(dict.fromkeys(job for stage in STAGES.values() for job in stage()))
    dataset = [read(work, *case) for case in all_cases]
    tests["checks"] = dict(
        count=len(dataset),
        maxElements=max(r["elements"] for r in dataset),
        geometry=np.max(np.abs([r["volume"] for r in dataset]), axis=0).tolist(),
        maxNodes=max(r["nodes"] for r in dataset),
        **{
            key: max(r.get(key, 0) for r in dataset)
            for key in (
                "residual",
                "chargeBalance",
                "energyBalance",
                "overshoot",
                "reciprocity",
            )
        },
    )
    save("pulses", pulses)
    save("travel", paths)
    save("signatures", signatures)
    save("energy", limits)
    save("audit", tests)
    table("poses", responses)
    table("grids", diagnostics)
    table("bounds", [flat(read(work, p, u)) for p, u in (*corner(), *combined())])
    table("bands", strips)
    table("limits", projection)
    table("examples", spreads)
    table(
        "intervals",
        [
            dict(kind=k, setup=v, **s)
            for k, m in limits.items()
            for v, t in m.items()
            for s in t["intervals"]
        ],
    )
    sweep(work)
    print(tests["checks"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("work", type=Path)
    write(parser.parse_args().work)
