"""A finite screen and higher resolution rechecks. Rounded values are never
fed back into the equilibrium condition."""

from dataclasses import replace
from itertools import product
from .shell_surface import Cell, Vessel, Pair, Basis, Resolution
from .shell_relay import fixed
from .shell_trials import COARSE, THIN, FINE, STEP, WIDE, EYES, entry
from .shell_files import K, save, table
from .shell_plane import Plane


def design(tag, kind, v, pair, q=100, sd=1.25, mesh=COARSE):
    params = dict(
        tag=tag,
        flat=kind is Plane,
        t=v.wall,
        gap=v.gap,
        r=pair.arc,
        d=pair.space,
        sd=sd,
        charge=q,
        glass=v.glass,
        order=mesh.degree,
    )
    f = kind(v, pair, sd, -1.0, mesh)
    try:
        z = fixed(f, q)
        return dict(**params, ok=True, **entry(f, z))
    except ArithmeticError:
        return dict(**params, ok=False)


def broad():
    rows = []
    grid = product(
        [0.05, 0.1, 0.2, 0.3],
        [0.03, 0.04, 0.05, 0.065, 0.08, 0.1],
        [0.32, 0.5, 0.7, 0.95, 1.3, 1.65, 2.2, 3],
        [0.07, 0.16, 0.35, 0.6],
    )
    for t, h, r, g in grid:
        v = Vessel(wall=t, gap=h)
        pair = Pair(r, g)
        row = design("grid", Cell, v, pair)
        rows.append(row)
    table("candidates", rows)

    def summary(r):
        v = [r[k] for k in ["t", "gap", "r", "d"]]
        if not r["ok"]:
            return v
        return v + [
            r[k]
            for k in [
                "room",
                "e",
                "odd",
                "slow",
                "relaxed",
                "peak",
                "traction",
                "residual",
            ]
        ]

    save("screen", dict(values=[summary(r) for r in rows], mesh=COARSE, K=K), 8)


def tight():
    mid = Resolution(30, 6, 132, 12, Basis(60, 388, 10, 8, 5, 4096))
    rows = []
    for h in [0.04, 0.043, 0.045, 0.05]:
        for r, d in [
            (0.5, 0.07),
            (0.5, 0.16),
            (0.7, 0.07),
            (0.7, 0.16),
            (0.7, 0.25),
            (0.8, 0.16),
            (0.8, 0.2),
            (0.9, 0.22),
            (0.95, 0.16),
            (0.95, 0.23),
            (1.15, 0.27),
            (1.3, 0.35),
            (2.2, 0.35),
        ]:
            rows.append(
                design("zoom", Cell, replace(WIDE, gap=h), Pair(r, d), mesh=mid)
            )
    table("zoom", rows)
    save("shortlist", dict(rows=rows, mesh=mid))


def checks():
    rows = []
    for tag, kind, v, pair in [
        ("first", Cell, replace(WIDE, gap=0.04), Pair(0.95, 0.16)),
        ("wide", Cell, WIDE, EYES),
        ("early", Plane, WIDE, EYES),
        ("sheet", Plane, replace(WIDE, wall=0.145), EYES),
        ("cover13", Plane, replace(WIDE, wall=0.13), EYES),
        ("cover16", Plane, replace(WIDE, wall=0.16), EYES),
    ]:
        for mesh in [COARSE, STEP, THIN, FINE]:
            r = design(tag, kind, v, pair, mesh=mesh)
            print(
                tag,
                mesh.degree,
                r.get("eta"),
                r.get("room"),
                r.get("added"),
                flush=True,
            )
            rows.append(r)
    table("layouts", rows)
    save("layouts", dict(rows=rows, levels=[COARSE, STEP, THIN, FINE], K=K))


def variation():
    rows = []
    for tag, kind, v in [
        ("wide", Cell, WIDE),
        ("sheet", Plane, replace(WIDE, wall=0.145)),
    ]:
        for key, values in [
            (
                "gap",
                [
                    0.034,
                    0.036,
                    0.038,
                    0.040,
                    0.042,
                    0.044,
                    0.046,
                    0.048,
                    0.050,
                    0.055,
                    0.060,
                ],
            ),
            (
                "wall",
                [
                    0.04,
                    0.045,
                    0.05,
                    0.055,
                    0.06,
                    0.08,
                    0.1,
                    0.115,
                    0.13,
                    0.145,
                    0.160,
                    0.17,
                    0.18,
                    0.20,
                    0.30,
                ],
            ),
            ("glass", [3.8, 4.4, 4.6, 5.2, 6.7, 7.5]),
            ("charge", [10, 25, 40, 60, 70, 80, 90, 95, 100, 102, 104, 106, 108, 110]),
            ("sd", [0.4, 0.6, 0.8, 0.9, 1.0, 1.15, 1.25, 1.35, 1.5, 1.7, 2.0, 3.0]),
        ]:
            for value in values:
                w = replace(v, **{key: value}) if key not in ("charge", "sd") else v
                q = value if key == "charge" else 100.0
                sd = value if key == "sd" else 1.25
                rows.append(
                    dict(
                        parameter=key,
                        value=value,
                        **design(tag, kind, w, EYES, q, sd, STEP),
                    )
                )
    table("one", rows)
    save("one", dict(rows=rows, mesh=STEP, K=K))


def retest():
    """Re-solve every initial 10% hit, including those likely to fail."""
    from .shell_files import APP
    import json

    original = json.loads((APP / "screen.json").read_text())["values"]
    rows = []
    for i, v in enumerate(original):
        if (
            len(v) < 5
            or v[4] < 20
            or min(v[5], v[6]) < 0.5
            or v[8] ** 2 / (v[7] * K) < 0.1
        ):
            continue
        for mesh in [STEP, THIN, FINE]:
            out = design(
                "check", Cell, Vessel(wall=v[0], gap=v[1]), Pair(v[2], v[3]), mesh=mesh
            )
            rows.append(dict(i=i, **out))
        print(
            i,
            rows[-1]["ok"],
            rows[-1].get("eta"),
            rows[-1].get("room"),
            rows[-1].get("e"),
            flush=True,
        )
    save("retest", dict(rows=rows))
    table("retest", rows)


if __name__ == "__main__":
    broad()
    tight()
    checks()
    variation()
    retest()
