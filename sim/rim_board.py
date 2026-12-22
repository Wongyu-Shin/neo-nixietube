"""Read an uncoated microscope cover with two identical external PCBs.

Axisymmetric approximation. The central guard windows, air and FR-4 are
resolved, vias and leads are excluded and must be tested on a dummy load.
All radii and heights in millimetres, capacitance in pF.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, replace
from itertools import product
from multiprocessing import get_context

import numpy as np

from .feedback_report import csvfile
from .gallium import GAMMA, RHO
from .pulse_report import write
from .rim import refined
from .rim_bounds import exposed, wet_flux, upper, Record, limit, port, record
from .rim_study import near
from .ring_design import departure, design, ADV, REC
from .ring_bend import coupled
from .rings import Mask, triangles, line_weights


@dataclass(frozen=True)
class Board:
    gap: float = 0.010
    copper: float = 0.035
    fr: float = 1.53
    k: float = 4.3
    cover: float = 1.0
    back: bool = True

    def attach(self, m, points, tri, eps, index, flip=False):
        if not (
            0 <= self.gap <= 0.5
            and 0.005 <= self.copper <= 0.2
            and 0.2 <= self.fr <= 3
            and self.k >= 1
            and self.cover >= 1
        ):
            raise ValueError("PCB dimensions")
        nt = int(np.ceil(3 * m.cell.level))
        jump = int(np.ceil(m.cell.level * 2)) if self.gap else 0
        z = np.r_[
            np.linspace(0.0, self.gap, jump + 1),
            self.gap + np.linspace(0.0, self.copper, nt + 1)[1:],
            self.gap + self.copper + np.geomspace(0.003, self.fr, 6 * nt),
        ]
        for side, edge in enumerate(m.backs):
            x = points[edge, 0]
            y = points[edge[0], 1] + (side * 2 - 1) * z[1:]
            new = np.stack(np.meshgrid(x, y), axis=-1).reshape(-1, 2)
            nodes = np.vstack(
                (edge, len(points) + np.arange(len(new)).reshape(len(y), -1))
            )
            points = np.vstack([points, new])
            t = triangles(nodes if side else nodes[::-1], flip if side else not flip)
            depth = abs(points[t, 1].mean(axis=1) - points[edge[0], 1])
            k = np.where(
                depth > self.gap + self.copper,
                self.k,
                np.where(depth < self.gap, self.cover, 1.0),
            )
            labels = index[edge].copy()
            index[edge] = -1
            index = np.r_[index, np.full(len(new), -1)]
            index[nodes[jump : jump + nt + 1]] = labels
            if self.back:
                index[nodes[-1]] = 3 * side + 2
            tri = np.vstack([tri, t])
            eps = np.r_[eps, k]
        return points, tri, eps, index


def cover(
    start=1.0,
    mass=0.5,
    width=0.60,
    center=4.78,
    ref=3.6,
    slot=0.20,
    t=0.17,
    k=6.7,
    level=1.5,
    wall=8.0,
):
    a = Mask(ref, center - (width + slot) / 2, center + (width + slot) / 2, slot)
    c = replace(
        design(t=t, level=level, k=k),
        start=start,
        mass=mass,
        lower=a,
        upper=a,
        wall=wall,
    )
    c.check()
    return c


def observe(c, h, board, depth=8, flip=False, travel=5.0, step=0.005):
    d = refined(replace(c, height=h), depth, 0.014, flip, True, board)
    z = record(d, travel=travel, step=step)
    p = port(d, z)
    v = near(d)[-1]
    p.update(
        h=h,
        r0=d.mesh.cur[0],
        r1=d.mesh.cur[1],
        old=d.mesh.old[0],
        velocity=v,
        Cref=d.F[0, 0],
        Cring=d.F[1, 1],
        Cfloat=d.c,
    )
    return d, z, p


MASS = [0.30, 0.50, 0.75]
START = [0.8, 1.0, 1.25, 1.50, 1.75, 2.0]


def shifted(job):
    mass, start = job
    c = cover(start, mass)
    s = c.state(start)
    center = round(np.mean(s["points"][[0, -1], 0]), 2)
    c = cover(start, mass, center=center, ref=center - 1.18, level=1.5)
    onset = departure(c)
    H = round(max(onset) + 0.04, 3)
    out = []
    for t, k in [(0.17, 4.6), (0.17, 6.7), (0.10, 4.6)]:
        for gap in [0.0, 0.010, 0.040]:
            d, z, row = observe(replace(c, thickness=t, k=k), H, Board(gap))
            V = row["velocity"] * 0.05
            a = RHO * V**2 / GAMMA * 0.001
            out.append(
                dict(
                    mass=mass,
                    start=start,
                    t=t,
                    k=k,
                    gap=gap,
                    ref=c.lower.ref,
                    center=center,
                    dep0=onset[0],
                    dep1=onset[1],
                    we_r=a * row["r0"],
                    we_h=a * H,
                    pressure_pa=d.mesh.state["pressure_Pa"],
                    **row,
                )
            )
    return out


GAPS = [0.0, 0.010, 0.02]
POSTS = [1.07, 1.08, 1.09]


def sample(job):
    width, center, ref, space = job
    if center - width / 2 - 1.5 * space - ref < 0.40 - 1.0e-8:
        return []
    c = cover(width=width, center=center, ref=ref, slot=space, level=1.125)
    pts = []
    for gap, h in product(GAPS, POSTS):
        d, z, p = observe(c, h, Board(gap), 7)
        pts.append(p)
    return [
        dict(
            width=width,
            center=center,
            ref=ref,
            slot=space,
            gate=gate,
            mv=mv,
            signal=min(z["signal"] for z in pts),
            pattern=max(z["pattern"] for z in pts),
            first=min(z["alpha"] for z in pts),
            last=max(z["alpha"] for z in pts),
            allowed=limit(pts, gate, mv=mv, volts=0.0)[0],
        )
        for gate in (0.30, 1.0, 3.0)
        for mv in (1.0, 3.0, 10.0)
    ]


def runscan(jobs=2):
    shifts = []
    grids = []
    configs = list(
        product(
            [0.5, 0.6, 0.8, 1.0],
            [4.58, 4.68, 4.78, 4.88, 4.98, 5.08, 5.18],
            [3.2, 3.45, 3.70, 3.95, 4.15],
            [0.20, 0.25],
        )
    )
    with get_context("spawn").Pool(jobs) as pool:
        for i, r in enumerate(pool.imap(shifted, product(MASS, START))):
            print("pose", i, flush=True)
            shifts.extend(r)
        csvfile("rim-board-size", shifts)
        for i, r in enumerate(pool.imap(sample, configs)):
            if i % 20 == 0:
                print("mask", i, len(configs), flush=True)
            grids.extend(r)
    csvfile("rim-board-mask", grids)
    write("rim-board", dict(sizes=shifts, choices=grids))
    return shifts, grids


# Micrometres of actual radial retreat per time constant, independent of plate speed.
TRACES = np.array(
    [
        1.0,
        2.0,
        3.0,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0,
        9.0,
        10.0,
        11.0,
        12.0,
        14.0,
        16.0,
        20.0,
        30.0,
        50.0,
        100.0,
        200.0,
    ]
)


def radial(d, dist=TRACES):
    """Readout for distance-decay, including a lower bound for uneven speeds.

    Positive sensitivity uses the least allowed retreat speed, negative
    sensitivity the most. The endpoints of a linear finite element bound
    |w| over the whole element. Electrode units are pC for µC/m² inputs.
    """
    r, z = exposed(d, 0)
    if len(r) < 2:
        raise ValueError("no exposed band")
    w = z @ d.T[0]
    g, weight = np.polynomial.legendre.leggauss(24)
    t = (g + 1) * 0.5
    h = np.diff(r)
    pts = (r[:-1, None] + h[:, None] * t).ravel()
    a = (np.pi * h[:, None] * weight).ravel() * pts
    v = (w[:-1, None] + np.diff(w)[:, None] * t).ravel()
    age = (pts - r[0]) * 1000
    amount = 6 * np.exp(-age[None, :] / dist[:, None]) * a
    negative = line_weights(r) @ np.maximum(-w, 0.0)
    return dict(
        peak=abs(w).max(),
        area=line_weights(r) @ abs(w),
        minus=negative,
        minimum=w.min(),
        estimate=amount @ v,
        lower=amount @ v - 6 * negative,
    )


def dummy(d):
    inn, out = upper(d)
    wet = wet_flux(d)
    return Record(
        np.zeros(6),
        d.coupling,
        out,
        inn,
        np.vstack(wet),
        np.stack([x.sum(axis=0) for x in wet]),
    )


def unit(cell, h, pcb, depth=7, flip=False):
    d = refined(replace(cell, height=h), depth, 0.014, flip, True, pcb)
    p = port(d, dummy(d))
    k = radial(d)
    a = d.mesh.cur[0]
    b = d.mesh.old[0]
    p.pop("signal")
    return dict(
        thickness=cell.thickness,
        k=cell.k,
        mass=cell.mass,
        gap=pcb.gap,
        h=h,
        r0=a,
        r1=d.mesh.cur[1],
        old=b,
        area0=np.pi * (b**2 - a**2),
        cells=d.elements,
        Cref=d.F[0, 0],
        Cring=d.F[1, 1],
        Cfloat=d.c,
        **p,
        **k,
    )


def pattern(level=1.5):
    return cover(center=4.88, ref=3.70, level=level)


def challenge():
    c = pattern(1.25)
    for h, g in product(POSTS, [0.0, 0.01, 0.02, 0.04, 0.08]):
        p = Board(g)
        yield ("base", c, h, p, 8, False)
        for k in (4.6, 6.7):
            for t in (0.13, 0.15, 0.17):
                if t == 0.17 and k == 6.7:
                    continue
                yield ("glass", replace(c, thickness=t, k=k), h, p, 8, False)
        for amount in [-1.0, 1.0]:
            a = amount
            ring = replace(
                c.lower, inner=c.lower.inner + 0.03 * a, outer=c.lower.outer + 0.03 * a
            )
            yield ("radial", replace(c, lower=ring, upper=ring), h, p, 8, False)
            yield ("angle", replace(c, angle=REC + 2 * a), h, p, 8, False)
            yield (
                "front",
                replace(c, start_angles=(ADV + 2 * a, ADV + 2 * a)),
                h,
                p,
                8,
                False,
            )
            yield ("mass", replace(c, mass=0.50 + 0.005 * a), h, p, 8, False)
            yield ("start", replace(c, start=1.0 + a * 0.01), h, p, 8, False)
            yield (
                "width",
                replace(
                    c,
                    lower=replace(c.lower, slot=0.2 + a * 0.04),
                    upper=replace(c.upper, slot=0.2 + a * 0.04),
                ),
                h,
                p,
                8,
                False,
            )
        yield ("rear", c, h, replace(p, back=False), 8, False)
        yield ("wall", replace(c, wall=10.5), h, p, 8, False)
        if g <= 0.02:
            yield ("grid", pattern(2.0), h, p, 10, True)
            yield ("grid", pattern(2.75), h, p, 11, False)
    # Simultaneous extremes for a metrologically sorted subset.
    for g, h in product([0.0, 0.02], [1.07, 1.09]):
        for mass, t, advance, recede, offset in product(
            [0.495, 0.505], [0.15, 0.17], [-2.0, 2.0], [-2.0, 2.0], [-0.03, 0.03]
        ):
            a = replace(
                c.lower, inner=c.lower.inner + offset, outer=c.lower.outer + offset
            )
            yield (
                "mixed",
                replace(
                    c,
                    mass=mass,
                    thickness=t,
                    angle=REC + recede,
                    lower=a,
                    upper=a,
                    start_angles=(ADV + advance, ADV + advance),
                ),
                h,
                Board(g),
                8,
                False,
            )


def challenge_case(job):
    name, c, h, p, dp, flip = job
    params = dict(
        group=name,
        start=c.start,
        advance=c.start_angles[0],
        theta=c.angle,
        slot=c.lower.slot,
        wall=c.wall,
        center=0.5 * (c.lower.inner + c.lower.outer),
        back=int(p.back),
        level=c.level,
        depth=dp,
        flip=int(flip),
    )
    return dict(**params, **unit(c, h, p, dp, flip))


def alternatives(jobs=2):
    a = []
    all_jobs = list(challenge())
    with get_context("spawn").Pool(jobs) as pool:
        for i, test in enumerate(pool.imap(challenge_case, all_jobs)):
            a.append(test)
            if i % 50 == 0:
                print(i, len(all_jobs), flush=True)
    out = []
    for z in a:
        data = z.copy()
        for key in ["lower", "estimate"]:
            vector = data.pop(key)
            data.update({key + "_" + str(int(d)): v for d, v in zip(TRACES, vector)})
        out.append(data)
    write("rim-board-variation", dict(distance=TRACES, cases=a))
    csvfile("rim-board-variation", out)
    return a


def flexure():
    """Mechanical rejection test, assuming flat and perfectly rigid PCB faces."""
    rows = []
    for t, radius, mount in product(
        [0.13, 0.15, 0.17], [6.0, 8.0, 10.0], ["clamp", "hinge", "slip"]
    ):
        c = replace(pattern(), thickness=t, wall=10.5)
        for h, a in [(1.0, ADV), (1.08, REC)]:
            state, p = coupled(c, h, (a, a), mount, radius)
            face = np.linspace(0, radius, 1001)
            peak = max(max(o["curve"](face)) for o in state["bend"])
            rows.append(dict(**p, bow_um=peak * 1000))
    write("rim-board-flex", rows)
    csvfile("rim-board-flex", rows)
    return rows


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    args = cli.parse_args()
    runscan(args.jobs)
    alternatives(args.jobs)
    flexure()
