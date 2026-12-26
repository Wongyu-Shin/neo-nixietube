"""A single fixed drive, two wall materials and two orthogonal slosh modes.

A and R are the cosines of the advancing and receding angles. Each sector
has a signed static reaction interval [s-R,s-A]. The constant offset must
be carried in the force as well as the energy audit.
"""

from dataclasses import dataclass
from math import pi
from copy import copy
import numpy as np
from .liner import PAIRS
from .single import setup
from .singleload import as_built
from .rockstudy import metrics
from .orbit import Complete, Orbit, cycle


@dataclass(frozen=True)
class Wall:
    first: tuple = PAIRS["glass"]
    second: tuple = PAIRS["af"]

    @property
    def bounds(self):
        p = np.cos(np.deg2rad([self.first, self.second]))
        if np.any(p[:, 1] <= p[:, 0]):
            raise ValueError("advancing angle must exceed receding angle")
        return p

    @property
    def overlap(self):
        p = self.bounds
        lo, hi = p[:, 0].max(), p[:, 1].min()
        if lo >= hi:
            raise ValueError("no shared circular rest meniscus")
        return lo, hi

    def effective(self, rest=0.5):
        if not 0 < rest < 1:
            raise ValueError("inside the shared static interval")
        lo, hi = self.overlap
        # The reference pairs define the initial cosine and the scale
        # of the box only. Local limits replace both endpoints below.
        s = lo + (hi - lo) * rest
        w = min(s - lo, hi - s)
        return tuple(np.degrees(np.arccos([s - w, s + w])))


@dataclass(frozen=True)
class Trial:
    axis: float = 30.0
    width: float = 70.0
    hz: float = 7.85
    watts: float = 1.25
    order: int = 4
    loss: float = 0.005
    cycles: int = 24
    midpoint: bool = False
    peaks: bool = False
    reserve: float = 0.0
    double: bool = False


def shares(phi, axis, width, midpoint=False):
    # Fraction of each complete arc occupied by the two identical strips.
    if not 0 <= width <= 180:
        raise ValueError("width")
    r = pi / len(phi)
    x = np.angle(np.exp(2j * (phi - np.radians(axis)))) * 0.5
    b = np.radians(width) * 0.5
    if midpoint:
        return (np.abs(x) < b).astype(float)
    y = np.zeros_like(x)
    for origin in [-pi, 0, pi]:
        y += np.maximum(0.0, np.minimum(x + r, origin + b) - np.maximum(x - r, origin - b))
    y = np.clip(y / (2 * r), 0.0, 1.0)
    np.testing.assert_allclose(y.mean(), width / 180, atol=2.0e-14)
    return y


def prepare(path, mesh, wall=Wall(), rest=0.5, **kw):
    n, levels, r, _, _ = mesh
    base = setup(path, wall.effective(rest), mesh, bore=23.0, **kw)
    q = Complete(
        path, n - 1, levels, r, base.metal, 16 * 1e6 / (pi * base.metal.radius**2 * base.metal.rho)
    )
    np.testing.assert_allclose(q.modes[:n], base.modes, atol=1e-6)
    q.mesh = mesh
    q.wall = wall
    q.initial = rest
    q.k = n
    q.cyl = base
    q.loads = {}
    return q


def bias(q, c, trial):
    f = shares(q.angles, trial.axis, trial.width, trial.midpoint)
    a, r = np.cos(np.deg2rad([q.metal.advance, q.metal.recede]))
    lower, higher = q.wall.bounds
    endpoints = lower + (higher - lower) * f[:, None]
    half = (r - a) * 0.5
    center = (q.ref.cos - endpoints.mean(axis=1)) / half
    scale = (endpoints[:, 1] - endpoints[:, 0]) * 0.5 / half
    assert np.min(scale - abs(center)) >= -1e-10
    out = np.zeros((len(c), q.n, q.l), complex)
    out[:, : q.k] = c
    out[0] -= (q.E.T @ center * q.limit).reshape(q.n, q.l)
    return out, scale, center, f


def mass_center(q, hist):
    # Integral of r^2 times piecewise-linear height, including all radii.
    dr = np.diff(q.x)
    r = q.x[:-1]
    a = (r * r * 0.5 + r * dr / 3 + dr * dr / 12) * dr
    b = (r * r * 0.5 + r * dr * 2 / 3 + dr * dr / 4) * dr
    w = np.r_[a, 0.0] + np.r_[0.0, b]
    h = q.modes[1] @ hist[:, [1, q.k], :].transpose(1, 2, 0)
    return (w @ h).T * pi / (0.016 / q.metal.rho) * 1000.0


def ellipse(xy, per):
    # Signed minor/major of the fundamental. Ignore area signs on a
    # degenerate line. Net angle uses the actual track and the tube axis.
    a = 2 * np.arange(len(xy)) * pi / per
    u = np.column_stack([np.cos(a), np.sin(a)])
    A = xy.T @ u * 2 / len(xy)
    center = xy.mean(0)
    z = xy[:, 0] + 1j * xy[:, 1]
    w = np.angle(np.roll(z, -1) * z.conj())
    sv = np.linalg.svd(A, compute_uv=False)
    noise = np.linalg.norm(xy - center - u @ A.T)
    ratio = np.linalg.det(A) / max(sv[0] ** 2, 1e-24)
    # Resolve winding only when the sampled curve stays away from the
    # reference axis and there is no angular jump at the period boundary.
    step = np.rad2deg(abs(w).max())
    radius = abs(z).min()
    turns = int(np.round(w.sum() / (2 * pi))) if step < 45 and radius > 0.001 and sv[1] > 0.001 else 0
    return dict(
        major=sv[0],
        minor=sv[1],
        ratio=ratio,
        turns=turns,
        step=step,
        radius=radius,
        meanoffset=np.linalg.norm(center),
        residual=noise / max(np.linalg.norm(xy - center), 1e-12),
    )


def run(q, t):
    key = t.hz, t.watts, t.order, t.reserve, t.peaks
    if key not in q.loads:
        q.loads[key] = as_built(q.cyl, t.hz, t.watts, t.order, t.reserve, t.peaks)
    C, elec = q.loads[key]
    coeff, scale, center, f = bias(q, C, t)
    rig = copy(q)
    rig.E = scale[:, None] * q.E
    per = q.mesh[-1] * (2 if t.double else 1)
    out = cycle(rig, Orbit(speed=t.hz), per, t.cycles, t.loss, coeff=coeff)
    hist, reaction, stats = out
    trace = q.trace(hist)
    slip = np.diff(trace, axis=0, prepend=0) * 0.001
    b = q.limit * center
    force = reaction * scale + b
    check = (b + q.limit * scale * np.sign(slip)) * slip
    err = abs(force * slip - check).sum()
    assert err < 1e-10
    stat = metrics(q, out, per)
    extra = trace[-1] @ b * 1e3
    work = stat["work"] + extra
    total = stat["energy"] + stat["heat"] + stat["friction"] + extra
    balance = abs(work - total) / max(abs(work), 1.0e-15)
    assert balance < 2e-6
    h = hist[-2 * per :]
    xy = mass_center(q, h)
    line = trace[-2 * per :]
    width = np.ptp(line.reshape(2, per, -1), axis=1).min(0)
    track = ellipse(xy, per)
    edge = ellipse(line @ np.stack([np.cos(q.angles), np.sin(q.angles)], axis=1) * 2 / q.n, per)
    info = dict(
        arcs=q.n,
        per=per,
        areaShare=f.mean(),
        frequency=q.cyl.frequency,
        rest=np.rad2deg(np.arccos(q.ref.cos)),
        work=work,
        heat=stat["heat"],
        friction=stat["friction"],
        stored=stat["energy"],
        bias=extra,
        balance=balance,
        err=err,
        mean=stat["mean"],
        peak=stat["peak"],
        whole=stat["whole"],
        repeat=np.linalg.norm(xy[:per] - xy[per:], axis=1).max(),
        active=np.mean(width >= 0.01),
        edgeMinor=edge["minor"],
        edgeRatio=edge["ratio"],
        **track,
        **elec,
    )
    return info, h, xy, line, f, width
