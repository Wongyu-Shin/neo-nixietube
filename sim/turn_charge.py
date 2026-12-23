"""A controlled charge step at the start of normal release.
Separate exact parallel-layer fields, local stresses, and a coupled
axisymmetric calculation on the entire deformed drop.
"""

from __future__ import annotations
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
import argparse
import math
import numpy as np
from .turn_rise import Release
from .turn_field import Band, R, WIDTH, NARROW, TAU, EPS0, OIL, line, stripe_ratio
from .turn_bem import shape, panels, Coupling
from .turn_report import summarize, last_cross
from .feedback_report import csvfile
from .pulse_report import write

WIDTHS = (WIDTH, 0.1 / (2 * np.pi * R), NARROW)


@dataclass(frozen=True)
class Scenario:
    label: str
    ring: int
    q: float
    tau: float = 0.0
    n: int = 2160
    scale: float = 1.5
    step: float = 0.012

    def run(self):
        case = Release(n=self.n, L=19, N=37)
        band = Band(width=WIDTHS[self.ring], q=self.q, lifetime=self.tau or math.inf)
        if self.scale:
            src = Coupling(case, band, self.scale)
            rows = case.run(
                source=src,
                monitor=src.monitor,
                lower=0.1,
                last=10.0,
                fraction=self.step,
            )
            log = src.history
        else:
            rows = case.run(
                source=band.couple(case), lower=0.1, last=10.0, fraction=self.step
            )
            log = [
                dict(
                    t=x["t"],
                    n=0,
                    gap=x["gap"],
                    front=x["electric"],
                    whole=x["electric"],
                    energy=None,
                    field=np.sqrt(2 * x["maxElectric"] / (EPS0 * OIL * 1.0e3)),
                    volts=None,
                    error=None,
                )
                for x in rows
            ]
        s = summarize(rows)
        if s["h100"] is None and s["minimum"] > 0.1:
            raise ArithmeticError("end not classified")

        def c(k):
            return np.array([r[k] for r in log])

        times = c("t")
        stop = (
            last_cross(times, np.array([-x["gap"] for x in rows]), -0.1)
            if s["minimum"] <= 0.1
            else None
        )
        merged = []
        for row, entry in zip(rows, log):
            merged.append(
                dict(
                    name=self.label,
                    t=row["t"],
                    gap=row["gap"],
                    core=row["core"],
                    r=row["r"],
                    cm=row["cm"],
                    force=entry["whole"],
                    field=entry["field"],
                    panels=entry["n"],
                    derivative=entry["energy"],
                    front=entry["front"],
                    split=entry["error"],
                    metalV=entry["volts"],
                    used=row["electric"],
                    maxStress=row["maxElectric"],
                    balance=row["balance"],
                )
            )
        stats = dict(
            name=self.label,
            ring=self.ring,
            width=band.width * 1000,
            area=band.area,
            q=self.q,
            density=self.q / band.area,
            lifetime=self.tau,
            n=self.n,
            scale=self.scale,
            step=self.step,
            stop=stop,
            initial=c("whole")[0],
            peak=max(c("whole")),
            field0=c("field")[0],
            field=max(c("field")),
            lost=max(abs(c("front") - c("whole"))) if self.scale else None,
            check=max(abs(c("energy") - c("whole"))) if self.scale else None,
            split=max(c("error")) if self.scale else None,
            **s,
        )
        print(
            self.label,
            len(log),
            np.round([stats["field"], s["minimum"], s["h100"] or -1, stop or -1], 7),
            flush=True,
        )
        return stats, merged


def solve(job):
    return job.run()


def cases():
    base = [
        Scenario("q%d-%d-%d" % (q, i, int(tau > 0)), i, q, tau)
        for q in (40, 30, 20, 1)
        for i in (2, 1, 0)
        for tau in (0.0, TAU)
    ]
    tune = [
        Scenario("check%d-%d" % (q, j), 2, q, 0.0, n, a, s)
        for q in (40, 30)
        for j, (n, a, s) in enumerate(
            [
                (1080, 1.5, 0.012),
                (1440, 1.5, 0.012),
                (2880, 1.5, 0.012),
                (4320, 1.5, 0.012),
                (2160, 1.0, 0.012),
                (2160, 2.5, 0.012),
                (2160, 1.5, 0.006),
            ]
        )
    ]
    local = [
        Scenario("local%d-%d" % (q, i), i, q, scale=0.0)
        for i in (0, 1, 2)
        for q in (40, 30, 20)
    ]
    return base + tune + local


def snapshots():
    # Compare independent meshes on the initial, uncharged oil shape.
    case = Release(n=2880, L=19, N=37)
    results = []
    shapes = []
    for i, w in enumerate(WIDTHS):
        b = Band(width=w)
        for d in (1.0, 2.0, 3.0, 5.0):
            line = shape(case, case.h, b, d)
            for row, points in panels(line, b):
                results.append(dict(ring=i, scale=d, **row))
                if d == 5.0:
                    shapes.extend(
                        dict(ring=i, metal=row["charge"], r=r, z=z, sigma=s, pressure=p)
                        for r, z, s, p in points
                    )
    csvfile("turn-static", results)
    csvfile("turn-density", shapes)
    return results


def planes():
    rows = []
    for i, w in enumerate(WIDTHS):
        b = Band(width=w)
        for u in [0.25, 0.463, 0.56059, 1.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0]:
            h = u * 0.001

            def integrate(**kw):
                a, b1 = [b.spectral(h, step=s, **kw) for s in (0.4, 0.2)]
                return (4 * b1 - a) / 3

            rows.append(
                dict(
                    ring=i,
                    um=u,
                    sheet=b.force,
                    stripe=b.force * stripe_ratio(h, w),
                    annulus=integrate(),
                    shorted=integrate(thick=2.0),
                    filament=integrate(filament=True),
                    line=line(40, h),
                )
            )
    csvfile("turn-infinite", rows)
    return rows


def run(jobs):
    with ProcessPoolExecutor(jobs) as ex:
        traj = list(ex.map(solve, cases()))
    csvfile("turn-electric", [x[0] for x in traj])
    csvfile("turn-charged-trace", [row for _, rows in traj for row in rows])
    paths = []
    for x, rows in traj[:24]:
        t = np.array([r["t"] for r in rows])
        grid = np.r_[
            np.linspace(0, t[-1], 81),
            x["when"],
            t[-1],
            np.arange(t[-1] - 0.12, t[-1], 0.004),
        ]
        ix = np.unique([np.argmin(abs(t - g)) for g in grid])
        paths.append(
            [
                [rows[k][s] for s in ("t", "gap", "r", "cm", "force", "field")]
                for k in ix
            ]
        )
    write(
        "turn-charge",
        dict(
            traces=paths,
            data=[x[0] for x in traj],
            static=snapshots(),
            planes=planes(),
            tau=TAU,
            r=R,
        ),
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=1)
    run(p.parse_args().jobs)
