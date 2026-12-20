"""Electrostatic check independent of the Paschen fit. Run after review.py.
A 2-D slice with aligned strokes. Isolated conductors have zero net flux.
The capacitance coefficients are per unit length, with permittivity divided out.
"""

from pathlib import Path
import json
from itertools import combinations
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu

folder = Path(__file__).resolve().parents[1] / "web/app/lab"


def coefficients(slots, step):
    planes = [i + j for i, j in enumerate(slots)]
    length = 1.5 * (9 + len(slots))
    x, y = np.meshgrid(
        np.arange(-5, 5 + step / 2, step), np.arange(-2, length + 2 + step / 2, step)
    )
    labels = np.full(x.shape, -1)
    n = 0
    for i in range(10 + len(slots)):
        band = abs(y - i * 1.5) < 0.10001
        if i in planes:
            # Five sectioned mesh wires, electrically tied.
            labels[band & (abs(x - 2 * np.round(x / 2)) < 0.10001)] = 10
        else:
            labels[band & (abs(x) < 0.40001)] = n
            n += 1
    free = labels < 0
    labels[free] = np.arange(free.sum()) + 11
    # No edge crosses the outer boundary: zero normal flux there.
    a = np.r_[labels[:-1].ravel(), labels[:, :-1].ravel()]
    b = np.r_[labels[1:].ravel(), labels[:, 1:].ravel()]
    one = np.ones(a.size)
    graph = coo_matrix(
        (np.r_[one, one, -one, -one], (np.r_[a, b, a, b], np.r_[a, b, b, a]))
    ).tocsc()
    # Eliminate the gas nodes once, then float the nine inactive strokes.
    coupling = graph[11:, :11]
    solution = splu(graph[11:, 11:]).solve(coupling.toarray())
    matrix = graph[:11, :11].toarray() - coupling.T @ solution
    assert np.max(abs(matrix.sum(axis=1))) < 1e-8
    assert np.max(abs(matrix - matrix.T)) < 1e-8
    result = []
    for active in range(10):
        floating = [i for i in range(10) if i != active]
        potentials = np.zeros(11)
        potentials[10] = 1
        potentials[floating] = np.linalg.solve(
            matrix[np.ix_(floating, floating)], -matrix[floating, 10]
        )
        flux = matrix @ potentials
        assert (
            np.max(abs(flux[floating])) < 1e-8 and abs(flux[active] + flux[10]) < 1e-8
        )
        result.append(round(float(flux[10]), 6))
    return result


if __name__ == "__main__":
    screens = json.loads((folder / "evidence.json").read_text())["screens"]
    # Two distinct insertion positions among eleven, with no mesh sharing a slot.
    sweep = []
    for count in (1, 2):
        for loc in combinations(range(11), count):
            q = coefficients(loc, 0.1)
            sweep.append(
                dict(
                    locations=loc,
                    ratio=min(q) / max(q),
                    weakest=min(q),
                    meanScreens=sum(10 - i for i in loc) / 10,
                )
            )
    sweep.sort(key=lambda row: -row["ratio"])
    print("Best by ratio:", sweep[:5], flush=True)
    (folder / "sweep.json").write_text(json.dumps(sweep, indent=2) + "\n")
    rows = []
    for s in screens:
        loc = s["locations"]
        coarse = np.array(coefficients(loc, 0.1))
        fine = np.array(coefficients(loc, 0.05))
        delta = float(np.max(abs(coarse - fine) / fine))
        print(loc, fine.min(), fine.max(), fine.min() / fine.max(), delta, flush=True)
        rows.append(dict(locations=loc, flux=fine.tolist(), sensitivity=delta))
    (folder / "field.json").write_text(json.dumps(rows, indent=2) + "\n")
