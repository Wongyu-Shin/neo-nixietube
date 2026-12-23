"""Recheck the real rear electrode heights and ports, not just a vent ratio.

A 45-degree sector contains half of one small vent, one other small
vent and one large plenum opening. All eight sectors have the same
deformation in axisymmetric motion. Within each mouth the pressure is
constant. Integrated pressure gives a symmetric dissipation matrix for
all the retained modes, including the velocity of the outer annulus.
SI dimensions. r and angle are cell-centred.
"""

from math import pi
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

from .head_plate import MU
from .head_ports import VENTED, Ports
from .head_motion import model, sweep, settle
from .force_report import sheet, store


def system(plate, q=0.0, nr=144, step=35, scale=1.0, outer=True, interior=True):
    d, ports = plate.d, Ports()
    nt = int(np.ceil(nr * pi / 4))
    dr, da = d.b / nr, pi / (4 * nt)
    theta = da * (np.arange(nt) + 0.5)
    r = dr * (np.arange(nr) + 0.5)
    area = r * dr * da
    grid = r[:, None] + np.zeros(nt)
    # The motion coordinate q is positive away from the sensing board.
    motion = CubicSpline(plate.radial, plate.form, axis=0)(r)
    motion[r < d.a] = 0
    motion[r < d.a, 0] = 1
    pads = (r < d.read) | ((r > d.cal_a) & (r < d.cal_b)) | (r > 0.0117)
    lift = (r > d.a) * (d.glue + d.plate)
    gap = d.gap + q * motion[:, 0] + lift + step * 1e-6 * (~pads)
    if np.min(gap) <= 0:
        raise ValueError("No free gap.")
    # The third power is in the mobility; the radial face resistance
    # consists of two half cells in series.
    res = 12 * MU / gap**3
    gx = 2 * (r[:-1] + dr / 2) * da / (dr * (res[:-1] + res[1:]))
    gy = dr / (r * da * res)
    masks = []
    for radius, half, angle, weight, opened in [
        (ports.r, ports.half, 0, 0.5, interior),
        (ports.r, ports.half, pi / 6, 1.0, interior),
        (0.010, 0.0008, pi / 8, 1.0, outer),
    ]:
        if opened:
            region = (grid - radius) ** 2 + 2 * grid * radius * (
                1 - np.cos(theta - angle)
            ) < half**2
            assert region.any()
            conductance = (
                weight * pi * half**4 / (8 * MU * (ports.body + ports.extra * half))
            )
            masks.append((region, conductance / scale))
    if not masks:
        raise ValueError("A closed back requires a compressible gas model.")
    ids = np.zeros_like(grid, dtype=np.int32)
    active = ~np.any([a[0] for a in masks], axis=0)
    size = int(np.count_nonzero(active))
    ids[active] = np.arange(size)
    for i, (region, _) in enumerate(masks):
        ids[region] = size + i
    e = size + np.arange(len(masks))

    # The outer edge of the bonded ring has no normal flux.
    def edge(a, b, conductance):
        c = np.broadcast_to(conductance[:, None], a.shape)
        sel = a != b
        x, y, z = a[sel], b[sel], c[sel]
        return np.r_[x, x, y, y], np.r_[x, y, x, y], np.r_[z, -z, -z, z]

    terms = [
        edge(ids[:-1], ids[1:], gx),
        edge(ids[:, :-1], ids[:, 1:], gy),
        (e, e, np.array([v for _, v in masks])),
    ]
    i, j, z = (np.concatenate(x) for x in zip(*terms))
    mat = coo_matrix((z, (i, j))).tocsc()
    rhs = np.zeros((len(mat.indptr) - 1, motion.shape[1]))
    np.add.at(rhs, ids, (area[:, None] * motion)[:, None, :])
    p = spsolve(mat, rhs)
    if p.ndim == 1:
        p = p[:, None]
    damping = 8 * rhs.T @ p
    fluxes = np.array([v for _, v in masks]) * p[e, 0]
    total = rhs[:, 0].sum()
    error = abs(sum(fluxes) / total - 1)
    assert error < 5e-8 and np.max(abs(damping - damping.T)) < 1e-8
    assert np.linalg.eigvalsh(damping)[0] > 0
    return damping, dict(
        nr=nr,
        nt=nt,
        step=step,
        ports=int(interior),
        outer=int(outer),
        tubes=scale,
        c=damping[0, 0],
        relative=damping[0, 0] / (1.5 * pi * MU * d.a**4 / (d.gap + q) ** 3),
        drained=sum(fluxes[:2]) / total if interior else 0.0,
        residual=error,
    )


class Back:
    """Interpolate dissipation over static translation, keeping all velocities."""

    def __init__(self, plate, nr=144, count=5, **cfg):
        self.q = np.linspace(-7, 3, count) * 1e-6
        self.matrix = CubicSpline(
            self.q,
            np.array([system(plate, y, nr, **cfg)[0] for y in self.q]),
            axis=0,
            extrapolate=False,
        )


def event(plate, back, mode=None):
    x = sweep(
        plate,
        duration=0.25,
        power=-200,
        far=300e-6,
        near=65e-6,
        end=0.92,
        rear=back,
        mode=mode,
    )
    return dict(
        peak=x["peak"].max(),
        stop=x["mg"][250],
        settle=settle(x),
        at432=x["mg"][432],
        at555=x["mg"][555],
        final=x["mg"][-1],
    )


def run():
    plate = model(VENTED, 3, n=36, points=480)
    rows = []
    for n in [96, 144, 192, 240, 288, 360]:
        row = system(plate, nr=n)[1]
        print(n, row, flush=True)
        rows.append(row)
    sheet("head-refine", rows)
    series = []
    for nr, nodes, opts in [
        (144, 5, dict(step=0)),
        (144, 5, dict(step=18)),
        (144, 5, dict(step=70)),
        (144, 5, dict(interior=False)),
        (144, 5, dict(outer=False)),
        (144, 5, dict(scale=10.0)),
        (144, 5, dict(scale=2.0)),
        (144, 5, {}),
        (192, 7, {}),
        (240, 9, {}),
    ]:
        case = Back(plate, nr=nr, count=nodes, **opts)
        info = system(plate, nr=nr, **opts)[1]
        row = dict(**info, nodes=nodes, **event(plate, case))
        print(row, flush=True)
        series.append(row)
    charged = event(plate, case, "wide")
    sheet("head-breath", series)
    store("head-breath", dict(checks=rows, series=series, charged=charged))


if __name__ == "__main__":
    run()
