"""Capillary surfaces on two identical round parallel tracks.

Lengths are in mm. Minimise the full interfacial and gravitational energy
at fixed volume. Sphere minus two open contact patches, with reflection in
x = 0. The polar footprint on the unrolled right cylinder is free to move;
the free surface is a radial graph on the remaining hemisphere. This is a
branch solver, not a way to continue through detachment or topology changes.
"""

from dataclasses import dataclass
from scipy.interpolate import BarycentricInterpolator
import numpy as np
from numpy.polynomial.legendre import Legendre, leggauss
from scipy.optimize import minimize

RHO = 6440.0
G = 9.80665
GAMMA = 0.5346
RAD = np.pi / 180


def lobatto(n):
    p = Legendre.basis(n)
    x = np.r_[-1.0, p.deriv().roots(), 1.0]
    m = p(x)
    d = m[:, None] / m[None, :] / (x[:, None] - x[None, :] + np.eye(n + 1))
    d -= np.diag(d.sum(axis=1))
    return (1 + x) / 2, 1 / (n * (n + 1) * m**2), 2 * d


def radial(nodes, values):
    weights = 1.0 / Legendre.basis(len(nodes) - 1)(2 * nodes - 1)
    return BarycentricInterpolator(nodes, values, wi=weights)


def fourier(n):
    t = 2 * np.pi * np.arange(n) / n
    a = np.fft.fftfreq(n) * n
    a[n // 2] = 0.0
    return t, np.fft.ifft(1j * a[:, None] * np.fft.fft(np.eye(n), axis=0), axis=0).real


def contract(a, b):
    return np.einsum("...i,...i->...", a, b)


def cross(a, b):
    return np.cross(a, b)


@dataclass(frozen=True)
class Spec:
    mass: float = 0.22
    diameter: float = 2.0
    pitch: float = 3.0
    angle: float = 152.8
    gravity: float = G
    rho: float = RHO
    gamma: float = GAMMA
    tilt: float = 0.0

    @property
    def target(self):
        return self.mass * 1e6 / self.rho

    @property
    def radius(self):
        return (self.target * (3 / (4 * np.pi))) ** (1 / 3)

    @property
    def beta(self):
        return self.rho * self.gravity / self.gamma * 1e-6

    @property
    def bond(self):
        return self.radius**2 * self.beta

    @property
    def vector(self):
        return self.beta * np.array(
            [0.0, -np.sin(RAD * self.tilt), np.cos(RAD * self.tilt)]
        )


class Tracks:
    def __init__(self, p=Spec(), n=12, m=32, center=None):
        if not (
            p.pitch > p.diameter > 0
            and p.mass > 0
            and p.gamma > 0
            and p.rho > 0
            and 0 < p.angle < 180
            and p.gravity >= 0
        ):
            raise ValueError("invalid physical geometry")
        if n < 8 or n % 2 or m < 16 or m % 4:
            raise ValueError("invalid quadrature order")
        self.p, self.n, self.m = p, n, m
        self.r0 = r = p.radius
        self.a = a = p.diameter / 2
        self.c = c = p.pitch / 2
        self.half = p.target / 2
        self.cos = np.cos(RAD * p.angle)
        self.G = p.vector
        self.s, self.w, self.ds = lobatto(n)
        self.t, self.dt = fourier(m)
        self.step = 2 * np.pi / m
        self.W = self.w[:, None] * self.step
        d0 = np.sqrt(r * r + a * a - 2 * r * a * self.cos)
        if center is None:
            d = max(d0 - 0.15 * r * min(1.6, p.bond), c + 0.08 * r)
            center = np.sqrt(d * d - c * c)
        self.h = center
        d = np.hypot(c, self.h)
        self.phi = -np.arctan2(c, self.h)
        self.pole = -0.55 * self.h / (d + c)
        self.axis = np.array([1.0, np.sqrt(1 + r / a)])
        self.dir = np.column_stack([np.cos(self.t), np.sin(self.t)]) * self.axis
        self.end = np.exp(1j * (self.t - 0.38 * np.sin(self.t)))
        self.gl, self.gw = leggauss(10)
        self.gl = (self.gl + 1) / 2
        self.gw *= 0.5
        self.dc = np.full(m, self.cos)
        self.base = max(
            0.05, a * np.arccos(np.clip((d * d + a * a - r * r) / (2 * d * a), -1, 1))
        )
        self.p0 = 2 / r
        self.penalty = 4 / r**4
        self.height = None
        self.mpen = 4 / r**6

    def initial(self):
        return np.broadcast_to(
            np.r_[self.base, np.full(self.n, self.r0)][:, None], (self.n + 1, self.m)
        ).copy()

    def derivative(self, x):
        s = x.shape
        ds = (self.ds @ x.reshape(self.n + 1, -1)).reshape(s)
        dt = (
            (self.dt @ x.swapaxes(0, 1).reshape(self.m, -1))
            .reshape(self.m, self.n + 1, 3)
            .swapaxes(0, 1)
        )
        return ds, dt

    def backward(self, gs, gt):
        s = gs.shape
        ds = (self.ds.T @ gs.reshape(self.n + 1, -1)).reshape(s)
        dt = (
            (self.dt.T @ gt.swapaxes(0, 1).reshape(self.m, -1))
            .reshape(self.m, self.n + 1, 3)
            .swapaxes(0, 1)
        )
        return ds + dt

    def wall(self, b):
        # Surface coordinates on the unrolled right cylinder and outward
        # normal of the liquid (the inward normal of the solid).
        arc = b * self.dir[:, 0]
        y = b * self.dir[:, 1]
        phi = self.phi + arc / self.a
        u, v = np.sin(phi), np.cos(phi)
        x = np.stack([self.c + self.a * u, y, self.a * v - self.h], axis=-1)
        n = np.stack([-u, np.zeros_like(u), -v], axis=-1)
        dx = np.stack(
            [
                v * self.dir[:, 0],
                np.broadcast_to(self.dir[:, 1], v.shape),
                -u * self.dir[:, 0],
            ],
            axis=-1,
        )
        return x, n, dx

    def map(self, z):
        # Stereographic projection of x>=0 onto the disk. A Mobius
        # transform redistributes quadrature nodes before blending.
        b = z[0]
        u = self.pole
        x, normal, dx = self.wall(b)
        length = np.linalg.norm(x, axis=1)
        e = contract(x, dx) / length
        v = (x[:, 2] + 1j * x[:, 1]) / (length + x[:, 0])
        dv = (dx[:, 2] + 1j * dx[:, 1] - v * (e + dx[:, 0])) / (length + x[:, 0])
        a = (v - u) / (1 - u * v)
        da = (1 - u * u) / (1 - u * v) ** 2 * dv
        s = self.s[1:, None]
        disk = (1 - s) * a + s * self.end
        w = (disk + u) / (1 + u * disk)
        dw = (1 - u * u) / (1 + u * disk) ** 2 * (1 - s) * da
        t = 2 / (1 + abs(w) ** 2)
        dt = -t * t * (w.real * dw.real + w.imag * dw.imag)
        axis = np.stack([t - 1, t * w.imag, t * w.real], axis=-1)
        d = np.stack(
            [dt, dt * w.imag + t * dw.imag, dt * w.real + t * dw.real], axis=-1
        )
        coords = np.concatenate([x[None], z[1:, :, None] * axis], axis=0)
        db = np.concatenate([dx[None], z[1:, :, None] * d], axis=0)
        return coords, db, axis, normal

    def patch(self, b):
        # The footprint is star shaped on the unrolled support. Derivatives
        # follow directly from the moving radial upper limit.
        w = self.step * self.axis[1]
        x, n, _ = self.wall(b[None] * self.gl[:, None])
        coeff = w * self.gl[:, None] * self.gw[:, None] * b**2
        flux = coeff * contract(x, n)
        vol = flux.sum() / 3
        moment = np.einsum("ij,ijk->k", flux, x) / 4
        energy = -0.5 * w * np.sum(self.dc * b * b)
        return vol, moment, energy

    def geometry(self, z):
        x, db, axis, wall = self.map(z)
        xs, xt = self.derivative(x)
        j = cross(xt, xs)
        mag = np.linalg.norm(j, axis=-1)
        flux = contract(x, j)
        vol, moment, solid = self.patch(z[0])
        area = np.sum(mag * self.W)
        vol += (self.W * flux).sum() / 3
        moment += np.einsum("ij,ijk->k", self.W * flux, x) / 4
        return x, db, axis, wall, xs, xt, j, mag, flux, vol, moment, solid, area

    def value(self, params):
        z = params.reshape(self.n + 1, self.m)
        x, db, axis, wall, xs, xt, j, mag, flux, vol, moment, solid, area = (
            self.geometry(z)
        )
        dev = vol - self.half
        pressure = self.p0 - self.penalty * dev
        energy = (
            area
            + solid
            + self.G @ moment
            - self.p0 * dev
            + 0.5 * self.penalty * dev * dev
        )
        grav = self.G
        if self.height is not None:
            dz = moment[2] - self.half * (self.height - self.h)
            energy += 0.5 * self.mpen * dz * dz
            grav = grav.copy()
            grav[2] += self.mpen * dz
        scale = contract(x, grav) / 4 - pressure / 3
        r = self.W[..., None]
        gj = r * (j / mag[..., None] + x * scale[..., None])
        gx = r * (j * scale[..., None] + flux[..., None] * grav / 4)
        gx += self.backward(cross(gj, xt), cross(xs, gj))
        grad = np.empty_like(z)
        grad[1:] = contract(gx[1:], axis)
        grad[0] = contract(gx, db).sum(axis=0)
        grad[0] += (
            self.step
            * self.axis[1]
            * z[0]
            * (contract(x[0], wall) * scale[0] - self.dc)
        )
        return energy, grad.ravel()

    def subspace(self, n, m):
        # Oversample the nonlinear surface integrals. The first row contains
        # the unrolled footprint scale, so convert it to a distance from
        # the star centre before interpolating the meridians.
        nodes = lobatto(n)[0]
        self.P = radial(nodes, np.eye(n + 1))(self.s[1:])
        delta = self.t[None] - 2 * np.pi * np.arange(m)[:, None] / m
        self.Q = (
            1
            + np.cos(m // 2 * delta)
            + 2 * sum(np.cos(i * delta) for i in range(1, m // 2))
        ) / m
        self.N, self.M = n, m

    def expand(self, a):
        q = a.reshape(self.N + 1, self.M) @ self.Q
        b = q[0].copy()
        x, _, dx = self.wall(b)
        q[0] = np.linalg.norm(x, axis=1)
        return np.vstack([b, self.P @ q]), contract(x, dx) / q[0]

    def eval(self, a):
        z, d = self.expand(a)
        val, grad = self.value(z)
        grad = grad.reshape(z.shape)
        src = self.P.T @ grad[1:]
        src[0] = grad[0] + src[0] * d
        return val, (src @ self.Q.T).ravel()

    def solve(
        self,
        a=None,
        eps=1e-8,
        maxiter=500,
        cycles=6,
        check=False,
        n=None,
        m=None,
        pinned=False,
    ):
        self.subspace(n or self.n // 2, m or self.m // 2)
        if a is None:
            a = self.initial()[: self.N + 1, : self.M]
        if not (
            4 <= self.N <= self.n // 2
            and 8 <= self.M <= self.m // 2
            and self.M % 2 == 0
        ):
            raise ValueError("subspace exceeds quadrature")
        count = 0
        rim = [(0.02 * self.r0, np.pi * self.a * 0.85)] * self.M
        if pinned:
            rim = [(b, b) for b in a.reshape(self.N + 1, self.M)[0]]
        for k in range(cycles):
            solution = minimize(
                self.eval,
                a.ravel(),
                method="L-BFGS-B",
                jac=True,
                bounds=rim + [(0.1 * self.r0, 2.5 * self.r0)] * (self.N * self.M),
                options={
                    "maxiter": maxiter,
                    "gtol": eps,
                    "ftol": 1e-15,
                    "maxcor": 16,
                    "maxls": 30,
                },
            )
            a = solution.x
            self.a0 = a.reshape(self.N + 1, self.M)
            z = self.expand(a)[0]
            vol, moment = self.geometry(z)[9:11]
            dev = vol - self.half
            dz = 0.0
            if self.height is not None:
                dz = moment[2] - self.half * (self.height - self.h)
                self.G[2] += self.mpen * dz
            self.p0 -= self.penalty * dev
            count += solution.nit
            self.iter = count
            self.grad = max(abs(solution.jac[self.M if pinned else 0 :]))
            if check:
                print(k, solution.nit, dev, self.grad, self.p0, solution.message)
            if max(abs(dev), abs(dz) / self.r0) / self.half < eps:
                break
        return z

    def audit(self, z):
        x, db, axis, wall, xs, xt, j, mag, flux, vol, moment, solid, area = (
            self.geometry(z)
        )
        radial = np.sqrt(((x[:, :, 0] - self.c) ** 2 + (x[:, :, 2] + self.h) ** 2))
        cos = contract(j[0] / mag[0, :, None], -wall)
        ca = np.degrees(np.arccos(np.clip(cos, -1.0, 1.0)))
        arc = z[0] * self.dir[:, 0]
        w = self.step * self.axis[1]
        return dict(
            vol=2 * vol,
            volume_error=vol / self.half - 1,
            pressure=self.p0,
            free=2 * area,
            solid=w * np.sum(z[0] ** 2),
            swept=2 * np.ptp(arc),
            track=arc.tolist(),
            line=z[0].tolist(),
            comz=moment[2] / vol + self.h,
            comy=moment[1] / vol,
            span=2 * x[:, :, 0].max(),
            long=np.ptp(x[:, :, 1]),
            top=x[:, :, 2].max() + self.h,
            bottom=x[:, :, 2].min() + self.h,
            sag=x[-1, :, 2].min() + self.h,
            angle=[ca.min(), ca.max()],
            mean=ca.mean(),
            violation=min(0.0, radial.min() - self.a),
            dot=np.min(flux / mag),
            energy=2 * (area + solid + moment @ self.G + vol * self.h * self.G[2]),
            grad=self.grad,
            it=self.iter,
        )

    def check(self, z):
        """Local curvature and integrated support reactions, independent of the optimiser."""
        x, db, axis, wall, xs, xt, j, mag, flux, vol, moment, solid, area = (
            self.geometry(z)
        )
        N = j / mag[..., None]
        K = (
            -contract(
                N,
                contract(xs, xs)[..., None] * self.derivative(xt)[1]
                + contract(xt, xt)[..., None] * self.derivative(xs)[0]
                - 2 * contract(xs, xt)[..., None] * self.derivative(xt)[0],
            )
            / mag**2
        )
        p = self.p0 - contract(x, self.G)
        error = K - p
        line = self.step * cross(xt[0], N[0]).sum(axis=0)
        r, n, _ = self.wall(z[0][None] * self.gl[:, None])
        coeff = (
            self.step * self.axis[1] * self.gl[:, None] * self.gw[:, None] * z[0] ** 2
        )
        force = -np.einsum("ij,ijk->k", coeff * (self.p0 - contract(r, self.G)), n)
        # In the sum over the two support cylinders the x-component cancels.
        scale = 2 * self.p.gamma
        return dict(
            Kmax=abs(error).max(),
            Krms=np.sqrt(np.sum(mag * self.W * error**2) / area),
            line=scale * line[1:],
            surface=scale * force[1:],
            residual=scale * (line + force - vol * self.G)[1:],
            angles=np.degrees(np.arccos(np.clip(contract(N[0], -wall), -1, 1))),
        )
