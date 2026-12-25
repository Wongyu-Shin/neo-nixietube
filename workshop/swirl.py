"""Four stationary coils, no core in the liquid. Finite conducting body of revolution.

RMS fields have exp(i m phi - i omega t). No imposed electrical contact.
Divergence and boundary flux are enforced in the moving conductor. The free-space
magnetic potential of the induced currents is included via a symmetric ring
integral. A Lanczos reduction reuses a field solve over frequencies and speeds.
All solver variables are SI. Dataclass dimensions are mm and angles are degrees.
"""

from dataclasses import dataclass
from math import pi
import numpy as np
from scipy import sparse
from scipy.special import hyp2f1, gammaln
from scipy.sparse.linalg import splu

MU0 = 4e-7 * pi
CU = 1.7241e-8
SIGMA = 3.46e6
RHO = 6440.0
G = 9.80665


def ring(m, r, a, z):
    """Real Fourier coefficient of 1/|x-x'|, for two circles, averaged over angle."""
    n = abs(m)
    c = r * r + a * a + z * z
    d = 0.5 * (c + np.sqrt(((r - a) ** 2 + z * z) * ((r + a) ** 2 + z * z)))
    q = r * a / d
    return (
        np.exp(gammaln(n + 0.5) - gammaln(n + 1) - 0.5 * np.log(pi))
        * q**n
        / np.sqrt(d)
        * hyp2f1(n + 0.5, 0.5, n + 1, q * q)
    )


def average(m, r, a, z, dr, dz):
    # Only the coincident ring has a logarithmic singularity. Average over
    # a symmetric volume about that point using integration on each triangle.
    z0 = np.where((r == a) & (z == 0.0), 0.1 * dz, z)
    g = ring(m, r, a, z0)
    if np.any(z0 != z):
        a0 = np.broadcast_to(r, g.shape)[np.broadcast_to(z0 != z, g.shape)]
        v, w = np.polynomial.legendre.leggauss(8)
        u = (1 + v) / 2
        total = 0.0
        for t, b in zip(u, w / 2):
            # Normalized average on quadrant (0,0)-(dr/2,dz/2).
            for x, y in [(t, t * u), (t * u, t)]:
                da = x * dr * 0.5
                for sign in (-1, 1):
                    ar = a0[:, None] + sign * da
                    total = (
                        total
                        + t
                        * b
                        * 0.25
                        * ((ar / a0[:, None]) * ring(m, a0[:, None], ar, y * dz * 0.5))
                        @ w
                    )
        g[np.broadcast_to(z0 != z, g.shape)] = total
    return g


@dataclass(frozen=True)
class Liquid:
    radius: float = 9.0
    height: float = 19.0
    inside: float = 0.0
    roundbase: float = 0.0  # radius and height of a hemispherical end
    sigma: float = SIGMA
    rho: float = RHO

    def __post_init__(self):
        assert 0 <= self.inside < self.radius and self.height > self.roundbase >= 0
        assert self.roundbase in (0, self.radius)


@dataclass(frozen=True)
class Saddle:
    # Each winding is a curved rectangle: two straight axial sides and
    # two arcs. Four such windings, phased at 90 degree intervals.
    radius: float = 13.0
    depth: float = 10.0
    height: float = 19.0  # middle line separation between the two end packs
    width: float = 5.0
    top: float = 11.0  # upper edge, measured from the inside bottom of the vessel
    half: float = 32.0
    turns: int = 120
    strand: float = 0.5

    @property
    def s(self):
        return np.deg2rad(self.half)

    @property
    def mid(self):
        return self.radius + self.depth * 0.5

    @property
    def length(self):
        return (2 * self.height + 4 * self.mid * self.s) * 0.001 * self.turns

    @property
    def R(self):
        return self.length * CU / (pi * (self.strand * 0.0005) ** 2)

    @property
    def margin(self):
        return self.radius * (pi * 0.5 - 2 * self.s) - self.width

    @property
    def fill(self):
        return self.turns * pi * (self.strand * 0.5) ** 2 / (self.depth * self.width)

    def centers(self, count=3):
        u, w = np.polynomial.legendre.leggauss(count)
        for x, wx in zip(u, w):
            a = self.mid + x * self.depth * 0.5
            for y, wy in zip(u, w):
                # Inner turns have shorter sides and shorter arcs.
                top = self.top + self.width * (y - 1) * 0.5
                yield (
                    a * 0.001,
                    (top - self.height - y * self.width) * 0.001,
                    top * 0.001,
                    self.s + y * self.width * 0.5 / a,
                    wx * wy * 0.25,
                )


class Domain:
    def __init__(self, c=Liquid(), nr=12, nz=None, shape=None):
        self.c = c
        R = c.radius * 1e-3
        H = c.height * 1e-3
        nz = nz or int(round(nr * H / R))
        dr = self.dr = R / nr
        dz = self.dz = H / nz
        r = (np.arange(nr) + 0.5) * dr
        z = (np.arange(nz) + 0.5) * dz
        rr, zz = np.meshgrid(r, z)
        region = rr >= c.inside * 1e-3
        if c.roundbase:
            region &= (zz >= R) | ((zz - R) ** 2 + rr**2 <= R**2)
        if shape is not None:
            region &= shape(rr, zz)
        self.fullr = r
        self.iz, self.ir = np.where(region)
        self.rc = rc = rr[region]
        self.zc = zc = zz[region]
        self.vol = 2 * pi * rc * dr * dz
        self.mass = self.vol.sum() * c.rho
        self.inertia = self.vol @ (rc * rc) * c.rho
        i = np.full(region.shape, -1, int)
        i[region] = np.arange(len(rc))
        # Cell centre phi currents and normal r,z face currents.
        n = len(rc)
        div = []
        interp = []
        rface = []
        zface = []
        for left, right in ((i[:, :-1], i[:, 1:]), (i[:-1], i[1:])):
            mask = (left >= 0) & (right >= 0)
            a, b = left[mask], right[mask]
            rface.append((rc[a] + rc[b]) * 0.5)
            zface.append((zc[a] + zc[b]) * 0.5)
            idx = (np.r_[a, b], np.tile(np.arange(len(a)), 2))
            div.append(
                sparse.coo_matrix(
                    (np.r_[np.ones(len(a)), -np.ones(len(a))], idx), shape=(n, len(a))
                ).tocsr()
            )
            interp.append(sparse.coo_matrix((np.full(len(a) * 2, 0.5), idx), shape=(n, len(a))).tocsr())
        self.r = np.concatenate([*rface, rc])
        self.z = np.concatenate([*zface, zc])
        self.volf = 2 * pi * self.r * dr * dz
        self.sq = np.sqrt(self.volf)
        d0 = div[0].multiply((rface[0] / dr)[None, :])
        d1 = div[1].multiply((rface[1] / dz)[None, :])
        self.d = sparse.hstack([d0, d1]).tocsc()
        self.n = n
        self.T = sparse.block_diag([*interp, sparse.eye(n)], format="csr") @ sparse.diags(1.0 / self.sq)
        self.cut = np.cumsum([0, *[len(a) for a in rface], n])

    def projection(self, m):
        # Work in J times square root of face volume so P is Hermitian.
        D = (sparse.hstack([self.d, 1j * m * sparse.eye(self.n)]) @ sparse.diags(1 / self.sq)).tocsc()
        if m == 0:
            # The sum of all meridional balances vanishes identically.
            # Drop one dependent equation for a connected conductor.
            D = D[1:]
        Dt = D.getH().tocsc()
        factor = splu((D @ Dt).tocsc())

        def project(x):
            return x - Dt @ factor.solve(D @ x)

        return project

    def inductance(self, m):
        r = self.fullr
        phi = (self.iz.max() + 1, len(r), len(r))
        ij = (np.abs(self.iz[:, None] - self.iz[None, :]), self.ir[:, None], self.ir[None, :])

        def g(j):
            k = average(
                j,
                r[None, :, None],
                r[None, None, :],
                np.arange(phi[0])[:, None, None] * self.dz,
                self.dr,
                self.dz,
            )
            return k[ij] * (MU0 / (4 * pi)) * self.vol[None, :] * self.vol[:, None]

        g0 = g(m)
        lo = g(m - 1)
        hi = g(m + 1)
        even = (lo + hi) * 0.5
        odd = (lo - hi) * 0.5
        reverse = self.T.T.tocsr()

        def dot(k, x):
            return k @ x.real + 1j * (k @ x.imag)

        def product(x):
            jr, jz, jp = (self.T @ x).reshape(3, -1)
            return reverse @ np.concatenate(
                [dot(even, jr) - 1j * dot(odd, jp), dot(g0, jz), dot(even, jp) + 1j * dot(odd, jr)]
            )

        return product

    def uniform(self, B=1.0):
        # A_z = B (y - i x) for a transverse field B_x=B, B_y=iB.
        a = np.zeros_like(self.r, dtype=complex)
        j = slice(*self.cut[1:3])
        a[j] = -1j * B * self.r[j]
        return a * self.sq

    def drive(self, c, m, q=3, quad=14):
        assert (m - 1) % 4 == 0 and c.margin > 0
        # A from top and bottom arcs + two straight legs, for one ampere RMS
        # in each of four coils. Compute at repeated faces only once.
        src = np.zeros_like(self.r, dtype=complex)
        node, wt = np.polynomial.legendre.leggauss(quad)
        for j in range(3):
            sl = slice(*self.cut[j : j + 2])
            r = self.r[sl]
            z = self.z[sl]
            for a, low, high, alpha, f in c.centers(q):
                gain = 2 * np.sin(m * alpha) * f
                if j == 1:
                    zq = (low + high) * 0.5 + (high - low) * 0.5 * node
                    v = ring(m, r[:, None], a, z[:, None] - zq) @ wt
                    src[sl] += 1j * gain * v * ((high - low) * 0.5)
                else:

                    def arc(k):
                        return ring(k, r, a, z - high) - ring(k, r, a, z - low)

                    lo, hi = arc(m - 1), arc(m + 1)
                    v = (lo - hi) / 2j if j == 0 else (lo + hi) * 0.5
                    src[sl] += (gain * a / m) * v
        return src * (4 * c.turns * MU0 / (4 * pi)) * self.sq


class Series:
    def __init__(self, b, m, a, steps=8, *, keep_vectors=False):
        self.m = m
        proj = b.projection(m)
        src = proj(a)
        self.weight = float(np.vdot(src, src).real)
        self.gain = self.weight * b.c.sigma
        self.diverr = np.linalg.norm(proj(src) - src) / np.linalg.norm(src)
        self.flux = np.array([1.0])
        self.time = np.array([0.0])
        if not steps:
            if keep_vectors:
                self.vectors = src[:, None] * b.c.sigma
            return
        op = b.inductance(m)
        # Krylov space of the screened vector potential; shared by all slip rates.
        q = src / np.sqrt(self.weight)
        basis = []
        matrix = np.zeros((steps, steps), complex)
        for i in range(steps):
            basis.append(q)
            y = proj(op(q)) * b.c.sigma
            for j, p in enumerate(basis):
                v = np.vdot(p, y)
                matrix[j, i] = v
                matrix[i, j] = v.conjugate()
                y -= v * p
            residual = np.linalg.norm(y)
            if residual < 1.0e-14:
                matrix = matrix[: i + 1, : i + 1]
                break
            q = y / residual
        self.time, vec = np.linalg.eigh(matrix)
        self.flux = np.abs(vec[0]) ** 2
        self.residual = residual
        if keep_vectors:
            # Rows retain sqrt(volume) weighting, so ||J||²/sigma is the loss.
            self.vectors = (
                np.column_stack(basis) @ vec * (vec[0].conj() * np.sqrt(self.weight) * b.c.sigma)
            )

    def current_density(self, f, current=1.0, speed=0.0):
        slip = 2 * pi * f - self.m * speed
        return self.vectors @ (1j * current * slip / (1 - 1j * self.time * slip))

    def power(self, f, current=1.0, speed=0.0):
        w = 2 * pi * np.asarray(f)
        slip = w - self.m * np.asarray(speed)
        loss = (
            self.gain * current**2 * sum(p / (1 + (slip * t) ** 2) for p, t in zip(self.flux, self.time))
        )
        return loss * slip * self.m, loss * slip**2


def model(b, c, modes=(1, -3, 5), steps=7, q=3):
    return [Series(b, m, b.drive(c, m, q=q), steps) for m in modes]


def loads(series, f, current=1.0, speed=0.0):
    moment, heat = np.sum([r.power(f, current, speed) for r in series], axis=0)
    return moment, heat


@dataclass(frozen=True)
class Flat:
    """Four matching rectangular spools, centre lines in tangential planes."""

    radius: float = 12.5  # distance from axis to nearest winding
    depth: float = 11.0
    height: float = 17.0
    span: float = 16.0
    width: float = 7.0
    top: float = 17.0
    turns: int = 220
    strand: float = 0.5
    corner: float = 1.5  # radius inside the first turn

    @property
    def length(self):
        return (
            (2 * (self.height + self.span) + (2 * pi - 8) * (self.corner + 0.5 * self.width))
            * 0.001
            * self.turns
        )

    @property
    def R(self):
        return self.length * CU / (pi * (self.strand * 0.0005) ** 2)

    @property
    def margin(self):
        return np.sqrt(2) * (self.radius - (self.span + self.width) / 2)

    @property
    def fill(self):
        return self.turns * pi * (self.strand * 0.5) ** 2 / (self.depth * self.width)

    def quadrature(self, depth=3, width=None, n=6):
        if not width:
            width = depth
        a, b = np.polynomial.legendre.leggauss(depth)
        p, q = np.polynomial.legendre.leggauss(width)
        t, w = np.polynomial.legendre.leggauss(n)
        y0 = (self.span - self.width) * 0.5 - self.corner
        z0 = (self.height - self.width) * 0.5 - self.corner
        assert min(y0, z0) >= -1.0e-8 and self.margin > 0.0
        allpts = []

        def add(x, y, z, dy, dz, weight):
            o = np.ones_like(w)
            allpts.append(
                np.column_stack(
                    (
                        x * o,
                        y * o,
                        (z + self.top - (self.height + self.width) * 0.5) * o,
                        dy * w * weight,
                        dz * w * weight,
                    )
                )
            )

        for u, k in zip(a, b):
            x = self.radius + self.depth * 0.5 * (1 + u)
            for v, weight in zip(p, q):
                r = self.corner + 0.5 * self.width * (1 + v)
                gain = 0.25 * k * weight
                for sign in (-1.0, 1.0):
                    if y0 > 1.0e-7:
                        add(x, sign * y0 * t, sign * (z0 + r), sign * y0, 0.0, gain)
                    if z0 > 1.0e-7:
                        add(x, -sign * (y0 + r), sign * z0 * t, 0.0, sign * z0, gain)
                    for cross in (-1.0, 1.0):
                        s = (1 + t) * pi * 0.25
                        # negative-y side runs upward; top runs toward positive y
                        add(
                            x,
                            sign * (y0 + r * np.sin(s)),
                            cross * (z0 + r * np.cos(s)),
                            cross * r * pi * 0.25 * np.cos(s),
                            -sign * r * pi * 0.25 * np.sin(s),
                            gain,
                        )
        return np.vstack(allpts) * 0.001


def driven(b, c, m, q=2, n=6):
    """Single m component, straight + curved wire quadrature; 4-phase symmetry."""
    assert (m - 1) % 4 == 0
    x, y, z, dy, dz = c.quadrature(q, n=n).T
    a = np.hypot(x, y)
    theta = np.arctan2(y, x)
    src = np.empty_like(b.r, dtype=complex)
    for j in range(3):
        sl = slice(*b.cut[j : j + 2])
        use = (dz if j == 1 else dy) != 0.0
        r = b.r[sl, None]
        h = b.z[sl, None]

        def coeff(k):
            dl = (dz if j == 1 else dy)[use] * np.exp(-1j * k * theta[use])
            val = ring(k, r, a[use], h - z[use])
            return val @ dl.real + 1j * (val @ dl.imag)

        if j == 1:
            src[sl] = coeff(m)
        else:
            low, high = coeff(m - 1), coeff(m + 1)
            src[sl] = (low - high) / 2j if j == 0 else 0.5 * (low + high)
    return src * (4 * c.turns * MU0 / (4 * pi)) * b.sq
