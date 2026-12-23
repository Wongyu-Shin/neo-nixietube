"""A single-direction coupling test: imposed wall charge -> gap -> oxygen."""

from concurrent.futures import ProcessPoolExecutor
import argparse
import numpy as np
from .oil_oxygen import FilmTransport, Trial, BANDS, Release
from .oxygen_report import BASE
from .turn_field import Band
from .turn_bem import Coupling
from .feedback_report import csvfile
from .pulse_report import write

TIMES = [0.0, 0.001, 0.01, 0.1, 0.3, 0.5, 0.55, 1.0, 1.5, 1.713, 2.0]


def compute(job):
    ring, q, n = job
    case = Release(n=n, L=19, N=37, setup=0.012)
    a = case.sc["a"] * 1e6
    data = []
    tr = Coupling(case, Band(width=BANDS[ring] * 1.0e-3, q=q), 1.5) if q else None

    def save(row, f, gap, p):
        if tr is not None:
            tr.monitor(row, f, gap, p)
        data.append((row["t"], gap * a, row["gap"]))

    # Stop the mechanical integration at its original gap floor.
    case.run(monitor=save, lower=0.1, source=tr, last=2.02, fraction=0.012)
    t, h, lo = map(np.asarray, zip(*data))
    times = [x for x in TIMES if x <= t[-1] and np.interp(x, t, lo) > 0.1]
    cfg = Trial(ring=ring, **BASE)
    rows = FilmTransport(cfg).run((case.f.r * a, t, h), times)
    print(job, round(t[-1], 4), round(min(lo), 4), round(rows[-1]["nm"], 4), flush=True)
    return [
        dict(ring=ring, pC=q, n=n, minGap=np.interp(r["t"], t, lo), **r) for r in rows
    ]


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--jobs", type=int, default=2)
    args = cli.parse_args()
    cases = [(r, q, 2160) for r in range(2) for q in (0, 1, 10, 20, 30, 40)]
    cases += [(1, q, 2880) for q in (0, 30, 40)]
    with ProcessPoolExecutor(args.jobs) as pool:
        rows = sum(pool.map(compute, cases), [])
    csvfile("oxygen-pull", rows)
    write("oil-pull", rows)


if __name__ == "__main__":
    main()
