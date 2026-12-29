"""Independent 3-D field check in the local metal surface.

Sweep the meridian mesh into a half cylinder with a symmetry plane. Fit the
metal floor to the actual eccentric free surface including the contact heights
on the fibre. Each small prism gives three conforming tetrahedra. The top and
side are insulated, only the metal potential sets the gauge. Millimetres, pC.
"""

from pathlib import Path
from math import pi
from dataclasses import replace
import sys
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .stemmesh import compute
from .wetcharge import Trace, sources, frame
from .stemfield import Field, EPS0
from .rockstudy import numbers
from . import save


def shape(r, phi, s, z):
    interp = LinearNDInterpolator(s.p, z)
    # Cylindrical plug coordinates. Extend the contact around the rod to
    # its centre smoothly; leave the top and submerged lower end flat.
    w = np.maximum(s.a, r)
    x = s.x + np.cos(phi)[:, None] * w
    y = np.sin(phi)[:, None] * w
    h = interp(x, y)
    assert np.isfinite(h).all()
    datum = z @ s.ins / s.ins.sum()
    return (h - datum) * np.minimum(1.0, r / s.a), datum - s.lower


def mesh(cut, s, z, n, rotated=False):
    phi = np.linspace(0.0, pi, n + 1)
    r, b = cut.xyz.T
    rx, take = np.unique(r, return_inverse=True)
    h, depth = shape(rx, phi, s, z)
    if rotated:
        p = r[None, :] * np.exp(1j * phi[:, None])
        v = np.broadcast_to(b, p.shape)
    else:
        assert abs(-b.min() - depth) < 1.0e-7
        # Smooth transition to a planar top, linear below the liquid.
        a = np.maximum(0.0, (b - 1.25) / (cut.far - 1.25))
        fade = np.where(b < 0.0, 1.0 + b / depth, 1.0 - a * a * (3.0 - 2.0 * a))
        p = r[None, :] * np.exp(1j * phi[:, None])
        v = b[None, :] + h[:, take] * fade
    xyz = np.stack((p.real, p.imag, v), axis=2).reshape(-1, 3)
    ids = np.arange(len(xyz)).reshape(n + 1, -1)
    ids[:, r == 0.0] = ids[0, r == 0.0]
    use, ids = np.unique(ids.ravel(), return_inverse=True)
    ids = ids.reshape(n + 1, -1)
    return xyz[use], ids


def matrices(cut, X, ids):
    # Sorting makes the diagonals on every shared quadrilateral coincide.
    t = np.sort(cut.mesh, axis=1)
    material = np.where(cut.gas, 1.0, cut.eps)
    n = len(X)
    total = None
    volumes = np.zeros(2)
    for i in range(len(ids) - 1):
        left = ids[i, t]
        right = ids[i + 1, t]
        for j in range(3):
            tet = np.column_stack([left[:, : j + 1], right[:, j:]])
            sel = left[:, j] != right[:, j]
            tet = tet[sel]
            x = X[tet]
            delta = x[:, 1:] - x[:, :1]
            vol = np.abs(np.linalg.det(delta)) / 6.0
            assert vol.min() > 1.0e-18
            a = np.linalg.inv(delta).transpose(0, 2, 1)
            g = np.concatenate((-a.sum(1, keepdims=True), a), axis=1)
            v = material[sel]
            k = (g @ g.transpose(0, 2, 1)) * (vol * v * EPS0)[:, None, None]
            row, col = np.broadcast_arrays(tet[:, :, None], tet[:, None, :])
            m = coo_matrix((k.ravel(), (row.ravel(), col.ravel())), shape=(n, n)).tocsr()
            total = m if total is None else total + m
            volumes += np.array([vol[v == 1.0].sum(), vol[v > 1.0].sum()])
    return total, volumes


def source3(cut, ids, t, j, tau, uniform):
    n = len(ids) - 1
    count = t.line.shape[1]
    assert n % count == 0
    a = np.zeros(ids.max() + 1)
    for k in range(count):
        tr = t if uniform else replace(t, line=t.line[:, k : k + 1])
        q = sources(cut, tr, j, (tau,))[0]
        for i in range(k * n // count, (k + 1) * n // count):
            a[ids[i, cut.tag]] += q / (4 * n)
            a[ids[i + 1, cut.tag]] += q / (4 * n)
    ref = sources(cut, t, j, (tau,))[0]
    np.testing.assert_allclose(a.sum() * 2, ref.sum(), atol=1.0e-10)
    return a


def check(t, s, levels, j, tau, res, n, far=5.0, rotated=False):
    z = levels[t.per + j]
    depth = z @ s.ins / s.ins.sum() - s.lower
    m, ref, _, _ = next(frame(t, j, res=res, far=far, depth=depth, taus=(tau,)))
    cut = ref if rotated else Field(res=res, theta=90.0, far=far, depth=depth)
    X, ids = mesh(cut, s, z, n, rotated)
    K, vol = matrices(cut, X, ids)
    fixed = np.unique(ids[:, cut.metal])
    free = np.setdiff1d(np.arange(len(X)), fixed)
    q = source3(cut, ids, t, j, tau, rotated)
    V = np.zeros(len(q))
    V[free] = splu(K[free, :][:, free].tocsc(), permc_spec="MMD_AT_PLUS_A").solve(q[free])
    r = K @ V - q
    peak = V[ids[:, cut.tag]].max(axis=1)
    assert abs(r[fixed].sum() + q.sum()) < 1.0e-7
    assert abs(r[free]).max() < 1.0e-8
    assert V.max() <= peak.max() + 1.0e-5
    return numbers(
        dict(
            j=j,
            tau=tau,
            res=res,
            sectors=n,
            far=far,
            reference=rotated,
            n=len(V),
            pc=q.sum() * 2,
            v0=m["peak"],
            e0=m["pJ"],
            pj=V @ q,
            hot=peak.max(),
            cold=peak.min(),
            vmean=np.trapezoid(peak) / n,
            profile=peak,
            tilt=np.ptp(z[s.inner]),
            depth=depth,
            volume=vol * 2,
            err=abs(r[free]).max(),
        )
    )


def run(work, key, cases):
    t = Trace.load(work, key)
    s, z, _, _ = compute(work, key)
    rows = []
    for opts in cases:
        a = check(t, s, z, *opts)
        print(
            key,
            a["j"],
            a["res"],
            a["sectors"],
            a["reference"],
            a["n"],
            a["v0"],
            a["vmean"],
            a["hot"],
            a["cold"],
            a["e0"],
            a["pj"],
            flush=True,
        )
        rows.append(a)
    return rows


def study(work):
    sets = {
        "main": (73, 67, 20),
        "deep820": (78, 72, 23),
        "space9f820": (62, 57, 9),
        "outer835": (69, 66, 53),
    }
    rows = []
    for key, (j, k, h) in sets.items():
        jobs = [
            (j, 0.0, 5, 6),
            (j, 0.0, 8, 12),
            (j, 0.0, 10, 18),
            (k, 0.1, 8, 12),
            (h, 0.01, 8, 12),
            (j, 0.0, 8, 12, 3.0),
        ]
        if key == "main":
            jobs += [(j, 0.0, 8, 12, 5.0, True), (j, 0.0, 12, 24)]
        for a in run(work, key, jobs):
            a["key"] = key
            rows.append(a)
    save("fiberVolume", rows)


if __name__ == "__main__":
    study(Path(sys.argv[1]))
