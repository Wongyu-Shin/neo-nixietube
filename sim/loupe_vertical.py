"""Vertical circular expansion window. Coordinates x down, y across in mm.

The oil head varies with x. w is positive towards the sealed gas. The rim
is clamped and the average bulge volume is prescribed. Nonlinear plate
stretching, small elastic material strains, no wrinkles or plasticity.
"""

from dataclasses import replace
from functools import lru_cache

import numpy as np
from scipy.special import eval_jacobi, roots_legendre

from .loupe_film import normalize

HEAD = 975 * 9.80665 * 1e-9  # N/mm^3


def fields(r, theta, n, m, power, radius, odd=False):
    """Disk polynomials with either value or value and slope zero at rim."""
    j = np.repeat(np.arange(1 if odd else 0, m + 1), n)
    k = np.tile(np.arange(n), len(j) // n)
    z = (r * np.exp(1j * theta))[:, None]
    x, y = z.real, z.imag
    q = r[:, None] ** 2
    a = 1.0 - q
    poly = eval_jacobi(k, 0, j, 2 * q - 1)
    d = (k + j + 1) * eval_jacobi(np.maximum(0, k - 1), 1, j + 1, 2 * q - 1) * (k > 0)
    dd = (
        (k + j + 1)
        * (k + j + 2)
        * eval_jacobi(np.maximum(0, k - 2), 2, j + 2, 2 * q - 1)
        * (k > 1)
    )
    if power == 2:
        p, dp, ddp = (
            a * a * poly,
            a * a * d - 2 * a * poly,
            a * a * dd - 4 * a * d + 2 * poly,
        )
    else:
        p, dp = a * poly, a * d - poly
    pick = np.imag if odd else np.real
    u = pick(z**j)
    dz = j * z ** np.maximum(0, j - 1)
    ux, uy = pick(dz), pick(1j * dz)
    w = u * p
    wx = (ux * p + 2 * x * dp * u) / radius
    wy = (uy * p + 2 * y * dp * u) / radius
    if power == 1:
        return w, wx, wy
    d2z = j * (j - 1) * z ** np.maximum(0, j - 2)
    wxx = (pick(d2z) * p + (4 * x * ux + 2 * u) * dp + 4 * x * x * ddp * u) / radius**2
    wyy = (-pick(d2z) * p + (4 * y * uy + 2 * u) * dp + 4 * y * y * ddp * u) / radius**2
    wxy = (
        pick(1j * d2z) * p + 2 * (y * ux + x * uy) * dp + 4 * x * y * ddp * u
    ) / radius**2
    return w, wx, wy, wxx, wyy, wxy


def components(f, m, r, theta):
    w = fields(r, theta, f.modes, m, 2, f.radius)
    _, ux, uy = fields(r, theta, f.modes + 1, m + 1, 1, f.radius)
    _, vx, vy = fields(r, theta, f.modes + 1, m + 1, 1, f.radius, True)
    return (
        *w,
        np.c_[ux, np.zeros_like(vx)],
        np.c_[np.zeros_like(uy), vy],
        np.c_[uy, vx],
    )


@lru_cache(maxsize=4)
def expansion(f, m):
    if min(f.modes, m) < 1 or f.initial != 0.0:
        raise ValueError("base disk")
    # GL integrates the radial polynomial after angular integration.
    q, d = roots_legendre(2 * f.modes + m + 5)
    count = 4 * m + 9
    t = np.arange(count) * 2 * np.pi / count
    r = np.repeat(np.sqrt(0.5 * (1 + q)), count)
    theta = np.tile(t, len(q))
    wg = np.repeat(0.5 * np.pi * f.radius**2 * d / count, count)
    w, x, y, xx, yy, xy, U, V, S = components(f, m, r, theta)

    def gram(a, b):
        return a.T @ (wg[:, None] * b)

    def el(a, b, s):
        return (
            gram(a, a + f.nu * b)
            + gram(b, b + f.nu * a)
            + 0.5 * (1 - f.nu) * gram(s, s)
        )

    G = normalize(f.flex * el(xx, yy, 2 * xy))
    D = normalize(f.sheet * el(U, V, S))
    B, C = x @ G, y @ G
    U, V, S = U @ D, V @ D, S @ D
    vol = wg @ (w @ G)
    weight = (wg * r * np.cos(theta) * f.radius) @ (w @ G)
    initial = f.thick * (gram(B, B) + gram(C, C))
    return (
        G,
        D,
        B,
        C,
        U + f.nu * V,
        V + f.nu * U,
        0.5 * (1 - f.nu) * S,
        f.sheet * wg,
        vol,
        weight,
        initial,
    )


def bend(f, m, volume, head=HEAD):
    if f.initial < 0.0:
        raise ValueError("compressive initial load")
    G, D, B, C, P, Q, L, h, v, weight, initial = expansion(replace(f, initial=0.0), m)
    K = np.eye(len(G)) + initial * f.initial
    F = weight * head

    def evaluate(a, gradients=True):
        # Eliminate the two in-plane displacements at fixed deflection.
        x, y = B @ a, C @ a
        u, w, s = 0.5 * x * x, 0.5 * y * y, x * y
        b = -P.T @ (h * u) - Q.T @ (h * w) - L.T @ (h * s)
        xx = u + f.nu * w + P @ b
        yy = w + f.nu * u + Q @ b
        xy = 0.5 * (1 - f.nu) * s + L @ b
        energy = 0.5 * (a @ (K @ a) + h @ (u * xx + w * yy + s * xy)) - F @ a
        if not gradients:
            return energy
        grad = K @ a - F + B.T @ (h * (x * xx + y * xy)) + C.T @ (h * (y * yy + x * xy))
        du = x[:, None] * B
        dw = y[:, None] * C
        ds = x[:, None] * C + y[:, None] * B

        def gram(a, b):
            return a.T @ (h[:, None] * b)

        cross = gram(P, du) + gram(Q, dw) + gram(L, ds)
        H = (
            K
            - cross.T @ cross
            + gram(du, du + f.nu * dw)
            + gram(dw, dw + f.nu * du)
            + 0.5 * (1 - f.nu) * gram(ds, ds)
        )
        H += gram(B, xx[:, None] * B + xy[:, None] * C) + gram(
            C, yy[:, None] * C + xy[:, None] * B
        )
        return b, grad, H, energy

    z = np.linalg.solve(K, v)
    a = z * volume / (v @ z)
    p = volume / (v @ z)
    for iteration in range(32):
        b, g, H, energy = evaluate(a)
        residual = np.r_[g - v * p, v @ a - volume]
        err = np.max(abs(residual))
        if err < 3e-11 * max(1.0, abs(volume)):
            break
        mat = np.block([[H, -v[:, None]], [v[None, :], np.zeros((1, 1))]])
        step = np.linalg.solve(mat, -residual)
        ratio = 1.0
        while ratio > 1.0e-5:
            if (
                evaluate(a + ratio * step[:-1], False)
                <= energy + 1e-4 * ratio * (g @ step[:-1]) + 2e-15
            ):
                break
            ratio *= 0.5
        a += step[:-1] * ratio
        p += step[-1] * ratio
    else:
        raise ArithmeticError(("disk", f, m, volume, head, err))
    return (G @ a, D @ b, p * 1000, energy, err, iteration, np.linalg.eigvalsh(H)[0])


@lru_cache(maxsize=2)
def grid(f, m, nr, nt):
    # Chebyshev spacing resolves edge bending, include top & bottom radii.
    r, theta = np.meshgrid(
        0.5 - 0.5 * np.cos(np.linspace(0, np.pi, nr)), np.linspace(0, np.pi, nt)
    )
    return r[0] * f.radius, components(f, m, r.ravel(), theta.ravel())


def deformation(f, volume, m=3, head=HEAD, nr=97, nt=13):
    a, b, p, energy, err, iteration, eig = bend(f, m, volume, head)
    r, basis = grid(replace(f, initial=0.0), m, nr, nt)
    W, X, Y, XX, YY, XY, U, V, S = basis
    w = (W @ a).reshape(nt, nr)
    dx, dy = X @ a, Y @ a
    u, strain_y, g = U @ b + 0.5 * dx**2, V @ b + 0.5 * dy**2, S @ b + dx * dy
    vm = []
    principal = []
    for z in [-0.5 * f.thick, 0.0, 0.5 * f.thick]:
        ex, ey, eg = u - z * (XX @ a), strain_y - z * (YY @ a), g - 2 * z * (XY @ a)
        sx = f.initial + f.E / (1 - f.nu**2) * (ex + f.nu * ey)
        sy = f.initial + f.E / (1 - f.nu**2) * (ey + f.nu * ex)
        sxy = f.E / (2 * (1 + f.nu)) * eg
        vm.append(np.sqrt(sx * sx + sy * sy - sx * sy + 3 * sxy * sxy).reshape(nt, nr))
        principal.append(np.min(0.5 * (sx + sy) - np.hypot(0.5 * (sx - sy), sxy)))
    profile = np.r_[np.c_[-r[:0:-1], w[-1, :0:-1]], np.c_[r, w[0]]]
    return dict(
        volume=volume,
        centre=w[0, 0],
        high=w.max(),
        low=w.min(),
        pressure=p,
        slope=np.hypot(dx, dy).max(),
        vm=np.max(vm),
        edgeStress=np.max(np.array(vm)[:, :, -1]),
        membrane=vm[1].max(),
        least=principal[1],
        energy=energy,
        cycles=iteration,
        error=err,
        stiffness=eig,
        profile=profile,
    )
