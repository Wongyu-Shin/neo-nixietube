"""Nested anti-series winding. Cancel axial recoil on an ideal *fixed*
disk, while retaining flux near the meniscus. No active compensation.
"""

from itertools import product
from dataclasses import replace
from math import pi
import numpy as np
from .ripple import Winding, Magnet, Basin, Harmonic, SIGMA

DISK = Magnet(15.0, 0.0, 10.0, -4.0)
PRIMARY = Winding(layers=20, turns=18)
BASE = Winding()


def centers(c):
    r, z = np.meshgrid(
        c.inner + c.pitch * (np.arange(c.layers) + 0.5), c.top - c.pitch * (np.arange(c.turns) + 0.5)
    )
    return np.c_[r.ravel(), z.ravel()] * 0.001


def recoil(c, disk=DISK):
    a = centers(c)
    return -2 * pi * np.dot(a[:, 0], disk.field(a, 22)[0])


def flux(c, pos, exact=False):
    if not exact:
        return c.flux(pos)
    from .ripple import loop

    r, z = pos.T
    return sum(loop(r, z, a, b)[0] for a, b in centers(c))


def pack(c, d, b, disk=DISK, exact=False):
    a = flux(c, b.pos, exact)
    if d:
        a -= flux(d, b.pos, exact)
    return Harmonic(b, a, disk.field(b.pos, n=16))


def catalog():
    # All conductors at least 1 mm from magnet material. Both windings
    # have separate envelopes under z=16.5 and within radius 30 mm.
    main = []
    extra = []
    for layers, t in product(range(6, 31), range(9, 29)):
        c = Winding(layers=layers, turns=t)
        if c.length <= 43.0:
            main.append(c)
    for layers, t, u in product(range(2, 13), range(2, 17), np.arange(-1.5, 5.1, 0.5)):
        c = Winding(inner=16.0, layers=layers, turns=t, top=u)
        if c.bottom >= -13.5:
            extra.append(c)
    return main, extra


def screen(n=15):
    b = Basin(n)
    main, extra = catalog()
    h = Harmonic(b, np.zeros(len(b.pos)), DISK.field(b.pos))
    omega = b.pinned[0]
    drag = b.drag(omega, 0.005) + h.drag
    y = np.linalg.solve(np.diag(b.freq**2 - omega**2) + 1j * omega * drag, b.trace)
    # Reciprocity: one volume kernel instead of one complex solve per pair.
    kernel = -(1j * omega * np.sqrt(2.0) * SIGMA / (b.trace @ y * b.limits)) * b.dv * (h.cross @ y)

    def pred(c):
        return np.dot(c.flux(b.pos, 3), kernel)

    a = {}
    for c in main + extra:
        a[c] = (recoil(c), pred(c))
    rows = []
    for c in main:
        k, beta = a[c]
        for d in extra:
            if c.bottom - d.top < 1.0 or c.length + d.length > 43.0:
                continue
            f, eta = a[d]
            ratio = abs(1 - f / k)
            if ratio > 0.025:
                continue
            rows.append((float((c.R + d.R) / abs(beta - eta) ** 2), float(ratio), c, d))
    rows.sort(key=lambda r: r[:2])
    print(len(main), len(extra), len(rows), flush=True)
    return rows


def sensitivity(rows):
    from functools import lru_cache

    # Relative shift of the whole magnet; the pair of bobbins stays fixed.
    # Also test winding offsets (separate) and magnet diameter tolerance.
    cases = [
        (0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
        *[(z, 0.0, 0.0, 0.0, 0.0, 0.0) for z in (-0.5, 0.5)],
        *[(0.0, z, 0.0, 0.0, 0.0, 0.0) for z in (-0.25, 0.25)],
        *[(0.0, 0.0, z, 0.0, 0.0, 0.0) for z in (-0.25, 0.25)],
        *[(0.0, 0.0, 0.0, z, 0.0, 0.0) for z in (-0.15, 0.15)],
        *[(0.0, 0.0, 0.0, 0.0, z, 0.0) for z in (-0.15, 0.15)],
        *[(0.0, 0.0, 0.0, 0.0, 0.0, z) for z in (-0.1, 0.1)],
    ]

    @lru_cache(None)
    def lookup(c, m):
        return recoil(c, m)

    result = []
    for w, u, c, d in rows:
        f = []
        for z, a, b, i, j, r in cases:
            m = replace(DISK, top=DISK.top + z, outer=DISK.outer + r)
            f.append(
                lookup(replace(c, top=c.top + a, inner=c.inner + i), m)
                - lookup(replace(d, top=d.top + b, inner=d.inner + j), m)
            )
        result.append((w / max(1.0e-10, rows[0][0]), w, u, max(map(abs, f)), c, d, f))
    return result


UPPER = Winding(layers=21, turns=12)
LOWER = Winding(inner=16.0, layers=4, turns=11, top=1.5)
OFFSETS = [0.5, 0.25, 0.25, 0.15, 0.15, 0.1, 0.02, 0.02]
HEAD = "magnet_z upper_z lower_z upper_r lower_r magnet_r upper_pitch lower_pitch"


def assemble(x, c=UPPER, d=LOWER, m=DISK):
    z, a, b, i, j, r, k, pitch_change = x
    return (
        replace(c, inner=c.inner + i, top=c.top + a, pitch=c.pitch + k),
        replace(d, inner=d.inner + j, top=d.top + b, pitch=d.pitch + pitch_change),
        replace(m, outer=m.outer + r, top=m.top + z),
    )


def mismatch(c=UPPER, d=LOWER, m=DISK):
    # Deterministic corners, not probabilities. Coils and disk remain coaxial.
    # Use 32-point quadrature for this final check including near-field edges.
    from functools import lru_cache

    @lru_cache(None)
    def force(c, m):
        pos = centers(c)
        return -2 * pi * np.dot(pos[:, 0], m.field(pos, 32)[0])

    rows = []
    for x in [(0.0,) * 8, *product(*[[-k, k] for k in OFFSETS])]:
        a, b, disk = assemble(x, c, d, m)
        axial, below = force(a, disk), force(b, disk)
        rows.append([*x, axial, below, axial - below, axial + below, abs((axial - below) / axial)])
    return rows


def worst(rows):
    """Corner evaluation with shared prefix sums of individual turn forces.
    The same magnet height and radius apply to both coils in each comparison.
    """
    from functools import lru_cache

    @lru_cache(None)
    def prefix(inner, top, pitch, m):
        c = Winding(inner, 30, 28, pitch, top=top)
        pos = centers(c)
        f = -2 * pi * pos[:, 0] * m.field(pos, 32)[0]
        return np.cumsum(f.reshape(c.turns, c.layers).cumsum(axis=0), axis=1)

    @lru_cache(None)
    def bound(c):
        limits = []
        for z, r in product([-0.5, 0.5], [-0.1, 0.1]):
            disk = replace(DISK, top=DISK.top + z, outer=DISK.outer + r)
            values = [
                prefix(c.inner + a, c.top + b, c.pitch + q, disk)[c.turns - 1, c.layers - 1]
                for a, b, q in product([-0.15, 0.15], [-0.25, 0.25], [-0.02, 0.02])
            ]
            limits.append([min(values), max(values)])
        return np.array(limits)

    result = []
    for w, x, c, d in rows:
        a = bound(c)
        b = bound(d)
        f = np.max(abs(a - b[:, ::-1]))
        ratio = max(np.max(abs(1.0 - a / b[:, ::-1])), np.max(abs(1.0 - b[:, ::-1] / a)))
        result.append((w / rows[0][0], w, x, float(f), float(ratio), c, d))
    return result
