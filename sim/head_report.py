"""Publication tables for the guarded dry detector and rear compensation."""

from itertools import product
import json
import numpy as np

from .head_plate import MG, Device, buckling, plate, sample, equilibrium, exact_zero
from .head_motion import model, sweep, settle, electric
from .head_ports import Ports, resistance, slot, VENTED
from .head_cell import REAR, EXP, chamber, temp_boundary
from .head_read import properties, dry_force, static, plan, SAMPLES
from .head_wall import result
from .head_disk import verify
from .force_report import sheet, store
from .force_map import APP


def output(name, records):
    sheet("head-" + name, records)


def mechanical():
    rows = []
    for t, s in product(
        (8, 9, 10, 11, 12, 15, 20), (0, 0.1, 0.25, 0.5, 1, 2, 3, 5, 10, 20)
    ):
        d = VENTED.resized(stress=s * 1.0e6, t=t * 1.0e-6)
        props = properties(d)
        rows.append(dict(t=t, stress=s, **props))
    output("plate", rows)
    stress = []
    for d, name in [(VENTED, "head"), (REAR, "rear")]:
        for count in [8, 16, 24, 32, 48, 72]:
            z = d.resized(stress=0)
            k0 = equilibrium(z, count)[0]
            buck = buckling(d, count)
            stress.append(
                dict(
                    device=name,
                    n=count,
                    analytic=exact_zero(z),
                    k0=float(k0),
                    change=k0 / exact_zero(z) - 1,
                    edge0=buck[0] * 1e-6,
                    edge1=buck[1] * 1e-6,
                    **plate(d, count),
                )
            )
    output("mesh", stress)
    g = []
    for d, name in [(VENTED, "head"), (REAR, "rear")]:
        r = np.linspace(0, d.b, 201)
        values = [sample(d, equilibrium(d, 48, j)[2], r)[0] for j in (False, True)]
        for a, b, c in zip(r * 1e3, *values):
            g.append(dict(device=name, r=a, weight=b, tilt=c))
    output("shape", g)
    readout = []
    for label, d in [("initial", Device()), ("new", VENTED)]:
        for gap in [-5, 0, 5]:
            test = d.resized(gap=d.gap + gap * 1e-6)
            for tilt in [-4, 0, 4]:
                for mg in [0.0, 0.05, 1.0, 1.37447, 5.0, 15.0]:
                    for u in [0.0, 3.3, 5.0]:
                        zero = static(0, test)[2]
                        x, angle, c = static(mg, test, u, lever=tilt)
                        readout.append(
                            dict(
                                label=label,
                                delta=gap,
                                lever=tilt,
                                force=mg,
                                u=u,
                                x=x,
                                angle=angle * 1e6,
                                cap=c,
                                offset=zero - c,
                                apparent=(zero - c) / properties(test)["slope"],
                            )
                        )
    output("read", readout)
    info, area = dry_force()
    store(
        "head-plate",
        dict(
            plates=rows,
            mesh=stress,
            shape=g,
            fresh=properties(),
            initial=properties(Device()),
            dry=info,
            area=area * 1.0e6,
            samples=SAMPLES,
            read=[x for x in readout if x["label"] == "new" and x["delta"] == 0],
        ),
    )


def outlet():
    rows = []
    for count in (0, 6, 12, 24):
        for size in [0.55] if count == 0 else [0.4, 0.55, 0.7]:
            for n in (
                [72, 96, 144, 256, 360, 480]
                if (count, size) == (12, 0.55) or count == 0
                else [192]
            ):
                # One full symmetric wedge is enough for the no-hole check.
                port = Ports(count=count, half=size * 0.0005)
                if not count and n > 144:
                    continue
                b = resistance(port, n)
                for gap in [40, 50, 60, 70]:
                    rows.append(
                        dict(
                            ports=count,
                            diameter=size,
                            n=n,
                            gap=gap,
                            relative=b.factor(gap * 1e-6),
                            solid=b.blocked,
                            ideal=b.short,
                            drained=b.escaped(gap * 1e-6),
                            area=b.area,
                            cells=b.cells,
                            end=b.factor(gap * 1.0e-6, 2.0),
                        )
                    )
    output("ports", rows)
    return dict(slot=slot(), rows=rows)


def run(
    d=VENTED,
    vent=True,
    power=-200,
    modes=3,
    n=36,
    points=320,
    near=65,
    far=300,
    duration=0.25,
    mode=None,
    tau=np.inf,
    tol=2e-7,
):
    device = model(d, modes, n, points)
    damping = resistance(nr=360).factor if vent else 1.0
    x = sweep(
        device,
        duration,
        power,
        step=0.001,
        end=1.15,
        far=far * 1.0e-6,
        near=near * 1.0e-6,
        rear=damping,
        mode=mode,
        tau=tau,
        tol=tol,
    )
    return x, dict(
        k=device.elastic[0, 0],
        cubic=device.nonlinear[0, 0],
        peak=x["peak"].max(),
        stop=x["mg"][round(1000 * duration)],
        settle=settle(x),
        min_gap=x["min_gap"].min(),
        rear=x["rear"].min(),
        speed=-x["speed"].min(),
        at432=x["mg"][432],
        at555=x["mg"][555],
        at800=x["mg"][800],
    )


def series():
    samples = []
    metrics = []
    for key, d, port, n, f, T, path, mode, tau in [
        ("start", Device(), False, 50, 150, 0.35, 0, None, None),
        ("shaped", Device(), False, 50, 150, 0.35, 4, None, None),
        ("far", Device(), False, 50, 350, 0.35, 2, None, None),
        ("close", Device(), False, 75, 350, 0.35, 2, None, None),
        ("old", Device(), False, 65, 300, 0.25, -200, None, None),
        ("noport", VENTED, False, 65, 300, 0.25, -200, None, None),
        ("constant", VENTED, True, 65, 300, 0.25, 0, None, None),
        ("inverse", VENTED, True, 65, 300, 0.25, 2, None, None),
        ("selected", VENTED, True, 65, 300, 0.25, -200, None, None),
        ("retained", VENTED, True, 65, 300, 0.25, -200, "wide", None),
        ("leak", VENTED, True, 65, 300, 0.25, -200, "wide", 6.5),
        ("quick", VENTED, True, 65, 300, 0.25, -200, "wide", 1.0),
    ]:
        x, row = run(
            d, port, power=path, near=n, far=f, duration=T, mode=mode, tau=tau or np.inf
        )
        metrics.append(
            dict(key=key, near=n, far=f, tau=tau, motion=path, ms=int(T * 1e3), **row)
        )
        for i in range(0, len(x["time"]), 2):
            samples.append(
                dict(
                    key=key,
                    ms=i,
                    **{tag: v[i] for tag, v in x.items() if tag != "time"},
                )
            )
    output("travel", samples)
    output("schedule", metrics)
    controls = []
    for m, n, k in [
        (1, 36, 320),
        (2, 36, 320),
        (3, 36, 320),
        (5, 36, 320),
        (7, 36, 320),
        (9, 48, 640),
        (7, 64, 960),
    ]:
        _, row = run(modes=m, n=n, points=k, tol=1e-7)
        controls.append(dict(modes=m, n=n, radial=k, **row))
    output("modes", controls)
    corners = []
    for t, s, b in product([9, 10, 11], [0, 0.5, 1.0, 2.0, 5.0], [45, 50, 55]):
        d = VENTED.resized(t=t * 1e-6, gap=b * 1e-6, stress=s * 1e6)
        _, row = run(d, tol=5.0e-6)
        corners.append(dict(t=t, s=s, gap=b, slope=properties(d)["slope"], **row))
    output("corners", corners)
    store(
        "head-time",
        dict(
            rows=metrics,
            points=[r for r in samples if r["ms"] % 10 == 0 and r["ms"] <= 900],
            modes=controls,
            ports=outlet(),
            corners=corners,
        ),
    )


def thermal():
    rows = []
    for R, stress, t, bar in product(
        [8, 9, 10, 11, 12],
        [None, 0, 0.5, 2, 5],
        np.arange(-2, 2.01, 0.25),
        [-200, 0, 200],
    ):
        piston = None if stress is None else REAR.resized(stress=stress * 1e6)
        rows.append(chamber(R, float(t), bar, piston))
    output("cell", rows)
    check = []
    for n, m in [(24, 1), (24, 3), (40, 5), (40, 7), (48, 11), (60, 15)]:
        for t in [1.0, 2.0]:
            check.append(dict(n=n, m=m, **chamber(10, t, modes=m, n=n)))
    output("rear", check)
    sensitivity = []
    for gradient in [-1.0, -0.5, -0.2, -0.1, 0, 0.05, 0.1, 0.11, 0.2, 0.25, 0.3]:
        stress = REAR.stress - REAR.young * EXP * gradient / (1 - REAR.nu)
        win = (
            None
            if stress < 0
            else chamber(10, 1, 0, REAR.resized(stress=stress))["glass"]
        )
        item = dict(delta=gradient, stress=stress * 1.0e-6, glass=win)
        sensitivity.append(item)
    output("thermal", sensitivity)
    clamps = [
        dict(bonded=int(bond), **chamber(10, t, piston=p, bonded=bond))
        for p, t, bond in product([REAR, None], [-2, -1, 0, 1, 2], [False, True])
    ]
    output("clamp", clamps)
    limits = [
        dict(r=r, stress=s, lower=v[0], upper=v[1])
        for r, s in product([8, 9, 10, 11, 12], [None, 0, 0.5, 2, 5])
        for v in [
            temp_boundary(r, 0, None if s is None else REAR.resized(stress=s * 1e6))
        ]
    ]
    output("limits", limits)
    store(
        "head-cell",
        dict(rows=rows, stress=sensitivity, checks=check, clamps=clamps, limits=limits),
    )


def fields():
    edges = [
        result(R, 65, 300, sides=count, steps=g)
        for R, count, g in product(
            [7, 8, 9, 10, 11, 12], [8, 10, 12], [512, 2048, 8192]
        )
    ]
    output("wall", edges)
    checks = []
    for R in [8, 10, 12]:
        for n in [64, 112, 176] if R == 10 else [80]:
            print("Opening", R, n, flush=True)
            checks.extend(verify(R=R, n=n))
    checks.extend(verify(R=10, B=10, n=90))
    checks.extend(verify(R=10, B=15, n=96))
    checks.extend(verify(R=10, B=13, n=84, angular=72, scenarios=("dot",)))
    for r in checks:
        r["ref"] = (
            float(electric(r["case"])(r["h"] * 1e-6) / MG)
            if r["case"] in ["wide", "single"]
            else None
        )
    output("disk", checks)
    store("head-wall", dict(bound=edges, tests=checks))


def robust():
    data = json.loads((APP / "head-grid.json").read_text())
    options = []
    for R, err, spread in product(
        [8, 9, 10, 11, 12], [0.015, 0.03, 0.05, 0.1], [0, 0.01, 0.02, 0.05]
    ):
        for a in data[1]["best"]:
            n, f, delay = a["near"], a["far"], a["delay"]
            score = plan(R, n, f, delay, err, spread=spread)
            options.append(
                dict(R=R, err=err, spread=spread, near=n, far=f, delay=delay, **score)
            )
    output("ranges", options)
    reduced = [r for r in options if r["err"] == 0.03 and r["spread"] == 0.02]
    store("head-choices", reduced)


if __name__ == "__main__":
    mechanical()
    series()
    thermal()
    fields()
    robust()
