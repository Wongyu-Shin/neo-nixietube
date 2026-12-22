"""Buried dry contact actuated by a sessile droplet. Static, axisymmetric.
mm, mN, µJ. Radial in-plane displacement is linear in each element.
Downward displacement is cubic Hermite. No force is inferred from voltage.
"""

from dataclasses import dataclass
import numpy as np
from numpy.polynomial.legendre import leggauss
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .gallium import G, GAMMA, RHO, profile


@dataclass(frozen=True)
class Film:
    radius: float = 4.0
    depth: float = 0.025
    modulus: float = 480000.0  # mN/mm²
    poisson: float = 0.45
    tension: float = 2.0  # N/m
    gap: float = 0.05
    # Volume divided by area, including communicating air. Infinite if vented.
    closed_height: float = np.inf

    @property
    def Y(self):
        return self.depth * self.modulus / (1 - self.poisson**2)

    @property
    def bend(self):
        return self.Y * self.depth**2 / 12


@dataclass(frozen=True)
class Drop:
    radius: float
    weight: float
    lift: float
    height: float
    apex: float
    angle: float

    @property
    def pressure(self):
        return (self.weight + self.lift) / (np.pi * self.radius**2)


def load(mass=0.5, angle=134.15, extra=0.0):
    r, h, _, b = profile(mass - extra * RHO / 1.0e6, angle)
    a = float(r[-1])
    return Drop(
        a,
        mass * G,
        2 * np.pi * a * GAMMA * np.sin(np.radians(angle)),
        float(h[0]),
        b,
        angle,
    )


def shape(s, order):
    z = 0 * s
    if order == 0:
        return np.stack(
            [
                (1 - s) ** 2 * (1 + 2 * s),
                s * (1 - s) ** 2,
                z,
                s * s * (3 - 2 * s),
                s * s * (s - 1),
                z,
            ],
            axis=-1,
        )
    if order == 1:
        return np.stack(
            [
                6 * s * (s - 1),
                1 + s * (3 * s - 4),
                z,
                6 * s * (1 - s),
                s * (3 * s - 2),
                z,
            ],
            axis=-1,
        )
    return np.stack([12 * s - 6, 6 * s - 4, z, 6 - 12 * s, 6 * s - 2, z], axis=-1)


class Circular:
    def __init__(self, film=Film(), n=80):
        self.f = film
        self.n = n
        self.nodes = np.linspace(0, film.radius, n + 1)
        self.h = h = film.radius / n
        self.fixed = np.zeros(3 * (n + 1), dtype=bool)
        self.fixed[[1, 2, -1, -2, -3]] = True
        self.index = np.arange(n)[:, None] * 3 + np.arange(6)
        self.unrolled = self.index.ravel()
        q, t = leggauss(6)
        self.s = s = (q + 1) / 2
        self.weights = t / 2
        self.r = r = self.nodes[:-1, None] + h * s
        self.area = 2 * np.pi * h * r * t * 0.5
        self.H = shape(s, 0)
        self.S = shape(s, 1) / h
        radial = shape(s, 2) / h**2
        hoop = self.S / r[:, :, None]
        self.L = np.zeros_like(self.S)
        self.L[:, 2] = -1 / h
        self.L[:, 5] = 1 / h
        self.U = 0 * hoop
        self.U[:, :, 2] = (1 - s) / r
        self.U[:, :, 5] = s / r
        self.volume = self.assemble(self.area @ self.H)
        freq = film.poisson

        def prod(X, Y, scale=1.0):
            return np.swapaxes(X, -1, -2) @ ((self.area * scale)[:, :, None] * Y)

        self.base = film.bend * (
            prod(radial, radial + freq * hoop) + prod(hoop, hoop + freq * radial)
        )
        self.base += film.tension * prod(self.S, self.S)
        self.strain = film.Y * (
            prod(self.L, self.L + freq * self.U) + prod(self.U, self.U + freq * self.L)
        )
        self.av = np.broadcast_to(self.index[:, :, None], self.base.shape).ravel()
        self.bv = np.broadcast_to(self.index[:, None, :], self.base.shape).ravel()
        self.scale = np.pi * film.radius**2 * film.closed_height

    def assemble(self, v):
        return np.bincount(self.unrolled, v.ravel(), minlength=len(self.fixed))

    def evaluate(self, u, r, order=0):
        x = np.asarray(r) / self.h
        j = np.clip(np.floor(x).astype(int), 0, self.n - 1)
        return (shape(x - j, order) * u[self.index[j]]).sum(axis=-1) / (self.h**order)

    def pressure(self, radius, p):
        """Integrate uniform or radially varying loading down to a partial cell."""
        h = np.clip(radius - self.nodes[:-1], 0, self.h)[:, None]
        r = self.nodes[:-1, None] + h * self.s
        vec = 2 * np.pi * r * h * self.weights * (p(r) if callable(p) else p)
        return self.assemble(
            np.sum(vec[:, :, None] * shape(self.s * h / self.h, 0), axis=1)
        )

    def ring(self, radius, total):
        load = self.fixed.astype(float) * 0
        if radius > self.f.radius:
            return load
        point = radius / self.h
        index = min(int(point), self.n - 1)
        load[self.index[index]] = shape(point - index, 0) * total
        return load

    def gravity(self, drop, w=None):
        out = self.pressure(drop.radius, drop.pressure)
        if w is not None:
            volume = self.pressure(drop.radius, 1.0)
            average = w @ volume / (np.pi * drop.radius**2)
            out += self.pressure(
                drop.radius, lambda r: RHO * G * 1e-6 * (self.evaluate(w, r) - average)
            )
        return out - self.ring(drop.radius, drop.lift)

    def state(self, x, load, full=True):
        q = x[self.index]
        s = q @ self.S.T
        radial = q @ self.L.T + 0.5 * s * s
        hoop = (q[:, None, :] * self.U).sum(-1)
        nr = self.f.Y * (radial + self.f.poisson * hoop)
        nt = self.f.Y * (hoop + self.f.poisson * radial)
        stiff = (self.base @ q[:, :, None]).squeeze(2)
        bend = 0.5 * (stiff * q).sum()
        stretch = 0.5 * np.sum(self.area * (radial * nr + hoop * nt))
        vol = x @ self.volume
        air = work = bulk = 0.0
        if np.isfinite(self.scale):
            alpha = vol / self.scale
            if alpha >= 1.0:
                return dict(potential=np.inf)
            air = 101.325 * alpha / (1 - alpha)
            work = 101.325 * self.scale * (-np.log1p(-alpha) - alpha)
            bulk = 101.325 / (self.scale * (1 - alpha) ** 2)
        result = dict(
            linear=bend,
            stretch=stretch,
            air=air,
            work=work,
            vol=vol,
            bulk=bulk,
            potential=bend + stretch + work - x @ load,
            min_tension=min(float(nr.min()), float(nt.min())) + self.f.tension,
            angle=float(abs(s).max()),
            strain=float(max(abs(radial).max(), abs(hoop).max())),
        )
        if not full:
            return result
        wr = self.area * nr
        grad = (
            stiff
            + wr @ self.L
            + (wr * s) @ self.S
            + np.sum((self.area * nt)[:, :, None] * self.U, axis=1)
        )
        result["gradient"] = self.assemble(grad) - load + air * self.volume
        cross = self.S.T @ (
            (self.area * self.f.Y * s)[:, :, None] * (self.L + self.f.poisson * self.U)
        )
        tan = self.S.T @ ((self.area * (nr + self.f.Y * s * s))[:, :, None] * self.S)
        K = self.base + self.strain + cross + np.transpose(cross, (0, 2, 1)) + tan
        result["hessian"] = coo_matrix(
            (K.ravel(), (self.av, self.bv)), shape=(len(x), len(x))
        ).tocsc()
        return result

    def solve(self, load, x0=None, stop=2e-8):
        f = self.f
        x = np.zeros_like(load) if x0 is None else x0.copy()
        clamp = np.zeros_like(x, dtype=bool)
        clamp[::3] = x[::3] >= f.gap - 1.0e-11
        for iteration in range(160):
            outcome = self.state(x, load)
            g = outcome["gradient"]
            free = ~(self.fixed | clamp)
            dev = np.max(abs(g[free]))
            if dev < stop:
                leave = clamp & (g > stop)
                if leave.any():
                    clamp[leave] = False
                    continue
                p = np.where(clamp[::3], -g[::3], 0.0)
                return x, p, outcome | dict(iterations=iteration, residual=dev)
            hessian = outcome["hessian"][free][:, free]
            v = self.volume[free]
            side = splu(hessian, permc_spec="NATURAL")
            z = side.solve(-g[free])
            if outcome["bulk"]:
                t = side.solve(v)
                z -= t * (v @ z) / (1 / outcome["bulk"] + v @ t)
            jump = np.zeros_like(x)
            jump[free] = z
            descend = jump @ g
            if descend >= 0:
                raise ArithmeticError("negative tangent stiffness")
            ratio = np.full(self.n + 1, np.inf)
            np.divide(f.gap - x[::3], jump[::3], where=jump[::3] > 0, out=ratio)
            step = min(1.0, max(0.0, float(ratio.min())))
            for _ in range(42):
                check = x + step * jump
                new = self.state(check, load, False)["potential"]
                # Near the root the global energy difference can fall below
                # arithmetic cancellation in the local bending matrices.
                tiny = np.max(np.abs(jump)) < 1.0e-8 and dev < 1.0e-5
                if (
                    tiny
                    or new <= outcome["potential"] + 0.0001 * step * descend + 1e-13
                ):
                    break
                step /= 2
            else:
                raise ArithmeticError("no step")
            x = check
            hit = ratio <= step + 1.0e-10
            x[::3][hit] = f.gap
            clamp[::3] |= hit
        raise ArithmeticError(("contact iteration did not converge", f, dev))


def deform(plate, mass=0.5, theta=134.15, initial=None):
    """Iterate the pressure and slope correction while conserving volume.

    Local angle relative to the sloping substrate is kept constant. No
    horizontal contact-line traction or irreversible stretching is included.
    """
    sample = load(mass, theta) if initial is None else initial
    x = None
    for i in range(18):
        r = sample.radius
        if r >= plate.f.radius:
            raise ValueError("contact line lies outside the film")
        x, p, state = plate.solve(plate.gravity(sample, x), x)
        level = plate.evaluate(x, r)
        extra = x @ plate.pressure(r, 1.0) - np.pi * r * r * level
        alpha = theta + np.degrees(np.arctan(plate.evaluate(x, r, 1)))
        fresh = load(mass, alpha, extra)
        if max(abs(fresh.radius - r), abs(fresh.height - sample.height)) < 1.0e-9:
            load_check = plate.gravity(fresh, x)
            return (
                x,
                p,
                state
                | dict(
                    extra=float(extra),
                    angle_eff=float(alpha),
                    loops=i + 1,
                    balance=float(load_check[::3].sum() - mass * G),
                    mismatch=float(
                        np.max(
                            np.abs(
                                state["gradient"]
                                - plate.state(x, load_check)["gradient"]
                            )
                        )
                    ),
                ),
                fresh,
            )
        sample = fresh
    raise ArithmeticError("shape and contact failed to converge")


def contact(c, x, p, state, sample):
    """Equivalent disk from the contact reaction's zeroth and first moments."""
    from scipy.optimize import brentq

    total = float(p.sum())
    if total <= 1e-7 or np.count_nonzero(p) < 2:
        return 0.0
    wetted = c.pressure(sample.radius, 1.0)
    f = (
        sample.pressure
        + RHO * G * 1e-6 * (c.f.gap - (wetted @ x) / (np.pi * sample.radius**2))
        - state["air"]
    )
    bound = float(np.sqrt(total / (np.pi * f))) if f > 0.0 else c.f.radius
    fn = lambda r: total * r - np.pi * f * r**3 / 3 - p @ c.nodes
    if fn(bound) <= 0:
        return bound
    return float(brentq(fn, 0, bound))


def restored(c, radius, charge, adhesion=0.0):
    """Pressure patch remaining under fixed opposite surface charge after unloading.
    Adhesion, if requested, uses an energy cost only. The displacement assumes zero adhesion.
    """
    load_area = c.pressure(radius, 1.0)
    pa = charge**2 / (2 * 8.8541878188)
    x, p, s = c.solve(pa * 0.001 * load_area)
    area = np.pi * radius**2
    remaining = float(np.max(x[::3]))
    new_volume = float(c.f.gap * area - x @ load_area)
    return x, dict(
        maximum=remaining,
        open=c.f.gap - remaining,
        field_nj=pa * new_volume,
        push=float(p.sum()),
        relaxed_nj=(s["linear"] + s["stretch"] + s["work"]) * 1000,
        separate_nj=adhesion * area,
        pressure=pa,
    )
