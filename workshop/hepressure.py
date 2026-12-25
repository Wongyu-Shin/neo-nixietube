"""Pressure loss by permeation through a cylindrical glass side wall only.

Per centimetre of tube, the gas capacity is πr². The capacity of a
concentric ring of glass is S times its volume. The state is a gas
pressure, or the concentration/S expressed as that pressure, in units
of the initial gas pressure. The outer noble gas partial pressure is zero.
"""

from math import pi, log
import numpy as np
from scipy.linalg import eigh_tridiagonal as eigen

from .swirlcheck import sheet

# SLAC ACD PMT helium note, pp. 2–3. k, D at 25 °C in cm²/s.
GLASS = {
    "He · 7740": (7.6e-11, 1.5e-8),
    "He · 7052 / 7056": (5e-12, 1e-9),
    "Ne · 7740": (7.6e-15, 3.0e-12),
    "Ne · 7052 / 7056": (1.2e-15, 4.8e-13),
}
TIME = np.r_[0, 1, 7, 30, 90, 180, 365.25 * np.arange(1, 11)]
DAY = 86400.0


def history(days, glass="He · 7740", n=128, inner=0.9, outer=1.1):
    k, d = GLASS[glass]
    s = k / d
    # Resolve the thin initial diffusion layer, particularly for neon.
    xi = np.linspace(0.0, 1.0, n + 1)
    edges = inner + (outer - inner) * (
        xi if d > 1.0e-10 else 0.04 * xi + 0.96 * np.sin(xi * pi / 2.0) ** 2
    )
    r = np.r_[inner, (edges[:-1] + edges[1:]) * 0.5, outer]
    capacity = np.r_[pi * inner**2, pi * s * np.diff(edges**2)]
    # G=(2π k L)/log(r2/r1), with L=1 cm.
    g = 2 * pi * k / np.diff(np.log(r))
    damping = (g + np.r_[0.0, g[:-1]]) / capacity
    interaction = -g[:-1] / np.sqrt(capacity[:-1] * capacity[1:])
    lam, modes = eigen(damping, interaction, lapack_driver="stev")
    assert np.all(lam > 0)
    # Diagonalize C^(-1/2) K C^(-1/2) in symmetric variables sqrt(C)P.
    t = np.atleast_1d(days) * DAY
    decay = np.exp(-np.outer(lam, t))
    initial = modes[0] * np.sqrt(capacity[0])
    vec = modes @ (initial[:, None] * decay)
    state = vec / np.sqrt(capacity)[:, None]
    gas = state[0]
    in_glass = (capacity[1:] @ state[1:]) / capacity[0]
    released = (
        g[-1]
        / capacity[0]
        * ((modes[-1] * initial / np.sqrt(capacity[-1]) / lam) @ (-np.expm1(-np.outer(lam, t))))
    )
    np.testing.assert_allclose(gas + in_glass + released, 1.0, atol=5.0e-8, rtol=0.0)
    assert np.min(state) > -1.0e-8 and np.max(state) < 1.0 + 1.0e-8
    return np.minimum(gas, 1.0), np.maximum(in_glass, 0.0), np.maximum(released, 0.0)


def storage():
    out = []
    rows = []
    for tag, (k, d) in GLASS.items():
        tau = 0.9**2 * log(1.1 / 0.9) / (2 * k) / DAY / 365.25
        ref = history(TIME, tag)
        for n in (32, 64, 128):
            gas, wall, escaped = history(TIME, tag, n=n)
            for t, a, b, c, e in zip(TIME, gas, wall, escaped, gas - ref[0]):
                rows.append([tag, k, d, n, t, a, b, c, e * 101325])
        out.append(
            dict(
                tag=tag,
                k=k,
                d=d,
                tau=round(tau, 2),
                retained=ref[0].round(10).tolist(),
                wall=ref[1].round(10).tolist(),
                escaped=ref[2].round(10).tolist(),
            )
        )
    sheet(
        "he-pressure",
        "glass k_cm2_s D_cm2_s cells days gas_fraction absorbed_fraction escaped_fraction delta_vs128_Pa",
        rows,
    )
    return dict(time=TIME.tolist(), types=out)
