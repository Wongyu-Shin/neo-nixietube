"""Separate cylindrical ferrite rods below a liquid metal column.

Time convention and multipoles follow swirl.py. SI inside the solver. The
static boundary integral uses constant magnetic charge on each polygonal
face, with the analytic principal value and zero net charge on every part.
"""

from dataclasses import dataclass
from math import pi, sqrt
import numpy as np
from scipy.special import ellipk, ellipe
from .swirl import MU0, CU, Series


@dataclass(frozen=True)
class Rod:
    gap: float = 8.0  # tip to liquid bottom in mm, not just the chamber wall
    radius: float = 4.75
    length: float = 25.4
    mu: float = 125.0
    setback: float = 1.6
    bore: float = 5.6
    rows: int = 6
    layers: int = 36
    pitch: float = 0.60
    wire: float = 0.50
    clearance: float = 1.4

    @property
    def offset(self):
        return sqrt(2) * (self.bore + self.pitch * self.rows + 0.5 * self.clearance)

    @property
    def turns(self):
        return self.rows * self.layers

    @property
    def copper(self):
        return self.turns * 2 * pi * 0.001 * (self.bore + 0.5 * self.pitch * self.rows)

    @property
    def R(self):
        return CU * self.copper / (pi * (0.0005 * self.wire) ** 2)

    def wind(self):
        z, a = np.indices((self.layers, self.rows))
        return 0.001 * (self.bore + (a.ravel() + 0.5) * self.pitch), -0.001 * (
            self.gap + self.setback + (z.ravel() + 0.5) * self.pitch
        )


@dataclass(frozen=True)
class Winding(Rod):
    # Twelve radial layers, six turns along the axis in each layer.
    wire: float = 1.0
    pitch: float = 1.1
    rows: int = 12
    layers: int = 6
    shift: float = 10.0

    @property
    def offset(self):
        return self.shift


def circular(r, z, a):
    """H_r,H_z in air per ampere in a circular filament, excluding its axis."""
    p = (r + a) ** 2 + z * z
    q = (r - a) ** 2 + z * z
    h = 4 * a * r / p
    first = ellipk(h)
    e = ellipe(h) / q
    t = 1 / (2 * pi * np.sqrt(p))
    return t * z / r * ((a * a + r * r + z * z) * e - first), t * (first + (a * a - r * r - z * z) * e)


def field(point, coil, ring=True, phase=1):
    x, y, z = point.T
    a, u = coil.wind()
    result = np.zeros(point.shape, dtype=complex)
    for k, (c, s) in enumerate(((1, 0), (0, 1), (-1, 0), (0, -1))):
        if not ring and k:
            break
        X = x - 0.001 * c * coil.offset
        Y = y - 0.001 * s * coil.offset
        r = np.hypot(X, Y)
        dr, dz = circular(r[:, None], z[:, None] - u, a)
        w = dr.sum(1) / r
        result += 1j ** (phase * k) * np.column_stack((X * w, Y * w, dz.sum(1)))
    return result


def norm(p):
    return np.sqrt(dot(p, p))


def dot(a, b):
    return np.einsum("...i,...i->...", a, b)


@dataclass
class Panels:
    points: np.ndarray
    xyz: np.ndarray
    N: np.ndarray
    area: np.ndarray


def polygon(v):
    """Areas, outward unit normals and centroids of CCW flat quadrilaterals."""
    a, b, c, d = np.moveaxis(v, 1, 0)
    p = np.cross(b - a, c - a) * 0.5
    q = np.cross(c - a, d - a) * 0.5
    h, j = norm(p), norm(q)
    area = h + j
    normal = (p + q) / area[:, None]
    center = (a + c + (h[:, None] * b + j[:, None] * d) / area[:, None]) / 3
    return Panels(v, center, normal, area)


def panels(coil, n=12, nz=12, nr=3):
    """Inscribed regular polygon. The end faces share edges with the sides."""
    a = np.arange(n) * 2 * pi / n
    d = np.stack((np.cos(a), np.sin(a), a * 0), axis=-1)
    start = np.array([coil.offset, 0.0, -coil.gap])
    cap = 1 - (1 - np.linspace(0, 1, nr + 1)) ** 1.6
    height = 0.5 * (1 - np.cos(np.arange(nz + 1) * pi / nz))

    def line(z, r=1.0):
        return d * (r * coil.radius) + start - np.array([0.0, 0.0, z * coil.length])

    def patch(lo, hi):
        return np.stack((lo, np.roll(lo, -1, axis=0), np.roll(hi, -1, axis=0), hi), axis=1)

    out = [patch(line(stop), line(z)) for z, stop in zip(height, height[1:])]
    for r, t in zip(cap, cap[1:]):
        out.extend((patch(line(0, t), line(0, r)), patch(line(1, r), line(1, t))))
    return polygon(0.001 * np.concatenate(out))


def field_normal(pts, normals, v, n):
    """Normal component of H for unit charge density on each polygon.

    An edge contributes an in-plane logarithm. The perpendicular term is
    the sum of the signed solid angles of two triangles.
    """
    h = np.zeros((len(pts), len(n)))
    z = dot(pts[:, None, :] - v[:, 0], n)
    normal = dot(normals[:, None, :], n)
    r = pts[:, None, None, :] - v
    lengths = norm(r)

    def solid(i, j):
        a, b, c = r[:, :, 0], r[:, :, i], r[:, :, j]
        length, m, u = lengths[:, :, 0], lengths[:, :, i], lengths[:, :, j]
        return 2 * np.arctan2(
            dot(a, np.cross(b, c)), length * m * u + length * dot(b, c) + m * dot(a, c) + u * dot(a, b)
        )

    h += normal * np.where(abs(z) < 1.0e-14, 0.0, solid(1, 2) + solid(2, 3))
    for i in range(4):
        j = (i + 1) % 4
        edge = v[:, j] - v[:, i]
        size = norm(edge)
        perp = np.cross(edge, n) / np.where(size == 0, 1.0, size)[:, None]
        h += dot(normals[:, None, :], perp) * (
            2 * np.arctanh(size / (lengths[:, :, i] + lengths[:, :, j]))
        )
    return h / (4 * pi)


def rotate(x, j):
    if j == 0:
        return x
    out = x.copy()
    if j == 1:
        out[..., 0] = -x[..., 1]
        out[..., 1] = x[..., 0]
    elif j == 2:
        out[..., :2] *= -1
    elif j == 3:
        out[..., 0] = x[..., 1]
        out[..., 1] = -x[..., 0]
    return out


def influence(geom, ring=True, phase=1):
    g = geom
    K = np.zeros((len(g.area), len(g.area)), complex)
    for j in range(4 if ring else 1):
        normals = rotate(g.N, j)
        v = rotate(g.points, j)
        for i in range(0, len(g.area), 112):
            sl = slice(i, i + 112)
            K[sl] += 1j ** (phase * j) * field_normal(g.xyz[sl], g.N[sl], v, normals)
    # For each source, the closed interior flux of H must be zero.
    # The interior trace subtracts sigma/2. Preserve the integrated jump
    # by assigning the unresolved near-field flux to the source panel.
    return K + np.diag(0.5 - g.area @ K / g.area)


def response(geometry, mu, ring=True, phase=1):
    """Solve the transmission condition with a per-rod neutrality constraint."""
    g = geometry
    n = len(g.area)
    a = np.empty((n + 1, n + 1), complex)
    a[:-1, :-1] = 0.5 * (mu + 1) / (mu - 1) * np.eye(n) - influence(g, ring, phase)
    a[-1, :-1] = g.area / g.area.sum()
    a[:-1, -1] = 1.0
    a[-1, -1] = 0.0
    return np.linalg.inv(a)[:, :-1]


def normal_drive(g, c, ring=True, n=10, phase=1):
    """Panel-averaged normal by Stokes' theorem: use exterior winding A.

    Vertical edges and repeated azimuths need no separate integration.
    The three distant quadrants have no near singularity and are sampled
    at the centroids.
    """
    a, h = c.wind()
    d, w = np.polynomial.legendre.leggauss(n)
    result = np.zeros(len(g.area), complex)
    v = g.points.copy()
    v[:, :, 0] -= c.offset * 0.001

    # The source is axisymmetric. Shared chords have equal linkage.
    def pack():
        for i in range(4):
            x = v[:, i]
            y = v[:, (i + 1) % 4]
            cross = x[:, 0] * y[:, 1] - x[:, 1] * y[:, 0]
            ok = abs(cross) > 1.0e-16
            u = y - x
            assert np.all(abs(u[ok, 2]) < 1.0e-10)
            r2 = dot(x[:, :2], x[:, :2])
            mid = dot(u[:, :2], x[:, :2])
            q2 = dot(u[:, :2], u[:, :2])
            yield ok, cross[ok], np.column_stack([r2, mid, q2, x[:, 2]])[ok]

    pieces = list(pack())
    lines, index = np.unique(
        np.round(np.vstack([p[2] for p in pieces]), 16), return_inverse=True, axis=0
    )
    sq, mid, length, z = lines.T[:, :, None]
    t = (d + 1) * 0.5
    r = np.sqrt(sq + 2 * mid * t + length * t**2)
    line = coil_A(r[:, :, None], z[:, :, None] - h, a).sum(2) @ (0.5 * w)
    offset = 0
    for mask, s, coords in pieces:
        result[mask] += line[index[offset : offset + len(s)]] * s
        offset += len(s)
    result /= g.area * MU0
    if ring:
        result += dot(field(g.xyz, c, phase=phase) - field(g.xyz, c, False), g.N)
    return result


def solve(c, res=(12, 12, 3), ring=True):
    g = panels(c, *res)
    drive = normal_drive(g, c, ring)
    op = response(g, c.mu, ring)
    x = op @ drive
    return g, x[:-1], abs(x[-1]) / abs(drive).max()


def cloud(g, density, nq=1):
    """Equivalent exterior sources on one rod. Quadrature on each triangle."""
    if nq == 1:
        return g.xyz, g.area * density
    coord, weight = np.polynomial.legendre.leggauss(nq)
    points = []
    charges = []
    a, b, c, d = np.moveaxis(g.points, 1, 0)
    for j, k in [(b, c), (c, d)]:
        h = norm(np.cross(j - a, k - a))
        ok = h > 0
        for s, u in zip(0.5 * (coord + 1), 0.5 * weight):
            for t, v in zip(0.5 * (coord + 1), 0.5 * weight):
                points.append((a + (j - a) * s + (k - a) * (1 - s) * t)[ok])
                charges.append((density * h * (1 - s) * u * v)[ok])
    return np.vstack(points), np.hstack(charges)


def direct(target, source, phase=1, *, ring=True):
    """H at points exterior to the prism. Optionally include all four cores."""
    pos, charge = source
    result = np.zeros(target.shape, complex)
    for j in range(4 if ring else 1):
        loc = rotate(pos, j)
        delta = target[:, None, :] - loc
        result += np.einsum("ijk,ij,j->ik", delta, 1 / norm(delta) ** 3, charge) * 1j ** (j * phase)
    return result / (4 * pi)


def coil_A(r, z, a):
    k2 = 4 * a * r / ((r + a) ** 2 + z * z)
    result = np.sqrt(a / r) * ((2 - k2) * ellipk(k2) - 2 * ellipe(k2)) / np.sqrt(k2) / r
    limit = pi * 0.5 * a * a / ((a * a + z * z) ** 1.5)
    return np.where(k2 < 1.0e-5, limit, result) * MU0 / (2 * pi)


def potentials(b, c, modes, sites=None, nt=48, *, ring=True):
    """Horizontal vector potential per ampere, for one coil or its fourfold array.

    The vector potential of a magnetic charge q has a downward Dirac string.
    This gauge is regular throughout the liquid (above every tip).
    """
    assert not ring or all((m - modes[0]) % 4 == 0 for m in modes)
    phi = (np.arange(nt) + 0.5) * 2 * pi / nt
    projection = np.exp(-1j * phi[:, None] * modes) * ((4 if ring else 1) / nt)
    w = np.cos(phi)
    h = np.sin(phi)
    start = 0.001 * c.offset
    loop_r, loop_z = c.wind()
    if sites is not None:
        (px, py, pz), charge = sites[0].T, sites[1] * (MU0 / (4 * pi))
    A = np.zeros((len(b.r), len(modes)), complex)
    M = np.zeros_like(A)
    for j in (0, 2):
        for k in range(b.cut[j], b.cut[j + 1], 64):
            sl = slice(k, min(k + 64, b.cut[j + 1]))
            r, z = b.r[sl, None], b.z[sl, None]
            x, y = r * w, r * h
            sep = np.hypot(x - start, y)
            u = coil_A(sep[:, :, None], z[:, :, None] - loop_z, loop_r).sum(2)
            A[sl] = (u * (-start * h if j == 0 else r - start * w)) @ projection
            if sites is not None:
                dx = x[:, :, None] - px
                dy = y[:, :, None] - py
                dz = z[:, :, None] - pz
                dist = np.sqrt(dx * dx + dy * dy + dz * dz)
                u = 1.0 / (dist * (dist + dz))
                dot1 = (
                    -dy * w[:, None] + dx * h[:, None] if j == 0 else dy * h[:, None] + dx * w[:, None]
                )
                v = u * dot1
                M[sl] = ((v @ charge.real) + 1j * (v @ charge.imag)) @ projection
    return A * b.sq[:, None], M * b.sq[:, None]


def terms(b, c, order=(1, -3, 5, -7, 9), res=(12, 12, 3), nt=48, nq=1, steps=8):
    g, s, e = solve(c, res)
    a, v = potentials(b, c, order, cloud(g, s, nq), nt)
    return [Series(b, m, d, steps) for m, d in zip(order, (a + v).T)]


def linkage(c, a, zt, offset=0.0, nt=48, core=None, ring=True, phase=1):
    """Flux linkage in a coaxial or offset loop pack per ampere through c.

    a,zt are arrays of loop radii and heights. offset is the signed horizontal
    displacement of the pick-up centre from the vessel axis. The self term
    for round wire includes low-frequency internal inductance.
    """
    total = 0j
    radius, z = c.wind()
    phi = (np.arange(nt) + 0.5) * 2 * pi / nt
    cs = np.cos(phi)
    start = c.offset * 0.001
    for j in range(4 if ring else 1):
        distance = np.hypot(start * np.cos(j * pi / 2) - offset, start * np.sin(j * pi / 2))
        # Opposite pickup and rod centres coincide in the self term.
        if phase % 2 and j in (1, 3):
            continue
        if distance < 1.0e-10:
            same = (abs(radius - a[:, None]) < 1.0e-11) & (abs(z - zt[:, None]) < 1.0e-11)
            dz = np.where(same, 1.0, zt[:, None] - z)
            k = coil_A(a[:, None], dz, radius) * (2 * pi * a[:, None] ** 2)
            k = np.where(same, MU0 * radius * (np.log(8 * radius / (0.0005 * c.wire)) - 1.75), k)
            total += 1j ** (phase * j) * k.sum()
        else:
            x = a[:, None]
            delta = np.sqrt(x * x + distance**2 - 2 * x * distance * cs)
            for offset_index in range(0, len(a), 16):
                s = slice(offset_index, offset_index + 16)
                v = coil_A(delta[s, :, None], zt[s, None, None] - z, radius).sum(2)
                total += 1j ** (phase * j) * (2 * pi / nt) * np.sum(v * (x[s] - distance * cs) * x[s])
    if core is not None:
        pos, q = core
        for j in range(4 if ring else 1):
            x, y, h = rotate(pos, j).T
            d = np.hypot(x - offset, y)
            for offset_index in range(0, len(a), 12):
                s = slice(offset_index, offset_index + 12)
                u = a[s, None, None]
                dz = zt[s, None, None] - h
                time = u - d * cs[:, None]
                dist2 = (u - d) ** 2 + 2 * u * d * (1 - cs[:, None])
                sign = (1 - dz / np.sqrt(dist2 + dz * dz)) / dist2
                total += MU0 / (2 * nt) * 1j ** (phase * j) * ((time * sign * u).sum((0, 1)) @ q)
    assert abs(total.imag) < 1.0e-4 * max(1.0e-6, abs(total.real))
    return total.real


def pair_L(c, core=None, nt=48, phase=1):
    """Twice the per-winding inductance for a C4 eigenvector."""
    return 2 * linkage(c, *c.wind(), offset=c.offset * 0.001, nt=nt, core=core, phase=phase)
