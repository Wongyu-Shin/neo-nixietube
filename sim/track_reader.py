"""Recover the contrast of two sequential deposits through a grounded floor.

Work in pC and mm. Three independent sources are a newly negative patch,
the following strip at equal density, and a positive charge carried into the
run. A constant *total* charge can flow to the sheet during the run.
"""

import argparse
import json
from pathlib import Path

import numpy as np

from .contact3d import solve_volume
from .crosscheck import coefficients, rate_bound
from .feedback_report import csvfile, write
from .gallium import EPS0
from .patch_slide import CONTACTS, TIMES
from .sliding import Grid, Pose

PADS = ((-8.0, -2.0), (-1.6, 4.4), (4.8, 10.8))
SHIFTS = (0.0, -0.2, 0.2)
CENTRES = (0, 1, 2, 3, 4)
FLOORS = {"moving": 6.0, "medium": 3.0, "near": 2.0, "thin": 1.4}


def fraction(coords, lower, upper, step):
    """Exact integration of a rectangle over piecewise-constant dual cells."""
    return (
        np.maximum(
            0,
            np.minimum(coords + step / 2, upper) - np.maximum(coords - step / 2, lower),
        )
        / step
    )


def footprints(m, dx=0.0):
    fy = fraction(m.y, -6, 6, m.step)
    mask = np.stack(
        [np.outer(fraction(m.x, a + dx, b + dx, m.step), fy) for a, b in PADS]
    )
    assert np.allclose(mask.sum(axis=(1, 2)) * m.step**2, 72)
    assert np.max(mask.sum(0)) < 1 + 1e-8
    return mask


def bottom_c(m):
    # The layer adjacent to the grounded floor is air.
    assert m.pad >= 1 and m.z[0] < -m.stack.glass - m.stack.film
    return m.step**2 / (m.z[1] - m.z[0])


def weighting(m, mask):
    # Unit Dirichlet data at a pad, zero potential on all other surfaces
    # of the box. This first response contains no floating droplet yet.
    coords = np.nonzero((mask > 0) & (m.y[None, :] < 0))
    nodes = np.column_stack([*coords, np.ones_like(coords[0])])
    return solve_volume(m, nodes, bottom_c(m) * mask[coords])


def response(scene, potentials):
    # Induced pad charges for arbitrary free-wall charges plus one pC
    # of net charge. The half-domain contains only half the net charge.
    free = scene.grid.wall[scene.free]
    i, j, k = free.T
    a, b, c = scene.metal.T
    wm = potentials[:, c, a, b]
    wf = potentials[:, k, i, j]
    u = wm @ scene.constraint[:, 0] / scene.cap
    return -2 * (wf - wm @ scene.constraint[:, 1:] - np.outer(u, scene.w)), -u


def direct(scene, masks, charge, net):
    """Independent all-node Poisson solve, then a flux sum over the bottom."""
    m = scene.grid.model
    v = (net / 2 - scene.w @ charge) / scene.cap
    mobile = scene.constraint[:, 0] * v - scene.constraint[:, 1:] @ charge
    assert abs(2 * (mobile.sum() + charge.sum()) - net) < 1e-8
    coords = np.vstack([scene.metal, scene.grid.wall[scene.free]])
    full = solve_volume(m, coords, np.r_[mobile, charge] / EPS0)
    i, j, k = scene.metal.T
    assert np.max(abs(full[k, i, j] - v / EPS0)) < 1e-6
    return -EPS0 * bottom_c(m) * np.einsum("axy,xy->a", masks, full[1])


def advance(scene, links, top, q, dt):
    # Affine Chebyshev propagation. Every polynomial T_n evaluates to one
    # on the constant component (equivalent to a zero rate), so the source
    # due to the fixed net charge belongs in every recurrence, not just T_1.
    n = len(q)
    coef = coefficients(top, dt)[:, None, None, :]
    source = scene.w / (2 * EPS0 * scene.cap)

    def step(x):
        v = (scene.H @ x.reshape(n, -1)).reshape(x.shape)
        v[:, :, 2::3] -= source[:, None, None]
        for i, lap in enumerate(links):
            v[:, i] = lap @ v[:, i]
        return x - (0.002 / top) * v

    a = q
    b = step(a)
    out = coef[0] * a + coef[1] * b
    for c in coef[2:]:
        a, b = b, 2 * step(b) - a
        out += c * b
    return out


def run(folder, label, *, depth=None, centres=CENTRES, case=None):
    h, radius, border = {
        **{k: (0.2, 14, 6) for k in FLOORS},
        "refined": (0.125, 14, 6),
        "expanded": (0.2, 18, 8),
        "between": (0.2, 14, 6),
    }[label]
    shifts = SHIFTS if label in FLOORS else (0.0,)
    times = TIMES if label in (*FLOORS, "between") else TIMES[::2]
    contacts = CONTACTS if label in (*FLOORS, "between") else (0.5,)
    if label == "between":
        times = np.sqrt(np.maximum(TIMES[:-1], 0.0125) * TIMES[1:])
    if case is not None:
        shifts, times, contacts = (0.0,), np.array([0.0, 0.5]), (0.5,)
    g = Grid(
        step=h,
        duration_mm=max(centres) + 6,
        length=4 + border,
        right=2 + border,
        width=border,
        radius=radius,
        below=FLOORS.get(label, 6.0) if depth is None else depth,
    )
    m = g.model
    masks = np.concatenate([footprints(m, d) for d in shifts])
    potentials = np.stack([weighting(m, v) for v in masks])
    x, y = g.xy.T
    square = (x < -2.6) & (x > -6.6) & (y > -2)
    runway = (x >= -2.6) & (y > -2)
    assert abs(2 * h * h * square.sum() - 16) < 1e-8
    q = np.zeros((g.size, len(contacts), 3 * len(times)))
    prev = g.footprint(-6)
    swept = np.zeros(g.size, bool)
    dt = h * np.repeat(times, 3)
    top = rate_bound(m)
    initial = Pose(g, -6, factor=False)
    first = response(initial, potentials)[1]
    err = np.max(abs(direct(initial, masks, np.zeros(len(initial.free)), 1) - first))
    del initial
    rows = []
    for n in range(1, g.steps + 1):
        at = round(n * h - 6, 6)
        scene = Pose(g, at, factor=False)
        fresh = prev & ~scene.wet
        assert not (swept & fresh).any()
        swept |= fresh
        q[scene.wet] = 0
        q[fresh & square, :, 0::3] -= h * h / 16
        q[fresh & runway, :, 1::3] -= h * h / 16
        prev = scene.wet
        free = scene.free
        links = [scene.conductance(c) for c in contacts]
        if at not in centres:
            q[free] = advance(scene, links, top, q[free], dt)
            continue
        z = advance(scene, links, top, q[free], dt / 2)
        assert at < 0 or np.all(swept[square])
        weights, net = response(scene, potentials)
        # Verify all electrodes and offsets at each reported pose using
        # a physical combination of charges at nonzero net system charge.
        col = z[:, len(contacts) // 2, 3:6] @ np.array([93.0, -7.1, 6.8])
        test = direct(scene, masks, col, 6.8)
        err = max(err, np.max(abs(test - weights @ col - net * 6.8)))
        assert err < 1e-8
        source = weights @ z.reshape(len(z), -1)
        sig = source.reshape(len(shifts), 3, len(contacts), len(times), 3)
        sig[:, :, :, :, 2] += (net - first).reshape(len(shifts), 3, 1, 1)
        for i, contact in enumerate(contacts):
            for j, ms in enumerate(times):
                sl = slice(3 * j, 3 * j + 3)
                qj = z[:, i, sl]
                row = dict(
                    x=at,
                    contact=CONTACTS.index(contact),
                    t=float(ms),
                    Q=(-2 * qj.sum(0)).tolist(),
                    local=(-2 * qj[square[free]].sum(0)).tolist(),
                    pads=sig[:, :, i, j, :].tolist(),
                )
                rows.append(row)
        print(label, at, "flux error", float(err), flush=True)
        if n != g.steps:
            q[free] = advance(scene, links, top, z, dt / 2)
    (folder / ("read-" + (case or label) + ".json")).write_text(
        json.dumps(
            dict(
                before=first.reshape(len(shifts), 3).tolist(),
                error=float(err),
                rows=rows,
            ),
            allow_nan=False,
        )
    )
    return rows


def collect(folder):
    out = {}
    table = []
    for group in (*FLOORS, "expanded", "refined", "between"):
        data = json.loads((folder / ("read-" + group + ".json")).read_text())
        if group in ("moving", "expanded", "refined"):
            compare = folder / ("patch-" + group + ".json")
            ref = json.loads(compare.read_text())
            for a, b in zip(data["rows"], ref, strict=True):
                assert (a["x"], a["contact"], a["t"]) == (b["x"], b["contact"], b["t"])
                for key in ("Q", "local"):
                    assert np.max(abs(100 * np.array(a[key][:2]) - b[key])) < 1e-7
        out[group] = data
        for r in data["rows"]:
            for s, matrix in enumerate(r["pads"]):
                for i, name in enumerate(("patch", "next", "initial")):
                    table.append(
                        dict(
                            model=group,
                            depth_mm=FLOORS.get(group, 6.0),
                            shift_mm=SHIFTS[s],
                            x_mm=r["x"],
                            edge_mm=CONTACTS[r["contact"]]
                            if r["contact"] != 2
                            else "open",
                            scaled_ms_per_mm=r["t"],
                            source=name,
                            negative_wall=r["Q"][i],
                            negative_patch=r["local"][i],
                            pad_A=matrix[0][i],
                            pad_B=matrix[1][i],
                            pad_C=matrix[2][i],
                        )
                    )
    write("reader", out)
    csvfile("reader", table)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument(
        "groups",
        nargs="+",
        choices=(*FLOORS, "refined", "expanded", "between", "collect"),
    )
    args = parser.parse_args()
    for group in args.groups:
        if group == "collect":
            collect(args.folder)
        else:
            run(args.folder, group)
