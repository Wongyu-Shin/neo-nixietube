"""Measured lateral motion and three-dimensional fields under symmetry breaking.

Fourier-Galerkin basis cos(m phi) on a mapped triangular meridian. Reflection
in y is exact. The metal centre can drift in x during release and bend with
height. The outside, back electrodes and ground do not move.
"""

import numpy as np
from scipy.sparse import bmat, coo_matrix
from scipy.optimize import isotonic_regression
from .gallium import EPS0
from .peel_frames import scale
from .peel_field import Substrate, Reading, _mesh
from .peel_hold import EDGES, SAMPLE, program
from .rings import _dirichlet


def centers(rows, h):
    """Closest monotone traces for each visible edge with common final point."""
    mid = np.array([r["mid_px"] for r in rows[80:]]) / scale(2)
    mid -= mid[0]
    left0 = mid - np.sqrt(h.recorded / np.pi)
    right0 = mid + np.sqrt(h.recorded / np.pi)
    n = 275 - 80
    left = isotonic_regression(left0[:n], increasing=True).x
    right = isotonic_regression(right0[:n], increasing=False).x
    if not np.all(right > left):
        raise ValueError("Projected footprint edges crossed")
    c = (left + right) / 2
    center = np.r_[c, np.full(len(mid) - n, c[-1])]
    radius = np.r_[0.5 * (right - left), np.zeros(len(mid) - n)]
    return (
        mid,
        center,
        radius,
        np.max(np.abs(np.r_[left - left0[:n], right - right0[:n]])),
    )


def transform(p, xy, b, offset, raw, skew=True):
    """Map pilot coordinates by adding d(r,z) to x.

    The shift is spatially constant on the glass trail and vanishes on
    the pad plane. Taper only outside r=2 mm to fix the outer wall.
    """
    r, z = xy.T
    if skew:
        knots = p.z
        shift = p.x + offset
        if p.z[0] > 0:
            knots = np.r_[0.0, knots]
            shift = np.r_[offset, raw + p.x]
        centers = np.interp(z, knots, shift)
    else:
        centers = np.full_like(z, offset)
    return (
        centers
        * np.clip((z + b.glass) / b.glass, 0.0, 1.0)
        * np.clip((b.radius - r) / (b.radius - 2.0), 0.0, 1.0)
    )


def moments(t):
    """Integral average of N_i N_j / r for the azimuthal derivatives.

    Positive 7-point degree-five triangular quadrature; modes above zero
    are constrained on the axis before solving.
    """
    m = np.zeros((len(t), 3, 3))
    for a, w in (
        (1 / 3, 0.225),
        (0.05971587178977, 0.132394152788506),
        (0.797426985353087, 0.125939180544827),
    ):
        bary = np.array([a, (1 - a) / 2, (1 - a) / 2])
        for i in range(1 if a == 1 / 3 else 3):
            q = np.roll(bary, i)
            m += w * np.outer(q, q)[None, :, :] / (t[:, :, 0] @ q)[:, None, None]
    return m


def stiffness(xy, tri, eps, shift, order, angles=24):
    """Integrate above and below the glass in the same mapped coordinates.

    J=I+ex (grad d)^T, jac=1+cos(phi)*d_r.
    Transformed gradient is g-grad(d)*(ex.g)/jac.
    In cylindrical components ex=(cos(phi),0,-sin(phi)) in (r,z,phi).
    """
    t = xy[tri]
    a = t[:, 1, :] - t[:, 0, :]
    b = t[:, 2, :] - t[:, 0, :]
    det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    if (det <= 0).any():
        raise ArithmeticError("Nonpositive triangle area")
    gr = (t[:, [1, 2, 0], 1] - t[:, [2, 0, 1], 1]) / det[:, None]
    gz = (t[:, [2, 0, 1], 0] - t[:, [1, 2, 0], 0]) / det[:, None]
    dr = np.sum(shift[tri] * gr, axis=1)
    dz = np.sum(shift[tri] * gz, axis=1)
    gd = gr * dr[:, None] + gz * dz[:, None]
    margin = 1 - np.max(abs(dr))
    if margin <= 0:
        raise ArithmeticError("Folded 3D map")
    phi = (np.arange(angles) + 0.5) * np.pi / angles
    co = np.cos(phi)
    jac = 1.0 + dr[:, None] * co[None, :]
    sq = (dr * dr + dz * dz)[:, None] / jac
    k = np.arange(order + 1)[:, None]
    modes = np.cos(k * phi)
    sins = k * np.sin(k * phi)
    # ex.g for basis N_i cos(m phi) is C_m*dN_i/dr + S_m*N_i/r
    C = modes * co
    S = sins * np.sin(phi)
    R = t[:, :, 0].mean(axis=1)[:, None, None]
    weight = EPS0 * np.pi * eps * det / angles
    ii = np.broadcast_to(tri[:, :, None], (len(tri), 3, 3))
    jj = ii.transpose(0, 2, 1)

    def outer(u, v):
        return u[:, :, None] * v[:, None, :]

    usual = R * (outer(gr, gr) + outer(gz, gz))
    mix = R * outer(gd, gr)
    rr = R * outer(gr, gr)
    q = moments(t)
    blocks = [[None] * (order + 1) for _ in range(order + 1)]
    for m in range(order + 1):
        for n in range(m + 1):
            v = usual * (jac @ (modes[m] * modes[n]))[:, None, None]
            v += q * (jac @ (sins[m] * sins[n]))[:, None, None]
            v -= mix * np.dot(modes[m], C[n]) + mix.transpose(0, 2, 1) * np.dot(
                modes[n], C[m]
            )
            v -= gd[:, :, None] * (np.dot(modes[m], S[n]) / 3)
            v -= gd[:, None, :] * (np.dot(modes[n], S[m]) / 3)
            v += rr * (sq @ (C[m] * C[n]))[:, None, None]
            v += gr[:, :, None] * (sq @ (C[m] * S[n] / 3))[:, None, None]
            v += gr[:, None, :] * (sq @ (C[n] * S[m] / 3))[:, None, None]
            v += q * (sq @ (S[m] * S[n]))[:, None, None]
            v *= weight[:, None, None]
            block = coo_matrix(
                (v.ravel(), (ii.ravel(), jj.ravel())), shape=(len(xy),) * 2
            ).tocsr()
            blocks[m][n] = block
            if n != m:
                blocks[n][m] = block.T
    return bmat(blocks, format="csr"), margin


def modal(p, b, shift, raw, order=2, edges=EDGES, slot=0.1, skew=True):
    import gmsh

    gmsh.initialize(readConfigFiles=False)
    try:
        xy, tri, eps, idx, row, front = _mesh(p, b)
    finally:
        gmsh.finalize()
    r = xy[row, 0]
    e = np.array(edges)
    free = np.min(abs(r[:, None] - e), axis=1) < slot * 0.5 - 1.0e-9
    ids = np.searchsorted(e, r) + 2
    ids[ids == len(e) + 2] = 0
    idx[row] = np.where(free, -1, ids)
    d = transform(p, xy, b, shift, raw, skew)
    k, margin = stiffness(xy, tri, eps, d, order)
    # Fixed non-axisymmetric coefficients are zero, not a unit Dirichlet
    # component. Remove constrained rows before solving for the ports.
    high = (idx < 0) & (xy[:, 0] > 1.0e-10)
    keep = np.r_[np.ones(len(idx), bool), np.tile(high, order)]
    active = np.r_[idx, np.full(high.sum() * order, -1, dtype=int)]
    c, coeff = _dirichlet(k[keep, :][:, keep].tocsr(), active)
    u = np.zeros((len(keep), len(c)))
    u[keep] = coeff
    w = u.reshape((order + 1, len(idx), len(c)))[:, front]
    return xy[front, 0], w, c, margin


def disk(grid, w, r, offset, n=64):
    """Integrate a shifted past contact disk using polar rays about today's axis."""
    if np.any(abs(offset) > r + 1.0e-7) or np.max(abs(offset) + r) > 2:
        raise ValueError("Past disk fails nesting or reaches the taper")
    phi = (np.arange(n) + 0.5) * (np.pi / n)
    reach = np.sqrt(
        np.maximum(0, r[:, None] ** 2 - (offset[:, None] * np.sin(phi)) ** 2)
    ) + offset[:, None] * np.cos(phi)
    out = np.zeros((len(r), w.shape[-1]))
    for m, mode in enumerate(w):
        val = (
            Reading(grid, None, mode)
            .primitive(np.maximum(0, reach.ravel()))
            .reshape(len(r), n, -1)
        )
        out += np.einsum("ijk,j->ik", val, np.cos(m * phi)) / n
    return out


def eccentric(
    rows, h, frames, stop=276, delta=0.0, order=2, drift=True, skew=True, b=Substrate()
):
    """Replace symmetric kernels in a hold program by the mapped ones."""
    p = program(frames, h, stop)
    mid, center, radius, err = centers(rows, h)
    if not drift:
        mid = center = np.zeros_like(mid)
        radius = h.radius
    minimum = 1.0
    for i in SAMPLE:
        j = i - 80
        grid, w, c, d = modal(
            rows[i]["p"], b, delta + center[j], delta + mid[j], order, skew=skew
        )
        minimum = min(d, minimum)
        # Only released rings can contribute. Repeat the current disk for
        # future times to keep cumulative differences identically zero.
        end = np.minimum(np.arange(len(radius)), j)
        x = disk(grid, w, radius[end], center[end] - center[j])
        if np.max(abs(x.sum(axis=-1) - np.pi * radius[end] ** 2)) > 1e-7:
            raise ArithmeticError("Disk partition")
        mask = p.frame == i
        p.deposited[mask] = np.diff(x, axis=0)[:, 2:]
        p.c[mask] = c[2:, 1]
        p.K[mask] = c[2:, 2:]
    return p, minimum, err
