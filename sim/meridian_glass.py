"""Where can Ne ions regenerate a seed electron on the glass floor?

Initial seeds still land uniformly on the charged area. Subsequent emissions
are local to the arrival ring. The two independent factors assigned to glass
inside the dry centre and beyond the outer edge are sensitivity parameters.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict, dataclass, replace
from itertools import product
from pathlib import Path
import numpy as np
from .feedback_report import csvfile, width
from .pulse_report import write
from .meridian_runs import cavity, PATCH, GAMMA
from .meridian_zoom import resolved


@dataclass(frozen=True)
class Sweep:
    name: str
    inner: float
    variant: str = "main"
    rings: int = 8
    repeat: int = 1200
    seed: int = 208103
    levels: int = 4
    h: float = 0.07
    drift: float = 0.005
    flip: bool = False


SCENES = (
    ("patch", 0.0, 0.0),
    ("core", 1.0, 0.0),
    ("outer", 0.0, 1.0),
    ("quarter", 0.25, 0.25),
    ("half", 0.5, 0.5),
    ("floor", 1.0, 1.0),
    ("extra", 1.5, 1.5),
    ("double", 2.0, 2.0),
)


def schedule():
    for a in (0.0, 1.4):
        for name in ("bare", "all", "pair", "back"):
            x = Sweep(name, a)
            yield x
            if name == "pair":
                for label, case in [
                    ("flip", dict(flip=True)),
                    ("fine", dict(h=0.05)),
                    ("drift", dict(drift=0.0025)),
                    ("long", dict(drift=0.025)),
                    ("base", dict(levels=-1, h=0.10, drift=0.025)),
                    ("align", dict(levels=0, h=0.10)),
                    ("twice", dict(levels=2, h=0.10)),
                    ("middle", dict(levels=4, h=0.10)),
                    ("deep", dict(levels=5)),
                    ("bins", dict(rings=16)),
                    ("coarse", dict(rings=4)),
                    ("seed", dict(seed=7412901)),
                ]:
                    yield replace(x, variant=label, repeat=640, **case)


def windows(a, m):
    # All charge boundaries are represented explicitly. Non-uniform bins
    # outside the footprint resolve the sharp gradient just past the edge.
    u = np.linspace(0.0, 1.0, m + 1)
    front = a * np.sqrt(u)
    active = np.sqrt(a * a + u * (PATCH * PATCH - a * a))
    outside = np.interp(
        u, np.linspace(0.0, 1.0, 9), [PATCH, 1.64, 1.74, 1.94, 2.2, 2.6, 3.0, 3.5, 4.0]
    )
    cut = np.r_[front[:-1] if a else [], active[:-1], outside]
    area = np.diff(cut**2)
    # 0 = centre, 1 = charged region, 2 = outside
    tags = np.select([cut[1:] <= a, cut[:-1] >= PATCH], [0, 2], 1)
    if np.sum(tags == 1) != m or np.min(area) <= 0:
        raise ArithmeticError("emission binning")
    prob = area * (tags == 1)
    return cut, tags, prob / prob.sum()


def reach(matrix, prob):
    # Count communicating classes reachable from the initially charged area.
    seen = prob > 0
    for _ in range(len(seen)):
        new = seen | (matrix[seen].sum(0) > 0)
        if np.array_equal(seen, new):
            break
        seen = new
    return seen


def recurrence(counts, factors, prob, gamma=GAMMA):
    """One row per parent ring, one column per ion landing ring."""
    m = counts.mean(0)
    support = reach(m * factors, prob)
    rho = width((m * factors)[support][:, support])
    y = factors[:, None] * np.array(gamma)
    if np.min(y) < 0 or np.max(y) >= 1:
        raise ValueError("yield")
    n, k, _ = counts.shape
    alive = np.ones_like(y)
    series = []
    for _ in range(6):
        a = -np.expm1(counts.reshape(-1, k) @ np.log1p(-y * alive))
        following = a.reshape(n, k, -1).mean(0)
        if following.min() < 0 or (following - alive).max() > 1e-10:
            raise ArithmeticError("survival")
        alive = following
        series.append(prob @ alive)
    return float(rho), np.array(series).T


def collect(job):
    folder, s = job
    cut, tags, prob = windows(s.inner, s.rings)
    k = len(tags)
    d = (
        cavity(s.name, 2.0, s.h, s.flip, PATCH, s.inner)
        if s.levels < 0
        else resolved(s.name, s.inner, s.h, s.flip, s.levels)
    )
    raw, counts = d.track(
        folder,
        40.0,
        20.0,
        seed=s.seed,
        repeat=s.repeat,
        cuts=cut,
        rings=k,
        drift=s.drift,
        stop=6000.0,
    )
    if raw[:, :, [8, 29]].sum():
        raise ArithmeticError((s,raw[:,:,8].sum(),raw[:,:,29].sum()))
    matrix = counts.mean(0)
    initial = prob @ matrix
    n = raw[:, :, 3].sum()
    run = dict(
        **asdict(s),
        n=k * s.repeat,
        extra=int(n),
        triangles=len(d.cells),
        threeP=float(prob @ raw[:, :, 5].mean(0)),
        signal=d.state.gain * 40,
        axis=d.state.surface[0] * 40,
        peak=d.swing * 40,
        dtmin=np.min(np.diff(d.state.mesh.r)),
        ions=float(prob @ raw[:, :, 3].mean(0)),
        unassigned=float(prob @ raw[:, :, 28].mean(0)),
        err=raw[:, :, 10].max(),
        center=initial[tags == 0].sum(),
        patch=initial[tags == 1].sum(),
        outer=initial[tags == 2].sum(),
    )
    if (
        abs(
            sum(run[p] for p in ("center", "patch", "outer", "unassigned"))
            - run["ions"]
        )
        > 1e-9
    ):
        raise ArithmeticError("charge balance")
    rng = np.random.default_rng(s.seed ^ 892713)
    sample = (
        rng.multinomial(s.repeat, np.full(s.repeat, 1 / s.repeat), size=384) / s.repeat
    )
    boot = (sample @ counts.reshape(s.repeat, -1)).reshape(-1, k, k)
    rows = []
    for label, a, b in SCENES:
        weights = np.array([a, 1.0, b])[tags]
        rho, alive = recurrence(counts, weights, prob)
        take = reach(matrix * weights, prob)
        lo, hi = np.percentile(
            width((boot * weights)[:, take, :][:, :, take]), [2.5, 97.5]
        )
        rows.append(
            dict(case=label, a=a, b=b, rho=rho, lo=lo, hi=hi, alive=alive[:, 5])
        )
    return dict(**run, rows=rows, edges=cut, matrix=matrix, weights=prob, region=tags)


def run(folder, jobs):
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        items = []
        for u in pool.map(collect, ((folder, s) for s in schedule())):
            print(
                u["name"],
                u["inner"],
                u["variant"],
                u["n"],
                *(round(r["rho"], 2) for r in u["rows"]),
                flush=True,
            )
            items.append(u)
    cases = []
    cells = []
    for i, item in enumerate(items):
        a = item.copy()
        edges, mat, w, tags, rows = (
            a.pop(k) for k in ("edges", "matrix", "weights", "region", "rows")
        )
        for r in rows:
            cases.append(
                dict(
                    i=i,
                    **a,
                    **{k: v for k, v in r.items() if k != "alive"},
                    **{f"alive6_gamma_{g}": p for g, p in zip(GAMMA, r["alive"])},
                )
            )
        for j, k in product(range(len(w)), repeat=2):
            cells.append(
                dict(
                    i=i,
                    source=j,
                    lo_mm=edges[j],
                    hi_mm=edges[j + 1],
                    seed_p=w[j],
                    source_group=tags[j],
                    arrival=k,
                    r0_mm=edges[k],
                    r1_mm=edges[k + 1],
                    arrival_group=tags[k],
                    mean=mat[j, k],
                )
            )
    csvfile("meridian-floor", cases)
    csvfile("meridian-floor-matrix", cells)
    write(
        "meridian-floor",
        dict(
            gamma=GAMMA,
            items=[
                {
                    k: v
                    for k, v in a.items()
                    if a["variant"] == "main"
                    or k not in ("edges", "weights", "matrix", "region")
                }
                for a in items
            ],
        ),
    )
    print(
        "primary", sum(x["n"] for x in items), "extra", sum(x["extra"] for x in items)
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=4)
    c = p.parse_args()
    run(c.folder, c.jobs)
