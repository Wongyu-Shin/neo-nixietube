"""Separate resolved waves from local contact deformation by static condensation."""

from math import pi
import numpy as np
from scipy.sparse.linalg import splu
from .contact import GAMMA, A, R


def patches(s, count):
    """Nodal loads of unit total force on equal sectors in the model half."""
    n = len(s.inner) - 1
    x = np.arange(n) / n
    out = np.zeros((s.n, count))
    for j in range(count):
        a = np.clip((j / count - x) * n, 0, 1)
        b = np.clip(((j + 1) / count - x) * n, 0, 1)
        last = (b * b - a * a) * (0.5 * count / n)
        out[s.inner[1:], j] += last
        out[s.inner[:-1], j] += (b - a) * count / n - last
    np.testing.assert_allclose(out.sum(axis=0), 1, atol=1.0e-12)
    np.testing.assert_allclose(out.mean(axis=1), s.ins / (pi * s.a), atol=1.0e-12)
    return out


def full(s, count=6, applied=True, base=None):
    """m/N. Unit forces include the reflected half of each patch."""
    b = patches(s, count)
    _, K = s.forces(s.rest if base is None else base)
    inner = np.setdiff1d(np.arange(s.n), s.outer)
    rhs = np.column_stack((b, s.vol))
    Y = np.zeros_like(rhs)
    Y[inner] = splu(K[inner, :][:, inner]).solve(rhs[inner])
    w = Y[:, -1]
    Y = Y[:, :-1]
    Y = (Y - np.outer(w, s.vol @ Y / (s.vol @ w))) * 0.5
    C = b.T @ Y
    if applied:
        # Preserve the small-signal differential compliances of the arcs.
        # Match the response to a common force over the complete interval.
        lo = s.solve(np.cos(np.radians(A)), held=s.rest, seed=s.rest)[0]
        hi = s.solve(np.cos(np.radians(R)), held=s.rest, seed=s.rest)[0]
        force = 2 * pi * s.a * GAMMA * (np.cos(np.radians(R)) - np.cos(np.radians(A)))
        g = (hi - lo) / force
        u = Y.mean(axis=1)
        Y += np.outer(g, g @ b / (s.ins @ g) * (pi * s.a)) - np.outer(
            u, u @ b / (s.ins @ u) * (pi * s.a)
        )
        C = b.T @ Y
        np.testing.assert_allclose(Y.mean(axis=1), g, atol=1.0e-10)
    np.testing.assert_allclose(C, C.T, atol=1.0e-10)
    assert np.linalg.eigvalsh(C).min() > 0
    return C, b, Y


def observed(q, x, a, count, n=96):
    """Average height over the actual arc in each sector of the half cup."""
    u = (np.arange(count * n) + 0.5) * pi / (count * n)
    z = (x + a * np.exp(1j * u)) * 0.001
    r = np.abs(z)
    if np.max(r) >= q.x[-1]:
        raise ValueError("tip outside the metal")
    m = np.searchsorted(q.x, r, side="right") - 1
    t = (r - q.x[m]) / (q.x[m + 1] - q.x[m])
    a0 = np.cos(np.outer(np.angle(z), np.arange(q.n)))
    modes = q.modes[:, m] * (1 - t[:, None]) + q.modes[:, m + 1] * t[:, None]
    T = (a0[:, :, None] * modes.transpose(1, 0, 2)).reshape(count, n, q.n, q.l).mean(axis=1)
    free = T / q.freq[None, :, :]
    edge = q.modes[:, -1] / q.freq
    rel = (
        free
        - np.einsum("cmb,mb->cm", free, edge)[:, :, None]
        * edge[None, :, :]
        / np.sum(edge**2, axis=1)[None, :, None]
    )
    mat = rel.reshape(count, -1)
    return T.reshape(count, -1), (rel / q.freq[None, :, :]).reshape(count, -1), mat @ mat.T


def couple(q, shape, count=6, match=True):
    fullC, b, sol = full(shape, count, match)
    T, _, K = observed(q, shape.x, shape.a, count)
    left = fullC - K
    assert np.linalg.eigvalsh(left).min() > 0
    return T, left, fullC, b, sol
