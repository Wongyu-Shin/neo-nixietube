"""Search for correlated alignment failures of the paired back marks."""

import numpy as np
from scipy.optimize import differential_evolution
from .bowl_aperture import disk
from .bowl_spots import artwork, metal, assess
from .bowl_report import save, table


def trial(limit, side, field, forms, arc):
    def score(z, level=6):
        index = min(123, 96 + int(14 * (z[11] + 1))) - 27
        pair = forms[index], arc[index]["deg"]
        v = assess(field[level], z[:11], z[12:] * limit, 0.0, 14.48, pair)
        return v[0] if side == 0 else -v[6]

    sol = differential_evolution(
        score,
        [(-1.0, 1.0)] * 14,
        popsize=5,
        init="sobol",
        maxiter=14,
        polish=False,
        tol=0.0,
        seed=51298 + side,
        atol=0.0,
    )
    check = score(np.sign(sol.x))
    best = sol.x if sol.fun < check else np.sign(sol.x)
    top = sol.population[sol.population_energies.argsort()[:8]]
    explore = [best, sol.x, np.sign(sol.x), *top, *np.sign(top)]
    z = min(explore, key=lambda q: score(q, 9))
    values = [score(z, L) for L in (6, 9, 11, 13)]
    return dict(
        reg=limit,
        side=side,
        n=int(sol.nfev),
        low=sol.fun,
        power=values,
        margin=values[-1],
        **{
            k: v
            for k, v in zip(
                (
                    "edge",
                    "x",
                    "z",
                    "d",
                    "turn",
                    "tilt",
                    "early",
                    "late",
                    "depth",
                    "stretch",
                    "print",
                    "shape",
                    "horizontal",
                    "vertical",
                ),
                z,
                strict=True,
            )
        },
    )


def main():
    forms = metal("shapes")["forms"]
    arc = metal("arc")["points"]
    choices = metal("inks")["choices"]
    field = {i: np.vstack(artwork(choices, disk(i))) for i in [6, 9, 11, 13]}
    out = []
    for limit in [0.0, 0.05, 0.10, 0.15, 0.20]:
        for s in (0, 1):
            row = trial(limit, s, field, forms, arc)
            print(limit, s, row["power"], flush=True)
            out.append(row)
    save("adverse", out)
    table("stress", [{k: v for k, v in row.items() if k != "power"} for row in out])


if __name__ == "__main__":
    main()
