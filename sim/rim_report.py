"""Study an outer ring at first departure and a central balance electrode."""

from __future__ import annotations

from dataclasses import replace
from itertools import product
from multiprocessing import get_context

import numpy as np

from .feedback_report import csvfile
from .pulse_report import write
from .rim import corner
from .rim_bounds import balance, certificate, limit, port, record, swing
from .rim_study import (
    MATERIALS,
    PEAKS,
    candidate,
    local,
    near,
    screen,
    shot,
    signals,
    test_port,
)
from .ring_bend import coupled
from .ring_design import ADV, MASKS, REC, departure, design


def group(config):
    label, width, reach, ref = config
    t, k = MATERIALS[label]
    c = candidate(t, width, reach, ref, 1.5, k)
    if min(c.lower.inner, c.upper.inner) <= ref + 0.02001:
        return []
    rows = []
    for h in (2.24, 2.25, 2.26):
        d = shot(c, h, 7, rad=0.011)
        z = port(d, record(d))
        rows.append(z)
    return [
        dict(
            label=label,
            width=width,
            reach=reach,
            ref=ref,
            step_mv=mv,
            allowed=limit(rows, 0.1, mv=mv)[0],
            min_signal=min(r["signal"] for r in rows),
            max_pattern=max(r["pattern"] for r in rows),
            max_alpha=max(r["alpha"] for r in rows),
        )
        for mv in [0.0, 1.0, 3.0, 10.0, 30.0]
    ]


def compare(jobs):
    tests = list(
        product(
            MATERIALS,
            [0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.20, 0.24],
            [-0.03, 0.0, 0.03, 0.05, 0.07, 0.09, 0.11, 0.13, 0.15],
            [2.6, 2.85],
        )
    )
    results = []
    with get_context("spawn").Pool(jobs) as pool:
        for i, rec in enumerate(pool.imap(group, tests)):
            results.extend(rec)
            if i % 60 == 0:
                print(i, len(tests), flush=True)
    csvfile("rim-guard", results)
    return results


STEPS = np.array(
    [0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0, 200.0, 500.0, 1000.0]
)
PICK = {
    "thin": (2.7,),
    "fast": (2.50,),
    "soda": (2.25,),
    "af": (2.25,),
    "sheet": (2.25,),
}
TRIALS = (2.24, 2.245, 2.25, 2.255, 2.26)


def nominal(label, level=2.25):
    if label in MASKS:
        return design(*MASKS[label], level=level)
    t, k = MATERIALS[label]
    return candidate(t, 0.20, 0.15, 2.85, level, k)


def comparison(job):
    name, h = job
    c = nominal(name)
    # Check full sequence against a second grid and triangles of opposite diagonal.
    runs = []
    for lv, dep, rad, flip, dx in [
        (1.0, 0, 0.011, False, 0.01),
        (1.5, 7, 0.011, True, 0.01),
        (2.25, 10, 0.011, False, 0.005),
        (3.0, 12, 0.011, True, 0.0025),
    ]:
        d = shot(replace(c, level=lv), h, dep, flip, rad)
        r, w, speed = near(d)
        t = signals(d, STEPS, step=dx, n=18)
        lam = corner(d.angle, c.k)
        positive = (r >= 0.00004) & (r <= 0.0002) & (w > 0)
        power = (
            float(np.polyfit(np.log(r[positive]), np.log(w[positive]), 1)[0])
            if positive.sum() >= 3
            else None
        )
        L = np.array([local(d, r, w, v * speed) for v in STEPS])
        for j, D in enumerate(STEPS):
            record = dict(
                label=name,
                h=h,
                level=lv,
                depth=dep,
                flip=int(flip),
                step=dx,
                travel=D,
                free=6 * t["free"][j],
                external=6 * t["external"][j],
                best=6 * t["best"][j],
                ring=6 * t["ring"][j],
                approximate=6 * L[j],
                theta=d.angle,
                ideal=corner(REC, c.k),
                lambda_mesh=lam,
                fit=power,
                slope=speed,
                cells=d.elements,
                first_um=r[1] * 1000,
            )
            runs.append(record)
            if (
                record["best"] > record["external"] + 1.0e-8
                or record["external"] > record["free"] + 1.0e-8
            ):
                raise ArithmeticError("port magnification")
        if dep == 10:
            samples = np.geomspace(0.005, min(200.0, 0.999 * r[-1] * 1000), 81)
            track = dict(
                label=name,
                h=h,
                angle=d.angle,
                exp=lam,
                k=c.k,
                speed=speed,
                mask=c.lower.edges().ravel(),
                r0=d.mesh.old[0],
                r1=d.mesh.cur[0],
                u=samples,
                w=np.interp(samples * 0.001, r, w),
                power=power,
                leading=np.interp(0.0001, r, w) * (samples / 0.1) ** lam,
            )
    return runs, track


def sweep_ports(jobs):
    data = []
    tracks = []
    with get_context("spawn").Pool(jobs) as pool:
        for rows, track in pool.imap(
            comparison, [(n, h) for n, hs in PICK.items() for h in hs]
        ):
            tracks.append(track)
            data.extend(rows)
    csvfile("rim-power", data)
    write("rim-power", dict(travel=STEPS, tracks=tracks, rows=data))
    return data


def strain(label):
    c = nominal(label)
    samples = []
    for radius in [4.0, 5.5, 8.0]:
        for h, a in [(2.0, ADV), (2.25, REC)]:
            _, row = coupled(c, h, (a, a), radius=radius)
            samples.append(dict(label=label, **row))
    return samples


def true_cells(label):
    c = nominal(label, 1.75)
    yield "base", 0.0, c
    for signed in (-1.0, 1.0):
        for value in (0.01, 0.02):
            yield "mass", value * signed, replace(c, mass=0.50 * (1 + signed * value))
        for value in (0.5, 2.0):
            x = signed * value
            yield "rec", x, replace(c, angle=REC + x, top_angle=REC + x)
            yield "adv", x, replace(c, start_angles=(ADV + x, ADV + x))
            yield "bottom", x, replace(c, angle=REC + x)
        for x in (0.01, 0.02, 0.05):

            def adjust(m):
                return replace(
                    m, inner=m.inner + signed * x, outer=m.outer + signed * x
                )

            yield (
                "shift",
                x * signed,
                replace(c, lower=adjust(c.lower), upper=adjust(c.upper)),
            )
        for frac in (0.01, 0.05):
            yield "k", frac * signed, replace(c, k=c.k * (1 + frac * signed))
            yield (
                "t",
                frac * signed,
                replace(c, thickness=c.thickness * (1 + frac * signed)),
            )


def stress(job):
    label, kind, x, c = job
    dep = departure(c)
    data = []
    for h in TRIALS:
        base = dict(label=label, kind=kind, amount=x, h=h, dep0=dep[0], dep1=dep[1])
        if h <= dep.max() + 0.00001:
            data.append(dict(**base, ready=False))
            continue
        d = shot(c, h, 9, rad=0.011)
        z = port(d, record(d))
        data.append(
            dict(
                **base,
                ready=True,
                **z,
                r0=d.mesh.cur[0],
                r1=d.mesh.cur[1],
                fit=test_port(d)["allowed"],
            )
        )
    return data


def stress_report(jobs):
    tests = [(n, *row) for n in MATERIALS for row in true_cells(n)]
    data = []
    with get_context("spawn").Pool(jobs) as pool:
        for i, rows in enumerate(pool.imap(stress, tests)):
            if i % 15 == 0:
                print("stress", i, flush=True)
            data.extend(rows)
    panels = [x for n in MATERIALS for x in strain(n)]
    csvfile("rim-stress", data)
    csvfile("rim-support", panels)
    write("rim-stress", dict(samples=data, panels=panels))
    return data


def adverse():
    from .rim import refined
    from .rim_bounds import collision, loading

    table = []
    details = []
    models = []
    flux = []
    measured = []
    control = []
    for level, depth, flip in [(1.5, 7, True), (2.25, 9, False), (3.0, 11, True)]:
        c = nominal("sheet", level)

        def solve(h, both=False, anchor=2.96):
            return refined(
                replace(c, height=h), depth, 0.011, flip, both=both, anchor=anchor
            )

        initial = solve(2.0)
        ds = [solve(h) for h in TRIALS]
        rs = [record(d) for d in ds]
        hs = [balance(initial, d, z) for d, z in zip(ds, rs)]
        pts = [port(d, r) for d, r in zip(ds, rs)]
        meta = dict(level=level, depth=depth, flip=int(flip))
        for i, (d, z) in enumerate(zip(ds, rs)):
            measured.append(dict(**meta, h=TRIALS[i], **pts[i]))
        for upper in [6.0, 0.0]:
            col = collision([ds[0], ds[-1]], [rs[0], rs[-1]], other=upper)
            models.append(dict(**meta, **col))
        # More than one geometry: lower guarantee for one fixed set of weights,
        # upper bound over such fixed rules. A collision is separately tested.
        for kind, tests, channels in [
            ("passive", rs, [(1,), (0, 1), tuple(range(6))]),
            ("hold", hs, [(1,), (0, 1), (0, 1, 2, 4, 5)]),
        ]:
            for ports in channels:
                for size in (0, 1, 2):
                    a, b = 2 - size, 3 + size
                    for mv in [0.0, 1.0, 3.0, 10.0]:
                        z = certificate(tests[a:b], ports, mv=mv)
                        base = dict(
                            **meta, kind=kind, ports=len(ports), radius=size * 5, mv=mv
                        )
                        details.append(dict(**base, **z))
                        table.append(
                            dict(
                                **base,
                                allowed=z["allowed"],
                                ceiling=z["ceiling"],
                                cut=z["cut"],
                                **{
                                    "weight%d" % k: value
                                    for k, value in enumerate(z["weights"])
                                },
                            )
                        )
        # The voltage reference must use the very same two-corner discretization.
        reference, measured_pose = solve(2.0, True), solve(2.25, True)
        comparisons = [
            (2.96, reference, measured_pose),
            (None, solve(2.0, True, None), solve(2.25, True, None)),
        ]
        for anchor, i, j in reversed(comparisons):
            v = 30 * i.coupling[0] / i.F[0, 3]
            drift = j.F[0, 3] * v - 30 * j.coupling[0]
            control.append(
                dict(
                    **meta,
                    lock=anchor or 0.0,
                    V=v,
                    residual=drift,
                    delta_fF=1000 * (j.coupling[3] * j.c - i.coupling[3] * i.c),
                )
            )
            if anchor is not None:
                for u in (0, 1):
                    a, b = i.mesh.r[u], j.mesh.r[u]
                    if (
                        not np.array_equal(a[a <= anchor], b[b <= anchor])
                        or abs(drift) > 1.0e-8
                    ):
                        raise ArithmeticError("unstable covered disk")
        for h, d in [(2.0, reference), (2.25, measured_pose)]:
            for pre in [0.0, 30.0]:
                # With qref = −p*P + F[ref,u]*V, V = p*P/F[ref,u].
                target = pre * reference.coupling[0] / reference.F[0, 3]
                for mode, u in [
                    ("zero", 0.0),
                    ("hold", target),
                    ("plus", 1.0),
                    ("minus", -1.0),
                ]:
                    flux.append(
                        dict(
                            **meta,
                            h=h,
                            mode=mode,
                            required=swing(reference, 30.0, 1.0),
                            **loading(d, pre, u),
                        )
                    )
        print("adverse", level, depth, flush=True)
    csvfile("rim-certificates", table)
    csvfile("rim-effects", flux)
    csvfile("rim-ports", measured)
    csvfile("rim-reference", control)
    write("rim-collision", dict(cases=models, probe=measured, tests=details, flux=flux))


def merge(tested, guards):
    from itertools import groupby
    from operator import itemgetter

    cards = []
    for (s, w, reach, r), g in groupby(
        tested, itemgetter("label", "width", "reach", "ref")
    ):
        rows = list(g)
        if not np.allclose([q["h"] for q in rows], PEAKS):
            raise ValueError("pose sweep")
        cards.append(
            dict(
                label=s,
                width=w,
                reach=reach,
                ref=r,
                signal=[q["signal"] for q in rows],
                allowed=[q["allowed"] for q in rows],
                alpha=[q["alpha"] for q in rows],
                base=[q["base"] for q in rows],
                extra=[q["extra"] for q in rows],
            )
        )
    designs = []
    for (s, w, reach, r), g in groupby(
        guards, itemgetter("label", "width", "reach", "ref")
    ):
        rows = list(g)
        designs.append(
            dict(
                label=s,
                width=w,
                reach=reach,
                ref=r,
                signal=rows[0]["min_signal"],
                pattern=rows[0]["max_pattern"],
                alpha=rows[0]["max_alpha"],
                allowed=[q["allowed"] for q in rows],
            )
        )
    write(
        "rim-options",
        dict(sweep=cards, heights=PEAKS, guard=designs, mv=[0.0, 1.0, 3.0, 10.0, 30.0]),
    )


def report(work, jobs=2):
    from pathlib import Path

    from . import rim_energy, rim_hidden, rim_maps

    if jobs < 1:
        raise ValueError("jobs")
    a, b = Path(work) / "rim", Path(work) / "rim-fine"
    sweep_ports(jobs)
    merge(screen(jobs), compare(jobs))
    stress_report(jobs)
    adverse()
    rim_energy.report(min(2, jobs))
    rim_energy.margin(min(2, jobs))
    rim_maps.report()
    rim_hidden.study(a, min(jobs, 3))
    rim_hidden.study(b, 1, ("thin",), rim_hidden.GAPS, 3.0, 11, 512, 5.0, 0.0025, True)
    rim_hidden.report(a, jobs)
    rim_hidden.audit(a, b)


if __name__ == "__main__":
    from argparse import ArgumentParser

    p = ArgumentParser(description=__doc__)
    p.add_argument("work")
    p.add_argument("--jobs", type=int, default=2)
    report(**vars(p.parse_args()))
