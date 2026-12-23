"""Quasistatic exterior Stokes solve in a finite tank of revolution.

Tensor-product Q2 velocity and Q1 pressure in a meridional section.
Every ray maps continuously from the exact interface to the tank wall.
The end/side corners are knots. Integrals include r and omit 2*pi.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.sparse import bmat, coo_matrix, csr_matrix
from scipy.sparse.linalg import spsolve
from .transit_forms import rule


def line(t):
    return (
        np.stack((0.5 * t * (t - 1), 1 - t * t, 0.5 * t * (t + 1)), axis=-1),
        np.stack((t - 0.5, -2 * t, t + 0.5), axis=-1),
        0.5 * np.stack((1 - t, 1 + t), axis=-1),
    )


@lru_cache(maxsize=7)
def samples(n):
    x, w = rule(n)
    N, d, L = line(x)

    def pair(a, b):
        return np.einsum("ij,kl->ikjl", a, b).reshape(n * n, -1)

    return (
        np.repeat((1 + x) / 2, n)[None, :],
        np.tile((1 + x) / 2, n)[None, :],
        pair(N, N),
        pair(d, N),
        pair(N, d),
        pair(L, L),
        np.outer(w, w).ravel() / 4,
    )


@dataclass(frozen=True)
class Tank:
    radius: float
    height: float = 4.5
    spherical: bool = False

    def knots(self, z, n):
        if not 0 < z < self.height or self.radius <= 1 or n < 5:
            raise ValueError("tank or resolution")
        if self.spherical:
            return np.linspace(0, np.pi, n + 1)
        a = np.arctan2(self.radius, self.height - z)
        b = np.pi - np.arctan2(self.radius, z)
        # Keep the same topology as the drop moves. Slightly refine
        # both polar gaps without changing elements at the two corners.
        j = round(n / 3)
        k = n - j
        u = np.linspace(0.0, 1.0, j + 1)[:-1]
        v = u * (0.58 + 0.42 * u)
        return np.r_[a * v, np.linspace(a, b, k - j + 1), np.pi - (np.pi - b) * v[::-1]]

    def outer(self, z, theta):
        if self.spherical:
            return np.full_like(theta, self.radius), np.zeros_like(theta)
        s, c = np.sin(theta), np.cos(theta)
        with np.errstate(divide="ignore"):
            side = self.radius / s
            end = np.where(c >= 0, self.height - z, -z) / c
            return np.minimum(side, end), np.where(side < end, -c / s, s / c)


def map_points(drop, tank, t, theta):
    """rho(s,theta)=rho_in(theta)**(1-s) rho_out(theta)**s."""
    sh = np.broadcast_shapes(t.shape, theta.shape)
    u, v = drop.radial(np.cos(theta.ravel()))
    u, v = u.reshape(theta.shape), v.reshape(theta.shape)
    L, prime = tank.outer(drop.origin, theta)
    k = np.log(L / u)
    if np.any(k <= 0):
        raise ValueError("drop intersects a wall")
    rho = u * np.exp(t * k)
    log_slope = (1 - t) * v / u + t * prime
    assert rho.shape == sh
    return rho, k, log_slope


@lru_cache(maxsize=32)
def topology(nr, nt):
    """Velocity nodes, pressure nodes, element-to-unknown map and boundary indices."""
    n = (2 * nr + 1) * (2 * nt + 1)
    npress = (nr + 1) * (nt + 1)
    ii, jj = np.indices((nr, nt)).reshape(2, -1)

    def ids(scale):
        x, y = np.indices((scale + 1, scale + 1)).reshape(2, -1)
        return (ii[:, None] * scale + x) * (scale * nt + 1) + (jj[:, None] * scale + y)

    vel = ids(2)
    block = np.hstack((vel, n + vel, 2 * n + ids(1)))
    rr = np.broadcast_to(block[:, :, None], (nr * nt, 22, 22))
    cc = np.broadcast_to(block[:, None, :], rr.shape)
    m = 2 * nt + 1
    inner = np.r_[0:m, n : n + m]
    use = np.ones(2 * n + npress, bool)
    use[:n:m] = False
    use[m - 1 : n : m] = False
    use[n - m : n] = False
    use[2 * n - m : 2 * n] = False
    use[inner] = False
    use[-1] = False  # pressure datum
    return (n, npress, block, rr.ravel(), cc.ravel(), inner, np.flatnonzero(use))


def assembly(drop, tank, nr, nt, q=4):
    """Symmetric gradient, azimuthal strain and signed divergence."""
    if nr < 2 or nt < 5 or q < 3:
        raise ValueError("mesh or quadrature")
    n, p, cell, rr, cc, inner, use = topology(nr, nt)
    knots = tank.knots(drop.origin, nt)
    width = np.diff(knots)[:, None]
    u, w, B, Bu, Bw, L, W = samples(q)
    theta = knots[:-1, None] + w * width
    a = (np.arange(nr)[:, None, None] + u) / nr
    rho, k, log_slope = map_points(drop, tank, a, theta)
    sn, cs = np.sin(theta), np.cos(theta)
    r = rho * sn
    # Local derivatives (s,theta) -> polar -> cylindrical (r,z).
    dx = 2 * nr * Bu / (k * rho)[..., None]
    dy = (2 * Bw / width[:, None]) / rho[..., None] - log_slope[..., None] * dx
    Br = sn[..., None] * dx + cs[..., None] * dy
    Bz = cs[..., None] * dx - sn[..., None] * dy
    Bh = B / r[..., None]
    wt = r * rho**2 * k * W * width / nr

    def inner_product(X, Y):
        return np.swapaxes(X * wt[..., None], -1, -2) @ Y

    Hrr = inner_product(Br, Br)
    Hzz = inner_product(Bz, Bz)
    Vrr = 2 * (Hrr + inner_product(Bh, Bh)) + Hzz
    Vzz = 2 * Hzz + Hrr
    Vrz = inner_product(Bz, Br)
    pr = inner_product(Br + Bh, -L)
    pz = inner_product(Bz, -L)
    matrix = np.zeros((nr, nt, 22, 22))
    matrix[..., :9, :9] = Vrr
    matrix[..., 9:18, 9:18] = Vzz
    matrix[..., :9, 9:18] = Vrz
    matrix[..., 9:18, :9] = Vrz.swapaxes(-1, -2)
    matrix[..., :9, 18:] = pr
    matrix[..., 9:18, 18:] = pz
    matrix[..., 18:, :18] = matrix[..., :18, 18:].swapaxes(-1, -2)
    size = 2 * n + p
    K = coo_matrix((matrix.ravel(), (rr, cc)), shape=(size, size)).tocsr()
    K.eliminate_zeros()
    # Boundary quadrature for the normal flux of each Q2 trace function.
    # Summing the pressure equations also includes the numerical
    # quadrature defect of the interior basis; correct this separately.
    t = np.empty(2 * nt + 1)
    t[::2] = knots
    t[1::2] = 0.5 * (knots[:-1] + knots[1:])
    return K, t, (Br + Bh, Bz, wt)


def stokes(
    drop,
    tank,
    nr,
    nt,
    bo,
    dt=0.0,
    slip=False,
    rigid=False,
    q=4,
    fields=False,
    predictor=None,
):
    if dt < 0 or bo < 0:
        raise ValueError("time or gravity")
    K, theta, operators = assembly(drop, tank, nr, nt, q)
    n, p, blocks, _, _, inner, use = topology(nr, nt)
    T = drop.trace(theta, slip, rigid)
    g = drop.loads(bo)
    size = T.shape[1]
    # Project away the tiny monopole left by nodal interpolation of a
    # curved moving surface. Scaled by the flux of a uniform radial trace.
    flow = np.asarray(K[2 * n :, inner].sum(0)).ravel()
    e = np.r_[np.sin(theta), np.cos(theta)]
    e[[0, len(theta) - 1]] = 0.0
    leak = (flow @ T) / (flow @ e)
    T -= e[:, None] * leak
    coupling = K[use, :][:, inner] @ csr_matrix(T)
    edge = T.T @ (K[inner, :][:, inner] @ T)
    h = np.zeros((size, size))
    source = np.zeros(size)
    if rigid:
        source[0] = 1.0
    else:
        source[: drop.order] = g["force"]
        h[: drop.order, : drop.order] = dt * g["H"]
        if predictor is not None:
            source[: drop.order] += dt * (g["H"] @ predictor)
    fixed = K[use, :][:, use]
    system = bmat([[fixed, coupling], [coupling.T, csr_matrix(edge + h)]], format="csc")
    answer = spsolve(system, np.r_[np.zeros(len(use)), source])
    if not np.isfinite(answer).all():
        raise ArithmeticError("Stokes rank")
    speed = answer[-size:]
    y = np.zeros(K.shape[0])
    y[inner] = T @ speed
    y[use] = answer[: len(use)]
    cost = y[: 2 * n] @ (K[: 2 * n, : 2 * n] @ y[: 2 * n])
    work = speed @ (source - h @ speed)
    if abs(cost - work) > 2.0e-8 * max(1, work) or cost <= 0:
        raise ArithmeticError("exterior dissipation")
    vr, vz, weight = operators
    U = y[blocks]
    div = (vr @ U[:, :9].reshape(nr, nt, 9, 1) + vz @ U[:, 9:18].reshape(nr, nt, 9, 1))[
        ..., 0
    ]
    out = dict(
        drag=1 / (3 * speed[0]) if rigid else None,
        du=speed[: 1 if rigid else drop.order],
        rate=speed[0],
        work=work,
        cost=cost,
        defect=abs(cost - work),
        interpolation=float(np.max(abs(leak))),
        monopole=np.sum(weight * div),
        div=np.sqrt(np.sum(weight * div**2) / cost),
    )
    if fields:
        out.update(
            theta=theta,
            vel=y[: 2 * n].reshape(2, 2 * nr + 1, 2 * nt + 1),
            pressure=y[2 * n :].reshape(nr + 1, nt + 1),
        )
    return out


def exact_shell(radius, slip=False):
    """Independent Stokes streamfunction F(r) sin²(theta) in concentric spheres."""
    if radius <= 1:
        raise ValueError("outer radius")
    radius = float(radius)
    power = np.array([4, 2, 1, -1])
    # F(1)=1/2. Match tangential speed or set shear traction to zero.
    c = power * (power - 1) - 2 * power + 2 if slip else power
    A = np.array([np.ones(4), c, radius**power, power * radius ** (power - 1)])
    return (4 / 3) * np.linalg.solve(A, [0.5, 0.0 if slip else 1.0, 0.0, 0.0])[2]
