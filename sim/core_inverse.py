"""Recoverability of wall density in the presence of arbitrary body charge.
Every 1 mm step leaves another band. One row per channel, per pose.
"""

import numpy as np
from .core_runs import LEADS, SPAN


def matrices(rows):
    """Return B multiplying 61 unknown charges, K multiplying 60 densities.
    Rows of data are actual electrode charge changes with sign reversed.
    """
    if [r["sample"]["x"] for r in rows] != list(SPAN):
        raise ValueError("expected all 61 positions in order")
    idx = np.flatnonzero(np.any([r["body"] for r in rows], axis=0))
    count = len(idx)
    if count == 0:
        raise ValueError("no lead")
    b = np.zeros((60, count, 61))
    k = np.zeros((60, count, 60))
    for i, r in enumerate(rows[1:]):
        b[i, :, i + 1] = np.array(r["body"])[idx]
        b[i, :, 0] = -np.array(rows[0]["body"])[idx]
        for j, num in enumerate(idx):
            k[i, j, : i + 1] = np.array(r["bands"][LEADS[num]]) * r["width"]
    return b.reshape(-1, 61), k.reshape(-1, 60)


def transfer(h, a):
    # Orthogonal projector onto the left nullspace of every body-charge
    # trajectory. Rank test precedes inversion to avoid fitting roundoff.
    p = np.eye(len(h)) - h @ np.linalg.pinv(h, rcond=1e-11)
    r = p @ a
    s = np.linalg.svd(r, compute_uv=False)
    if s[-1] <= 1e-10 * np.linalg.norm(a, 2):
        raise ValueError("unobservable")
    d = np.linalg.pinv(r, rcond=1e-11) @ p
    if np.max(abs(d @ a - np.eye(a.shape[1]))) > 1e-7 or np.max(abs(d @ h)) > 1e-7:
        raise ArithmeticError("inverse")
    return d, s


def blocks(k, edges):
    if edges[0] != -30 or edges[-1] != 30 or min(np.diff(edges)) < 1:
        raise ValueError("missing interval")
    return np.column_stack(
        [k[:, a + 30 : b + 30].sum(axis=1) for a, b in zip(edges, edges[1:])]
    )


def recover(rows, alt, edges):
    h, k = matrices(rows)
    a = blocks(k, edges)
    d, s = transfer(h, a)
    result = dict(
        cuts=list(edges),
        condition=s[0] / s[-1],
        singular=s.tolist(),
        errorPerPC=abs(d).sum(axis=1).tolist(),
        profile=abs(d @ k).sum(axis=1).tolist(),
    )
    if alt:
        h2, k2 = matrices(alt)
        # Worst-case bias under independent |q_body| <= 40 pC at
        # every pose and |sigma| <= 1 for every assumed segment.
        result["stepMismatch"] = (
            abs(d @ blocks(k2, edges) - np.eye(len(d))).sum(axis=1).tolist()
        )
        result["bodyMismatch"] = (40 * abs(d @ h2).sum(axis=1)).tolist()
    return result


def cases():
    for n in (1, 2, 3, 4, 6, 10, 12):
        yield tuple(range(-30, 31, 60 // n))
    yield (-30, -6, 6, 30)
    yield (-30, -8, 0, 8, 30)
    yield (-30, -10, -5, 0, 5, 10, 30)


def traces(rows, density, q0=0.0, lifetime=None):
    """Sigma in pC/mm². One frame per mm. Any lost wall charge is
    neutralized locally; it is not assigned back to the droplet.
    Lifetime is measured in travelled mm for a constant speed.
    """
    d = np.asarray(density)
    if d.shape != (60,) or (lifetime is not None and lifetime <= 0):
        raise ValueError("profile")
    h, k = matrices(rows)
    q = q0 - rows[0]["width"] * np.r_[0.0, np.cumsum(d)]
    leads = len(h) // 60
    lag = np.arange(1, 61)[:, None] - np.arange(60)[None, :] - 0.5
    remain = 1 if lifetime is None else np.exp(-np.maximum(0.0, lag) / lifetime)
    coefficients = np.broadcast_to(d * remain, (60, 60))
    wall = np.einsum("ijk,ik->ij", k.reshape(60, leads, 60), coefficients)
    signal = (h @ q).reshape(60, leads) + wall
    return signal, q
