"""End-to-end, signed three-electrode calibration for the Movie 2 trajectory."""

import argparse
from pathlib import Path
import numpy as np

from .peel_amp import experiment, spice, trace
from .peel_digest import LAB, save, table, movies
from .peel_frames import side_series
from .peel_read import optimize, front, history, TAU, readout
from .peel_hold import program, stops, EDGES, CANONICAL, signature, sweep_traces
from .peel_joint import run as joint
from .peel_inverse import GRID, zoning, bounds, demo, measurements, encode
from .peel_variants import compare, verify, variants, timing
from .peel_eccentric import eccentric, centers, Substrate


def summarise(p, h, density, delta=0.005, reverse=False, zones=1):
    y = demo(p, density, r=h.radius, reverse=reverse)
    ok = bounds(p, h.radius, y, GRID, delta, zones)
    test = sweep_traces(p, y, GRID, delta) if zones == 1 else None
    return dict(
        density=density,
        zones=zones,
        reverse=reverse,
        inner=density,
        outer=-density if reverse else density,
        accepted=len(ok),
        screen=int(np.sum(test[:, 4])) if test is not None else None,
        first=ok[0]["tau"] if ok else None,
        last=ok[-1]["tau"] if ok else None,
        low=min((v["low"] for v in ok), default=None),
        high=max((v["high"] for v in ok), default=None),
        valid=ok,
    )


def spatial(rows, h, frames, p):
    cases = []
    comparison = None
    for drift, skew, mode, offset, pitch in [
        (False, False, 1, 0.0, 0.025),
        (True, False, 2, 0.0, 0.025),
        (True, True, 2, -0.1, 0.025),
        (True, True, 3, -0.05, 0.025),
        (True, True, 2, 0.0, 0.025),
        (True, True, 3, 0.0, 0.025),
        (True, True, 3, 0.0, 0.0125),
        (True, True, 2, 0.10, 0.025),
        (True, True, 4, 0.10, 0.025),
        (True, True, 5, 0.10, 0.025),
        (True, True, 4, 0.10, 0.05 / 3),
    ]:
        run, d, err = eccentric(
            rows,
            h,
            frames,
            delta=offset,
            order=mode,
            drift=drift,
            skew=skew,
            b=Substrate(h=pitch),
        )
        cases.append(
            dict(
                drift=drift,
                skew=skew,
                modes=mode,
                offset=offset,
                pitch=pitch,
                jacobian=d,
                correction=err,
                **compare(p, run),
            )
        )
        if offset == 0.10 and mode == 4 and pitch < 0.02:
            comparison = run
    return cases, comparison


def analog(sample, rows, frames, h, exe):
    # Simulate every decoded movie frame and a 60 s hold at the same cadence.
    # Prevent peak memory scaling with number of images by compressing each
    # boundary response to charge contributions from prior annuli.
    from .peel_field import solve

    class Lazy:
        def __getitem__(self, i):
            if i not in self.cache:
                self.cache = {i: solve(rows[i]["p"])}
            return self.cache[i]

        def __init__(self):
            self.cache = frames.copy()

    full = program(
        Lazy(), h, 276, np.arange(1, 91) * 2 / 3, sample=tuple(range(80, 289))
    )
    probe = experiment(sample, full)
    table("amplifier", probe)
    table("source", measurements(full, trace(full)))
    net, summary = spice(sample, exe)
    (LAB / "metal-peel-check.cir").write_text(net)
    if summary is not None:
        table("spice", [summary])
    return probe


def fields(rows, exe=None):
    LAB.mkdir(parents=True, exist_ok=True)
    h = history(rows)
    frames = front(rows)
    scores, ranked = optimize(frames, h)
    winner = max(ranked, key=lambda v: v["fraction"])
    if tuple(winner["edges"]) != EDGES:
        raise ArithmeticError("Check changing ring recommendation")
    table(
        "patterns",
        [
            dict(
                pads=d["n"],
                edges_mm=" ".join(map(str, d["edges"])),
                fraction=d["fraction"],
                **{f"signal_{t:g}": s for t, s in zip(TAU, d["strength"])},
                **{f"error_{t:g}": s for t, s in zip(TAU, d["error"])},
            )
            for d in scores
        ],
    )
    joint(frames, h, scores)
    holds = stops(frames, h)
    table(
        "stops",
        [
            dict(
                stop=d["stop"],
                score=d["score"],
                tau=t,
                **{
                    k: d[k][j]
                    for k in ("signal", "slope", "cosine", "effective", "clock")
                },
            )
            for d in holds
            for j, t in enumerate(CANONICAL)
        ],
    )
    stop = max(holds, key=lambda v: v["score"])["stop"]
    if stop != 276:
        raise ArithmeticError("Check changing hold recommendation")
    p = program(frames, h, stop)
    moving = program(frames, h)
    compact = program(frames, h, 276, edges=(0.5, 1.0, 1.6))
    split = program(frames, h, 280, edges=(0.6, 1.2, 1.9))
    print("Sensor families and holds", len(scores), len(holds), flush=True)
    trials = verify(rows, frames, stop)
    table("stress", trials)
    print("Substrate controls", len(trials), flush=True)
    three, offset = spatial(rows, h, frames, p)
    table("3d", three)
    print("3D controls", len(three), flush=True)
    physical = {}
    for mode in ("slide", "void25"):
        g, b, slot = variants(rows, mode)
        physical[mode] = program(front(g, b), h, stop, slot=slot)
    thick = physical["slide"]
    _, center, radii, _ = centers(rows, h)
    save(
        "samples",
        dict(
            hold=encode(p, h.radius),
            moving=encode(moving, h.radius),
            compact=encode(compact, h.radius),
            split=encode(split, h.radius),
            thick=encode(thick, h.radius),
            offset=encode(offset, radii),
            void=encode(physical["void25"], h.radius),
        ),
        12,
    )
    examples = {}
    for label, q in (
        ("moving", moving),
        ("hold", p),
        ("split", split),
        ("compact", compact),
    ):
        examples[label] = [summarise(q, h, d) for d in (1.0, 0.2, 0.05, 0.0)] + [
            summarise(q, h, 1.0, reverse=inv, zones=n)
            for inv, n in ((True, 1), (True, 2), (False, 2))
        ]
    for name, q in (
        ("example", p),
        ("split", split),
        ("compact", compact),
        ("moving", moving),
        ("offset", offset),
        ("slide", thick),
        ("void", physical["void25"]),
    ):
        table(name, measurements(q, demo(q)))
    table("opposite", measurements(p, demo(p, density=1.0, r=h.radius, reverse=True)))
    y = signature(thick, 20.0)[0]
    table("thick-clean", measurements(thick, y))
    thickness = [
        dict(correct=j == 1, delta=d, rows=bounds(q, h.radius, y, [20.0], d))
        for d in (0.002, 0.005, 0.010)
        for j, q in enumerate((p, thick))
    ]
    schedule = []
    for q, label in ((p, "hold"), (moving, "moving")):
        x = signature(q, TAU)
        s, w, e = readout(x, q.c, q.time)
        a, b = timing(q, TAU)
        for j, t in enumerate(TAU):
            schedule.append(
                dict(
                    label=label, tau=t, strength=s[j], error=e[j], early=a[j], late=b[j]
                )
            )
    table(
        "weights",
        [
            dict(
                i=int(p.frame[k]),
                s=p.time[k],
                channel=j,
                c_pF=p.c[k, j],
                per_unit=val,
                weight=weight,
            )
            for k, (q, v) in enumerate(
                zip(
                    signature(p, 20.0)[0],
                    readout(signature(p, 20.0)[0], p.c, p.time)[1],
                )
            )
            for j, (val, weight) in enumerate(zip(q, v))
        ],
    )
    table("timing", schedule)
    zone = zoning(p, h)
    table(
        "zones",
        [
            dict(
                n=z["n"],
                rms=z["rms"],
                worst=z["worst"],
                sv_min=z["sv"][-1],
                shape=name,
                mean=z["mean"][i],
                by_ring=" ".join(f"{v:.10f}" for v in z["estimate"][i]),
            )
            for z in zone
            for i, name in enumerate(
                ("uniform", "inner", "outer", "opposite", "radial")
            )
        ],
    )
    adc = analog(p, rows, frames, h, exe)
    save(
        "electrical",
        dict(
            geometry=trials,
            asym=three,
            center=limits_center(center),
            schedule=schedule,
            examples=examples,
            thickness=thickness,
            zones=zone,
            designs=ranked,
            holds=holds,
            analog=adc,
            clock=CANONICAL,
            tau=TAU,
            grid=GRID,
            counts=[sum(r["n"] == i for r in scores) for i in range(2, 6)],
        ),
        10,
    )
    print("Done", flush=True)


def limits_center(c):
    return [np.min(c), np.max(c)]


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("directory", type=Path)
    ap.add_argument("--spice", type=Path)
    ap.add_argument("--fields-only", action="store_true")
    o = ap.parse_args()
    rows = side_series(o.directory, 2)["rows"] if o.fields_only else movies(o.directory)
    fields(rows, o.spice)
