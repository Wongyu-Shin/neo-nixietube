"""Nonlinear, axially constrained free-boundary continuation at the centre
of a symmetric pair. Hold drop volume and centroid, prescribe polar stretch,
and solve for charge and all other shape coordinates. Keep nonsymmetric
electric polarisation. The shape restriction is checked from its residuals.
"""

from dataclasses import dataclass
import numpy as np
from scipy.special import roots_legendre
from scipy.linalg import solve
from scipy.optimize import root
from .shell_field import Vessel, diffuse, rotation, zonal
from .shell_cap import Pair, Basis, rigid, floating
from .shell_stress import GAMMA, basis


def exterior(v, pair, opts, sd, wall):
    """Eliminate all grounded-together, net neutral cap modes.
    Keep the drop multipoles and the last, prescribed, on-axis patch charge."""
    y, b, blocks = floating(v, opts)
    static, p = rigid(v, pair, opts)
    n = len(static) // 2
    az = list(range(0, opts.ms + 1, 2))
    size = sum(len(blocks[m].t) for m in az)
    h = np.zeros((size + 1, size + 1))
    e = np.zeros((size + 1, 2 * n))
    pm = diffuse(v, sd, opts.cut)
    _, alpha = pair.angles(v)
    r = rotation(alpha, opts.cut, opts.ms, opts.az)
    direct = zonal(-alpha, opts.cut, opts.az) * pm * b
    e[-1, :n] = (p @ direct[:, :, None]).reshape(-1)
    flip = np.repeat((-1.0) ** np.arange(opts.az + 1), opts.deg + 1)
    h[-1, -1] = np.dot(pm * y, pm)
    i = 0
    spans = []
    for m in az:
        k = blocks[m]
        ell = np.arange(m, opts.order + 1)
        s = slice(i, i + len(ell))
        spans.append((m, s))
        table = (p[:, :, m:] * (r[:, m, m:] * b[m:])[:, None, :]).reshape((n, -1))
        e[s, :n] = k.t @ table.T
        if m == 0:
            h[-1, s] = h[s, -1] = k.t @ (y * pm)
        h[s, s] = k.a - np.diag(v.inside / (v.liquid * v.a * (2 * ell + 1)))
        i += len(ell)
    # Equal constant charges on both caps must both vanish at the symmetry point.
    # Every other mode is free, subject to x-reflection parity.
    assemble = np.vstack([np.eye(n), np.diag(flip)])[:, 1:]
    e[:, n:] = e[:, :n] * flip
    map_to_caps = -assemble @ solve(
        assemble.T @ static @ assemble, assemble.T @ e.T, assume_a="pos"
    )
    h += e @ map_to_caps
    # The patch and conductor are tied to the same amplitude in the shape solve.
    h[:, 0] += h[:, -1] * wall
    h[0, :] += h[-1, :] * wall
    return h[:-1, :-1], spans, map_to_caps


@dataclass(frozen=True)
class Mesh:
    degree: int = 15
    padding: int = 9
    nodes: int = 100
    modes: Basis = Basis(30, 140, 8, 4, 3, 2048)

    def __post_init__(self):
        if self.nodes < 2 * (self.modes.order + self.padding) or self.degree < 2:
            raise ValueError("Insufficient quadrature")


class Branch:
    def __init__(
        self, v=Vessel(), pair=Pair(), sd=0.4, wall=-1.0, mesh=Mesh(), gamma=GAMMA
    ):
        self.v = v
        self.pair = pair
        self.sd = sd
        self.wall = wall
        self.mesh = mesh
        self.gamma = gamma
        self.base, self.spans, self.caps = exterior(v, pair, mesh.modes, sd, wall)
        x, w = roots_legendre(mesh.nodes)
        self.x = x
        self.w = w / 2
        order = mesh.modes.order + mesh.padding
        self.latitude = basis(x, max(order, mesh.degree), mesh.modes.ms)
        self.h = self.latitude[0, : mesh.degree + 1]
        self.tip = np.sqrt(2 * np.arange(mesh.degree + 1) + 1)
        self.dh = np.polynomial.legendre.legvander(
            x, mesh.degree - 1
        ) @ np.polynomial.legendre.legder(np.diag(self.tip))
        self.scale = 4 * np.pi * gamma * v.a**2 * 1e6
        self.normal = (np.arange(2, mesh.degree + 1) - 1) * (
            np.arange(2, mesh.degree + 1) + 2
        )
        self.area = np.ones(mesh.degree + 1)

    def surface(self, free):
        """Eliminate the volume and centroid to machine precision."""
        c = np.r_[1.0, 0.0, free]
        for k in range(9):
            u = c @ self.h
            u2 = u * u
            rhs = np.array([self.w @ (u2 * u) - 1, (self.w * self.x) @ (u2 * u2)])
            jac = np.stack([3 * self.w * u2, 4 * self.w * self.x * u2 * u]) @ self.h.T
            if np.max(abs(rhs)) < 5e-14:
                break
            c[:2] -= np.linalg.solve(jac[:, :2], rhs)
        else:
            raise ArithmeticError("Shape constraints")
        transform = np.vstack(
            [-np.linalg.solve(jac[:, :2], jac[:, 2:]), np.eye(len(free))]
        )
        du = self.dh @ c
        f = 1 - self.x * self.x
        length = np.sqrt(u2 + f * du**2)
        area = self.w @ (u * length)
        da = transform.T @ (
            self.h @ (self.w * (length + u2 / length))
            + self.dh.T @ (self.w * u / length * f * du)
        )
        return c, u, transform, area, da

    def solve_field(self, u, extended=False):
        """Match outgoing and regular waves on the current surface, then
        minimise total field energy over charge moments at fixed totals."""
        mesh, v = self.mesh, self.v
        h = self.base.copy()
        nmax = mesh.modes.order + mesh.padding
        n = np.arange(nmax + 1)
        powers = u[:, None] ** n
        out = v.inside / (v.a * v.liquid * (2 * n + 1)) / (powers * u[:, None])
        carry = []
        for m, s in self.spans:
            f = self.latitude[m, m : nmax + 1].T
            proj = f.T * self.w
            count = s.stop - s.start
            inci = f * powers[:, m:]
            sent = f[:, :count] * out[:, m : m + count]
            ell = proj @ inci
            response = np.linalg.solve(ell, proj @ sent)
            h[s, s] += (response[:count] + response[:count].T) * 0.5
            carry.append((m, s, f, inci, sent, ell, response))
        c = np.ones(len(h))
        c[1:] = solve(h[1:, 1:], -h[1:, 0], assume_a="pos", check_finite=False)
        energy = 0.5 * (h[0] @ c) / v.unit
        gradient = np.zeros_like(u)
        err = 0.0
        div = 0.0
        traction = []
        for m, s, f, inci, sent, ell, response in carry:
            count = s.stop - s.start
            coeff = c[s]
            adj = solve(
                ell.T,
                np.pad(coeff, (0, mesh.padding)),
                assume_a="gen",
                check_finite=False,
            )
            src = response @ coeff
            a = -(sent @ ((n[m : m + count] + 1) * coeff) + inci @ (n[m:] * src)) / u
            gradient += (f @ adj) * a
            if extended:
                err = max(
                    err, np.max(abs(sent @ coeff - inci[:, :count] @ src[:count]))
                )
                div = max(
                    div, np.max(abs((response[:count] - response[:count].T) @ coeff))
                )
                traction.append(a)
        if extended:
            return (
                c,
                energy,
                gradient * self.w * 0.5 / v.unit,
                err / v.unit,
                div / v.unit,
                traction,
            )
        return energy, gradient * self.w * 0.5 / v.unit

    def energy(self, free):
        c, u, t, area, da = self.surface(free)
        energy, pull = self.solve_field(u)
        return (
            (area - 1) * self.scale,
            da * self.scale,
            energy,
            t.T @ (self.h @ pull),
            c,
            t,
        )

    def step(self, height, initial=None, xtol=4e-10):
        """height in micrometres. Continue with fixed pole, not fixed charge."""
        h = height / (1000 * self.v.a)
        if initial is None:
            _, _, _, g, *_ = self.energy(np.zeros(len(self.normal)))
            first = -g / self.scale / self.normal
            q2 = h / (self.tip[2:] @ first)
            initial = np.r_[first * q2, q2 / 1e4]

        def target(z):
            _, da, _, de, c, _ = self.energy(z[:-1])
            return np.r_[
                (da + de * (z[-1] * 1e4)) / (self.scale * self.normal),
                self.tip @ c - 1 - h,
            ]

        ans = root(target, initial, tol=xtol)
        err = np.linalg.norm(target(ans.x), np.inf)
        if err > 1.0e-9 or ans.x[-1] < 0:
            raise ArithmeticError((height, err, ans.message))
        return ans.x
