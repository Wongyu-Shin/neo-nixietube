"""Quasistatic diffusion in circular wires and an isolated, coaxial metal disc.

A cell carries azimuthal current. Its voltage is R i + d(L i)/dt.
Current is common to the turns, but may redistribute *within* each turn.
Passive cells in a disc are closed on themselves. SI inside the solver.
"""

from dataclasses import dataclass
from math import pi
import numpy as np

from .poles import Winding, coil_A
from .swirl import SIGMA, RHO, CU, MU0
from .ringbench import Circuit


@dataclass(frozen=True)
class Disc:
    radius: float = 12.0
    depth: float = 5.42e3 / (8.9 * pi * 12**2)
    conductivity: float = 3.10e6
    clearance: float = 0.0


WON = Disc()
FIVE = Disc(13.25, 7.7e3 / (8.9 * pi * 13.25**2))
METAL = Disc(11.5, 16.0e6 / (RHO * pi * 11.5**2), SIGMA)


def wire(scale=2):
    """Unit disk, angular sectors with nearly equal radial and arc step."""
    if scale == 0:
        return np.array([[0.0, 0.0, pi]])
    out = [(0.0, 0.0, pi / (2 * scale + 1) ** 2)]
    for i in range(1, scale + 1):
        n = round(2 * pi * i)
        d, u = (2 * i - 1) / (2 * scale + 1), (2 * i + 1) / (2 * scale + 1)
        r = (u * d + u * u + d * d) / (u + d) * (2 / 3) * np.sinc(1.0 / n)
        theta = (np.arange(n) + 0.5) * 2 * pi / n
        out.extend(zip(r * np.cos(theta), r * np.sin(theta), np.full(n, pi * (u * u - d * d) / n)))
    a = np.asarray(out)
    assert abs(a[:, 2].sum() - pi) < 1.0e-14
    return a


@dataclass
class Cells:
    r: np.ndarray
    z: np.ndarray
    area: np.ndarray
    resistivity: float

    @property
    def R(self):
        return 2 * pi * self.r * self.resistivity / self.area

    def moved(self, dz):
        return Cells(self.r, self.z + dz, self.area, self.resistivity)

    def __len__(self):
        return len(self.r)


def winding(c, scale=2):
    x, y, A = wire(scale).T
    r, z = c.wind()
    a = 0.0005 * c.wire
    # z=0 at the upper envelope of the rectangular winding pack.
    return Cells(
        (r[:, None] + a * x).ravel(),
        (z[:, None] + 0.001 * (c.gap + c.setback) + a * y).ravel(),
        np.tile(A, c.turns) * a * a,
        CU,
    )


def disc(disc=WON, rows=72, count=1):
    cols = max(1, round(rows * disc.depth / disc.radius))
    dr = 1.0e-3 * disc.radius / rows
    dz = 1.0e-3 * disc.depth / cols
    j, k, i = np.indices((count, cols, rows))
    z = dz * (k + 0.5) + j * (cols * dz + 1.0e-3 * disc.clearance)
    return Cells(
        ((i + 0.5) * dr).ravel(),
        z.ravel(),
        np.full(rows * cols * count, dr * dz),
        1.0 / disc.conductivity,
    )


def links(a, b=None):
    # Midpoint mutual inductance and logarithmic self term with an
    # area-equivalent round cross section and uniform local density.
    same = b is None
    if same:
        b = a
    L = np.empty((len(a), len(b)))
    for k in range(0, len(a), 112):
        i = slice(k, k + 112)
        dz = a.z[i, None] - b.z
        r = a.r[i, None]
        if same:
            j = np.arange(len(r))
            dz[j, k + j] = 0.01
        L[i] = 2 * pi * r**2 * coil_A(r, dz, b.r)
        if same:
            L[k + j, k + j] = MU0 * r[:, 0] * (np.log(8 * r[:, 0] / np.sqrt(a.area[i] / pi)) - 1.75)
    return L


@dataclass
class Primary:
    cells: Cells
    scale: np.ndarray
    normal: np.ndarray
    port: np.ndarray
    G: np.ndarray
    resistance: float
    inductance: float

    def project(self, a):
        q = a[: len(self.cells)].reshape(self.normal.shape)
        q -= self.normal * np.sum(self.normal * q, axis=1)[:, None]
        return a


def primary(scale=2, c=Winding(mu=1.0)):
    a = winding(c, scale)
    scale = 1.0 / np.sqrt(a.R)
    spec = scale.reshape(c.turns, -1)
    rr = 1.0 / np.sum(spec**2, axis=1)
    norm = spec * np.sqrt(rr[:, None])
    port = (rr[:, None] * spec).ravel()
    G = links(a)
    G *= scale[:, None]
    G *= scale
    return Primary(a, scale, norm, port, G, rr.sum(), port @ G @ port)


@dataclass
class Passive:
    cells: Cells
    scale: np.ndarray
    G: np.ndarray


def displaced(a, b, distance, nt):
    if distance == 0:
        return links(a, b)
    # Azimuthal mean, preserving all turn-to-turn coupling. A subfilament
    # has the same current around the circle also at nonzero separation.
    x = (np.arange(nt) + 0.5) * pi / nt
    M = np.zeros((len(a), len(b)))
    for k in range(0, len(a), 48):
        i = slice(k, k + 48)
        xz = a.z[i, None] - b.z
        r = b.r
        for dx in np.cos(x) * distance:
            y = np.sqrt((r - distance) ** 2 + 2 * r * (distance - dx))
            M[i] += coil_A(y, xz, a.r[i, None]) * ((r - dx) * r)
    return M * (2 * pi / nt)


def joined(scale=2, gap=9.6, distance=0.0, nt=16):
    a = primary(scale)
    b = primary(scale, Winding(mu=1.0, rows=4))
    c = b.cells
    pos = Cells(c.r, -c.z + 0.001 * gap, c.area, c.resistivity)
    M = displaced(a.cells, pos, distance * 0.001, nt)
    M *= a.scale[:, None]
    M *= b.scale
    c = Cells(np.r_[a.cells.r, pos.r], np.r_[a.cells.z, pos.z], np.r_[a.cells.area, pos.area], CU)
    shared = np.block([[a.G, M], [M.T, b.G]])
    for sign in [1.0, -1.0]:
        port = np.r_[a.port, sign * b.port]
        yield Primary(
            c,
            np.r_[a.scale, b.scale],
            np.vstack((a.normal, b.normal)),
            port,
            shared,
            a.resistance + b.resistance,
            port @ shared @ port,
        )


def rest(rows=72, d=METAL, angle=None):
    from .meniscus import Glass, Pool

    pool = Pool(Glass(radius=d.radius), rows)
    e = pool.solve(0.0, s=(pool.A + pool.R) / 2 if angle is None else np.cos(np.radians(angle)))
    top = 0.001 * (e["y"] + d.depth)
    assert min(top) > 0
    lengths = np.maximum(1, np.round(top / pool.h).astype(int))
    h = top / lengths
    r = np.repeat(pool.x, lengths)
    z = np.concatenate([(np.arange(n) + 0.5) * step for n, step in zip(lengths, h)])
    a = np.repeat(h * pool.h, lengths)
    assert abs(2 * pi * (r @ a) - pi * (0.001 * d.radius) ** 2 * d.depth * 0.001) < 1e-16
    return Cells(r, z, a, 1.0 / d.conductivity)


def passive(d=WON, rows=72, count=1):
    return conductor(disc(d, rows, count))


def conductor(a):
    G = links(a)
    scale = 1.0 / np.sqrt(a.R)
    G *= scale[:, None]
    G *= scale
    return Passive(a, scale, G)


@dataclass
class Network:
    """Whitened currents with the squared norm equal to Joule losses."""

    L: float
    R: float
    t: np.ndarray
    u: np.ndarray

    def impedance(self, s):
        return self.R + s * self.L - s * s * np.sum(self.u**2 / (1 + s * self.t))

    def state(self, p: Circuit = Circuit(), lead=0.25e-6, res=0.20):
        m = len(self.t)
        K = np.zeros((m + 1, m + 1))
        K[0, 0] = self.L + lead
        K[0, 1:] = K[1:, 0] = self.u
        K[1:, 1:] = np.diag(self.t)
        assert min(np.linalg.eigvalsh(K)) > 0.0

        # v_X - v_P, i_port, relaxation states, constant.
        def matrix(on):
            out = np.zeros((m + 3, m + 3))
            g = 1.0 / (p.pull + p.switch + p.supply) if on else 0.0
            out[0, [0, 1, -1]] = [-(1 / p.shunt + g) / p.cap, -1 / p.cap, -g * p.base / p.cap]
            rows = out[1:-1]
            rows[0, 0] = 1.0
            rows[:, 1:-1] = -np.eye(m + 1)
            rows[0, 1] = -(self.R + res)
            out[1:-1] = np.linalg.solve(K, rows)
            return out

        return matrix(True), matrix(False)


@dataclass
class Response:
    net: Network
    first: Primary
    second: Passive | None
    G: np.ndarray | None
    basis: np.ndarray

    def currents(self, s):
        z = self.net
        j = self.basis @ (-s * z.u / (1 + s * z.t))
        n = len(self.first.port)
        a = j[:n] + self.first.port
        pc = (abs(a) ** 2).sum()
        pt = (abs(j[n:]) ** 2).sum()
        assert abs(pc + pt - z.impedance(s).real) < 1.0e-9
        return a * self.first.scale, None if self.second is None else j[n:] * self.second.scale, pc, pt


def couple(primary, secondary=None, gap=9.6, order=15):
    """Project out changes to each turn's net current. Lanczos reduction
    of the remaining short-circuit modes. gap in mm from winding envelope."""
    a = primary
    n = len(a.port)
    G = None
    if secondary is not None:
        b = secondary
        G = links(a.cells, b.cells.moved(gap * 0.001))
        G *= a.scale[:, None]
        G *= b.scale

        def times(x):
            return np.r_[a.G @ x[:n] + G @ x[n:], G.T @ x[:n] + b.G @ x[n:]]

        w = np.r_[a.port, np.zeros(len(b.scale))]
    else:

        def times(x):
            return a.G @ x

        w = a.port

    z = a.project(times(w))
    norm = np.linalg.norm(z)
    B = np.empty((len(z), order))
    H = np.zeros((order, order))
    if norm < 1.0e-16:
        order = 0
    else:
        B[:, 0] = z / norm
    for i in range(order):
        x = a.project(times(B[:, i]))
        use = B[:, : i + 1]
        H[: i + 1, i] = use.T @ x
        H[i, : i + 1] = H[: i + 1, i]
        x -= use @ H[: i + 1, i]
        x -= use @ (use.T @ x)
        if i + 1 < order:
            d = np.linalg.norm(x)
            if d < 1.0e-17:
                order = i + 1
                break
            B[:, i + 1] = x / d
    t, V = np.linalg.eigh(H[:order, :order])
    assert (t > 0).all()
    basis = B[:, :order] @ V
    u = z @ basis
    return Response(Network(a.inductance, a.resistance, t, u), a, secondary, G, basis)


def decay(net, p=Circuit(), lead=0.25e-6, res=0.20):
    """Exact linear pulse, then eigenmode expansion of the open-pin decay."""
    on, off = net.state(p, lead, res)
    initial = p.stimulus(on, off)[:-1]
    lam, V = np.linalg.eig(off[:-1, :-1])
    weight = np.linalg.solve(V, initial)
    coeff = V * weight
    osc = np.flatnonzero(lam.imag > 1.0)
    assert len(osc) == 1
    k = osc[0]

    def trace(t, row=0):
        vals = (np.exp(np.asarray(t)[..., None] * lam) @ coeff[row]).real
        return vals + (p.base if row == 0 else 0.0)

    return lam[k], trace
