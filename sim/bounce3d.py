"""3-D Fourier FEM check for a laterally displaced conducting drop.

x' = x + f(r,z), y'=y, z'=z. The piecewise linear f translates the entire
metal by dx and vanishes on the fixed interfaces. Azimuthal basis cos(m phi)
is complete for this mirror symmetry. Only elements with nonzero grad(f)
couple different harmonics. Units as in bounce.py.
"""

from __future__ import annotations
from dataclasses import dataclass
import numpy as np
from scipy.sparse import coo_matrix, block_diag
from scipy.sparse.linalg import splu
from .bounce import Mesh
from .gallium import EPS0

GAUSS = np.eye(3) * 0.5 + 1 / 6.0


def _assemble(values, ix, n):
    i = np.broadcast_to(ix[:, :, None], values.shape)
    return coo_matrix(
        (values.ravel(), (i.ravel(), i.transpose(0, 2, 1).ravel())), shape=(n, n)
    ).tocsr()


def _translation(mesh, dx):
    """Keep planar glass faces and the side and lid at original coordinates."""
    r, z = mesh.p.T
    a, b = mesh.drop.axes
    d = mesh.drop.center
    floor = min(1.75, d - b)
    top = min(1.75, mesh.cell.height - d - b)
    taper = min(mesh.cell.bore - a, 2.0)
    f = np.clip(
        np.minimum.reduce(
            [
                (mesh.cell.bore - r) / taper,
                (d + b + top - z) / top,
                (z - (d - b - floor)) / (floor + min(0.07, b / (2 * a * a)) * r * r),
            ]
        ),
        0.0,
        1.0,
    )
    f[mesh.index == len(mesh.cell.names)] = 1.0
    return dx * f


def _smooth(m, F, grad):
    # Simultaneous projection on upper and lower bounds of the radial derivative.
    r, z = m.p.T
    tri = m.tri
    c = m.cell
    free = (m.index < 0) & (r < c.bore - 1e-9) & (z > 0) & (z < c.height - 1e-9)
    gr = grad[:, :, 0]
    active = free[tri]
    gg = gr * active
    base = (gg * gg).sum(1)
    y = (gr * F[tri]).sum(1)
    lim = 0.65
    for _ in range(500):
        ix = np.flatnonzero(np.abs(y) > lim)
        if not len(ix) or np.max(np.abs(y[ix])) < 0.72:
            break
        if np.min(base[ix]) < 1.0e-16:
            raise ArithmeticError("fixed element deformation")
        d = (y[ix] - lim * np.sign(y[ix])) / base[ix]
        dv = d[:, None] * gg[ix]
        upd = np.bincount(tri[ix].ravel(), weights=dv.ravel(), minlength=len(F))
        F = np.clip(F - 0.5 * upd, 0.0, 1.0)
        y = (gr * F[tri]).sum(1)
    return F


def stiffness(mesh, dx=0.50, modes=2, angles=16):
    if not (0 <= modes <= 8 and angles >= 2 * modes + 4):
        raise ValueError("check azimuthal integration")
    t = mesh.tri
    n = len(mesh.p)
    xy = mesh.p[t]
    r = xy[:, :, 0]
    u = xy[:, [2, 0, 1]] - xy[:, [1, 2, 0]]
    det = u[:, 0, 0] * u[:, 1, 1] - u[:, 0, 1] * u[:, 1, 0]
    grad = u[:, :, [1, 0]] * [-1, 1] / det[:, None, None]
    area = np.pi * EPS0 * mesh.eps * det
    mass = np.einsum("ei,ij,ik->ejk", area[:, None] / (r @ GAUSS.T), GAUSS, GAUSS) / 3.0
    mass = _assemble(mass, t, n)
    K = block_diag(
        [mesh.K] + [(mesh.K + i * i * mass) * 0.5 for i in range(1, modes + 1)],
        format="csr",
    )
    shift = dx * _smooth(mesh, _translation(mesh, 1.0), grad) if dx else np.zeros(n)
    df = np.einsum("ei,eij->ej", shift[t], grad)
    Jmin = 1 - np.abs(df[:, 0]).max()
    if Jmin <= 0:
        raise ValueError("the mapping folds")
    use = np.linalg.norm(df, axis=1) > 1.0e-11
    E = int(use.sum())
    if not E:
        return K, Jmin
    g = df[use]
    d = grad[use]
    r = r[use]
    mm = np.arange(modes + 1)
    ix = (t[use, None, :] + mm[None, :, None] * n).reshape(E, -1)
    val = np.zeros((E, ix.shape[1], ix.shape[1]))
    F2 = (g**2).sum(axis=1)
    # J A^{-1}A^{-T} - I with A = I + ex (grad f)^T.
    # Three positive barycentric weights for the 1/r angular term.
    for phi in np.arange(angles) * (2 * np.pi / angles):
        c = np.cos(mm * phi)[:, None]
        s = -mm[:, None] * np.sin(mm * phi)[:, None]
        J = 1 + np.cos(phi) * g[:, 0]
        dr = (d[:, None, :, 0] * c).reshape(E, -1)
        dz = (d[:, None, :, 1] * c).reshape(E, -1)
        dg = dr * g[:, 0:1] + dz * g[:, 1:2]
        for bary in GAUSS:
            radius = r @ bary
            dp = (s * bary).ravel()[None, :] / radius[:, None]
            x = np.cos(phi) * dr - np.sin(phi) * dp
            # Express as two small batched matrix products.
            G = np.stack((dr, dz, dp), axis=2)
            H = (J - 1)[:, None, None] * G
            v = x * (F2 / J)[:, None] - dg
            H[:, :, 0] += v * np.cos(phi) - x * g[:, 0:1]
            H[:, :, 1] -= x * g[:, 1:2]
            H[:, :, 2] -= v * np.sin(phi)
            val += (radius * area[use] / (3 * angles))[:, None, None] * (
                G @ H.transpose(0, 2, 1)
            )
    return K + _assemble(val, ix, K.shape[0]), float(Jmin)


@dataclass(frozen=True)
class Reading:
    metal: float
    r: np.ndarray
    face: np.ndarray
    cap: np.ndarray
    jacobian: float

    def surface(self, radii, phi):
        return sum(
            np.interp(radii, self.r, line) * np.cos(i * phi)
            for i, line in enumerate(self.face)
        )

    def extrema(self, limit):
        """Extrema over all azimuths of the computed truncated Fourier series.
        P1 interpolation puts either radial extremum at a knot or cutoff.
        """
        if not 0 < limit <= self.r[-1]:
            raise ValueError("invalid radius")
        nodes = np.r_[self.r[self.r < limit], limit]
        coef = np.array([np.interp(nodes, self.r, line) for line in self.face]).T
        vals = []
        for c in coef:
            f = np.polynomial.Chebyshev(c)
            x = f.deriv().roots()
            x = x[(np.abs(x.imag) < 1.0e-8) & (np.abs(x.real) < 1.0)].real
            v = f(np.r_[-1.0, 1.0, x])
            vals.append((v.min(), v.max()))
        return np.array(vals)

    def ring_range(self, limit=2.0):
        v = self.extrema(limit)
        return v[:, 0].min(), v[:, 1].max()


def weighting(mesh: Mesh, excitations, dx=0.50, modes=2, angles=16):
    """One floating-metal weighting solution per column of channel voltages."""
    K, jmin = stiffness(mesh, dx, modes, angles)
    n = len(mesh.p)
    ext = len(mesh.cell.names)
    tag = mesh.index
    unknown = np.zeros((modes + 1, n), dtype=bool)
    unknown[0] = tag == -1
    unknown[1:] = unknown[0] & (mesh.p[:, 0] > 0)
    ids = np.full_like(unknown, -1, dtype=int)
    ids[0] = tag
    ids[unknown] = ext + 1 + np.arange(unknown.sum())
    keep = ids.ravel() >= 0
    P = coo_matrix(
        (np.ones(keep.sum()), (np.flatnonzero(keep), ids.ravel()[keep])),
        shape=(ids.size, ids.max() + 1),
    ).tocsr()
    A = (P.T @ K @ P).tocsr()
    excitations = np.asarray(excitations)
    if excitations.ndim != 2 or excitations.shape[0] != ext:
        raise ValueError("one voltage per external electrode")
    v = np.zeros((A.shape[0], excitations.shape[1]))
    v[:ext] = excitations
    v[ext:] = splu(A[ext:, ext:].tocsc()).solve(-(A @ v)[ext:])
    w = (P @ v).reshape(modes + 1, n, -1)
    return v[ext].copy(), w[:, mesh.face], (A @ v)[:ext], jmin


def solve(mesh: Mesh, dx=0.50, modes=2, angles=16):
    """Total sleeve signal. All remaining electrodes are at reference."""
    excitation = np.zeros((len(mesh.cell.names), 1))
    excitation[3:] = 1.0
    node, w, cap, jmin = weighting(mesh, excitation, dx, modes, angles)
    return Reading(float(node[0]), mesh.r, w[:, :, 0].copy(), cap[:, 0], jmin)
