"""Revisit pad geometry when transfer does not occur at a constant rate.

An impulse is 1 pC on the newly uncovered crescent of one 0.5 mm step.
Estimate the sum of the 40 impulses. The electronics still have two channels.
"""

import argparse
import csv
import json
from pathlib import Path
import numpy as np
from scipy.optimize import minimize

if __package__:
    from .paired import forward, response, POS, DATA, OUT, HELD
else:
    from paired import forward, response, POS, DATA, OUT, HELD


def basis(raw):
    columns = raw[2].transpose(2, 0, 1)
    return (columns - columns.mean(axis=1, keepdims=True)).reshape(
        -1, columns.shape[-1]
    )


def optimise(raw, noise=3.0, target=None, extra=()):
    """Chebyshev minimax design. Bound both sensitivity to precharge and
    maximum departure from unit response to a pulse anywhere in the track.
    """
    h = response(raw).reshape(-1, 2)
    transfer = basis(raw)
    assert np.max(abs(transfer.mean(axis=1) - h[:, 1])) < 1.0e-10
    target = np.ones(transfer.shape[1]) if target is None else target
    scale = target.mean()
    a = scale * np.linalg.pinv(h)[1]
    if np.linalg.norm(a) > noise:
        return None
    A = transfer.T
    goal = target.copy()
    if extra:
        rows = [np.stack((m[:, 0], m[:, 1])) for m in extra]
        A = np.vstack([A, *rows])
        goal = np.r_[goal, np.tile([0.0, scale], len(rows))]
    n = len(a)
    start = np.r_[a, max(abs(A @ a - goal))]
    # Scale the zero-target columns so that 1% precharge cross-talk
    # carries the same penalty as 5% single-crescent gain error.
    if extra:
        A[len(target) :: 2] *= 5
    start[-1] = max(abs(A @ a - goal))
    E = np.c_[h.T, np.zeros(2)]
    G = np.c_[np.vstack([A, -A]), -np.ones(len(A) * 2)]
    b = np.r_[goal, -goal]
    grad = np.eye(1, n + 1, n)[0]

    def attempt(x0, tol):
        return minimize(
            lambda x: x[-1],
            x0,
            method="SLSQP",
            jac=lambda x: grad,
            constraints=[
                dict(type="eq", fun=lambda x: E @ x - [0.0, scale], jac=lambda x: E),
                dict(type="ineq", fun=lambda x: b - G @ x, jac=lambda x: -G),
                dict(
                    type="ineq",
                    fun=lambda x: noise**2 - x[:-1] @ x[:-1],
                    jac=lambda x: np.r_[-2 * x[:-1], 0.0],
                ),
            ],
            options={"ftol": tol, "maxiter": 400},
        )

    solution = attempt(start, 1e-8)
    if not solution.success:
        solution = attempt(solution.x, 1e-7)
    if not solution.success:
        raise ArithmeticError(solution.message)
    w = solution.x[:-1].reshape(2, -1)
    w -= w.mean(axis=1, keepdims=True)
    w = w.flatten()
    assert np.linalg.norm(w) <= noise + 1e-6
    assert np.max(abs(h.T @ w - [0.0, scale])) < 1.0e-6
    assert max(abs(A @ w - goal)) < solution.x[-1] + 1.0e-6
    return w


def geometry(inner, length, width):
    return dict(separation=2 * inner, extent=inner + length, width=width)


def search(folder):
    folder.mkdir(exist_ok=True, parents=True)
    log = []
    for inner in (0.5, 2.0, 3.5, 5.0, 6.5, 8.0, 9.5, 11.0):
        for length in (2.0, 4.5, 7.0, 10.0, 13.0):
            for width in (4, 6, 8, 12, 16):
                raw = forward(**geometry(inner, length, width))
                w = optimise(raw)
                score = None
                if w is not None:
                    gain = w @ basis(raw)
                    score = max(abs(gain - 1.0))
                rec = dict(inner=inner, length=length, width=width, error=score)
                log.append(rec)
                print(len(log), inner, length, width, score, flush=True)
                (folder / "search.json").write_text(json.dumps(log))
    return log


def window(n=40, shoulder=10):
    i = np.arange(n)
    return 0.5 - 0.5 * np.cos(np.pi * np.minimum(1, np.minimum(i, i[::-1]) / shoulder))


def finish(folder):
    survey = json.loads((folder / "search.json").read_text())
    assert len(survey) == 200
    best = min((r for r in survey if r["error"] is not None), key=lambda r: r["error"])
    records = json.loads((DATA / "paired.json").read_text())
    nominal = forward()
    T = basis(nominal)
    target = window()
    w = optimise(nominal, target=target)
    controls = [
        np.array(records["matrix"][k]).reshape(-1, 2)
        for k in records["train"]
        if k != "leak"
    ]
    robust = optimise(nominal, target=target, extra=controls)
    W = np.vstack([w, robust])
    original = np.array(records["weights"]).reshape(-1, 82)
    data = dict(
        geometry=best,
        tested=len(survey),
        feasible=sum(r["error"] is not None for r in survey),
        area=nominal[-1] * target.mean(),
        gain=(W @ T).round(8).tolist(),
        robustCurve=(original @ T).round(8).tolist(),
        target=target.round(8).tolist(),
        weights=W.round(10).tolist(),
        drift={},
    )
    # Distinguish the nominal grid effect from off-design combinations.
    for key, params in HELD.items():
        values = forward(**params)
        M = basis(values)
        b = W @ response(values).reshape(-1, 2)
        diff = np.max(abs(W @ M - target), axis=1)
        data["drift"][key] = np.column_stack([b, diff]).round(7).tolist()
    (DATA / "gate.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    with (OUT / "metal-positions.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "x_start_mm",
                "x_end_mm",
                "fit_gain",
                "mirror_gain",
                "minimax_gain",
                "target_window",
                "estimate_window",
                "robust_window",
            ]
        )
        for j in range(len(target)):
            writer.writerow(
                [POS[j], POS[j + 1], *(original @ T)[:, j], target[j], *(W @ T)[:, j]]
            )
    with (OUT / "metal-geometry.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(best))
        writer.writeheader()
        writer.writerows(survey)
    with (OUT / "metal-window.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            ["x_mm", "A_window", "B_window", "A_robust_window", "B_robust_window"]
        )
        for j, x in enumerate(POS):
            writer.writerow([x, *W.reshape(2, 2, -1)[:, :, j].ravel()])
    print(best, data["feasible"], data["area"], np.max(abs(W @ T - target), axis=1))
    print("Cross-geometry", np.abs(list(data["drift"].values())).max(axis=0))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--search", action="store_true")
    args = parser.parse_args()
    if args.search:
        search(args.directory)
    finish(args.directory)
