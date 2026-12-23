"""Forces along two straight rails. Static first release and a separate
quasi-static translation ansatz, with no bulk viscous stress or oxide yield.
"""

from dataclasses import replace
import numpy as np
from scipy.optimize import root
from .rail_cap import Spec, RAD
from .gallium import ANGLES


def reference(kind="af", **kw):
    a, r = ANGLES[kind]
    return Spec(angle=(a + r) * 0.5, **kw)


def peak(values):
    """Sub-sample estimate of a smooth periodic maximum."""
    i = values.argmax()
    left, c, right = values[i - 1], values[i], values[(i + 1) % len(values)]
    return (
        c
        if 2 * c <= left + right
        else c + (left - right) ** 2 / (8 * (2 * c - left - right))
    )


def support(theta, kind):
    return min(ANGLES[kind][0] - peak(theta), -peak(-theta) - ANGLES[kind][1])


def bound(p, width, kind):
    adv, rec = ANGLES[kind]
    diff = np.cos(rec * RAD) - np.cos(adv * RAD)
    ratio = p.gamma * width * diff / (p.mass * p.gravity)
    return np.arcsin(ratio) / RAD if ratio <= 1 else None


def law(g, b, kind, eta):
    # The surface normal to the footprint within the unrolled cylinder
    # has axial component -s'/|r'|. Positive values are on the advancing side.
    ds, dy = (g.dt @ (g.dir * b[:, None])).T
    v = -ds / np.hypot(ds, dy)
    a, r = np.cos(np.array(ANGLES[kind]) * RAD)
    f = v if eta is None else v * np.sqrt((1 + eta**2) / (eta**2 + v**2))
    return 0.5 * (r + a) - 0.5 * (r - a) * f


def slide(g, kind, eta=None, check=False):
    """Solve volume, zero axial first moment, normal pressure, wall force,
    and unit gravity simultaneously. Contact law enters the virtual work
    at each trial surface. It is NOT a position-dependent energy density.
    """
    p = g.p
    a = g.a0.ravel()

    def f(q):
        a = q[:-2]
        incline = q[-1]
        g.G = p.beta * np.array([0, -np.sin(incline), np.cos(incline)])
        g.p0 = q[-2]
        z, d = g.expand(a)
        g.dc = law(g, z[0], kind, eta)
        _, grad = g.eval(a)
        vol, m = g.geometry(z)[9:11]
        return np.r_[grad, vol - g.half, m[1] / g.r0]

    guess = bound(p, g.audit(g.expand(a)[0])["swept"], kind) * RAD
    result = root(f, np.r_[a, g.p0, guess], method="hybr", options={"xtol": 1e-9})
    g.grad = max(abs(f(result.x)))
    g.iter = result.nfev
    g.a0 = result.x[:-2].reshape(g.N + 1, g.M)
    if check:
        print(result.message, result.nfev, g.grad)
    if g.grad > 1e-6:
        raise ArithmeticError("translation root")
    return g.expand(g.a0)[0], result.x[-1] / RAD


def pinned(g, kind):
    """First contact angle to touch either prescribed endpoint.
    Keep the entire level footprint fixed. Solve for shape and tilt together.
    """
    p = g.p
    fixed = g.a0[0].copy()

    def f(q):
        g.G = replace(p, tilt=q[-1] / RAD).vector
        g.p0 = q[-2]
        a = np.r_[fixed, q[:-2]]
        _, grad = g.eval(a)
        z, _ = g.expand(a)
        x, _, _, wall, _, _, j, mag, _, vol, *_ = g.geometry(z)
        cos = np.einsum("ij,ij->i", j[0] / mag[0, :, None], -wall)
        ca = np.arccos(np.clip(cos, -1.0, 1.0)) / RAD
        return np.r_[grad[g.M :], vol - g.half, RAD * support(ca, kind)]

    guess = 0.6 * RAD * bound(p, g.audit(g.expand(g.a0)[0])["swept"], kind)
    g.G = replace(p, tilt=guess / RAD).vector
    g.solve(g.a0, pinned=True, n=g.N, m=g.M, maxiter=240, cycles=2)
    sol = root(f, np.r_[g.a0[1:].ravel(), g.p0, guess], options={"xtol": 1e-9})
    g.grad = max(abs(f(sol.x)))
    g.iter = sol.nfev
    g.a0 = np.r_[fixed, sol.x[:-2]].reshape(g.N + 1, g.M)
    if g.grad > 1e-6 or sol.x[-1] < 0:
        raise ArithmeticError(("pinned root", g.grad, sol.x[-1] / RAD, sol.message))
    return g.expand(g.a0)[0], sol.x[-1] / RAD
