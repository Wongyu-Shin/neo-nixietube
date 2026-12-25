"""Check the normalized field against the exact two-wire potential.
Dirichlet data on the four outer sides, reflected faces at the wire ends.
This checks the field stencil and cylindrical electrode representation.
"""

import numpy as np
import sys
from pathlib import Path
from .electro import laplace
from . import save
from .wire import standard


def test(folder, h, D=1.5, r=0.2, bias=0.35):
    # Infinite wires along z. Pair of image lines inside the cylinders.
    f = np.sqrt((D / 2) ** 2 - r**2)
    u = np.arccosh(D / (2 * r))
    y, x = np.mgrid[-round(4 / h) : round(4 / h) + 1, -round(4 / h) : round(4 / h) + 1] * h
    a = np.sqrt((x + D / 2) ** 2 + y * y) <= r + bias * h
    b = np.sqrt((x - D / 2) ** 2 + y * y) <= r + bias * h
    known = 0.5 + np.log(((x + f) ** 2 + y * y) / ((x - f) ** 2 + y * y)) / (4 * u)
    known[a] = 0
    known[b] = 1
    metal = a | b
    metal[:, [0, -1]] = True
    metal[[0, -1]] = True
    value = np.where(metal, known, 0.5)
    n = 17
    phi = np.tile(value, (n, 1, 1))
    err = laplace(folder, np.tile(metal, (n, 1, 1)).astype(np.uint8), phi)
    assert np.ptp(phi, axis=0).max() < 2e-6
    sol = phi[n // 2]
    flux = sum(np.roll(sol, i, axis=j)[a].sum() for i in [-1, 1] for j in [0, 1])
    central = (np.hypot(x - D / 2, y) > 0.35) & (np.hypot(x + D / 2, y) > 0.35)
    delta = np.abs(sol - known)[central]
    return dict(
        h=h,
        bias=bias,
        flux=flux,
        exact=np.pi / u,
        error=flux / (np.pi / u) - 1,
        worst=delta.max(),
        rms=np.sqrt(np.mean(delta**2)),
        final=err[-1] * 1e9,
    )


if __name__ == "__main__":
    results = [
        standard(test(Path(sys.argv[1]), h)) for h in (0.25, 1 / 6, 0.125, 0.1, 0.0625, 0.05, 0.03125)
    ]
    print(results)
    save("fieldcheck", results)
