"""Independent readout via electrostatic attraction after separation.

A fixed-gas, fixed-charge comparison to the two-channel electrical result.
Flux across horizontal sections vs derivative of FEM energy with fixed
lower body and a movable upper plate. Force reported as positive attraction.
"""

from dataclasses import replace
from math import pi
import numpy as np
from .charge import EPS
from .contactbench import Test, EDGES, FACES, mesh, bead, elements, solve, disk
from .swirlcheck import sheet
from . import save


def vertical_stress(m, s, zs, radius=2.5):
    # Axial force on the upper assembly. The distant grounded cylinder has
    # no axial shear. Remove the small axial traction on its upper lid.
    tri = m["tri"]
    xy = m["pos"][tri]
    x, z = xy.transpose(2, 0, 1)
    used = (z.max(1)[:, None] >= zs).any(1)
    x, z, t = x[used], z[used], tri[used]
    a, b = np.roll(x, -1, 1), np.roll(z, -1, 1)
    # Element gradients by independent plane fit in V/mm.
    n = EDGES.index(radius)
    values = s["pair"][:, :n] @ s["area"][:n]
    e = np.linalg.solve(np.stack([x, z, np.ones_like(x)], 2), values[t, None])[:, :2, 0]
    stress = pi * EPS * 1e9 * (e[:, 1] ** 2 - e[:, 0] ** 2) / 2

    def flux(cut):
        hit = ((z < cut) & (b >= cut)) | ((z >= cut) & (b < cut))
        i, j = np.where(hit)
        xx = x[i, j] + (a[i, j] - x[i, j]) * (cut - z[i, j]) / (b[i, j] - z[i, j])
        assert np.array_equal(i[::2], i[1::2])
        widths = abs(np.diff(xx.reshape(-1, 2) ** 2, axis=1).ravel())
        np.testing.assert_allclose(widths.sum(), x.max() ** 2, rtol=1e-8)
        return stress[i[::2]] @ widths

    return np.array([flux(c) for c in zs]) - flux(z.max())


def measure(c, delta=0.08):
    work = []
    for step in (-delta, delta):
        setting = replace(c, gap=c.gap + step)
        m = mesh(setting)
        elem = elements(setting, m)
        work.append([disk(solve(m, elem, kind))["energy"] for kind in FACES])
    derivative = np.diff(work, axis=0)[0] / (2 * delta)
    m = mesh(c)
    elem = elements(c, m)
    rows = []
    z = bead(c.mass, c.angle).height + c.gap * np.linspace(0.28, 0.72, 11)
    for kind, f in zip(FACES, derivative):
        s = solve(m, elem, kind)
        h = vertical_stress(m, s, z)
        rows.append([kind, c.scale, c.gap, delta, f, h.mean(), h.min(), h.max(), h.mean() / f - 1])
    return rows


def export():
    rows = []
    for scale, delta in [(1, 0.08), (0.65, 0.08), (0.5, 0.08), (0.5, 0.04)]:
        rows.extend(measure(Test(scale=scale), delta))
    sheet(
        "contact-force",
        "electrodes scale gap_mm halfstep_mm energy_nN stress_nN min_nN max_nN relative_difference",
        rows,
    )
    save("contactForce", {row[0]: [round(float(q), 5) for q in row[4:]] for row in rows[-len(FACES) :]})


if __name__ == "__main__":
    export()
