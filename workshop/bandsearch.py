"""Compare a regular winding with a reversed lower section, without a magnet.

Screen at the centre frequency with current-squared modulation (unit depth).
The selected plain winding is recalculated at both frequencies in induction.py.
"""

from math import pi
import numpy as np
from .swirl import CU
from .ripple import Winding, Basin, loop
from .induction import Reaction, parts
from .swirlcheck import sheet


def shape_matrix(a, carrier, c):
    b = a.b
    a.factor(carrier)
    # Peak holding fraction, with 0.5 percent additional amplitude loss.
    w = b.pinned[0]
    dg = b.drag(w, 0.005)
    system = np.diag(b.freq**2 - w**2) + 1j * w * dg
    y = np.linalg.solve(system, b.trace)
    tune = y / (b.trace @ y * b.limits)
    z = np.einsum("tdi,i->td", b.u, tune)
    xz, L, R = parts(c)
    ap = a.point
    valid = ap[:, 0] > 0
    A = np.zeros((len(ap), len(xz)))
    source = np.zeros((len(a.all), len(xz)), complex)
    A[valid] = loop(ap[valid, 0, None], ap[valid, 1, None], *xz.T)[0]
    for k in range(0, len(xz), 16):
        patch = slice(k, k + 16)
        source[a.free, patch] = a.solve(a.scale * (a.L @ A[:, patch]))
    T = A + source[a.nodes]
    # Z = R + j * (load - inductance) with exp(-iwt)
    Z = a.sigma * a.w * a.w * (A.T @ (a.H @ T))
    H = Z.real
    np.testing.assert_allclose(H, H.T, atol=1.0e-14)
    np.testing.assert_allclose(H, a.sigma * a.w * a.w * (T.T.conj() @ (a.H @ T)).real, atol=1.0e-14)

    def force(phase):
        # G_{ij}=int A_i* directional derivative of A_j along test flow
        # assemble at the nodes, avoiding a triangles x nTurns temporary
        r = np.einsum("tvd,td->tv", a.grad, phase)
        from scipy.sparse import coo_matrix

        m = a.sum[:, :, None] * r[:, None, :]
        i, j = np.broadcast_arrays(a.index[:, :, None], a.index[:, None, :])
        mat = coo_matrix((m.ravel(), (i.ravel(), j.ravel())), shape=(len(ap),) * 2).tocsr()
        M = a.sigma * a.w * ((T.T.conj() @ (mat @ T)).imag)
        return 0.5 * (M.T + M)

    return {"R": np.diag(R), "X": Z.imag - a.w * L, "H": H, "D": force(z.real) + 1j * force(z.imag)}


def bands(v, c):
    a = v.reshape(c.turns, c.layers, c.turns, c.layers)
    return np.pad(a.cumsum(0).cumsum(1).cumsum(2).cumsum(3), ((1, 0),) * 4)


def combinations(layers, heights):
    a, up, gap, down = np.indices((layers, heights, heights, heights)).reshape(4, -1)
    b = up + 1
    stop = b + gap + down
    ok = (stop <= heights) & ((down > 0) | (gap == 0))
    return a[ok] + 1, b[ok], (b + gap)[ok], stop[ok]


def pick(m, y):
    layers, b, j, k = y
    # C(b) - C(k)+ C(j) where C sums over all rows ending at i
    return (
        m[b, layers, b, layers]
        + m[k, layers, k, layers]
        + m[j, layers, j, layers]
        + 2 * (m[b, layers, j, layers] - m[b, layers, k, layers] - m[j, layers, k, layers])
    )


def allmetric(a, hz, c, y):
    d = shape_matrix(a, hz, c)
    return np.stack([pick(bands(v, c), y) for v in d.values()])


def best(y, metrics, Imax=1.0, Vmax=5.0, heat=0.31, copper=5.0, max_length=42, two=True):
    R, X, H, drive = metrics
    R, X, H = R.real, X.real, H.real
    length = R * pi * 0.00025**2 / CU
    maxsq = np.minimum.reduce(
        [np.full(len(R), Imax**2 / 4), (Vmax**2 * 0.25) / ((R + H) ** 2 + X**2), heat / H, copper / R]
    )
    score = maxsq * abs(drive)
    score[length > max_length] = 0
    if not two:
        score[y[3] > y[2]] = 0
    i = score.argmax()
    amps = np.sqrt(maxsq[i])
    return [
        *np.array(y)[:, i],
        length[i],
        amps,
        R[i] * amps**2,
        H[i] * amps**2,
        2 * amps * np.sqrt((R[i] + H[i]) ** 2 + X[i] ** 2),
        score[i],
    ]


def run():
    a = Reaction(Basin(16))
    c = Winding(layers=17, turns=33)
    y = combinations(c.layers, c.turns)
    rows = []
    for hz in (1500, 2500, 3200, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 8000, 10000, 15000):
        m = allmetric(a, hz, c, y)
        for v, i in ((5.0, 1.25), (12.0, 2.0), (24.0, 4.0)):
            for two in (False, True):
                choice = best(y, m, i, v, two=two)
                rows.append([hz, v, i, int(two), len(y[0]) if two else (y[3] == y[2]).sum(), *choice])
    sheet(
        "band-search",
        "carrier_Hz Vpeak_limit Apeak_limit allow_reversed candidates radial_layers upper_turns lower_from_row lower_to_exclusive length_m rms_A copper_dc_W alloy_W ideal_peak_V ac_force_ratio",
        rows,
    )
    return rows
