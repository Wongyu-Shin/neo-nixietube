"""Clamped film over one oil reservoir. Length mm, force N, stress MPa.

Axisymmetric von Karman plate, prescribed displaced volume. Linear elastic
isotropic film, no wrinkling, thermal strain, chemical swelling or creep.
A negative displaced volume reverses normal and bending responses.
"""

from functools import lru_cache
from dataclasses import dataclass
import numpy as np
from scipy.linalg import cholesky, solve_triangular
from scipy.special import roots_legendre, eval_legendre


def features(x, n, radius):
    # y=x^2, 0 <= x=r/a <= 1. Legendre differential equation.
    k = np.arange(n)
    y = x[:, None] ** 2
    z = 2 * y - 1
    p = eval_legendre(k, z)
    back = eval_legendre(np.maximum(k - 1, 0), z)
    p1 = k * (back - z * p) / np.maximum(1e-16, 1 - z**2)
    p2 = (2 * z * p1 - k * (k + 1) * p) / np.maximum(1.0e-16, 1 - z**2)
    # Transverse W=(1-y)^2 P(2y-1); radial U=x(1-y) P(2y-1).
    w = (1 - y) ** 2 * p
    wy = -2 * (1 - y) * p + 2 * (1 - y) ** 2 * p1
    wyy = 2 * p - 8 * (1 - y) * p1 + 4 * (1 - y) ** 2 * p2
    wr = 2 * x[:, None] * wy / radius
    wrr = (2 * wy + 4 * y * wyy) / radius**2
    wa = 2 * wy / radius**2
    ur = ((1 - 3 * y) * p + 4 * y * (1 - y) * p1) / radius
    ua = (1 - y) * p / radius
    return w, wr, wrr, wa, ur, ua


def basis(x, n, radius):
    # Evaluate limits at both endpoints without cancellation.
    q = list(features(np.clip(x, 0.0, 1.0), n, radius))
    for i in np.flatnonzero((x == 0) | (x == 1)):
        k = np.arange(n)
        p = (-1.0) ** k if x[i] == 0 else np.ones(n)
        q[0][i] = p if x[i] == 0 else 0.0
        q[1][i] = 0.0
        if x[i] == 1:
            q[2][i] = 8 / radius**2
            q[3][i] = q[5][i] = 0.0
            q[4][i] = -2 / radius
        else:
            q[2][i] = q[3][i] = 2 * (-2 - k * (k + 1)) * p / radius**2
            q[4][i] = q[5][i] = p / radius
    return q


@dataclass(frozen=True)
class Film:
    radius: float = 4.0
    thick: float = 0.025
    E: float = 480.0
    nu: float = 0.44
    initial: float = 0.0
    modes: int = 20

    @property
    def flex(self):
        return self.E * self.thick**3 / (12 * (1 - self.nu**2))

    @property
    def sheet(self):
        return self.E * self.thick / (1 - self.nu**2)


def normalize(k):
    return solve_triangular(
        cholesky(0.5 * (k + k.T), lower=False), np.eye(len(k)), lower=False
    )


@lru_cache(maxsize=40)
def shapes(f):
    if (
        not 2 <= f.modes <= 96
        or min(f.radius, f.thick, f.E) <= 0
        or not 0 <= f.nu < 0.5
        or f.initial < 0
    ):
        raise ValueError("film properties")
    x, q = roots_legendre(5 * f.modes + 9)
    x = 0.5 * (x + 1)
    wg = np.pi * f.radius**2 * q * x
    W, V, C, H, R, T = basis(x, f.modes, f.radius)

    def gram(a, b):
        return a.T @ (wg[:, None] * b)

    def elastic(a, b):
        return gram(a, a + f.nu * b) + gram(b, b + f.nu * a)

    # Scale each family to unit elastic energy.
    G = normalize(f.flex * elastic(C, H) + f.initial * f.thick * gram(V, V))
    U = normalize(f.sheet * elastic(R, T))
    B = V @ G
    A = R @ U
    D = T @ U
    m = wg @ (W @ G)
    z = np.linspace(0, 1, 401)
    w, d, c, h, r, t = basis(z, f.modes, f.radius)
    return m, B, A, D, wg, (w @ G, d @ G, c @ G, h @ G, r @ U, t @ U, z)


def equilibrium(f, volume):
    m, B, A, D, wg, grid = shapes(f)
    # Radial equilibrium is linear given transverse displacement. Eliminate it.
    P = A + f.nu * D
    h = f.sheet * wg
    identity = np.eye(f.modes)

    def evaluate(a):
        dv = B @ a
        sq = 0.5 * dv**2
        b = -P.T @ (h * sq)
        sig = sq + P @ b
        grad = a + B.T @ (h * sig * dv)
        cross = P.T @ ((h * dv)[:, None] * B)
        H = identity + B.T @ ((h * (sig + dv**2))[:, None] * B) - cross.T @ cross
        energy = 0.5 * (a @ a + sq @ (h * sig))
        return b, grad, H, energy

    # The expansion is a single-valued flat solution. Negative initial
    # stress or wrinkling would require a separate branch.
    p = volume / (m @ m)
    a = p * m
    for it in range(26):
        b, grad, H, energy = evaluate(a)
        residual = np.r_[grad - m * p, m @ a - volume]
        if np.max(abs(residual)) < 2e-11 * max(1.0, abs(volume)):
            break
        K = np.block([[H, -m[:, None]], [m[None, :], np.zeros((1, 1))]])
        step = np.linalg.solve(K, -residual)
        ratio = 1.0
        while ratio > 1.0e-4:
            trial = a + step[:-1] * ratio
            if (
                evaluate(trial)[-1]
                <= energy + 1.0e-4 * ratio * (grad @ step[:-1]) + 1.0e-16
            ):
                break
            ratio *= 0.5
        a += step[:-1] * ratio
        p += step[-1] * ratio
    else:
        raise ArithmeticError(("film equilibrium", f, volume, np.linalg.norm(residual)))
    W, V, C, H, R, T, z = grid
    slope = V @ a
    radial = R @ b + 0.5 * slope**2
    hoop = T @ b
    vm = []
    edge = []
    low = []
    for face in [-0.5, 0.0, 0.5]:
        e = radial - f.thick * face * (C @ a)
        circumferential = hoop - f.thick * face * (H @ a)
        s1 = f.initial + f.E / (1 - f.nu**2) * (e + f.nu * circumferential)
        s2 = f.initial + f.E / (1 - f.nu**2) * (circumferential + f.nu * e)
        v = np.sqrt(s1**2 + s2**2 - s1 * s2)
        vm.append(v.max())
        edge.append(v[-1])
        low.append(np.minimum(s1, s2).min())
    w = W @ a
    return dict(
        volume=float(m @ a),
        centre=w[0],
        pressure=p * 1000.0,
        slope=max(abs(slope)),
        vm=max(vm),
        edgeStress=max(edge),
        membrane=vm[1],
        least=low[1],
        energy=energy,
        cycles=it,
        error=np.max(abs(residual)),
        profile=np.c_[z * f.radius, w],
    )
