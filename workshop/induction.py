"""Modulated alternating induction. Axisymmetric reaction potential A_phi.
RMS carrier exp(-i omega t), slow mean force and power per squared ampere.
"""

from math import pi
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .ripple import Winding, loop
from .counter import centers
from .swirl import MU0, SIGMA, CU


def mesh(b, far=12.0):
    # identical liquid triangles to the potential-flow solver, plus air
    # stretched outward with an increasing element size.
    n, nz = b.n, b.nz
    x = b.x
    rel = np.cumsum((1.18 ** np.arange(70)) / n)
    steps = rel[: 1 + np.searchsorted(rel, far)] * b.r
    nzext = nz + 2 * len(steps)
    x = np.r_[x, x[-1] + steps]
    base, top = (np.pad(v, (0, len(steps)), "edge")[:, None] for v in (b.bottom, b.top))
    z = np.column_stack(
        (base - steps[::-1], base + (top - base) * np.linspace(0.0, 1.0, nz + 1), top + steps)
    )
    nodes = np.stack([np.broadcast_to(x[:, None], z.shape), z], axis=-1).reshape(-1, 2)
    idx = np.arange(len(nodes)).reshape(len(x), nzext + 1)
    a, r, c, d = idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]
    ii, jj = np.indices(a.shape)
    jj -= len(steps)
    odd = (ii + jj) % 2 == 1
    inside = (ii < n) & (jj >= 0) & (jj < nz)
    liquid = np.tile(inside.ravel(), 2)
    cells = (
        np.array([[a, r, np.where(odd, d, c)], [np.where(odd, r, a), c, d]])
        .transpose(0, 2, 3, 1)
        .reshape((-1, 3))
    )
    return nodes, cells, idx[1:-1, 1:-1].ravel(), liquid


class Reaction:
    def __init__(self, b, far=12.0, sigma=SIGMA, mask=None):
        self.b, self.sigma = b, sigma
        nodes, cells, self.free, liquid = mesh(b, far)
        p = nodes[cells]
        diff = np.roll(p, -1, axis=1) - np.roll(p, 1, axis=1)
        det = (p[:, :, 0] * diff[:, :, 1]).sum(axis=1)
        assert det.min() > 0.0
        grad = diff[:, :, ::-1] * np.array([1.0, -1.0])[None, None, :] / det[:, None, None]
        dv = pi * p[:, :, 0].mean(axis=1) * det
        local = grad @ grad.transpose((0, 2, 1)) * dv[:, None, None]
        np.testing.assert_allclose(p[liquid].mean(axis=1), b.pos)
        if mask is not None:
            liquid &= mask(p.mean(axis=1))
        self.all = nodes
        self.tri = cells[liquid]
        self.grad = grad[liquid]
        self.vol = dv[liquid]
        self.nodes, self.index = np.unique(self.tri.ravel(), return_inverse=True)
        self.index = self.index.reshape(-1, 3)
        self.point = nodes[self.nodes]
        # Azimuthal term integral of N_i N_j/r. Volume mass is cubic
        # because r is linear; use degree-five quadrature.
        mass = np.zeros_like(local)
        for f, w in [
            (1 / 3, 0.225),
            (0.470142064105115, 0.132394152788506),
            (0.101286507323456, 0.125939180544827),
        ]:
            for j in range(1 if f == 1 / 3 else 3):
                u = np.roll([f, f, 1 - 2 * f], j)
                rr = p[:, :, 0] @ u
                factor = pi * det * w
                local += (factor / rr)[:, None, None] * np.outer(u, u)
                mass += (factor * rr)[:, None, None] * np.outer(u, u)

        def assembly(v, tria):
            i, j = np.broadcast_arrays(tria[:, :, None], tria[:, None, :])
            return coo_matrix((v.ravel(), (i.ravel(), j.ravel())), shape=(len(nodes),) * 2).tocsc()

        G = self.free
        self.K = assembly(local, cells)[G, :][:, G]
        mat = assembly(mass[liquid], self.tri)
        self.M = mat[G, :][:, G]
        self.L = mat[G, :][:, self.nodes]
        self.H = mat[self.nodes, :][:, self.nodes]
        self.sum = mass[liquid].sum(1)
        np.testing.assert_allclose(self.sum.sum(1), self.vol)
        self.fields = np.zeros(len(nodes), complex)
        self.hz = None

    def factor(self, hz):
        self.hz = hz
        self.w = 2 * pi * hz
        self.scale = 1j * self.w * MU0 * self.sigma
        self.solve = splu(
            self.K - self.scale * self.M, permc_spec="MMD_AT_PLUS_A", diag_pivot_thresh=0.0
        ).solve

    def total(self, A):
        self.fields[self.free] = self.solve(self.scale * (self.L @ A))
        return A + self.fields[self.nodes]

    def result(self, A):
        a = self.total(A)
        heat = self.sigma * self.w**2 * np.vdot(a, self.H @ a).real
        # Work in the rigid, stationary conductor must equal the
        # in-phase back-emf times one ampere of winding current.
        back = self.sigma * self.w**2 * (A @ (self.H @ a))
        np.testing.assert_allclose(heat, back.real, rtol=1.0e-8)
        cell = a[self.index]
        mean = np.sum(cell * self.sum, axis=1)
        deriv = np.einsum("tid,ti->td", self.grad, cell)
        force = self.sigma * self.w * (mean.conj()[:, None] * deriv).imag
        return force, heat, back.imag / self.w


def turn_matrix(xz, wire=0.5):
    # Neumann integral between turns. The thin circular wire includes
    # internal inductance in the uniform-current limit.
    a, b = xz.T
    n = len(a)
    r = a[:, None]
    z = b[:, None]
    idx = np.diag_indices(n)
    dr = np.zeros((n, n))
    dr[idx] = 1.0e-3
    L = 2 * pi * r * loop(r, z + dr, a, b)[0]
    L[idx] = MU0 * a * (np.log(8 * a / (0.0005 * wire)) - 1.75)
    np.testing.assert_allclose(L, L.T, atol=1.0e-16)
    return L


def parts(c, reverse=None):
    xz = centers(c) if reverse is None else np.vstack([centers(c), centers(reverse)])
    L = turn_matrix(xz, c.strand)
    R = CU * (2 * pi * xz[:, 0]) / (pi * (c.strand * 0.0005) ** 2)
    return xz, L, R


DEFAULT = Winding(layers=17, turns=5)


def incident(xz, pos, sign):
    active = pos[:, 0] > 0
    r, z = pos[active].T
    response = np.zeros((len(pos), 3))
    for k in range(0, len(xz), 24):
        values = loop(r[:, None], z[:, None], *xz[k : k + 24].T)
        response[active] += np.array([v @ sign[k : k + 24] for v in values]).T
    return response.T


def proximity(nodes, sign, wire, b, omega, avg_current):
    """Extra copper watts per squared ampere at 20 C, first-order estimate.

    In a small round strand, a locally uniform transverse B produces E=-dB/dt x
    along the wire at transverse offset x. Integrate x² over the circular
    cross-section. Include the field from other filaments and the alloy.
    The self field is treated with the round-wire internal impedance.
    """
    from scipy.special import jv

    rad = wire * 0.0005
    depth = np.sqrt(2 * CU / (omega * MU0))
    z = (1 + 1j) * rad / depth
    extra = (0.5 * z * jv(0, z) / jv(1, z)).real - 1.0
    r, h = nodes.T
    # All *other* turns. Hide each filament's singular self term.
    near = np.eye(len(r), dtype=bool)
    _, br, bz = loop(r[:, None], h[:, None] + near * 0.001, r, h)
    br[near] = 0
    bz[near] = 0
    applied = np.column_stack((br @ sign, bz @ sign)).astype(complex)
    # Each volume triangle represents an azimuthal current loop.
    ux = b.pos[:, 0]
    current = avg_current / (2 * pi * ux)
    for k in range(0, len(r), 12):
        indices = slice(k, k + 12)
        _, br, bz = loop(r[indices, None], h[indices, None], ux, b.pos[:, 1])
        applied[indices, 0] += br @ current
        applied[indices, 1] += bz @ current
    per_m = (np.pi * rad**4 * 0.25 * omega**2 / CU) * np.sum(abs(applied) ** 2, axis=1)
    return 2 * pi * r @ (per_m + extra * CU / (pi * rad**2))


def power(a, c, fc=3500.0, s=0.0, rms=0.9, reverse=None):
    """Two tones of opposite phase, each RMS = rms/sqrt(2).

    Per-tone electromagnetics on the same resting surface. Discard terms at
    the sum and double frequencies. The difference term is retained exactly:
    F(t) = mean - Re(cross exp(-i 2 pi s t)). The maximum voltage below is
    the sum of the two ideal peak voltages, not the input to a driver.
    """
    b = a.b
    points, L, R = parts(c, reverse)
    sign = np.ones(len(points))
    sign[c.layers * c.turns :] = -1
    inductance = sign @ L @ sign
    field = incident(points, a.point, sign)[0]
    ref = incident(points, b.pos, sign)[1]
    extra = []
    if s == 0:
        s = b.pinned[0] / (2 * pi)
    evaluations = []
    for f in [fc + 0.5 * s, fc - 0.5 * s]:
        a.factor(f)
        w = 2 * pi * f
        full = a.total(field)
        J = 1j * w * a.sigma
        heat = a.sigma * w * w * np.vdot(full, a.H @ full).real
        back = a.sigma * w * w * (field @ (a.H @ full))
        np.testing.assert_allclose(heat, back.real, rtol=1e-9)
        Z = R.sum() - 1j * w * inductance + back
        vals = full[a.index]
        grad = np.einsum("tid,ti->td", a.grad, vals)
        avg = np.sum(vals * a.sum, axis=1)
        load = (J * avg[:, None] * grad.conj()).real
        ext = -(J * avg).real @ ref
        extra.append(proximity(points, sign, c.strand, b, w, J * avg))
        evaluations.append((heat, Z, vals, grad, avg, w, load, ext))
    Ap, Am = evaluations
    dc = (Ap[6] + Am[6]) * 0.5 * rms**2
    # volume integral of a+ * conj(a-) /r
    P, M = Ap[2], Am[2].conj()
    area = a.vol / b.pos[:, 0]
    overlap = area * (P.sum(1) * M.sum(1) + (P * M).sum(1)) / 12
    oscill = Ap[5] * Ap[4][:, None] * Am[3].conj() - Am[5] * Am[4].conj()[:, None] * Ap[3]
    oscill[:, 0] += (Ap[5] - Am[5]) * overlap
    oscill *= 0.5j * rms**2 * a.sigma
    hold = 0.5 * (Ap[7] + Am[7]) * rms**2
    cross = np.einsum("tdj,td->j", b.u, oscill)
    mean = np.einsum("tdj,td->j", b.u, dc)
    summary = dict(
        fc=fc,
        hz=s,
        rms=rms,
        turns=len(points),
        heat=(Ap[0] + Am[0]) * 0.5 * rms**2,
        wire=R.sum() * rms**2,
        peakV=(abs(Ap[1]) + abs(Am[1])) * rms,
        L=inductance * 1e6,
        extra=np.mean(extra) * rms**2,
        peakWithCu=(abs(Ap[1] + extra[0]) + abs(Am[1] + extra[1])) * rms,
        R=R.sum(),
        fz_mN=dc[:, 1].sum() * 1e3,
        external_mN=hold * 1e3,
        effL=-0.5 * (Ap[1].imag / Ap[5] + Am[1].imag / Am[5]) * 1e6,
    )
    return mean, cross, summary


def bound(b, force, hz, loss=0.005):
    """Per-period dissipation budget left for sliding.

    Constant force does no work on a closed orbit. For every modal velocity
    v and positive damping matrix D, F.v - v.D.v <= F.inv(D).F/4. Integrate
    the difference harmonic for a complete period. Loss, field, mass and
    damping stay at the reference geometry. This bound belongs to that model.
    """
    w = 2 * pi * hz
    drag = b.drag(w, loss)
    work = np.vdot(force, np.linalg.solve(drag, force)).real / (8 * hz)
    mat = np.diag(b.freq**2 - w**2) + 1j * w * drag
    y = np.linalg.solve(mat, b.trace)
    edge = abs(y @ force.conj() / (y @ b.trace)) / b.limits
    return work * 1e6, edge
