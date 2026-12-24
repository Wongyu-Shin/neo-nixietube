"""Map electric traction onto an angle grid for the interactive model.
The pressure table is recomputed from multipoles, never from RGB values.
"""

import json
from struct import pack
import numpy as np
from .shell_files import APP, LAB, save, table
from .shell_trials import Cell, Plane, Vessel, Pair, THIN, TEST, reaction
from .shell_field import EPS
from .shell_stress import basis

LAT = 224
QUARTER = 28


def angles(z, phi, mesh):
    """Evaluate normalised modes and their two tangent derivatives.
    Reflection symmetry removes m=1, so the gradients at both poles vanish.
    """
    k = max(mesh.degree, mesh.modes.order)
    h = max(mesh.side, mesh.modes.ms)
    t = basis(z, k, h)
    sin = np.sqrt(np.maximum(1 - z * z, 0))
    den = np.where(sin > 0, sin, np.inf)
    p, q = mesh.columns(mesh.degree, mesh.side)
    m, ell = mesh.columns(mesh.modes.order, mesh.modes.ms)
    cp = np.cos(p[:, None] * phi)
    norm = np.sqrt(
        np.maximum((q * q - p * p) * (2 * q + 1) / np.maximum(2 * q - 1, 1), 0)
    )
    dt = (q[:, None] * z * t[p, q] - norm[:, None] * t[p, np.maximum(q - 1, 0)]) / den
    return t, p, q, cp, dt, -p[:, None] * np.sin(p[:, None] * phi), m, ell, den


def field(f, z, nt=LAT, npq=QUARTER, angles_at=None):
    s, e = f.residual(z, 0.0, True)
    a = f.v.a
    th = np.linspace(0, np.pi, nt + 1)
    ph = np.linspace(0, np.pi / 2, npq + 1)
    if angles_at is not None:
        th, ph = angles_at
    x = np.cos(th)
    t, p, q, cp, dt, dp, m, ell, den = angles(x, ph, f.mesh)
    u = (t[p, q].T * s.coeff) @ cp
    slope = (dt.T * s.coeff) @ cp
    cross = ((t[p, q] / den).T * s.coeff) @ dp
    sec = np.sqrt(1 + (slope * slope + cross * cross) / (u * u))
    out = (ell + 1) * f.scale * e.moments[:-1, 0]
    inc = ell * e.incident[:-1, 0]

    def eval_column(j):
        powers = u[:, j] ** np.arange(f.mesh.modes.order + 1)[:, None]
        phi = np.cos(m * ph[j])
        term = out[:, None] / (powers[ell] * u[:, j]) - inc[:, None] * powers[ell]
        return phi @ (t[m, ell] * term)

    amp = np.column_stack([eval_column(j) for j in range(len(ph))])
    charge = np.sqrt(z[-1]) * 100
    electric = amp * sec * charge / (f.v.unit * a * u)
    pressure = 0.5e-3 * EPS * f.v.liquid * electric**2
    return (u - 1) * a * 1e3, pressure


def cases(items):
    for name in ("point", "wide", "early", "sheet"):
        f = None
        for key, r in items.items():
            if not key.startswith(name):
                continue
            if f is None:
                cls = Plane if r["flat"] else Cell
                mesh = TEST if name == "point" else THIN
                f = cls(
                    Vessel(gap=r["gap"], wall=r["wall"]),
                    Pair(r["r"], r["space"]),
                    r["sd"],
                    -1.0,
                    mesh,
                )
                p, q = mesh.columns(mesh.degree, mesh.side)
            values = {(m, n): v for m, n, v in r["coeff"]}
            state = np.r_[
                [values.get((p[j], q[j]), 0.0) for j in f.free],
                (r["charge"] / 100) ** 2,
            ]
            yield name, key, f, state, r


def build():
    data = json.loads((APP / "shapes.json").read_text())
    rows = []
    packed = []
    for name, key, f, state, r in cases(data):
        height, pressure = field(f, state)
        stats = reaction(f, state)
        j, k = np.unravel_index(np.argmax(pressure), pressure.shape)
        # Independently interpolate the field on the same interior angular
        # quadrature as the energy solve, then refine the map maximum.
        ang = np.arccos(f.h[1].reshape(-1, f.mesh.phi)[:, 0] / np.sqrt(3))
        azi = np.pi * (np.arange(f.mesh.phi) + 0.5) / (2 * f.mesh.phi)
        observed = field(f, state, angles_at=(ang, azi))[1]
        expected = f.residual(state, 0.0, True)[1].pressure * r["charge"] ** 2
        err = max(abs(observed.ravel() - expected))
        if err > 1.0e-6:
            raise ArithmeticError(key, err)

        def target(pt):
            return -field(f, state, angles_at=(pt[:1], pt[1:]))[1][0, 0]

        from scipy.optimize import minimize

        init = np.array([np.pi * j / LAT, np.pi * k / (2 * QUARTER)])
        best = minimize(
            target, init, method="L-BFGS-B", bounds=[(0, np.pi), (0, np.pi / 2)]
        )
        loc = best.x if best.fun <= target(init) else init
        peak = -target(loc)
        radius = field(f, state, angles_at=(loc[:1], loc[1:]))[0][0, 0] + f.v.a * 1000
        lateral = radius * np.sin(loc[0])
        if peak < stats["peak"] - 1.0e-5:
            raise ArithmeticError("Pressure peak not found")
        low = float(pressure.min())
        pair = np.stack([height * 640.0, pressure * 64.0], axis=-1)
        if (
            abs(height[0, 0] - r["depth"]) > 1.0e-5
            or peak - pressure.max() > max(0.01, peak * 0.005)
            or abs(pair[:, :, 0]).max() > 32767
            or pair[:, :, 1].max() > 65535
        ):
            raise ArithmeticError(key, peak, stats["peak"])
        encoded = np.empty_like(pair, dtype="<u2")
        encoded[:, :, 0] = np.round(pair[:, :, 0]).astype("<i2").view("<u2")
        encoded[:, :, 1] = np.round(pair[:, :, 1]).astype("<u2")
        packed.append(encoded.tobytes())
        rows.append(
            dict(
                group=name,
                key=key,
                index=len(rows),
                a=r["a"],
                orbit=r["ell"],
                gap=r["gap"],
                thickness=r["wall"],
                q=r["charge"],
                sd=r["sd"],
                minimum=low,
                maxPressure=peak,
                stretch=r["depth"],
                dx=height.max(),
                back=height.min(),
                polar=pressure[0, 0],
                at=lateral,
                azimuth=np.degrees(loc[1]),
                gridError=err,
                screen=pressure.max(),
                **stats,
            )
        )
    lab = LAB / "metal-shell-map.bin"
    lab.write_bytes(pack("<4sIII", b"NSE1", LAT, QUARTER, len(rows)) + b"".join(packed))
    table("map", rows)
    save(
        "mesh",
        dict(latitude=LAT, quarter=QUARTER, cases=rows, length=lab.stat().st_size),
    )


if __name__ == "__main__":
    build()
