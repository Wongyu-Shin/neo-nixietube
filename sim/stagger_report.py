"""Build the public tables for the staggered-bores experiment."""

import argparse
from pathlib import Path
import numpy as np
from .core_runs import KINDS, SPAN
from .stagger_field import pair, Pair, KEYS
from .stagger_runs import read, geometry, STAGES, audit
from .stagger_bounds import (
    profile,
    pickup,
    kernel,
    coefficients,
    blind,
    cover,
    certificate,
)
from .stagger_files import save, table


def series(root, kind):
    return [read(root, *pair(x=x, kind=kind)) for x in SPAN]


def tests(r):
    mix = blind(r)[1]
    return dict(
        pair=profile(),
        flat=profile(pattern="uniform"),
        rails=profile(pattern="opposite"),
        miss=mix,
    )


def path(rows, p, initial=0.0):
    vals = [pickup(t, p, initial)[0] for t in rows]
    return np.array(vals) - vals[0]


def direct_comparison(rows):
    errors = []
    for r in rows:
        for case in r.get("direct", []):
            key = case["profile"]
            y, q, v = pickup(
                r, profile(pattern=key), 40.0 if key == "opposite" else 0.0
            )
            errors.append(
                [
                    max(abs(y - case["signal"])),
                    abs(q - case["body"]),
                    abs(v - case["volt"]),
                    case["balance"],
                    case["work"],
                ]
            )
    m = np.max(errors, axis=0)
    if np.any(m > [2e-6, 1e-6, 2e-6, 2e-5, 1e-4]):
        raise ArithmeticError(m)
    return m.tolist()


def replay_blind(kind, rows, refined):
    h, source = blind(rows[-1])
    baseline = pickup(rows[-1], source)[0]
    if max(abs(baseline)) > 1.0e-8:
        raise ArithmeticError("blind pattern")
    p = pair(kind=kind, **(dict(h=0.17, ratio=1.6) if refined else {}))
    s = Pair(*p)
    t, u = s.paths(pitch=0.0625, n=36)
    col = np.floor(t.t + 30).astype(int)
    c = 0.5 * (t.rhs(source[0, col, None]) + u.rhs(source[1, col, None]))
    phi, react, en = s.replay(c, -c.sum())
    y = [-react[k] for k in KEYS]
    if abs(c.sum()) > 1e-7 or abs(react["drop"] + c.sum()) > 1e-6 or en < 1.0:
        raise ArithmeticError("loading")
    return dict(
        kind=kind,
        h=p[0].h,
        levels=h.tolist(),
        peak=np.max(abs(path(rows, source)), axis=0).tolist(),
        amount=0.5 * t.width * abs(source).sum(),
        body=-c.sum(),
        energy=en,
        volt=phi[s.nodes["drop"][0]],
        signal=y,
        residual=max(s.errors),
    )


def common(r):
    return dict(cap=r["cap"], body=r["body"], gain=coefficients(r).tolist())


def stencil(kind):
    from .core_mesh import state, footprint

    g, z = state(kind, True)
    f = footprint(g, z, 3072)
    a, b = np.argmin(f[:, 0]), np.argmax(f[:, 0])
    edge = f[(a + np.arange(1 + (b - a) % len(f))) % len(f)]
    subset = edge[np.rint(np.linspace(0, len(edge) - 1, 65)).astype(int)]
    theta = subset[:, 0] + g.phi
    return (
        np.column_stack([subset[:, 1], np.sin(theta), np.cos(theta)]).round(7).tolist()
    )


def trace(root):
    guides = {}
    poses = []
    transfers = []
    direct = []
    replays = []
    for kind in KINDS:
        rows = series(root, kind)
        a, b = rows[0], rows[-1]
        samples = tests(b)
        signs = {k: path(rows, p).tolist() for k, p in samples.items()}
        replays.extend(replay_blind(kind, rows, refined) for refined in (False, True))
        for x, r in zip(SPAN, rows):
            poses.append(
                dict(
                    kind=kind,
                    x_mm=x,
                    Cdd_pF=r["cap"],
                    Ba=r["body"][0],
                    Bb=r["body"][1],
                    Kaa_pF=r["K"][0][0],
                    Kab_pF=r["K"][0][1],
                    Kbb_pF=r["K"][1][1],
                    **{
                        k + "_" + name + "_pC": t[30 + x][i]
                        for k, t in signs.items()
                        for i, name in enumerate("AB")
                    },
                )
            )
            for d in r.get("direct", []):
                direct.append(
                    dict(
                        kind=kind,
                        x_mm=x,
                        pattern=d["profile"],
                        q_pC=d["body"],
                        AB_wall_A_pC=d["wall"][0],
                        AB_wall_B_pC=d["wall"][1],
                        A_pC=d["signal"][0],
                        B_pC=d["signal"][1],
                        drop_V=d["volt"],
                        equivalent_pC=d["induced"],
                        U_pJ=d["energy"],
                        U0_pJ=d["grounded"],
                        balance_pC=d["balance"],
                        delta_pJ=d["work"],
                    )
                )
            for j in range(x + 30):
                transfers.append(
                    dict(
                        kind=kind,
                        x_mm=x,
                        release_from_mm=j - 30,
                        **{
                            key + "_on_" + side + "_pC": r["bands"][rail][i][j]
                            for rail, side in enumerate("AB")
                            for i, key in enumerate(["A", "B", "drop"])
                        },
                    )
                )
        gains = coefficients(a) + coefficients(b)
        guides[kind] = dict(
            stencil=stencil(kind),
            width=b["width"],
            edge=b["edge"],
            begin=common(a),
            end=common(b),
            signals=signs,
            bands=b["bands"],
            gain=gains.tolist(),
            skin=b["skin"],
            checks=direct_comparison(rows),
            direct=b["direct"],
            blind=replays[-2:],
            example=certificate(signs["pair"][-1], gains),
            zero=certificate([0, 0], gains, floor=cover(b)),
        )
    save("traces", guides)
    table("movement", poses)
    table("kernels", transfers)
    table("direct", direct)
    table(
        "blind",
        [
            dict(
                kind=r["kind"],
                h_mm=r["h"],
                amount_pC=r["amount"],
                drop_pC=r["body"],
                U_pJ=r["energy"],
                V=r["volt"],
                A_pC=r["signal"][0],
                B_pC=r["signal"][1],
                peak_A_pC=r["peak"][0],
                peak_B_pC=r["peak"][1],
                **{f"sigma{i + 1}_uC_m2": s for i, s in enumerate(r["levels"])},
            )
            for r in replays
        ],
    )
    print("blind", replays, flush=True)


def score(r, s, cut):
    y = kernel(r) @ profile(cut)[0]
    z = (coefficients(r) + coefficients(s)) * np.sqrt(130.0) + 0.1
    return float(min(y[0] - z[0], -y[1] - z[1]))


def sweep(root):
    points = []
    outputs = []
    for a, b in geometry():
        if a.x < 0:
            continue
        c, d = abs(a.centre), a.opening
        s, r = [read(root, *pair(c, d, x)) for x in (-30.0, 30.0)]
        guard = coefficients(s) + coefficients(r)
        grid = [score(r, s, j) for j in range(-7, 10)]
        z = certificate([0, 0], guard, floor=cover(r))
        tip = 50 + c - d / 2
        best = dict(
            c=c,
            d=d,
            weights=kernel(r).tolist(),
            gain=guard.tolist(),
            right=common(r),
            left=common(s),
            marks=r["skin"]["marks"],
            mount=tip,
            mid=grid[8],
            worst=min(grid[6:11]),
            zero=z["upper"],
        )
        points.append(best)
        outputs.append(
            dict(
                centre_mm=c,
                open_mm=d,
                cantilever_mm=tip,
                long_mm=tip + 5,
                short_mm=55.0 - c - d / 2,
                body_A_left=s["body"][0],
                body_B_left=s["body"][1],
                C0_pF=s["cap"],
                body_A_right=r["body"][0],
                body_B_right=r["body"][1],
                C1_pF=r["cap"],
                A_pC_per_root_uJ=guard[0],
                B_pC_per_root_uJ=guard[1],
                min10=cover(r),
                max_pC_if_zero=z["upper"],
                margin_pC=grid[8],
                worst_pC=best["worst"],
                **{f"cut{j - 7}_mm": val for j, val in enumerate(grid)},
            )
        )
    save("selection", points)
    table("selection", outputs)
    for k in ["mid", "worst", "zero"]:
        q = sorted(points, key=lambda p: (1 if k == "zero" else -1) * p[k])[:3]
        print(
            k,
            [[a[v] for v in ("c", "d", "mid", "worst", "zero", "mount")] for a in q],
            flush=True,
        )


def record(root, a, b):
    r = read(root, a, b)
    cols = dict(
        left_mm=a.centre,
        right_mm=b.centre,
        dA_mm=a.opening,
        dB_mm=b.opening,
        h_mm=a.h,
        ratio=a.ratio,
        kind=a.kind,
        body_mm=a.x,
        moving=a.moving,
        depth_mm=a.depth,
        wall_er=a.wall,
        box_mm=a.box,
        guardA_mm=a.eccentric,
        guardB_mm=b.eccentric,
        wireA_mm=a.core_z,
        wireB_mm=b.core_z,
    )
    gains = coefficients(r)
    y = pickup(r, profile())[0] if a.x == 30 else [None, None]
    return dict(
        **cols,
        nodes=r["nodes"],
        elements=r["elements"],
        Cdd_pF=r["cap"],
        B_A=r["body"][0],
        B_B=r["body"][1],
        A_pC_per_root_uJ=gains[0],
        B_pC_per_root_uJ=gains[1],
        test_A_pC=y[0],
        test_B_pC=y[1],
        max_residual=r["residual"],
        max_symmetry_pF=r["symmetry"],
        vol_bore=r["vol"][0],
        vol_wall=r["vol"][1],
        vol_gas=r["vol"][2],
        **{f"min_{j}_mm": v for j, v in r.get("skin", {}).get("marks", [])},
    )


def typical(a, b):
    return (
        a.centre < 0
        and b.centre > 0
        and max(a.opening, b.opening) <= 11
        and min(a.opening, b.opening) >= 9
    )


def review(root):
    entries = list(dict.fromkeys(p for gen in STAGES.values() for p in gen()))
    totals = [record(root, *p) for p in entries]
    cols = next(t for t in totals if "min_10_mm" in t)
    blank = dict.fromkeys(cols)
    table("audit", [dict(blank, **r) for r in totals])
    overview = dict(count=len(entries), comparisons=len(list(geometry())) // 2)
    for k in (
        "nodes",
        "elements",
        "max_residual",
        "max_symmetry_pF",
        "vol_bore",
        "vol_wall",
        "vol_gas",
    ):
        overview[k] = max(abs(r[k]) for r in totals)
    out = {}
    for kind in KINDS:
        q = [
            (a, b)
            for a, b in dict.fromkeys(audit())
            if a.kind == kind and typical(a, b)
        ]
        extremes = []
        for side in (-1, 1):
            found = [read(root, a, b) for a, b in q if a.x * side > 0]
            v = np.max([coefficients(r) for r in found], axis=0)
            extremes.append(v)
        ends = [read(root, *p) for p in q if p[0].x > 0]
        marks = [
            (width, min(cover(r, width) for r in ends))
            for width, _ in ends[0]["skin"]["marks"]
        ]
        best = [s + e for s, e in zip(*extremes)]
        z = dict(
            n=len(q),
            maximum=max(max(r["skin"]["max"]) for r in ends),
            minimum=min(min(r["skin"]["min"]) for r in ends),
            start=extremes[0].tolist(),
            finish=extremes[1].tolist(),
            gain=best,
            marks=marks,
        )
        compare = []
        for c, d in [(5, 10), (0, 10), (0, 20), (-5, 10), (5, 20)]:
            s, r = [read(root, *pair(c, d, x, kind=kind)) for x in (-30.0, 30.0)]
            y = [
                pickup(r, profile(pattern=k))[0].tolist()
                for k in ["pair", "uniform", "opposite"]
            ]
            compare.append(
                dict(
                    c=c,
                    d=d,
                    signal=y,
                    gain=(coefficients(s) + coefficients(r)).tolist(),
                    coverage=cover(r),
                )
            )
        out[kind] = dict(test=z, compare=compare)
    print("checks", overview, flush=True)
    save("audit", dict(summary=overview, **out))


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("work", type=Path)
    opts = cli.parse_args()
    trace(opts.work)
    sweep(opts.work)
    review(opts.work)
