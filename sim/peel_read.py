"""Forward and inverse signals for a retreating contact.

Project independent liquid voltage at *every* instant and a per-channel
offset and linear drift out of the charge-domain measurements. No Gaussian
noise assumption is needed for the absolute error certificate.
"""

from dataclasses import dataclass
import numpy as np
from scipy.optimize import isotonic_regression

from .peel_field import solve, Reading, Substrate, designs

SAMPLE = (80, 112, 144, 176, 208, 232, 248, 260, 268, 272, 274, 275, 276, 280, 288)
TAU = (1.0, 5.0, 20.0, 80.0, np.inf)


@dataclass
class History:
    time: np.ndarray
    radius: np.ndarray
    recorded: np.ndarray


def history(rows):
    r = [p for p in rows if p["i"] >= 80]
    if [p["i"] for p in r] != list(range(80, 289)):
        raise ValueError("Movie 2 frames 80..288 required")
    a = np.asarray([p["base"] for p in r])
    fit = isotonic_regression(a, increasing=False).x
    return History(np.array([p["time"] for p in r]), np.sqrt(fit / np.pi), a)


def survival(h, i, tau):
    """Constant release rate on each frame interval, followed by first-order loss."""
    dt = np.diff(h.time)
    age = h.time[i - 80] - h.time[1:]
    k = np.atleast_1d(tau).astype(float)[:, None]
    if np.min(k) <= 0 or not np.all(k > 0):
        raise ValueError("positive retention times only")
    u = dt / k
    mean = -np.expm1(-u) / np.where(u == 0, 1.0, u)
    return np.where(
        age < 0, 0.0, np.exp(-np.maximum(0, age) / k) * np.where(u == 0, 1.0, mean)
    )


def source_charge(h, i, tau):
    """pC remaining per 1 microcoulomb/m^2 of original charge, before coupling."""
    return survival(h, i, tau) @ (-np.diff(h.radius**2) * np.pi)


def compress(s, h, i, tau):
    # Compress the large front mesh to one row per retention time
    # before optimising many alternative back patterns.
    out = Reading(s.grid, s.C, s.w).primitive(h.radius)
    w = survival(h, i, tau) @ np.diff(out, axis=0)
    return type(s)(s.radius, None, s.C, w, s.size, s.residual)


def basis(measurements, edges, slot=0.1):
    rows = [m.pads(edges, slot) for m in measurements]
    c = np.array([q.C[2:, 1] for q in rows])
    x = np.stack([q.w[:, 2:] for q in rows], axis=1)
    return c, x


def matrix(c, t, drift=True, metal=True):
    """Columns for unknown absolute offsets, linear drifts and liquid potentials."""
    n, m = c.shape
    if n != len(t) or n < 2 or np.any(np.diff(t) <= 0):
        raise ValueError("Need strictly increasing sample times")
    j = np.tile(np.eye(m), (n, 1))
    columns = [j]
    if drift:
        columns.append(j * np.repeat((t - t.mean()) / np.ptp(t), m)[:, None])
    if metal:
        columns.append(np.repeat(np.eye(n), m, axis=0) * c.ravel()[:, None])
    return np.column_stack(columns)


def reject(signal, c, t, drift=True, metal=True):
    a = matrix(c, t, drift, metal)
    x = signal.reshape(-1, c.size).T
    return (x - a @ np.linalg.lstsq(a, x, rcond=1.0e-10)[0]).T.reshape(signal.shape)


def readout(signal, c, t, drift=True, metal=True):
    z = reject(signal, c, t, drift, metal)
    strength = np.linalg.norm(z, axis=(-2, -1))
    d = strength[..., None, None]
    w = z / np.where(d > 1.0e-8, d * d, np.inf)
    error = np.sum(abs(w), axis=(-2, -1))
    return strength, w, np.where(strength > 1.0e-8, error, np.inf)


def optimize(frames, h, slot=0.1):
    times = h.time[np.array(SAMPLE) - 80]
    slim = [compress(frames[i], h, i, TAU) for i in SAMPLE]
    scores = []
    for m in range(2, 6):
        for e in designs(m):
            c, x = basis(slim, e, slot)
            strength, _, error = readout(x, c, times)
            scores.append(dict(n=m, edges=e, strength=strength, error=error))
    # Robust relative SNR across the lifetime grid for equal white input noise.
    best = np.max(np.stack([d["strength"] for d in scores]), axis=0)
    for row in scores:
        row["fraction"] = np.min(row["strength"] / best)
    ranked = [
        max([r for r in scores if r["n"] == m], key=lambda d: d["fraction"])
        for m in range(2, 6)
    ]
    return scores, ranked


def front(rows, b=Substrate(), which=SAMPLE):
    return {i: solve(rows[i]["p"], b) for i in which}
