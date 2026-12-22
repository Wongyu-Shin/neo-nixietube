"""Cross-capacitance of a floating conducting bridge between two annular pickups.

Axisymmetric linear finite elements. Each window carries a central reference,
an annular sensor and a driven guard (one node for the inner and outer guard).
No connections to the fluid. The outer cylinder and the three narrow slots
on each window have zero normal displacement. Distances in mm, C in pF,
charge in pC. A numerical value of 1 pC/mm² equals 1 µC/m².
"""

from __future__ import annotations
from dataclasses import dataclass
from functools import lru_cache
from math import pi, ceil
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .bridge import bridge
from .gallium import EPS0


@dataclass(frozen=True)
class Mask:
    ref: float = 1.25
    inner: float = 2.56
    outer: float = 2.92
    slot: float = 0.04

    def edges(self):
        return (
            np.array([self.ref, self.inner, self.outer])[:, None]
            + np.array([-0.5, 0.5]) * self.slot
        )

    def electrodes(self, r):
        (a, b), (c, d), (e, f) = self.edges()
        tol = 1e-10
        return np.select(
            [
                r <= a + tol,
                (r >= d - tol) & (r <= e + tol),
                ((r >= b - tol) & (r <= c + tol)) | (r >= f - tol),
            ],
            [0, 1, 2],
            -1,
        )


@dataclass(frozen=True)
class Cell:
    # start_angles activates the receding-only contact-angle hysteresis model.
    start_angles: tuple[float, float] | None = None
    height: float = 3.0
    start: float = 2.0
    thickness: float = 0.10
    k: float = 4.6
    wet_um: float = 0.0  # Series electrical thickness under the liquid only (not on the reference coupon).
    lower: Mask = Mask()
    upper: Mask = Mask(inner=2.08, outer=2.53)
    wall: float = 8.0
    angle: float = 134.15
    top_angle: float = 134.15
    mass: float = 0.5
    gravity: float = 9.80665
    level: float = 1.0

    def check(self):
        if not (
            0.02 <= self.thickness <= 2.0
            and self.k >= 1
            and 0.75 <= self.start <= self.height <= 4.0
            and self.level >= 0.4
            and self.mass > 0
            and self.wet_um >= 0.0
        ):
            raise ValueError("cell parameters")
        for side in [self.lower, self.upper]:
            if np.min(np.diff(np.r_[0, side.edges().ravel(), self.wall])) < 1e-5:
                raise ValueError("ring order or spacing")

    def state(self, h):
        return _motion(
            self.start,
            h,
            self.angle,
            self.top_angle,
            self.start_angles,
            self.mass,
            self.gravity,
        )


@lru_cache(maxsize=500)
def _motion(start, h, theta, top, begin, mass, gravity):
    kwargs = dict(mass=mass, gravity=gravity, points=1001)
    if begin is None:
        return bridge(h, theta, top, **kwargs)
    if begin[0] < theta or begin[1] < top:
        raise ValueError("initial angles below receding limits")
    initial = bridge(start, *begin, **kwargs)
    if abs(h - start) < 1e-10:
        return initial
    old = initial["points"][[0, -1], 0]
    for mask in (0, 1, 2, 3):
        pins = tuple(float(old[i]) if mask & (1 << i) else None for i in range(2))
        try:
            s = bridge(h, theta, top, fixed=pins, **kwargs)
        except ArithmeticError:
            continue
        angles = np.array([s["theta"], s["top"]])
        rad = s["points"][[0, -1], 0]
        if (
            np.all(rad <= old + 1e-8)
            and np.all(angles >= [theta - 1e-7, top - 1e-7])
            and np.all(angles <= np.add(begin, 1e-7))
        ):
            return s
    raise ArithmeticError("no receding branch")


def _radii(mask, cur, old, wall, level, n, anchor=None):
    """Preserve all electrode and track edges, grading towards fine features."""
    edges = mask.edges().ravel()
    if anchor is not None and not edges[1] < anchor < cur:
        raise ValueError("reference must stay covered")
    knots = np.unique(
        np.r_[0.0, edges, cur, old, wall, [] if anchor is None else [anchor]]
    )
    if np.min(np.diff(knots)) < 1.0e-9:
        raise ValueError("nearly coincident nodes")
    a, b = knots[:-1], knots[1:]

    # Weight the spacing near slots, the triple junction and the old contact edge.
    def density(x, contact):
        g = np.maximum(0.0, (x - 3.9))
        return (
            23.0 / (1 + g * 4)
            + 105 * np.exp(-np.abs(x - contact) / 0.08)
            + 18 * np.exp(-np.abs(x - old) / 0.15)
            + (82 * np.exp(-np.abs(x[:, None] - edges[None, :]) / 0.032)).sum(axis=1)
        )

    grids = []
    weights = []
    for lo, hi in zip(a, b):
        grid = np.linspace(lo, hi, max(15, ceil((hi - lo) * 220)))
        # For voltage differences keep the already covered disk and its
        # fringing band identical at both observations.
        d = density(grid, old if anchor is not None and hi <= anchor else cur)
        w = np.r_[0.0, np.cumsum((d[1:] + d[:-1]) * np.diff(grid) / 2)]
        grids.append((grid, w))
        weights.append(w[-1])
    weights = np.asarray(weights)
    sizes = np.maximum(2, np.ceil(level * weights)).astype(int)
    # The gas shares both glass interfaces exactly. Their node counts must match.
    outer = a >= cur
    raw = weights[outer] / weights[outer].sum() * (n - 2 * outer.sum())
    base = np.floor(raw).astype(int)
    base[np.argsort(base - raw)[: n - 2 * outer.sum() - base.sum()]] += 1
    sizes[outer] = base + 2
    return np.r_[
        np.concatenate(
            [
                np.interp(np.arange(m) / m * w[-1], w, g)
                for (g, w), m in zip(grids, sizes)
            ]
        ),
        wall,
    ]


def _stretch(n, factor=0.72):
    p = np.arange(n + 1) / n
    return p - factor * np.sin(2 * pi * p) / (2 * pi)


def triangles(q, flip=False):
    a, b, c, d = (x.ravel() for x in (q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]))
    if flip:
        a, b, c, d = b, c, d, a
    return np.vstack((np.c_[a, b, c], np.c_[a, c, d]))


def _laplace(points, nodes, eps):
    """Axisymmetric element integrals are exact with the centroid radius."""
    t = points[nodes]
    u = t[:, [2, 0, 1], :] - t[:, [1, 2, 0], :]
    det = u[:, 0, 0] * u[:, 1, 1] - u[:, 0, 1] * u[:, 1, 0]
    if np.min(det) <= 0:
        raise ArithmeticError("inverted triangle")
    values = np.einsum("ijk,ilk->ijl", u, u)
    values *= (EPS0 * eps * pi * t[:, :, 0].mean(axis=1) / det)[:, None, None]
    idx = np.broadcast_to(nodes[:, :, None], values.shape)
    return coo_matrix(
        (values.ravel(), (idx.ravel(), idx.transpose(0, 2, 1).ravel())),
        shape=(len(points),) * 2,
    ).tocsr()


def line_weights(r):
    """Integral of piecewise linear shape functions against 2πr dr."""
    h = pi * np.diff(r) / 3
    return np.r_[h * (2 * r[:-1] + r[1:]), 0] + np.r_[0, h * (r[:-1] + 2 * r[1:])]


class Mesh:
    """Conforming meridional grid, including the overhanging liquid boundary."""

    def __init__(self, cell, flip=False, profiles=None, anchor=None):
        cell.check()
        self.cell = cell
        start, self.state = (
            (cell.state(cell.start), cell.state(cell.height))
            if profiles is None
            else profiles
        )
        p = self.state["points"]
        self.profile = p
        self.cur = p[[0, -1], 0]
        self.old = start["points"][[0, -1], 0]
        self.old = np.where(abs(self.old - self.cur) < 1e-8, self.cur, self.old)
        if np.any(self.cur > self.old) or np.max(p[:, 0]) >= cell.wall:
            raise ValueError("contact growth or wall collision")
        n = ceil((114 + max(0, 2.5 - min(self.cur)) * 24) * cell.level)
        nt = ceil((5 + 14 * cell.thickness) * cell.level)
        nh = ceil((34 + 10 * cell.height) * cell.level)
        self.r = [
            _radii(mask, self.cur[i], self.old[i], cell.wall, cell.level, n, anchor)
            for i, mask in enumerate((cell.lower, cell.upper))
        ]
        height = p[-1, 1]
        z = _stretch(nh, 0.87) * height
        contact = np.interp(z, p[:, 1], p[:, 0])
        left = contact[:, None]
        low, up = [
            (a[-n - 1 :] - b) / (cell.wall - b) for a, b in zip(self.r, self.cur)
        ]
        g = left + (cell.wall - left) * (low + (up - low) * (z[:, None] / height))
        # bottom, top, then the gas interior. Matrix indices at z=0 and H are shared.
        bot, top = self.r
        dz = cell.thickness * _stretch(nt)
        glass0 = np.arange((nt + 1) * len(bot)).reshape(nt + 1, -1)
        glass1 = (1 + glass0.max() + np.arange((nt + 1) * len(top))).reshape(nt + 1, -1)
        middle = (1 + glass1.max() + np.arange((nh - 1) * (n + 1))).reshape(nh - 1, -1)
        gas = np.vstack((glass0[-1, -n - 1 :], middle, glass1[0, -n - 1 :]))

        def slab(r, z):
            return np.stack(np.meshgrid(r, z), axis=-1).reshape(-1, 2)

        self.points = np.vstack(
            (
                slab(bot, dz - cell.thickness),
                slab(top, height + dz),
                np.c_[g[1:-1].ravel(), np.repeat(z[1:-1], n + 1)],
            )
        )
        self.backs = [glass0[0], glass1[-1]]
        self.faces = [glass0[-1], glass1[0]]
        self.glass = [glass0, glass1]
        self.gas = gas
        self.contact = [glass0[-1, :-n], glass1[0, :-n]]
        self.metal = (
            np.concatenate(self.contact + [middle[:, 0]])
            if not cell.wet_um
            else gas[:, 0]
        )
        if "bend" in self.state:
            # Translate each thin slab with the normal displacement of its
            # face. Keep the meniscus exact, blending into the displaced walls.
            for i, plate in enumerate(self.state["bend"]):
                direction = 2 * i - 1

                def shift(r):
                    return direction * (plate["curve"](r) - plate["edge_mm"])

                self.points[self.glass[i], 1] += shift(self.r[i])[None, :]
                y = z[1:-1, None] / height
                r = g[1:-1]
                rc = left[1:-1]
                self.points[middle, 1] += (1 - y if i == 0 else y) * (
                    shift(r) - shift(rc) * (cell.wall - r) / (cell.wall - rc)
                )
        nodes = np.vstack(
            [
                triangles(q, flip if i != 1 else not flip)
                for i, q in enumerate([glass0, glass1, gas])
            ]
        )
        eps = np.full(len(nodes), cell.k, dtype=float)
        eps[-2 * nh * n :] = 1
        self.K = _laplace(self.points, nodes, eps)
        if cell.wet_um:
            for surface in self.contact:
                self.K += _interface(self.points, surface, self.metal[1], cell.wet_um)
        index = np.full(len(self.points), -1)
        for i, mask in enumerate((cell.lower, cell.upper)):
            side = mask.electrodes(self.r[i])
            index[self.backs[i]] = np.where(side < 0, -1, side + 3 * i)
        index[self.metal] = 6
        self.index = index


def _interface(points, surface, metal, wet_um):
    """Robin approximation to a thin dielectric layer. Its rim is pinned to
    the liquid, so the near-rim field is not a nanometre-resolved solution."""
    a, b = surface[:-1], surface[1:]
    x, y = points[a, 0], points[b, 0]
    area = pi * (y - x)
    aa, ab, bb = (3 * x + y) / 6, (x + y) / 6, (x + 3 * y) / 6
    values = np.stack(
        [aa, ab, -aa - ab, ab, bb, -ab - bb, -aa - ab, -ab - bb, x + y], axis=1
    )
    values *= (area * EPS0 / (wet_um * 0.001))[:, None]
    nodes = np.c_[a, b, np.full_like(a, metal)]
    i = np.broadcast_to(nodes[:, :, None], (len(a), 3, 3))
    return coo_matrix(
        (values.ravel(), (i.ravel(), i.transpose(0, 2, 1).ravel())),
        shape=(len(points),) * 2,
    ).tocsr()


def _dirichlet(k, index):
    fixed = index >= 0
    u = np.zeros((k.shape[0], index.max() + 1))
    u[fixed] = np.eye(u.shape[1])[index[fixed]]
    solver = splu(k[~fixed, :][:, ~fixed].tocsc())
    u[~fixed] = solver.solve(-(k @ u)[~fixed])
    flux = k @ u
    C = u[fixed].T @ flux[fixed]
    return C, u


def _full_cover(mesh):
    """Per-pad C for a grounded film covering the entire corresponding inner face."""
    fills = []
    for i, q in enumerate(mesh.glass):
        ix = q.ravel()
        fixed = mesh.index[ix].copy()
        fixed[fixed >= 0] -= 3 * i
        face = mesh.faces[i]
        fixed[face - ix[0]] = 3
        k = mesh.K[ix, :][:, ix]
        # The gas stiffness lies only in the clamped rows on the common face.
        C, _ = _dirichlet(k, fixed)
        fills.extend(-C[:3, 3])
    return np.array(fills)


def _integrate(mesh, indices, U):
    return np.column_stack([line_weights(r) @ U[q] for r, q in zip(mesh.r, indices)])


def _collapse(F):
    """Sum mutual coefficients for a common voltage on each wall."""
    return F.reshape(len(F), 2, 3).sum(axis=2)


def _sample(r, a, b):
    active = (r >= a - 1e-10) & (r <= b + 1e-10)
    w = np.zeros_like(r)
    w[active] = line_weights(r[active])
    return w


class Readout:
    def __init__(self, cell=Cell(), flip=False, profiles=None, calibration=None):
        mesh = Mesh(cell, flip, profiles)
        self.mesh = mesh
        self.C, self.field = _dirichlet(mesh.K, mesh.index)
        # Floating conductor with fixed net charge. Maxwell matrix Schur complement.
        C = self.C
        self.c = C[6, 6]
        self.coupling = -C[6, :6] / self.c
        self.F = C[:6, :6] - np.outer(C[:6, 6], C[6, :6]) / self.c
        self.W = self.field[:, :6] + self.field[:, 6, None] * self.coupling
        self.kappa = EPS0 * cell.k / cell.thickness
        self.full = _full_cover(mesh) if calibration is None else calibration
        self.track = np.zeros((len(mesh.points), 2))
        for i in range(2):
            self.track[mesh.faces[i], i] = _sample(mesh.r[i], mesh.cur[i], mesh.old[i])
        self.areas = self.track.sum(axis=0)
        self.observed = self.W.T @ self.track
        # Direct integral and the reciprocity check, including the rear slot weights.
        self.whole = _integrate(mesh, mesh.faces, self.W)
        self.bottom = _integrate(mesh, mesh.backs, self.W)
        self.identity = self.bottom - _collapse(self.F) / self.kappa
        self.T, self.D = normalize(self.F, self.full, self.kappa)
        self.exact = self.T @ self.observed
        self.neutral = self.T @ self.coupling

    def charge(self, sigma=(-6.0, 0.0), initial=0.0):
        """Uniform signed densities on newly exposed glass, with charge conservation."""
        s = np.asarray(sigma)
        return -self.observed @ s - self.coupling * (initial - self.areas @ s)

    def direct(self, sigma=(-6.0, 0.0), initial=0.0):
        """Independent solve with the full load and a single floating potential."""
        mesh = self.mesh
        free = mesh.index == -1
        active = np.where(free | (mesh.index == 6))[0]
        cols = np.where(
            mesh.index[active] == 6, free.sum(), np.cumsum(free)[active] - 1
        )
        P = coo_matrix(
            (np.ones(len(active)), (active, cols)), shape=(len(free), free.sum() + 1)
        ).tocsr()
        s = self.track @ np.asarray(sigma)
        q = P.T @ s
        q[-1] += initial - s.sum()
        v = P @ splu((P.T @ mesh.K @ P).tocsc()).solve(q)
        flux = mesh.K @ v - s
        return np.array([flux[mesh.index == i].sum() for i in range(6)])


def reject_common(F):
    if abs(F[0, 3]) < 1.0e-10 or abs(F[3, 0]) < 1.0e-10:
        raise ValueError("no reference")
    T = np.eye(6)[[1, 4]]
    T[0, 0] = -F[1, 3] / F[0, 3]
    T[1, 3] = -F[4, 0] / F[3, 0]
    return T


def normalize(F, full, kappa):
    """Only measured capacitances enter. Reject a missing common response."""
    if kappa <= 0:
        raise ValueError("no reference")
    T = reject_common(F)
    fill = np.zeros((6, 2))
    fill[:3, 0] = full[:3]
    fill[3:, 1] = full[3:]
    return T, T @ (fill - _collapse(F)) / kappa
