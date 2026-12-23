"""Constrained-height continuation of a drop on two horizontal rails."""

import numpy as np
from scipy.linalg import null_space, eigh
from .rail_cap import Tracks


def held(p, height, n=10, m=28):
    # Centre of the radial chart is a numerical choice, not a support.
    g = Tracks(p, 2 * n, 2 * m, center=height + 0.23)
    g.height = height
    z = g.solve(cycles=15, maxiter=360)
    return g, z


def stability(g, step=4e-6):
    """Constrained Hessian of E - pressure * V at constant gravity.

    Reflection in x reduces the full Hessian to two half-domains.
    A perturbation odd in x vanishes on the seam. An even one can move it.
    Only the even-in-x sector changes volume or axial first moment.
    Remove translation by fixing that moment, while allowing all z positions.
    """
    a = g.a0.ravel()
    full = np.eye(a.size)
    old = g.height
    g.height = None
    try:
        # Derivatives of the Lagrangian with respect to the two multipliers.
        p, y = g.p0, g.G[1]
        ref = g.eval(a)[1]
        try:
            g.p0 = p + 1
            dv = ref - g.eval(a)[1]
            g.p0 = p
            g.G[1] = y + 1
            dm = g.eval(a)[1] - ref
        finally:
            g.p0, g.G[1] = p, y
        H = np.array(
            [
                (g.eval(a + step * r)[1] - g.eval(a - step * r)[1]) / (2 * step)
                for r in full
            ]
        )
    finally:
        g.height = old
    result = {"reciprocity": np.max(np.abs(H - H.T))}
    H = (H + H.T) / 2
    index = np.arange(a.size)
    refl = index.reshape(-1, g.M)[:, np.r_[0, g.M - 1 : 0 : -1]].ravel()
    for xodd in (False, True):
        for yodd in (False, True):
            keep = index < refl if yodd else index <= refl
            if xodd:
                keep[-g.M :] = False
            sub = full[:, keep] + (-1 if yodd else 1) * full[:, refl[keep]]
            sub /= np.linalg.norm(sub, axis=0)
            if not xodd:
                constraint = dm if yodd else dv
                sub = sub @ null_space(constraint[None] @ sub)
            eig = eigh(sub.T @ H @ sub, subset_by_index=(0, 1), eigvals_only=True)
            label = ("x" if xodd else "X") + ("y" if yodd else "Y")
            result[label] = eig[0]
            if not (xodd or yodd):
                result["XYnext"] = eig[1]
    return result
