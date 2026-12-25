"""External axial pickup. A controlled two-band identifiability test.

Hold the liquid shape, grounded electrode potentials and pressure fixed.
The internal surface charge may have one unknown value on each half
of the receded track. Conductive circumferential pads are an electrostatic
limit, not wiring to place in an alternating magnetic field.
"""

from dataclasses import replace
import numpy as np
from .charge import case, domain, solve, R
from .swirlcheck import sheet
from . import save


def folded(d, st):
    """Align the charge basis with the exact midpoint of the charged band."""
    p = d["pos"].copy()
    b = d["bands"]
    idx = np.unique(b)
    sort = idx[p[idx, 1].argsort()]
    mid = (st.hi + st.low) / 2.0
    cut = (len(sort) - 1) // 2
    p[sort, 1] = np.interp(p[sort, 1], [st.low, p[sort[cut], 1], st.hi], [st.low, mid, st.hi])
    lower = p[b, 1].mean(axis=1) < mid
    return dict(d, pos=p), [b, b[lower], b[~lower]]


def split(mesh, st, wall, move, cut):
    """Move exterior boundary nodes by small fractions of their local pitch
    to put the four pad ends exactly at the requested heights."""
    p = mesh["pos"].copy()
    mid = 0.5 * (st.low + st.hi) + move
    z = np.array([st.low - 1.0 + move, mid + cut - 0.125, mid + cut + 0.125, st.hi + 1.0 + move])
    shell = np.where((abs(p[:, 0] - R - wall) < 1.0e-7) & (abs(p[:, 1] - mid) < 4.0))[0]
    shell = shell[p[shell, 1].argsort()]
    y = p[shell, 1]
    stops = abs(y[:, None] - z).argmin(0)
    assert np.diff(stops).min() > 0
    ynew = np.interp(y, np.r_[y[0], y[stops], y[-1]], np.r_[y[0], z, y[-1]])
    p[shell, 1] = ynew

    def oriented(points):
        t = points[mesh["tri"]]
        a, b = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
        return a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]

    assert np.min(oriented(p) / oriented(mesh["pos"])) > 0.3
    a, b, c, e = stops
    return dict(mesh, pos=p), shell[a : b + 1], shell[c : e + 1], shell[a : e + 1]


def read(st, mesh, b, ground, channel):
    width = np.abs(np.diff(mesh["pos"][b, 1], axis=1)).sum()
    limits = replace(st, delta=width)
    return solve(limits, dict(mesh, bands=b, read=channel, ground=np.union1d(mesh["ground"], ground)))


def observe(st, mesh, bands, wall, move=0.0, cut=0.0, whole=False):
    m, lo, hi, full = split(mesh, st, wall, move, cut)
    joined = np.r_[lo, hi]
    result = []
    for region in bands:
        a = read(st, m, region, joined, lo)
        b = read(st, m, region, joined, hi)
        assert abs(a["volts"] - b["volts"]) < 1.0e-8
        item = [a["read_pC"], b["read_pC"], a["volts"]]
        if whole:
            c = read(st, m, region, full, full)
            bare = read(st, m, region, np.array([], int), full)
            item.extend([c["read_pC"], c["volts"], bare["pC"], bare["volts"]])
        result.append(item)
    a = np.array(result)
    if len(bands) == 3:
        cols = [0, 1, 3, 5] if whole else [0, 1]
        np.testing.assert_allclose(a[0, cols], a[1:, cols].sum(axis=0), atol=1.0e-7, rtol=0)
    return a


def risks(a):
    # Rows of K are readout channels and columns are charge densities.
    k = a[-2:, :2].T
    inv = np.linalg.inv(k)
    return k, float(np.linalg.cond(k)), float(np.linalg.norm(inv, np.inf))


def offset_error(k, shifts, peak=60.0, noise=1.0):
    # For a 2-D box, a linear signed error reaches an extreme at a corner.
    # Also test the centred matrix as well as both sampled axial offsets.
    inputs = np.array([[0, 0], [1, 0], [0, 1], [1, 1]], float) * peak
    bias = 0.0
    total = 0.0
    inv = np.linalg.inv(k)
    worst_noise = np.sum(abs(inv), axis=1) * noise
    for forward in [k, *shifts]:
        drift = abs(inputs @ (inv @ forward - np.eye(2)).T)
        bias = max(bias, float(np.max(drift)))
        total = max(total, float(np.max(drift + worst_noise)))
    return bias, total


def collect(scale=0.35, wall=2.0, spans=(-0.4, 0, 0.4)):
    st = case(2)
    d, b = folded(domain(st, scale=scale, wall=wall), st)
    records = []
    for cut in spans:
        a = observe(st, d, b, wall, cut=cut, whole=True)
        k, cond, bound = risks(a)
        shifts = []
        for move in (-0.1, 0.1):
            u = observe(st, d, b[1:], wall, move, cut)
            other = risks(u)[0]
            shifts.append(other.tolist())
        drift, worst = offset_error(k, shifts)
        print(
            scale,
            wall,
            cut,
            round(cond, 3),
            round(bound, 3),
            round(drift, 3),
            round(worst, 3),
            flush=True,
        )
        records.append(
            dict(
                wall=wall,
                scale=scale,
                split=cut,
                single=a.tolist(),
                matrix=k.tolist(),
                offset=shifts,
                condition=cond,
                bound=bound,
                drift=drift,
                worst=worst,
            )
        )
    return records


def tolerance():
    """Each entry tests -distance, 0 and +distance against one calibration."""
    st = case(2)
    cut = 1.1
    rows = []
    for scale in (0.3, 0.19):
        d, b = folded(domain(st, scale=scale, wall=2.0), st)

        def transfer(move):
            return risks(observe(st, d, b[1:], 2.0, move, cut))[0]

        k = transfer(0.0)
        for u in (1, 2, 5, 10, 20, 50, 100):
            drift, worst = offset_error(k, [transfer(-u * 1e-3), transfer(u * 1e-3)])
            rows.append([scale, cut, u, drift, worst])
    sheet("pickup-precision", "mesh split_mm shift_um placement_bias_uC_m2 combined_uC_m2", rows)
    return rows


def main():
    screen = collect(0.45, spans=np.round(np.arange(-1.2, 1.21, 0.1), 2))
    best = min(screen, key=lambda a: a["worst"])["split"]
    aligned = min(screen, key=lambda a: a["bound"])["split"]
    for thickness in (1.0, 1.5, 2.0, 2.5):
        screen += collect(0.30, thickness, spans=sorted({0.0, best, aligned}))
    screen += collect(0.19, spans=sorted({0.0, best, aligned}))
    save("pickup", dict(opt=float(best), aligned=float(aligned), sets=screen, precision=tolerance()))
    rows = []
    for s in screen:
        for b, row in enumerate(s["single"]):
            rows.append(
                [
                    s["wall"],
                    s["scale"],
                    s["split"],
                    b,
                    *row,
                    s["condition"],
                    s["bound"],
                    s["drift"],
                    s["worst"],
                ]
            )
    sheet(
        "pickup",
        "wall_mm mesh split_mm pattern lower_pC upper_pC split_V single_pC single_V total_pC bare_V condition max_density_error_per_pC placement_bias_uC_m2 combined_uC_m2",
        rows,
    )
    rows = []
    for s in screen:
        for move, mat in zip((-0.1, 0, 0.1), [s["offset"][0], s["matrix"], s["offset"][1]]):
            rows.append([s["wall"], s["scale"], s["split"], move, *np.ravel(mat)])
    sheet("pickup-shift", "wall_mm mesh split_mm axial_error_mm K00 K01 K10 K11", rows)


if __name__ == "__main__":
    main()
