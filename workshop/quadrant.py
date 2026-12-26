"""Electrostatic witness for a travelling meniscus. All lengths in mm.

The dry part of the cylindrical wall is charged as the line recedes. The
conductor floats with the opposite charge. When present, four removable
pickups are at virtual ground. Their image charges are read separately.
"""

from math import pi
import numpy as np
from scipy.sparse import csr_matrix, coo_matrix
from scipy.sparse.linalg import LinearOperator, cg, splu
from . import PLANS
from .rock import RADIUS
from .orbitstudy import TARGET, FRAMES

EPS = 8.8541878128e-12
BASE = 4.2
PER = FRAMES // 2
DT = 1.0 / (TARGET.speed * PER)
WALL = 2.0
R = RADIUS
OUT = R + WALL
TOP = 71.0
# Height is measured from the inner floor. 75 mm tall ideal closed
# envelope, 2 mm base + 71 mm gas/metal cavity + 2 mm cap.


class Surface:
    def __init__(self, n, profile=None, *, dt=DT):
        self.dt = dt
        self.n = n
        self.step = 2 * pi / n
        self.phi = np.arange(n) * self.step
        if profile is None:
            data = np.fromfile(PLANS / "orbit-surface.f32", dtype="<f4").reshape(FRAMES, 63, 121)
            t = np.outer(self.phi, np.arange(32))
            basis = np.column_stack((np.cos(t), np.sin(t[:, 1:])))
            self.h = basis @ data.astype(np.float64)
            self.r = np.linspace(0, R, 121)
        else:
            self.r, self.h = profile
            assert self.h.shape[1:] == (n, len(self.r)) and len(self.h) % 2 == 0
        self.period = self.h.shape[0] // 2
        self.wall = self.h[:, :, -1]
        # Contact positions are interpolated from the computed Fourier
        # modes. No sector is assigned a sinusoidal motion.
        assert self.h.min() > 0 and self.h.max() < 9

    def strips(self, j):
        """Most recent withdrawal for each dry layer, scanning backward.
        A rising contact short-circuits all charge it touches. Stop after
        one revolution. Use measured time ordering at the render cadence."""
        if not 0 <= j < self.period:
            raise ValueError(j)
        j += self.period
        current = self.wall[j].copy()
        for i in range(self.period):
            high = self.wall[j - i - 1]
            low = self.wall[j - i]
            mask = high > current
            if np.any(mask):
                length = np.maximum(high - low, 1.0e-15)
                start = i + np.maximum(0.0, current - low) / length
                yield (
                    current,
                    np.maximum(current, high),
                    np.where(mask, start, 0) * self.dt,
                    (i + 1) * self.dt,
                )
                current = np.maximum(high, current)

    def coverage(self, j, tau=np.inf):
        """Effective heights in mm, prior to projection into the pickups."""
        layer = 0.0
        for a, b, t0, t1 in self.strips(j):
            if np.isinf(tau):
                layer += b - a
            else:
                x = (t0 - t1) / tau
                layer += (b - a) * np.exp(-t0 / tau) * np.expm1(x) / np.minimum(x, -1.0e-15)
        return layer


def axis(segments, scale):
    out = []
    for (a, num), (b, _) in zip(segments, segments[1:]):
        count = max(1, round(num * scale))
        # Extra resolution near contact and material boundaries is specified
        # explicitly. Each slope change lies on a grid plane.
        out.extend(np.linspace(a, b, count, endpoint=False))
    return np.r_[out, segments[-1][0]]


def far(start, end, scale):
    # Geometric grading outside the object. Match both endpoints.
    h = abs(end - start)
    n = max(3, round(np.log1p(h / 0.8) * 2.5 * scale))
    return start + np.sign(end - start) * 0.8 * np.expm1(np.linspace(0, np.log1p(h / 0.8), n + 1)[1:])


def axes(scale=1.0, reach=75.0):
    r = axis([(0.0, 6), (9.0, 5), (12.0, 4), (12.8, 3), (R, 3), (13.2, 4), (14.5, 2), (OUT, 0)], scale)
    z = axis(
        [
            (-2.0, 3),
            (0.0, 3),
            (2.0, 3),
            (3.5, 3),
            (BASE, 4),
            (4.4, 4),
            (5.0, 4),
            (5.8, 3),
            (7.0, 4),
            (14.2, 0),
        ],
        scale,
    )
    r = np.r_[r, far(OUT, reach, scale)]
    z = np.r_[
        far(-2.0, -reach, scale)[::-1],
        z,
        far(14.2, TOP, scale),
        TOP + WALL,
        far(TOP + WALL, TOP + reach, scale),
    ]
    return r, z


def sheet_matrix(v, A, B, size):
    return coo_matrix((v.ravel(), (A.ravel(), B.ravel())), shape=(size, size)).tocsr()


def local(z, dx, w, angular=False):
    """Bilinear energy on a warped quadrilateral with 2 x 2 Gauss nodes.

    Last axis of z indexes (left-low, right-low, right-high, left-high).
    For the angular part only the derivative at fixed physical height enters.
    w supplies permittivity, radial factor, and any lumped dual width.
    """
    K = np.zeros(z.shape + (4,))
    for a in (0.5 - 0.5 / np.sqrt(3), 0.5 + 0.5 / np.sqrt(3)):
        dz = np.array([a - 1, -a, a, 1 - a])
        h = z @ dz
        if h.min() <= 0:
            raise ArithmeticError("folded mesh")
        weight = w(a) * h * dx * 0.25
        for b in (0.5 - 0.5 / np.sqrt(3), 0.5 + 0.5 / np.sqrt(3)):
            du = np.array([b - 1, 1 - b, b, -b])
            u = (du - (z @ du / h)[..., None] * dz) / np.asarray(dx)[..., None]
            K += weight[..., None, None] * u[..., None, :] * u[..., None]
        if not angular:
            K += 2 * (weight / h**2)[..., None, None] * np.outer(dz, dz)
    return K


class Barrel:
    """Stack of meridional grids with a common set of angular nodes.

    Cylindrical energy is the sum of two squares in (r,z), integrated in each
    meridian, and one square in (θ,z) at each radius. Both charts use the
    physical z coordinate, so their cross terms preserve tilted surfaces.
    """

    def __init__(self, surface, j, scale=1.0, reach=75.0, eps=4.6, levels=(), mechanics=False):
        self.s = surface
        self.j = j
        self.length = surface.n
        self.eps = eps
        R, OUT, WALL, TOP, BASE, r, z = self.geometry(scale, reach)
        self.radius, self.outer, self.thickness, self.top, self.base = R, OUT, WALL, TOP, BASE
        z = np.union1d(z, levels)
        self.r, self.z = r, z
        dr = np.diff(r)
        zz = z[:-1]
        rr = r[:-1, None]
        inside = (rr < R) & (zz >= 0) & (zz < BASE)
        glass, self.glass_volume = self.dielectric(rr, zz)
        eps_r = np.where(glass, eps, 1.0) * ~inside
        nodes = np.arange(len(r) * len(z)).reshape(len(r), len(z))
        cells = np.stack((nodes[:-1, :-1], nodes[1:, :-1], nodes[1:, 1:], nodes[:-1, 1:]), axis=-1)
        # Eliminate internal points of the perfect conductor.
        valid = np.unique(cells[~inside])
        self.size = N = len(valid)
        index = -np.ones(nodes.size, dtype=int)
        index[valid] = np.arange(N)
        self.index = ix = index[nodes]
        radial_index, vertical_index = np.unravel_index(valid, nodes.shape)
        self.X = x = r[radial_index]
        self.Z = z[vertical_index]
        self.axis = radial_index == 0
        self.far = (radial_index == len(r) - 1) | (vertical_index == 0) | (vertical_index == len(z) - 1)
        self.metal = (x <= R) & (self.Z >= 0) & (self.Z <= BASE)
        self.band = ix[r == R][:, (z >= BASE) & (z <= 7.0)].ravel()
        assert len(self.band) > 3
        # The upright wall is r=R and the outer glass face r=OUT.
        # A straight taper extends the contact displacement through the
        # glass. Outside its outer face the geometry stays fixed.
        h = surface.h[j + surface.period]
        dz = np.stack([np.interp(r, surface.r, row) for row in h]) - BASE
        dz *= np.clip((OUT - r) / WALL, 0.0, 1.0)
        warp = np.clip(np.minimum(self.Z / BASE, (BASE + 10.0 - self.Z) / 10.0), 0.0, 1.0)
        self.y = self.Z[None, :] + dz[:, radial_index] * warp
        base = np.arange(self.length)[:, None, None] * N
        mer = index[cells[~inside]]
        i, k = np.where(~inside)
        step = surface.step
        W = step * eps_r[i, k]
        K = local(self.y[:, mer], dr[i], lambda a: W * (r[i] + a * dr[i]))
        samples = mer + base
        A = self.collect(samples, K)
        if mechanics:
            self.meridian = (mer, dr[i], W, r[i])
            self.shape = (radial_index, warp)
        # Radial trapezoid on each dielectric interval. The derivative
        # in angle vanishes exactly on the tied axis, including its 1/r term.
        weights = np.zeros((len(r), len(z) - 1))
        weights[:-1] += eps_r * dr[:, None] * 0.5
        weights[1:] += eps_r * dr[:, None] * 0.5
        weights[0] = 0.0
        u, v = np.where(weights > 0)
        left, right = ix[u, v], ix[u, v + 1]
        ids = np.array([left, left + N, right + N, right]).T
        samples = (ids + base) % (self.length * N)
        assert left.min() >= 0 and right.min() >= 0
        w = weights[u, v] / r[u]
        if mechanics:
            self.around = (ids, step, w)
        K = local(self.y.ravel()[samples], step, lambda a: w, True)
        self.A = A + self.collect(samples, K)
        self.A.eliminate_zeros()

    def dielectric(self, rr, zz):
        R, OUT, WALL, TOP = self.radius, self.outer, self.thickness, self.top
        glass = (rr < OUT) & (zz >= -WALL) & (zz < TOP + WALL) & ~((rr < R) & (zz >= 0) & (zz < TOP))
        return glass, pi * (OUT**2 * (TOP + 2 * WALL) - R**2 * TOP)

    def geometry(self, scale, reach):
        return R, OUT, WALL, TOP, BASE, *axes(scale, reach)

    def collect(self, indices, K):
        left, right = np.broadcast_arrays(indices[..., None], indices[..., None, :])
        return sheet_matrix(K, left, right, self.length * self.size)

    def plates(self, angle=60.0):
        # Segmented pickup on the *outside*, removable, never a pressure seal.
        # For 60° full arcs the endpoints are included on all refinement grids.
        pads = np.zeros(self.y.shape, dtype=np.int8)
        if angle > 0:
            ring = (self.X == self.outer) & (self.Z >= 2.0) & (self.Z <= 7.0)
            for i in range(4):
                active = np.cos(self.s.phi - i * pi / 2) >= np.cos(np.deg2rad(angle * 0.5)) - 1.0e-12
                pads[active[:, None] & ring] = i + 1
        return pads

    def deposit(self, tau=np.inf, voltage=None):
        """pC on glass for one µC/m². Constant or decaying linearly timed
        charge. Six-point Gauss integration of each wetted strip, split at
        every vertical grid node. No charge survives re-wetting."""
        line = self.y[:, self.band]
        keep = np.zeros_like(line)
        gradient = 1.0 if voltage is None else np.diff(voltage[:, self.band], axis=1) / np.diff(line)
        points, weights = np.polynomial.legendre.leggauss(6)
        for a, b, start, end in self.s.strips(self.j):
            left, right = line[:, :-1], line[:, 1:]
            lo = np.maximum(left, a[:, None])
            hi = np.minimum(right, b[:, None])
            length = np.maximum(0.0, hi - lo)
            center = 0.5 * (hi + lo)
            for t, w in zip(points, weights * 0.5):
                z = center + 0.5 * length * t
                fraction = (z - left) / (right - left)
                deposit = length * w
                if np.isfinite(tau):
                    f = (z - a[:, None]) / np.maximum(1.0e-15, (b - a)[:, None])
                    age = start[:, None] + (end - start[:, None]) * np.clip(f, 0, 1)
                    deposit *= np.exp(-age / tau)
                keep[:, :-1] += (1 - fraction) * deposit * gradient
                keep[:, 1:] += fraction * deposit * gradient
        raw = np.zeros_like(self.y)
        raw[:, self.band] = keep * self.radius * self.s.step
        if voltage is not None:
            return raw
        exact = self.s.coverage(self.j, tau) * self.radius * self.s.step
        np.testing.assert_allclose(raw.sum(1), exact, rtol=2.0e-5, atol=1.0e-11)
        return raw


def tie(free, metal, axis=None):
    """Prolongation of free potentials, one potential per isolated metal.
    Repeated meridian nodes on the symmetry axis share one potential."""
    mask = free & ~metal
    if axis is not None:
        mask[:, axis] = False
    count = mask.sum()
    mapping = np.full(free.shape, -1)
    mapping[mask] = np.arange(count)
    if axis is not None:
        ix = axis & free[0] & ~metal[0]
        mapping[:, ix] = np.arange(count, count + ix.sum())
        count += ix.sum()
    if metal.any():
        mapping[metal] = count
        count += 1
    ids = np.flatnonzero(mapping.ravel() >= 0)
    op = csr_matrix((np.ones(len(ids)), (ids, mapping.ravel()[ids])), shape=(mapping.size, count))
    return op


class Rings:
    """Preconditioner only. Average equivalent meridians, then solve the
    block-circulant matrix by a separate sparse LU per Fourier harmonic.
    Every Krylov residual still uses the complete warped 3-D matrix."""

    def __init__(self, g):
        N, nt = g.size, g.length
        self.shape = (nt, N)
        self.ops = []
        a = g.A.tocoo()
        i, j = a.row % N, a.col % N
        d = a.col // N - a.row // N
        select = d == 0
        block = sheet_matrix(a.data[select] / nt, i[select], j[select], N)
        cross = sheet_matrix(a.data[~select] / nt, i[~select], j[~select], N)
        c = tie(~g.far, g.metal)
        b = tie(~(g.far | g.axis | g.metal), np.zeros(N, dtype=bool))
        for k in range(nt // 2 + 1):
            U = c if k == 0 else b
            F = block + np.cos(2 * pi * k / nt) * cross
            solve = splu((U.T @ F @ U).tocsc())
            self.ops.append((U, solve))

    def apply(self, vector):
        p = np.fft.rfft(vector.reshape(self.shape).T, axis=1).T.copy()
        for k, (U, solver) in enumerate(self.ops):
            block = p[k].view(float).reshape(-1, 2)
            block[:] = U @ solver.solve(U.T @ block)
        return np.fft.irfft(p.T, n=self.shape[0], axis=1).T.ravel()


class Pickup:
    def __init__(self, g, pad=60.0, rings=None):
        self.g = g
        self.plates = plates = g.plates(pad)
        fixed = g.far[None, :] | (plates != 0)
        self.P = P = tie(~fixed, np.broadcast_to(g.metal, g.y.shape), g.axis)
        self.B = (P.T @ g.A @ P).tocsr()
        self.w = 1.0 / (P.T @ np.ones(P.shape[0]))
        self.pre = rings or Rings(g)
        self.M = LinearOperator(self.B.shape, matvec=self.action, dtype=float)

    def action(self, v):
        return (self.P.T @ self.pre.apply(self.P @ (v * self.w))) * self.w

    def weight(self, x):
        """Image charge per unit separated charge at every point."""
        t, err = cg(self.B, -(self.P.T @ (self.g.A @ x)), M=self.M, rtol=1.0e-11, maxiter=160)
        if err:
            raise ArithmeticError("weighting field")
        return t[-1] - (x + self.P @ t).reshape(self.g.y.shape)

    def measure(self, tau=np.inf, rtol=2.0e-9):
        return self.solve(self.g.deposit(tau), rtol)

    def solve(self, glass, rtol=2.0e-9):
        g = self.g
        # Numerical matrix uses relative permittivity and mm. EPS*1e9
        # converts the Dirichlet form into pF, giving volts from pC.
        b = self.P.T @ glass.ravel()
        b[-1] -= glass.sum()
        n = 0

        def count(_):
            nonlocal n
            n += 1

        u, info = cg(
            self.B, b / (EPS * 1.0e9), rtol=rtol, atol=0.0, M=self.M, maxiter=160, callback=count
        )
        if info:
            raise ArithmeticError(("electric residual", info))
        v = (self.P @ u).reshape(g.y.shape)
        react = (g.A @ v.ravel()).reshape(v.shape) * EPS * 1.0e9 - glass
        q = glass.sum()
        metal = react[:, g.metal].sum()
        ground = react[:, g.far].sum()
        channel = np.array([react[self.plates == k + 1].sum() for k in range(4)])
        error = max(abs(metal + q), abs(ground + channel.sum())) / q
        rel = v - u[-1]
        energy = 0.5 * np.sum(glass * rel)
        audit = abs(0.5 * u @ (self.B @ u) * EPS * 1.0e9 / energy - 1.0)
        assert energy > 0 and max(error, audit) < 2.0e-6
        return dict(
            volts=rel[:, g.band].max(),
            pC=q,
            image=channel,
            far=ground,
            metal=u[-1],
            energy=energy,
            err=error,
            work=audit,
            steps=n,
            nodes=v.size,
        ), rel


def check_linear(g):
    # Exactly integrate |grad z|² over the dielectric volumes. All dimensions
    # in mm. X and Y use an angular finite difference and converge to 1.
    V = pi * g.r[-1] ** 2 * (g.z[-1] - g.z[0])
    R, BASE = g.radius, g.base
    glass = g.glass_volume
    # Trapezoidal integral of 2πrh(r) on each meridian, with the same
    # piecewise linear radial profile as in the bilinear energy.
    r = g.r[g.r <= R]
    h = g.y[:, g.index[: len(r), g.z == BASE].ravel()].mean(0)
    volume = 2 * pi / 6 * np.diff(r) @ ((2 * r[:-1] + r[1:]) * h[:-1] + (r[:-1] + 2 * r[1:]) * h[1:])
    exact = V + (g.eps - 1) * glass - volume

    def check(v):
        v = v.ravel()
        return (v @ (g.A @ v)) / exact - 1.0

    return np.array(
        [check(g.y), check(np.cos(g.s.phi)[:, None] * g.X), check(np.sin(g.s.phi)[:, None] * g.X)]
    )


def weight_check(b, index=1):
    """Unit potential on one test plate, neutral liquid. Reciprocity gives
    the same image charge as reaction integration in the direct solve."""
    g = b.g
    x = (b.plates == index).astype(float).ravel()
    charge = (g.deposit() * b.weight(x)).sum()
    measured = b.measure()[0]["image"][index - 1]
    return abs(measured / charge - 1)
