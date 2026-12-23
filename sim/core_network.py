"""Two input capacitance matrix of the open section and the coaxial tails.
The connected left sleeves and outer shield are at zero. Charges in pC.
"""

import argparse
from multiprocessing import get_context
from .core_runs import carrier, coax, SPAN
from .core_field import Solver
from .core_report import table, save
import numpy as np


def lookup(x):
    p = carrier("soda", "window", x)
    s = Solver(p)
    names = ("wire", "right")
    c = np.column_stack(
        [
            [s.balance(w)[key] for key in names]
            for w, _ in (s.weight(name) for name in names)
        ]
    )
    left, right = coax(p)
    c += np.array([[left + right, -right], [-right, right]])
    residual = abs(c[0, 1] - c[1, 0])
    if (
        residual > 1.0e-7
        or min(np.linalg.eigvalsh(c)) < 0.1
        or min(c.sum(1)) < 0
        or c[0, 1] > 0
    ):
        raise ArithmeticError(c)
    return dict(
        mm=x,
        C_pF=c[0, 0],
        R_pF=c[1, 1],
        mutual_pF=-0.5 * (c[0, 1] + c[1, 0]),
        symmetry=residual,
    )


def main(jobs):
    with get_context("spawn").Pool(jobs) as pool:
        entries = list(pool.map(lookup, list(SPAN)))
    table("coupling", entries)
    save("coupling", entries)
    print(entries[37])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=1)
    main(parser.parse_args().jobs)
