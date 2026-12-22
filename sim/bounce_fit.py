"""Worst-case readout for the fall / rebound charge difference.

The surface receives the opposite charge, of one sign, anywhere within
the patch. At fixed geometry, uncertainty in the radial distribution is
the convex hull of the nodal responses including the exact cutoff point.
All other extrema apply to the listed geometry samples, not a continuum.
"""

from __future__ import annotations
from dataclasses import dataclass
from itertools import product
import numpy as np
from scipy.optimize import linprog
from .bounce import Drop, Mesh, Vessel, Solution


@dataclass(frozen=True)
class Bounds:
    incoming: float = 10.0  # abs(pC)
    old: float = 1.0  # total variation in pC, stationary on the whole floor
    channel: float = 0.01  # abs(pC), an error on each difference reading
    bias: float = 0.001  # fixed |V| of each channel relative to shield


@dataclass(frozen=True)
class Samples:
    # Axes: volume group, geometry, [floor radius or terminal], electrode
    metal: np.ndarray
    old: np.ndarray
    cap: np.ndarray
    signal: np.ndarray
    rows: tuple

    @staticmethod
    def build(sets: list[list[Solution]], radius=2.0, rows=()):
        r = sets[0][0].r
        if not (0 < radius <= r[-1]):
            raise ValueError("patch larger than floor")
        k = np.searchsorted(r, radius)
        f = (radius - r[k - 1]) / (r[k] - r[k - 1])
        metal = np.array([[s.metal for s in group] for group in sets])
        old = np.array([[s.glass for s in group] for group in sets])
        cap = np.array([[s.C for s in group] for group in sets])
        rim = (1 - f) * old[:, :, k - 1 : k] + f * old[:, :, k : k + 1]
        sig = np.concatenate((old[:, :, :k], rim), 2) - metal[:, :, None, :]
        return Samples(metal, old, cap[:, :, 1:], sig, rows)

    def envelope(self, w):
        """Support vectors for independent upper bounds. The two frames
        can have any shapes in a group, but the same equal-volume radius.
        Each signed difference below is ordered to maximise w dot v.
        """

        def spread(X):
            y = X @ w
            i, j = np.unravel_index(np.argmax(np.ptp(y, axis=1)), (len(X), X.shape[2]))
            p = y[i, :, j]
            return X[i, np.argmax(p), j] - X[i, np.argmin(p), j]

        # Maximize L1 of capacitance differences over the two frame indices
        # exactly via the 2^(m-1) sign vectors, with shield fixed at zero.
        bits = np.array(
            [(1, *b) for b in product((-1, 1), repeat=self.cap.shape[2] - 1)]
        )
        proj = (self.cap @ w) @ bits.T
        a, b = np.unravel_index(np.argmax(np.ptp(proj, axis=1)), (len(proj), len(bits)))
        y = proj[a, :, b]
        dc = bits[b] @ (self.cap[a, np.argmax(y)] - self.cap[a, np.argmin(y)])
        return np.array([spread(self.metal[:, :, None, :]), spread(self.old), dc])

    def gain(self, w):
        p = self.signal @ w
        return float(np.min(p)), float(np.max(p))


# Columns in a layout connect electrodes to the same preamplifier. These
# masks do not change the geometry. Other pads are held at virtual ground.
LAYOUTS = {
    "disk": ((1,),),
    "floor": ((1, 2),),
    "band": ((3,),),
    "sleeve": ((3, 4, 5),),
    "two": ((1, 2), (3,)),
    "twoHigh": ((1, 2), (4,)),
    "three": ((1,), (2,), (3,)),
    "all": ((1,), (2,), (3,), (4,), (5,)),
}


def layout(name, n=6):
    return np.stack([np.isin(np.arange(n), term) for term in LAYOUTS[name]], 1).astype(
        float
    )


def assess(samples, weights):
    """Return interval quantities in the same scale as the channel weights."""
    w = np.asarray(weights)
    lo, hi = samples.gain(w)
    d = samples.envelope(w) @ w
    return dict(
        lo=lo, hi=hi, approach=float(d[0]), memory=float(d[1]), offset=float(d[2])
    )


def evaluate(samples, name, x, bounds=Bounds()):
    w = layout(name) @ x
    details = assess(samples, w)
    loss = np.array(
        [
            details["approach"] * bounds.incoming,
            details["memory"] * bounds.old,
            details["offset"] * bounds.bias,
            np.linalg.norm(x, ord=1) * bounds.channel,
        ]
    )
    if details["lo"] <= 0:
        raise ValueError("no sign guarantee")
    floor = 2 * loss.sum() / details["lo"]
    return dict(
        **details,
        loss=loss.tolist(),
        floor=float(floor),
        x=np.asarray(x).tolist(),
        w=w.tolist(),
    )


def optimize(samples, name, bounds=Bounds()):
    """Minimize the sum of box error bounds for minimum step gain >= 1.
    Add one worst-case supporting plane per iteration. The lower bound is
    the LP optimum and the upper bound a feasible real weight vector.
    """
    L = layout(name)
    m = L.shape[1]
    g = samples.signal.reshape(-1, L.shape[0]) @ L
    unit = np.eye(m)
    A = list(
        np.block([[unit, -unit, np.zeros((m, 1))], [-unit, -unit, np.zeros((m, 1))]])
    )
    b = [0.0] * (m * 2)
    idx = np.argmax(np.linalg.norm(g, axis=1))
    A.append(np.r_[-g[idx], np.zeros(m + 1)])
    b.append(-1.0)
    costs = np.r_[np.zeros(m), np.full(m, bounds.channel), 1.0]
    coef = np.array([bounds.incoming, bounds.old, bounds.bias])
    for _ in range(100):
        lp = linprog(
            costs,
            A_ub=A,
            b_ub=b,
            bounds=[(None, None)] * m + [(0, None)] * (m + 1),
            method="highs",
            options={
                "primal_feasibility_tolerance": 1e-9,
                "dual_feasibility_tolerance": 1e-9,
            },
        )
        if not lp.success:
            return None
        x = lp.x[:m]
        g0 = g @ x
        plane = coef @ samples.envelope(L @ x) @ L
        if g0.min() >= 1.0 - 2e-8 and plane @ x <= lp.x[-1] + 2e-8:
            result = evaluate(samples, name, x / g0.min(), bounds)
            if abs(result["floor"] - 2 * lp.fun) > 1e-5:
                raise ArithmeticError("LP bound not attained")
            return result
        if g0.min() < 1.0 - 2e-8:
            A.append(np.r_[-g[np.argmin(g0)], np.zeros(m + 1)])
            b.append(-1.0)
        if plane @ x > lp.x[-1] + 2e-8:
            A.append(np.r_[plane, np.zeros(m), -1.0])
            b.append(0.0)
    raise ArithmeticError("LP cutting plane limit")


def family(
    cell=Vessel(),
    d=2.0,
    dz=0.05,
    stretch=(0.75, 1.0, 1.25),
    radii=(0.95, 0.98, 1.01),
    h=0.18,
    flip=False,
    patch=2.0,
    offsets=(-1.0, 0.0, 1.0),
):
    cases = tuple(product((d + dz * z for z in offsets), stretch))
    sets = [
        [Mesh(cell, Drop(y, t, a), h, flip).solution()[0] for y, t in cases]
        for a in radii
    ]
    return Samples.build(sets, patch, cases)
