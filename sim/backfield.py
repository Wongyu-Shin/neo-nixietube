"""Electrostatic energy on the edges of the solved glass/gas grid."""

import numpy as np
import contourpy

from .backing import settings
from .contact3d import volume
from .gallium import EPS0
from .feedback_report import write


def split(m, v, gap):
    dz = np.diff(m.z)
    centre = m.z[:-1] + dz / 2
    layers = np.select(
        [centre > 0, centre > -0.15, centre > -0.15 - gap, centre > -1.0 - gap],
        [0, 1, 2, 3],
        default=4,
    )
    eps = np.where(np.isin(layers, [1, 3]), 4.6, 1.0)
    # pF/mm times squared voltage times mm is pJ.
    vertical = (np.diff(v, axis=0) ** 2).sum((1, 2)) * m.step**2 / dz
    lateral = sum((np.diff(v, axis=axis) ** 2).sum((1, 2)) for axis in [1, 2])
    power = 0.5 * EPS0 * eps * (vertical + (lateral[:-1] + lateral[1:]) * 0.5 * dz)
    return np.bincount(layers, power, minlength=5)


def run(index):
    cfg = settings()["gap" + str(index)]
    gap = cfg["backing"][0]
    a = volume(**cfg)
    m = a["model"]
    parts = split(m, a["phi"], gap)
    error = float(abs(parts.sum() - a["energy_pJ"]))
    assert error < 1.0e-6
    v = a["phi"][:, :, m.ny // 2].copy() * 100.0 / a["area"]
    # Lines in mm relative to the centre of the drop. SVG applies the crop.
    x = abs(m.x + 2.5) < 10
    field = contourpy.contour_generator(x=m.x[x], y=m.z, z=v[:, x])
    lines = []
    for level in np.arange(25, 451, 25):
        for line in field.lines(-float(level)):
            lines.append(dict(volts=int(level), xy=line.round(4).tolist()))
    print(gap, parts.round(2), round(100 * parts[0] / parts.sum(), 2), error)
    return dict(gap=gap, pJ=parts.tolist(), error=error, lines=lines)


if __name__ == "__main__":
    write("backfield", [run(i) for i in range(8)])
