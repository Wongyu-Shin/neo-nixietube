"""Closed glass witness cell with separate volume conductivities.

The 20 mm bore is an axisymmetric electrical test article, distinct from
the open square optical model.  All pickups are outside the glass.
Distances mm, capacitances pF, charges pC, potentials V and times s.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from scipy.linalg import eigh, solve

from .rings import _laplace, triangles
from .gallium import EPS0

PATH = Path("web/public/lab")


def cells(knots, h):
    knots = np.unique(np.round(knots, 10))
    out = [
        np.linspace(a, b, max(2, int(np.ceil((b - a) / h)) + 1))[:-1]
        for a, b in zip(knots[:-1], knots[1:])
    ]
    return np.r_[np.concatenate(out), knots[-1]]


def rectangular(r, z):
    return np.stack(np.meshgrid(r, z), axis=-1)


def compress(K, which, n):
    """Dirichlet-to-Neumann map. Keep independent boundary nodes and
    short together every node carrying a common conductor label.
    """
    free = which < 0
    idx = np.where(free, n + np.cumsum(free) - 1, which)
    fold = coo_matrix(
        (np.ones(len(which)), (np.arange(len(which)), idx)),
        shape=(len(idx), n + free.sum()),
    ).tocsr()
    a = (fold.T @ K @ fold).tocsc()
    f = splu(a[n:, n:])
    B = a[n:, :n]
    kept = a[:n, :n].toarray()
    for start in range(0, n, 24):
        part = slice(start, min(n, start + 24))
        target = B[:, part].toarray()
        if np.any(target):
            kept[:, part] -= B.T @ f.solve(target)
    return (kept + kept.T) / 2


@dataclass(frozen=True)
class Jar:
    radius: float = 10.0
    top: float = 9.0
    thick: float = 2.0
    back: float = 2.0
    glass: float = 4.6
    oil: float = 2.76
    pitch: float = 0.24
    reverse: bool = False
    ends: tuple = (1.25, 2.85, 4.95)
    slot: float = 0.1
    mirror: bool = False
    sphere: float = 2.0

    def frame(self):
        return shell(self)

    def axes(self):
        r, z, h = self.radius, self.top, self.pitch
        if not min(self.thick, self.back, self.slot, h) > 0:
            raise ValueError("cell walls")
        pins = np.array(self.ends)
        if (
            min(np.diff(np.r_[0, pins, r + self.back if self.mirror else r]))
            <= self.slot
        ):
            raise ValueError("electrode geometry")
        neck = cells([0.80, 0.88617418, 0.932, 0.96281465, 1.065], h * 0.035)
        detail = cells(np.r_[0, neck, 1.32, 2.35], h * 0.18)
        # Keep narrow slots present on both sides of the base.
        x = cells(
            np.r_[detail, (pins[:, None] + np.linspace(0, self.slot, 5)).ravel(), r], h
        )
        y = cells([0.0, z], h)
        # A coarser upper face suffices, but allow resolution close to r=0.
        rear = cells([0.0, 1.0, 2.0, 3.0, 5.0, r], h)
        if self.mirror:
            if len(pins) != 1:
                raise ValueError("one disk on each side")
            knots = pins[0] + np.linspace(0, self.slot, 5)
            x = cells(
                np.r_[
                    cells(
                        [0, 0.88617418, 0.932, 0.96281465, 1.0, 1.35, 2.0, 3.0, 4.0],
                        h * 0.55,
                    ),
                    knots[knots < r],
                    r,
                ],
                h,
            )
            rear = x
            y = cells([0.0, z / 2, z], h)
        return x, y, rear


@dataclass
class Shell:
    jar: Jar
    edge: np.ndarray
    radii: np.ndarray
    glass: np.ndarray
    sensors: np.ndarray

    @property
    def size(self):
        return len(self.glass)

    def pose(self, seconds=None, rise=0.0, ball=None):
        """Oil boundary stays fixed across poses. Rise translates a known
        drop with no reshaping. Ball is a free 2 mm radius sphere centre.
        """
        c = self.jar
        if ball is None:
            points = trace(seconds)
            center = 0.5 * (points[0, 1] + points[-1, 1])
            if rise + points[:, 1].max() >= c.top or points[:, 1].min() + rise <= 0:
                raise ValueError("metal intersects glass")
            src = points - np.array([0.0, center])
            center += rise
        else:
            center = ball
            if not c.sphere < center < c.top - c.sphere:
                raise ValueError("sphere intersects glass")
        origin = np.array([0.0, center])
        vectors = self.edge - origin
        radius = np.linalg.norm(vectors, axis=1)
        if ball is None:
            polar = np.arctan2(src[:, 0], -src[:, 1])
            if np.any(np.diff(polar) <= 0):
                raise ValueError("surface is not star-shaped")
            r = PchipInterpolator(polar, np.linalg.norm(src, axis=1))
            inside = r(np.arctan2(vectors[:, 0], -vectors[:, 1]))
        else:
            inside = np.full_like(radius, c.sphere)
        if np.any(inside >= radius) or not np.all(np.isfinite(inside)):
            raise ValueError("outside chamber")
        n = int(np.ceil(np.max(radius - inside) / c.pitch))
        u = np.linspace(0.0, 1.0, n + 1)
        # Both surfaces are exact, with extra elements close to either one.
        u -= 0.46 * np.sin(2 * np.pi * u) / (2 * np.pi)
        start = inside / radius
        p = (
            origin
            + vectors[None, :, :]
            * (start[None, :] + u[:, None] * (1 - start[None, :]))[:, :, None]
        )
        # Columns run counter-clockwise. First dimension runs inward.
        p = p[::-1].reshape(-1, 2)
        ix = np.arange(len(p)).reshape(n + 1, -1)
        if c.mirror:
            mid = (ix.shape[1] - 1) // 2
            tri = np.vstack(
                [
                    triangles(ix[:, : mid + 1], c.reverse),
                    triangles(ix[:, mid:], not c.reverse),
                ]
            )
        else:
            tri = triangles(ix, c.reverse)
        a = _laplace(p, tri, np.full(len(tri), c.oil))
        ids = np.full(len(p), -1, int)
        ids[ix[0]] = np.arange(len(self.edge))
        ids[ix[-1]] = len(self.edge)
        oil = compress(a, ids, self.size)
        return State(self, oil, len(tri))

    def ring(self, lo=0.88617418, hi=0.96281465):
        if not 0 <= lo < hi <= self.jar.radius:
            raise ValueError("ring radii")
        # Integrate the linear boundary shape functions, allowing the
        # requested patch to end part way through a surface element.
        r = self.radii
        L = np.maximum(r[:-1], lo)
        U = np.minimum(r[1:], hi)
        ok = U > L
        grid = np.where(ok)[0]
        center = 0.5 * (U[ok] + L[ok])
        half = 0.5 * (U[ok] - L[ok])
        v = np.zeros(self.size)
        for t in [-1 / np.sqrt(3.0), 1 / np.sqrt(3.0)]:
            x = center + half * t
            g = (x - r[grid]) / (r[grid + 1] - r[grid])
            w = 2 * x * half / (hi**2 - lo**2)
            v[grid] += w * (1 - g)
            v[grid + 1] += w * g
        return v


@lru_cache(maxsize=5)
def shell(c):
    x, y, rear = c.axes()
    t, out = c.thick, c.radius + c.back
    # Consistent numbering on the complete oil boundary from the centre
    # of the base along the sidewall and back to the axis on the lid.
    edge = np.vstack(
        [
            np.c_[x, 0 * x],
            np.c_[0 * y[1:] + c.radius, y[1:]],
            np.c_[rear[-2::-1], 0 * rear[-2::-1] + c.top],
        ]
    )
    size = len(edge) + 1  # last unknown is the floating metal potential
    ext = cells([c.radius, out], min(c.pitch, c.back / 6))
    if c.mirror:
        pins = c.ends[0] + np.linspace(0, c.slot, 5)
        ext = cells(np.r_[ext, pins[pins > c.radius]], min(c.pitch, c.back / 6))
    xs = np.r_[x, ext[1:]]
    lid = np.r_[rear, ext[1:]]
    blocks = [
        rectangular(xs, cells([-t, 0.0], min(t / 7, c.pitch))),
        rectangular(ext, y),
        rectangular(
            lid,
            cells(
                [c.top, c.top + c.back], min(c.back / (7 if c.mirror else 6), c.pitch)
            ),
        ),
    ]
    flat = np.vstack([b.reshape(-1, 2) for b in blocks] + [edge])
    p, ids = np.unique(flat.round(10), axis=0, return_inverse=True)
    ids = ids.ravel()
    tri = []
    off = 0
    for i, b in enumerate(blocks):
        ix = ids[off : off + b.size // 2].reshape(b.shape[:2])
        if c.mirror and i == 1:
            m = len(y) // 2
            tri.extend(
                [triangles(ix[: m + 1], c.reverse), triangles(ix[m:], not c.reverse)]
            )
        else:
            tri.append(triangles(ix, c.reverse ^ (c.mirror and i == 2)))
        off += ix.size
    tri = np.vstack(tri)
    a = _laplace(p, tri, np.full(len(tri), c.glass))
    labels = np.full(len(p), -1, int)
    labels[ids[off:]] = np.arange(len(edge))
    # Axis and slots have natural (zero normal flux) boundaries.
    r, z = p.T
    bottom = z <= -t + 1e-9
    labels[(z >= c.top + c.back - 1e-9) | (r >= out - 1e-9)] = size + 3
    for j, end in enumerate(c.ends):
        begin = 0 if not j else c.ends[j - 1] + c.slot
        labels[bottom & (r >= begin - 1e-9) & (r <= end + 1e-9)] = size + j
    labels[bottom & (r >= c.ends[-1] + c.slot - 1e-9)] = size + 3
    if c.mirror:
        cover = z >= c.top + c.back - 1e-9
        labels[cover & (r < c.ends[0] + c.slot - 1.0e-9)] = -1
        labels[cover & (r <= c.ends[0] + 1.0e-9)] = size + 1
    mat = compress(a, labels, size + 4)
    return Shell(c, edge, x, mat[:size, :size], mat[size:, :size])


@lru_cache(maxsize=1)
def surfaces():
    paths = [PATH / ("metal-orbit-rest-" + name + ".csv") for name in ("film", "shape")]
    return [np.genfromtxt(path, delimiter=",", names=True) for path in paths]


@lru_cache(maxsize=16)
def trace(seconds):
    a, b = surfaces()
    q = a[(a["id"] == 0) & (a["t"] == seconds)]
    r = b[b["t"] == seconds]
    if not len(q) or not len(r):
        raise ValueError("missing shape")
    return np.vstack(
        [
            [0.0, q["h"][0] * 0.001],
            np.c_[q["r"], 0.001 * q["h"]],
            np.c_[r["r"], r["y"]][:0:-1],
            [0.0, r["y"][0]],
        ]
    )


@dataclass
class State:
    wall: Shell
    oil: np.ndarray
    count: int

    @property
    def C(self):
        return self.oil + self.wall.glass

    def weight(self):
        return -solve(self.C, self.wall.sensors.T, assume_a="pos").T

    def potentials(self, charge):
        return solve(self.C, charge, assume_a="pos")

    def modes(self):
        return Modes(self)


def tau(eps, resistivity):
    """Bulk relaxation in seconds. Resistivity input in teraohm metre."""
    return EPS0 * 1.0e3 * eps * resistivity


class Modes:
    """Maxwell-Wagner relaxation with a floating drop.

    Generalized eigenvectors U satisfy U^T C U=I, U^T C_o U=diag(m).
    Every coupled rate is m/tau_o + (1-m)/tau_g. The external terminals
    touch only the homogeneous glass, so G_ext=C_ext/tau_g.
    """

    def __init__(self, pose):
        C = pose.C
        vals, U = eigh(pose.oil, C, driver="gvd")
        if vals.min() < -2.0e-7 or vals.max() > 1 + 2.0e-7:
            raise ArithmeticError("negative energy or disconnected interface")
        # Oil zero mode is the uniform potential. The isolated drop gives
        # the unit mode since it touches no glass.
        vals[0] = 0.0
        vals[-1] = 1.0
        self.m = np.clip(vals, 0.0, 1.0)[:, None]
        self.U = U
        self.D = C @ U
        self.S = pose.wall.sensors @ U

    def step(self, q, seconds, oil, glass):
        if min(oil, glass) <= 0 or seconds < 0 or q.ndim != 2:
            raise ValueError("times or shape")
        rate = self.m / oil + (1 - self.m) / glass
        diff = np.expm1(-seconds * rate)
        duration = np.divide(
            -diff, rate, out=np.full_like(rate, seconds), where=rate > 0
        )
        a = self.U.T @ q
        q2 = q + self.D @ (diff * a)
        # External lead = change in electrode charge PLUS conduction
        # outward from the electrode. An equal time constant gives zero
        # external current at all ports for fixed geometry.
        passed = self.S @ (duration * a) / glass
        lead = self.S @ ((diff + duration / glass) * a)
        return q2, lead, passed
