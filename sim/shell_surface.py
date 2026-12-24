"""Reflected cosine Galerkin model for free, conducting liquid surfaces.
The centring constraint removes free translation. Azimuthally varying
electric and shape modes share a single non-spherical interface."""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.special import roots_legendre
from scipy.linalg import solve
from .shell_field import EPS, Vessel, diffuse, zonal, rotation
from .shell_cap import Basis, Pair, floating, rigid
from .shell_stress import GAMMA, basis


@dataclass(frozen=True)
class Resolution:
    degree: int = 18
    side: int = 4
    nodes: int = 96
    phi: int = 9
    modes: Basis = Basis(40, 184, 6, 4, 3, 2048)
    even: bool = True

    def __post_init__(self):
        if min(self.degree, self.modes.order) < 2 or self.side > self.degree:
            raise ValueError("Need degree >=2 and side<=degree")
        if self.nodes <= self.modes.order or self.phi <= max(
            self.side, self.modes.ms
        ) // (1 + self.even):
            raise ValueError("Insufficient angular points")

    def columns(self, lmax, mmax):
        m = np.arange(0, mmax + 1, 1 + self.even)
        return np.concatenate(
            [np.vstack((np.full(lmax - i + 1, i), np.arange(i, lmax + 1))) for i in m],
            axis=1,
        )


def field_map(v, pair, mesh, theta, patch, sd):
    """At prescribed outer voltage eliminate every charge mode with zero
    total free charge on the pair. The constant row of the right cap
    is the charge whose conjugate voltage is right minus left."""
    opts = mesh.modes
    y, b, blocks = floating(v, opts)
    static, p = rigid(v, pair, opts)
    n = len(static) // 2
    cols = mesh.columns(opts.order, opts.ms)
    size = cols.shape[1]
    h = np.zeros((size + 1, size + 1))
    e = np.zeros((size + 1, 2 * n))
    pm = diffuse(v, sd, opts.cut)
    h[-1, -1] = np.dot(pm * y, pm)
    _, alpha = pair.angles(v)
    w = zonal(patch - theta, opts.cut, opts.ms) * pm * y
    for i, angle in enumerate([alpha, -alpha]):
        side = slice(i * n, i * n + n)
        direct = zonal(patch - angle, opts.cut, opts.az) * pm * b
        e[-1, side] = (p @ direct[:, :, None]).reshape(-1)
        r = rotation(angle - theta, opts.cut, opts.ms, opts.az)
        j = 0
        for m in range(0, opts.ms + 1, 1 + mesh.even):
            block = blocks[m]
            s = slice(j, j + len(block.t))
            table = (p[:, :, m:] * (r[:, m, m:] * b[m:])[:, None, :]).reshape((n, -1))
            e[s, side] = block.t @ table.T
            if not i:
                ell = np.arange(m, opts.order + 1)
                h[s, s] = block.a - np.diag(v.inside / (v.liquid * v.a * (2 * ell + 1)))
                h[-1, s] = h[s, -1] = block.t @ w[m, m:]
            j += len(block.t)
    f = np.delete(np.eye(2 * n), n, axis=1)
    f[n, 0] = -1
    project = f @ solve(f.T @ static @ f, f.T, assume_a="pos")
    to_cap = -project @ e.T
    h += e @ to_cap
    return h, to_cap[0], v.unit * project[0, 0]


@lru_cache(maxsize=5)
def grid(mesh):
    """Integrate a quadrant (even) or half-sphere (cosines only)."""
    z, w = roots_legendre(mesh.nodes)
    phi = np.pi * (np.arange(mesh.phi) + 0.5) / (mesh.phi * (1 + mesh.even))
    m, ell = mesh.columns(mesh.modes.order, mesh.modes.ms)
    p, q = mesh.columns(mesh.degree, mesh.side)
    tab = basis(z, max(mesh.modes.order, mesh.degree), max(mesh.modes.ms, mesh.side))

    def out(y, c):
        return (y[:, :, None] * c[:, None, :]).reshape(len(y), -1)

    rows = out(tab[m, ell], np.cos(m[:, None] * phi))
    h = out(tab[p, q], np.cos(p[:, None] * phi))
    sin = np.sqrt((1 - z) * (1 + z))
    norm = np.sqrt(
        np.maximum((q * q - p * p) * (2 * q + 1) / np.maximum(2 * q - 1, 1), 0)
    )
    deriv = (
        q[:, None] * z * tab[p, q] - norm[:, None] * tab[p, np.maximum(q - 1, 0)]
    ) / sin
    dt = out(deriv, np.cos(p[:, None] * phi))
    dp = out(tab[p, q] / sin, -p[:, None] * np.sin(p[:, None] * phi))
    pole = np.where(p == 0, np.sqrt(2 * q + 1), 0.0)
    return np.repeat(w / (2 * mesh.phi), mesh.phi), ell, rows, q, h, dt, dp, pole


@dataclass
class Shell:
    coeff: np.ndarray
    change: np.ndarray
    radius: np.ndarray
    dt: np.ndarray
    dp: np.ndarray
    slope: np.ndarray
    area: float
    capillary: np.ndarray


@dataclass
class Fields:
    moments: np.ndarray
    charge: np.ndarray
    surface: np.ndarray
    voltage: np.ndarray
    field: np.ndarray
    pressure: np.ndarray
    gradient: np.ndarray
    incident: np.ndarray
    operator: np.ndarray
    regular: np.ndarray
    outgoing: np.ndarray


class Cell:
    model = staticmethod(field_map)

    def __init__(
        self,
        v=Vessel(),
        pair=Pair(),
        sd=0.4,
        wall=-1.0,
        mesh=Resolution(),
        gamma=GAMMA,
        theta=0.0,
        patch=0.0,
    ):
        if mesh.even and max(abs(theta), abs(patch)) > 1e-14:
            raise ValueError("Reflection requires both sources on the centre line")
        self.v = v
        self.pair = pair
        self.sd = sd
        self.wall = wall
        self.mesh = mesh
        self.theta = theta
        self.patch = patch
        self.gamma = gamma
        self.hessian, self.pick, self.port = self.model(v, pair, mesh, theta, patch, sd)
        self.w, self.ell, self.rows, self.q, self.h, self.dt, self.dp, self.tip = grid(
            mesh
        )
        self.fixed = np.flatnonzero(self.q < 2)
        self.free = np.flatnonzero(self.q >= 2)
        self.normal = (self.q[self.free] - 1) * (self.q[self.free] + 2)
        self.energy = 4 * np.pi * v.a**2 * gamma * 1e6
        self.scale = v.inside / v.a / v.liquid / (2 * self.ell + 1)
        self.force = 4 * np.pi * v.a**3 * 1.0e3
        self.R = self.rows * self.w
        self.powers = np.arange(mesh.modes.order + 1)

    def shape(self, free):
        c = np.zeros(len(self.q))
        c[0] = 1
        c[self.free] = free
        f = self.fixed
        for k in range(9):
            u = c @ self.h
            u2 = u * u
            g = np.empty(len(f))
            g[0] = self.w @ (u2 * u) - 1
            g[1:] = self.h[f[1:]] @ (self.w * u2 * u2)
            d = self.h[f] * (4 * self.w * u2 * u)
            d[0] = 3 * self.w * u2
            t = d @ self.h.T
            if np.max(abs(g)) < 1.0e-13:
                break
            c[f] -= np.linalg.solve(t[:, f], g)
        else:
            raise ArithmeticError("Volume or centroid residual")
        change = np.zeros((len(c), len(free)))
        change[self.free] = np.eye(len(free))
        change[f] = -np.linalg.solve(t[:, f], t[:, self.free])
        dt = c @ self.dt
        dp = c @ self.dp
        slope = np.sqrt(1 + (dt**2 + dp**2) / u2)
        area = (self.w * u2) @ slope
        derivative = self.h @ (self.w * u * (slope + 1 / slope))
        derivative += self.dt @ (self.w * dt / slope) + self.dp @ (self.w * dp / slope)
        return Shell(c, change, u, dt, dp, slope, area, change.T @ derivative)

    def field(self, shape):
        """Column zero is the imposed (metal, wall) charge at V=0.
        Column one is the auxiliary +1 V port solution with no free sources."""
        u = shape.radius
        p = u ** self.powers[:, None]
        inc = p[self.ell] * self.rows
        out = self.rows * (self.scale[:, None] / (p[self.ell] * u))
        h = self.hessian
        n = len(self.ell)
        weights = self.R[1:] @ inc.T
        op = self.R[1:] @ out.T + weights @ h[:-1, :-1]
        cols = 1 if self.mesh.even else 2
        src = np.zeros((n, cols))
        src[0, 0] = 1.0
        rhs = np.stack(
            [
                -op[:, 0] - self.wall * (weights @ h[:-1, -1]),
                self.v.unit * (weights @ self.pick[:-1]),
            ],
            axis=1,
        )
        src[1:] = solve(op[:, 1:], rhs[:, :cols], check_finite=False)
        moments = np.vstack((src, [self.wall, 0.0][:cols]))
        reg = h @ moments
        if not self.mesh.even:
            reg[:, 1] -= self.v.unit * self.pick
        charge = self.pick @ moments + np.array([0.0, self.port])[:cols]
        potential = (src.T @ out + reg[:-1].T @ inc) / self.v.unit
        voltage = potential @ self.w
        drop = (src.T * (self.ell + 1)) @ out - (reg[:-1].T * self.ell) @ inc
        field = drop * shape.slope / (self.v.unit * self.v.a * u)
        pressure = 0.5e-3 * self.v.liquid * EPS * field[0] ** 2
        gradient = -self.force * (
            shape.change.T @ (self.h @ (self.w * u * u * pressure))
        )
        return Fields(
            moments,
            charge,
            potential,
            voltage,
            field,
            pressure,
            gradient,
            reg,
            op[:, 1:],
            inc,
            out,
        )

    def residual(self, z, height, info=False):
        s = self.shape(z[:-1])
        e = self.field(s)
        if info:
            return s, e
        g = (s.capillary + e.gradient * z[-1] * 1e4 / self.energy) / self.normal
        return np.r_[g, self.tip @ s.coeff - 1 - height / (1000 * self.v.a)]

    def seed(self, height):
        e = self.field(self.shape(np.zeros(len(self.free))))
        first = -e.gradient / (self.energy * self.normal)
        q2 = height / (self.tip[self.free] @ first * 1000 * self.v.a)
        return np.r_[first * q2, q2 / 1e4]

    def variation(self, s, e, q2):
        """Free-coordinate Hessian and electrical sensitivities. q2 in pC².
        Subsequent derivatives include fixed-volume and centroid multipliers."""
        u = s.radius
        S = s.slope
        H = s.change.T
        du = H @ self.h
        dt = H @ self.dt
        dp = H @ self.dp
        dS = (s.dt * dt + s.dp * dp - (S**2 - 1) * u * du) / (S * u**2)
        c = e.moments[:-1, 0]
        reg = e.incident[:-1, 0]
        num = e.field[0] * self.v.unit * self.v.a * u / S
        rhs = (self.R[1:] * (num / u)) @ du.T
        dc = solve(e.operator, rhs, check_finite=False)
        dr = self.hessian[:-1, 1:-1] @ dc
        dz = self.pick[1:-1] @ dc
        shift = (
            -(c * (self.ell + 1) ** 2) @ e.outgoing - (reg * self.ell**2) @ e.regular
        )
        dnum = ((self.ell[1:] + 1)[:, None] * dc).T @ e.outgoing[1:] - (
            self.ell[:, None] * dr
        ).T @ e.regular
        dnum += shift / u * du
        dpull = (
            (1e-3 * self.v.liquid * EPS / (self.v.unit * self.v.a) ** 2)
            * num
            * S
            * (S * dnum + num * dS)
        )
        beta = self.force * q2 / self.energy
        dgr = du * (S + 1 / S) + u * (1 - 1 / S**2) * dS - beta * dpull
        dgt = dt / S - s.dt / S**2 * dS
        dgp = dp / S - s.dp / S**2 * dS
        # Lambda is determined on the volume (l=0) and centroid (l=1) modes.
        f = self.fixed
        rhs = self.h[f] @ (self.w * (u * (S + 1 / S) - beta * u * u * e.pressure))
        rhs += self.dt[f] @ (self.w * s.dt / S) + self.dp[f] @ (self.w * s.dp / S)
        df = self.h[f] * (4 * self.w * u**3)
        df[0] = 3 * self.w * u * u
        lam = np.linalg.solve(self.h[f] @ df.T, rhs)
        correction = 6 * lam[0] * u + 12 * (lam[1:] @ self.h[f[1:]]) * u * u
        J = (
            (du * self.w) @ (dgr - du * correction).T
            + (dt * self.w) @ dgt.T
            + (dp * self.w) @ dgp.T
        )
        return J, dz

    def system(self, z, height):
        s, e = self.residual(z, height, True)
        q2 = z[-1] * 1e4
        stiff, dz = self.variation(s, e, q2)
        err = (s.capillary + e.gradient * q2 / self.energy) / self.normal
        residual = np.r_[err, self.tip @ s.coeff - 1 - height / (1000 * self.v.a)]
        mat = np.zeros((len(z), len(z)))
        mat[:-1, :-1] = stiff / self.normal[:, None]
        mat[:-1, -1] = e.gradient * (1e4 / self.energy) / self.normal
        mat[-1, :-1] = self.tip @ s.change
        return residual, mat

    def step(self, height, initial=None, xtol=3e-10):
        z = self.seed(height) if initial is None else initial
        for i in range(20):
            y, mat = self.system(z, height)
            if max(abs(y)) < xtol:
                return z
            z = z - np.linalg.solve(mat, y)
        raise ArithmeticError(f"Surface did not converge near {height} micrometres")

    def slope(self, z):
        s, e = self.residual(z, 0.0, True)
        J, dz = self.variation(s, e, z[-1] * 1e4)
        denom = np.sqrt(self.normal)
        relative = J / denom[:, None] / denom[None, :]
        return np.linalg.eigvalsh(0.5 * (relative + relative.T)), np.max(
            abs(relative - relative.T)
        )
