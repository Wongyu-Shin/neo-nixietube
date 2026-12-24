"""Odd port perturbations of a symmetric conducting drop.

A shorted pair and centred patch are even under x -> -x. Transferring
charge between caps and shifting the drop along the track are odd. The
latter responses must include modes the equilibrium itself does not excite.
"""

from dataclasses import replace
import numpy as np
from .shell_surface import Cell


def transfer(base, other, z):
    p, ell = base.mesh.columns(base.mesh.degree, base.mesh.side)
    src = {(p[k], ell[k]): v for k, v in zip(base.free, z[:-1], strict=True)}
    m, n = other.mesh.columns(other.mesh.degree, other.mesh.side)
    return np.r_[[src.get((m[k], n[k]), 0.0) for k in other.free], z[-1]]


def reflection(base, angle=0.0):
    if hasattr(base, "reflection"):
        return base.reflection(angle)
    mesh = replace(base.mesh, even=False, phi=2 * base.mesh.phi)
    return Cell(base.v, base.pair, base.sd, base.wall, mesh, base.gamma, angle)


def port(main, z, a, b):
    """Odd tangent at a centred stationary point. One-sided pressure would
    give the wrong capacitance because the charge also moves the surface."""
    s = main.shape(z[:-1])
    e = main.field(s)
    charge = np.sqrt(z[-1]) * 100
    J, dz = main.variation(s, e, charge**2)
    m, _ = main.mesh.columns(main.mesh.degree, main.mesh.side)
    odd = (m[main.free] % 2) == 1
    eo, ev = np.flatnonzero(odd), np.flatnonzero(~odd)
    norm = np.sqrt(main.normal)
    scale = J / norm[:, None] / norm[None, :]
    sym = 0.5 * (scale.T + scale)
    even = np.linalg.eigvalsh(sym[np.ix_(ev, ev)])
    anti = np.linalg.eigvalsh(sym[np.ix_(eo, eo)])
    ds = np.zeros_like(dz)
    dp = np.zeros_like(dz)
    jac = J[np.ix_(eo, eo)] * main.energy
    # At fixed shape, move the drop without moving the patch in lab coordinates.
    dx = (b.theta - a.theta) * main.v.orbit
    lo = a.field(s)
    hi = b.field(s)
    force = (hi.gradient - lo.gradient) * (charge**2 / dx)
    ds[eo] = np.linalg.solve(jac, -force[eo])
    dq = dz * charge
    dp[eo] = np.linalg.solve(jac, dq[eo])
    cap = e.charge[1]
    slope = charge * (hi.charge[0] - lo.charge[0]) / dx
    relaxed = slope + dq @ ds
    slow = cap + dq @ dp
    return dict(
        q=charge,
        c=cap,
        g=slope,
        slow=slow,
        relaxed=relaxed,
        k=slope**2 / cap,
        kSlow=relaxed**2 / slow,
        e=even[0],
        odd=anti[0],
        odd2=anti[1],
        off=np.max(abs(dz[ev])),
        asym=np.max(abs(dz[eo])),
        residual=np.max(abs(e.surface[0] - e.voltage[0])) * charge,
        v=charge * e.voltage[0],
        p=e.pressure.max() * charge**2,
    )


def fixed(f, q, init=None, xtol=1e-10):
    """Find a nearby root at prescribed charge using monotone residual steps.
    Reject singular field solves and steps crossing the wall. A failure to
    find a root by this scheme does not establish absence of equilibrium.
    """
    import warnings
    from scipy.linalg import LinAlgWarning

    if q < 0 or not np.isfinite(q):
        raise ValueError("Expected magnitude of charge")

    def check(test):
        curve = f.shape(test[:-1])
        if (
            np.min(curve.radius) <= 0.0
            or max(curve.radius.max(), curve.coeff @ f.tip) >= 1 + f.v.gap / f.v.a
        ):
            raise ArithmeticError("Trial shape reaches the limiting radius")

    z = np.zeros(len(f.normal) + 1) if init is None else init.copy()
    z[-1] = q**2 / 1e4
    with warnings.catch_warnings():
        warnings.simplefilter("error", LinAlgWarning)
        for _ in range(26):
            check(z)
            try:
                y, J = f.system(z, 0)
            except (np.linalg.LinAlgError, LinAlgWarning) as exc:
                raise ArithmeticError("Singular field matrix") from exc
            if max(abs(y[:-1])) < xtol:
                return z
            delta = -np.linalg.solve(J[:-1, :-1], y[:-1])
            step = 1.0
            while step >= 1.0e-4:
                test = z.copy()
                test[:-1] += step * delta
                if np.max(test[:-1] @ f.h[f.free]) * f.v.a < 0.99 * f.v.gap:
                    try:
                        check(test)
                        if np.linalg.norm(f.residual(test, 0.0)[:-1]) < np.linalg.norm(
                            y[:-1]
                        ):
                            break
                    except (ArithmeticError, LinAlgWarning, np.linalg.LinAlgError):
                        pass
                step *= 0.5
            else:
                raise ArithmeticError("No admissible descent step")
            z = test
    raise ArithmeticError("Shape solve did not converge")
