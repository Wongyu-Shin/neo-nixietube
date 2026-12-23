"""Dual-tap certificate and counterexample, all energies in microjoules.
No restriction on the sign or amount of free charge on the moving body.
"""

import numpy as np


def coefficients(record):
    """|C_id| sqrt(2e6/C_dd) in pC per sqrt(microjoule), with C in pF."""
    return abs(np.array(record["body"])) * np.sqrt(2.0e6 * record["cap"])


def certificate(y, gain, energy=130.0, noise=0.1, prior=0.0, maximum=1.0, floor=None):
    """Bounds for current wall charge, not the charge initially created.
    gain bounds start + end coefficient magnitudes, prior bounds each
    starting wall reading, noise includes differencing and timing.
    """
    y = np.asarray(y, dtype=float)
    gain = np.asarray(gain, dtype=float)
    if (
        y.shape != (2,)
        or gain.shape != (2,)
        or not np.all(np.isfinite([*y, *gain, energy, noise, prior, maximum]))
        or min(*gain, energy, noise, prior) < 0
        or not 0 < maximum <= 1
    ):
        raise ValueError("bounds")
    if floor is not None and not (0 < floor <= min(2 * maximum, 1.0)):
        raise ValueError("coverage")
    cost = gain * np.sqrt(energy) + noise + prior
    lo = y - cost
    hi = y + cost
    pos = max(0.0, max(lo)) / maximum
    neg = max(0.0, max(-hi)) / maximum
    # If signs are opposite, no single-sign upper bound applies.
    div = np.maximum(0.0, abs(y) - noise - prior)
    t = np.divide(div, gain, out=np.full_like(y, np.inf), where=gain > 0) ** 2
    t[div == 0] = 0
    fake = min(t) if y[0] * y[1] < 0 else 0.0
    upper = (abs(sum(y)) + sum(cost)) / floor if floor and min(pos, neg) == 0 else None
    return dict(
        cost=cost.tolist(),
        lo=lo.tolist(),
        hi=hi.tolist(),
        pos=pos,
        neg=neg,
        minimum=fake,
        upper=upper,
    )


def profile(cut=1, width=10, pattern="pair"):
    """Rows are individual rails. Columns are 1 mm bins of release position."""
    i = np.arange(-30, 30)
    one = np.ones(60)
    strip = ((i >= cut - width) & (i < cut)).astype(float) - (
        (i >= cut) & (i < cut + width)
    ).astype(float)
    if not -30 <= cut - width < cut < cut + width <= 30:
        raise ValueError("extent")
    return np.array(
        dict(pair=(strip, strip), uniform=(one, one), opposite=(one, -one))[pattern]
    )


def pickup(r, p, q0=0.0, life=None):
    """A prescribed wall pattern may subsequently leak to a remote sink.
    q0 in pC, life is a travel distance in mm. The metal does not receive
    the charge lost through the wall in this particular forward model.
    """
    if "bands" not in r:
        return np.asarray(r["body"]) * q0, q0, q0 / r["cap"]
    w = np.asarray(r["bands"])
    n = w.shape[-1]
    if n > 60:
        raise ValueError("outside nominal travel")
    a = np.asarray(p)[:, :n]
    q = q0 - 0.5 * r["width"] * a.sum()
    if life is not None:
        if life <= 0:
            raise ValueError("decay")
        a = a * np.exp(-(n - 0.5 - np.arange(n)) / life)
    wall = np.einsum("ick,ik->c", w, a)
    return wall[:2] + np.array(r["body"]) * (q + wall[2]), q, (q + wall[2]) / r["cap"]


def kernel(r):
    """Map the common density on both rails to the final pair including body charge."""
    w = np.array(r["bands"]).sum(axis=0)
    return w[:2] + np.outer(r["body"], w[2] - r["width"])


def blind(r):
    """A four-stripe signed distribution invisible to two taps and net charge."""
    basis = np.zeros((4, 60))
    for j in range(4):
        basis[j, 21 + j * 5 : 26 + j * 5] = 1
    m = np.vstack([kernel(r) @ basis.T, basis.sum(axis=1)])
    _, s, v = np.linalg.svd(m, full_matrices=True)
    h = v[-1]
    h *= np.sign(h[0]) / max(abs(h))
    if min(s) < 1.0e-5 or max(abs(m @ h)) > 1.0e-10:
        raise ArithmeticError("null pattern")
    return h, np.tile(h @ basis, (2, 1))


def cover(r, width=10):
    return dict(r["skin"]["marks"])[width]
