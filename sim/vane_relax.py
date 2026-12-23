"""Can a time history distinguish two sources with the same dry potential?

Keep the shutter open. Chopped and static signals have the same free
charge response at the fully open instant. Only increments are required,
so each pickup may have its own offset and constant leakage current.
Units mm, pF, pC and normalized time x=t/tau_o.
"""

from __future__ import annotations
import numpy as np
from scipy.linalg import eigh
from scipy.optimize import linprog
from scipy.sparse import csr_matrix
from .oil_shutter import Glass, electrode, combined, window
from .oil_shell import tau

CLOCK = np.r_[0.0, np.geomspace(0.05, 16.0, 15)]
READ = 0.002
T = tau(2.76, 1.0)


class Record:
    def __init__(self, c=None, gap=1.0, seconds=28800.0, slot=None):
        obj = Glass(c or electrode(pitch=0.185))
        self.g = obj
        self.n = n = obj.n
        dry, lead = slot(obj, gap) if slot else window(obj, gap)
        oil = np.zeros_like(obj.G)
        oil[:n, :n] = obj.oil(seconds)
        self.oil = oil
        self.mat = obj.G + oil
        P = -np.linalg.solve(self.mat[:n, :n], self.mat[:n, n:]).T
        self.sources = np.zeros((len(self.mat), 5))
        self.sources[:n, :2] = obj.basis()[:, :2]
        self.sources[n:, 2] = P @ self.sources[:n, 1]
        self.sources[:n, 3] = obj.basis()[:, 2]
        self.sources[n, 4] = 1.0
        self.mat[n:, n:] += dry
        self.lead = combined(len(obj.cell.ends)) @ lead[:-1]
        self.cap = dry
        # Annulus-to-annulus conductance of the dry surface. Edge at r=12
        # is grounded. The central cell uses a regular linear shape function.
        r = obj.r
        edge = np.diff(np.eye(len(r)), axis=0)[:, :-1]
        sheet = np.pi * (r[1:] + r[:-1]) / np.diff(r)
        self.lateral = (edge.T * sheet) @ edge

    def spectral(self, ratio, film=0.0):
        """ratio = tau_g/tau_o. film = T_o / R_surface, in pF."""
        if ratio <= 0 or film < 0:
            raise ValueError("positive time scales")
        G = self.oil + self.g.G / ratio
        G[self.n :, self.n :] += film * self.lateral
        rate, U = eigh(G, self.mat, driver="gvd")
        if rate.min() < -1.0e-7:
            raise ArithmeticError("growth")
        return np.maximum(rate, 0.0), U

    def signal(self, ratio, t=CLOCK, film=0.0):
        rate, U = self.spectral(ratio, film)
        D = self.lead @ U[self.n :]
        v = np.exp(-np.asarray(t)[:, None] * rate)
        return ((v[:, None, :] * D[None, :, :]) @ U.T).reshape(-1, len(U))

    def block(self, ratio, t=CLOCK, film=0.0):
        f = self.signal(ratio, t, film)
        return np.c_[f @ self.sources[:, :2], f[:, self.n :]]

    def dry(self, ratio, t=CLOCK):
        return self.signal(ratio, t) @ self.sources


def baseline(times=CLOCK, linear=True):
    v = np.tile(np.eye(2), (len(times), 1))
    if not linear:
        return v
    return np.c_[v, v * np.repeat(times / times[-1], 2)[:, None]]


def fit(B, times=CLOCK, linear=True, include_bias=True):
    X = B[:, :3]
    if include_bias:
        X = np.c_[X, baseline(times, linear)]
    k = np.linalg.pinv(X, rcond=1.0e-8)[1]
    if np.max(abs(k @ X[:, :3] - [0, 1, 0])) > 0.00001:
        return None
    return k


def minimax(
    samples, times=CLOCK, read=READ, m=40.0, exterior=1.0, linear=True, rigid=True
):
    """Minimize the largest sum of independent error bounds. The internal
    footprint is prescribed. An unknown dry charge can have arbitrary
    signs and radial shape with given total variation.
    """
    n = len(times) * 2
    X = baseline(times, linear)
    goal = np.zeros(X.shape[1])
    if rigid:
        X = np.c_[X, samples[0][:, :2]]
        goal = np.r_[goal, 0.0, 1.0]
    # variables k+, k-, max_error. For each scenario the maximum of
    # s1*metal + s2*(ring-1) + s3*dry[i] has only eight sign choices.
    left = []
    right = []
    for B in samples:
        for a, b in ((1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)):
            v = m * a * B[:, 0] + b * B[:, 1]
            for c in (-1.0, 1.0):
                block = v[:, None] + c * exterior * B[:, 2:]
                left.append(block.T)
                right.append(np.full(block.shape[1], b))
    W = np.vstack(left)
    A = np.column_stack([W + read, -W + read, -np.ones(len(W))])
    D = np.column_stack([X.T, -X.T, np.zeros(X.shape[1])])
    res = linprog(
        np.r_[np.zeros(2 * n), 1.0],
        A_ub=csr_matrix(A),
        b_ub=np.concatenate(right),
        A_eq=D,
        b_eq=goal,
        method="highs",
        options={"primal_feasibility_tolerance": 1.0e-9},
    )
    if not res.success:
        raise ArithmeticError(res.message)
    return res.x[:n] - res.x[n : 2 * n], float(res.fun)


def cost(k, X, m=40.0, exterior=1.0, read=READ):
    vals = k @ X
    return (
        m * abs(vals[0])
        + abs(vals[1] - 1.0)
        + exterior * max(abs(vals[2:]))
        + read * sum(abs(k))
    )


def certify(samples, times, read=READ, m=40.0, exterior=1.0, degree=1):
    """Exchange constraints, without materializing all vertex combinations.
    Each entry is a (2 nt) × (2 + n_dry + ...) map. Extra columns
    may append other nuisance sources already rescaled by their bounds.
    """
    zt = times / times[-1]
    z = np.tile(np.eye(2), (len(times), 1))
    n = len(z)
    X = np.column_stack(
        [z * np.repeat(zt**i, 2)[:, None] for i in range(degree + 1)]
        + [samples[0][:, :2]]
    )
    goal = np.r_[np.zeros(X.shape[1] - 1), 1.0]
    D = np.column_stack([X.T, -X.T, np.zeros(X.shape[1])])
    pieces = []

    def vertex(V, k):
        v = k @ V
        s = np.argmax(abs(v[2:])) + 2
        A = 1 if v[0] >= 0 else -1
        B = 1 if v[1] >= 1 else -1
        h = 1 if v[s] >= 0 else -1
        left = A * m * V[:, 0] + B * V[:, 1] + h * exterior * V[:, s]
        return (
            float(left @ k - B + read * np.linalg.norm(k, 1)),
            np.r_[left + read, -left + read, -1.0],
            B,
        )

    v0 = np.zeros(n)
    pieces.append(vertex(samples[0], v0)[1:])
    for iteration in range(200):
        rows, b = zip(*pieces)
        res = linprog(
            np.r_[np.zeros(2 * n), 1.0],
            A_ub=np.vstack(rows),
            b_ub=b,
            A_eq=D,
            b_eq=goal,
            method="highs",
            options={
                "primal_feasibility_tolerance": 1.0e-9,
                "dual_feasibility_tolerance": 1.0e-9,
            },
        )
        if not res.success:
            raise ArithmeticError(res.message)
        k = res.x[:n] - res.x[n : 2 * n]
        violations = sorted((vertex(V, k) for V in samples), key=lambda r: -r[0])
        if violations[0][0] <= res.fun + 2.0e-7:
            return k, float(violations[0][0])
        for value, vec, offset in violations[:12]:
            if value > res.fun + 2.0e-7:
                pieces.append((vec, offset))
    raise ArithmeticError("exchange failed to converge")


def schedule(end=32.0, length=24):
    return np.r_[0.0, np.geomspace(0.025, end, length - 1)]


def states(a, t, ratio=5.0, tolerance=0.05, film=0.0, gain=0.0):
    for f, h in (
        (1.0, 1.0),
        (1.0 - tolerance, 1.0 - tolerance),
        (1.0 + tolerance, 1.0 + tolerance),
        (1.0 - tolerance, 1.0 + tolerance),
        (1.0 + tolerance, 1.0 - tolerance),
    ):
        for loss in [0.0, film] if film else [0.0]:
            B = a.block(ratio * h / f, t / f, loss * f)
            yield B
            if gain:
                for i, j in (
                    (gain, gain),
                    (-gain, -gain),
                    (gain, -gain),
                    (-gain, gain),
                ):
                    yield B * np.tile([1.0 + i, 1.0 + j], len(t))[:, None]
