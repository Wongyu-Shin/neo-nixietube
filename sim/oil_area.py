"""Bound the whole area with oil thinner than a given level.

The unknown is a nonnegative distribution over gap and nuisance state.
A dual certificate is deliberately short: integrate a pointwise linear
inequality once over the field of view. No symmetry, curvature or
deconvolution assumption is required in the inverse calculation.
"""

from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations
import numpy as np
from scipy.optimize import linprog

from .oil_light import ANGLES, VIEW, ERR, TOL, REF, make, variants, observed

LEVELS = np.array([10.0, 50.0, 100.0, 200.0, 300.0, 400.0, 500.0, 700.0, 900.0, 1100.0])
TRAIN = np.unique(
    np.r_[
        np.arange(0, 201, 4),
        np.arange(200, 1100, 6),
        np.arange(1100, 2700, 20),
        np.arange(2700, 5501, 100),
        LEVELS,
    ]
)
HORIZON = 6000.0
SCENES = [(i, t) for i in [0, 1] for t in (10800, 28800, 86400)]


@dataclass
class Table:
    gap: np.ndarray
    support: np.ndarray
    start: np.ndarray

    @staticmethod
    def from_loss(model, steps=TRAIN):
        a = model.table(steps)
        gap = np.tile(steps, a.shape[0])
        f = a.transpose(0, 2, 1).reshape(len(gap), -1)
        # The nominal state alone gives an initial relaxation.
        return Table(gap, np.ascontiguousarray(f), np.arange(len(steps)))


def budget(y, err=ERR, rel=TOL):
    return err + np.abs(y) * rel


def score(samples, cut, weights, sign=1):
    values = samples.support @ weights
    return (
        np.where(samples.gap <= cut if sign > 0 else samples.gap < cut, sign, 0.0)
        - values
    )


def fit(samples, obs, cut, columns=None, sign=1, err=ERR, rel=TOL):
    choices = np.arange(len(obs)) if columns is None else np.asarray(columns, int)
    n = len(choices)
    y = obs[choices]
    e = budget(y, err, rel)
    objective = np.r_[VIEW**2, y + e, -y + e]
    active = samples.start
    if not np.any(samples.gap[active] == cut):
        raise ValueError("include threshold in support")
    w = np.zeros(len(obs))
    for iteration in range(60):
        # sign=+1 bounds the indicator from above, -1 bounds its negative.
        # Both sides of the threshold must hold for a continuous test function.
        a = samples.support[active][:, choices]
        h = samples.gap[active]
        j = np.where(h <= cut if sign > 0 else h < cut, sign, 0.0)
        matrix = np.column_stack((-np.ones(len(active)), -a, a))
        res = linprog(
            objective,
            A_ub=matrix,
            b_ub=-j,
            method="highs",
            options=dict(
                primal_feasibility_tolerance=1.0e-9, dual_feasibility_tolerance=1.0e-9
            ),
        )
        if not res.success:
            raise ValueError("measurements incompatible with sampled model")
        w[choices] = res.x[1 : n + 1] - res.x[n + 1 :]
        residual = score(samples, cut, w, sign) - res.x[0]
        if max(residual.max(), 0) < 2.0e-8:
            return res.x[0], w
        ids = np.argpartition(-residual, min(15, len(residual) - 1))[:16]
        active = np.unique(np.r_[active, ids[residual[ids] > 1.0e-8]])
    raise ArithmeticError("incomplete separation")


def apply(y, w, c, sign, err=ERR, rel=TOL):
    # Re-evaluate independently so any displayed weights can be checked.
    bound = VIEW**2 * c + np.dot(y, w) + np.dot(budget(y, err, rel), np.abs(w))
    return np.clip(sign * bound, 0.0, VIEW**2)


def screen():
    base = make([REF])
    a = Table.from_loss(make([REF] + variants("corners")))
    y = np.array([observed(base, i, t)[0] for i, t in SCENES])
    # Pick the near-area test on two 8-hour profiles; other times are holdouts.
    designs = []
    for k in (1, 2, 3, 4):
        for idx in combinations(range(len(ANGLES)), k):
            pair = []
            for j in (1, 4):
                offset, w = fit(a, y[j], 10.0, idx)
                pair.append(float(apply(y[j], w, offset, 1)))
            designs.append(
                dict(
                    k=k,
                    angles=" ".join(str(int(ANGLES[i])) for i in idx),
                    fixed=pair[0],
                    mobile=pair[1],
                    score=sum(pair),
                )
            )
    return sorted(designs, key=lambda q: q["score"])


def check_step(table, h, coefs, cuts, signs):
    # Deviation at each grid point, with the discontinuity assigned
    # to whichever side has the larger right-hand side.
    gap = np.asarray(h)
    values = coefs @ table
    hit = (gap[None, :] <= cuts[:, None]) & (
        (signs[:, None] > 0) | (gap[None, :] < cuts[:, None])
    )
    return np.maximum(0.0, (hit * signs[:, None] - values).max(axis=-1))


def continuous(model, weights, cut, sign, step=0.25, stop=HORIZON, batch=512):
    """Cover every nonnegative gap for each discrete optical state.

    Bound a chord by |f''| dx^2/8, then cover [stop, infinity)
    by monotonicity component by component. All jumps are mesh nodes.
    """
    if not np.allclose(cut / step, np.round(cut / step)) or stop <= max(cut):
        raise ValueError("threshold must be a mesh node before the tail")
    n = round(stop / step)
    if abs(n * step - stop) > 1e-10:
        raise ValueError("end point")
    edge = np.arange(n + 1) * step
    raw = np.zeros(len(cut))
    for start in range(0, len(edge), batch):
        h = edge[start : start + batch]
        spec = model.table(h)
        # Gaps on the mesh are exact; state and gap vary together.
        values = weights @ spec.transpose(1, 0, 2).reshape(len(weights[0]), -1)
        values = values.reshape(len(weights), len(spec), -1).min(axis=1)
        hit = (h[None, :] <= cut[:, None]) & (
            (sign[:, None] > 0) | (h[None, :] < cut[:, None])
        )
        raw = np.maximum(raw, (hit * sign[:, None] - values).max(axis=1))
    margin = (np.abs(weights) @ model.limit.T).max(axis=1) * (step**2 / 8.0)
    tail = (np.maximum(-weights, 0.0) @ model.tail(stop).T).max(axis=1)
    return raw, margin, tail, np.maximum(raw + margin, tail) + 1e-10
