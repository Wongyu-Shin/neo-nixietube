"""An alternative to extrapolating the pinned transfer function.

Fixed reference fluid mass, gravity, full area of the disturbed interface,
a rate-independent moving contact angle window and magnetic damping. The
potential-flow projection and electromagnetic field stay at their *initial*
geometry. This is a sensitivity test for loss and saturation of resonance,
not a free-boundary Navier-Stokes solver.

The discrete gradient of graph area enforces an energy budget through both
sticking and sliding; the contact force is a bounded scalar multiplier.
"""

from math import pi
import numpy as np
from .counter import pack, UPPER, LOWER, Basin


def motion(g, hz, rms, loss=0.005, count=24, per=160, cycles=40, free=0, area=True):
    b = g.b
    dt = 1.0 / (hz * per)
    w = hz * 2 * pi
    t = (np.arange((cycles + free) * per) + 0.5) * dt
    drive = np.cos(t * w)
    drive[cycles * per :] = 0.0
    loads = drive[:, None] * (g.force[:count] * w * rms * np.sqrt(2.0))
    return integrate(b, hz, per, loads, b.drag(w, loss) + g.drag, area=area)


def integrate(b, hz, per, loads, drag, *, area=True, profiles=None):
    """Midpoint loads on mass-normalized modes, possibly including a DC term.
    If requested, retain all radial heights for the final period, in mm.
    """
    count = loads.shape[1]
    assert 0 < count <= b.n
    modes = b.modes[:, :count]
    e = b.trace[:count]
    dt = 1.0 / (hz * per)
    damping = drag[:count, :count]
    K = b.freq[:count] ** 2
    # Geometric correction to the modal linear restoring term.
    x = b.x
    dr = np.diff(x)
    D = np.diff(modes, axis=0) / dr[:, None]
    weights = pi * (x[:-1] + x[1:]) * b.metal.sigma * dr
    equilibrium = np.diff(b.top) / dr
    h0 = np.hypot(1.0, equilibrium)
    f0 = equilibrium / h0
    k0 = h0**-3
    linear = damping + np.diag(2.0 / dt + 0.5 * dt * K)
    out = np.empty((len(loads), 10))
    up, down = b.load

    def energy(q, v):
        a = 0.5 * (v @ v + q @ (q * K))
        if area:
            ds = D @ q
            a += weights @ (np.hypot(1.0, equilibrium + ds) - h0 - f0 * ds - 0.5 * k0 * ds**2)
        return a

    q = np.zeros(count)
    v = q.copy()
    work = heat = friction = error = 0.0
    previous = energy(q, v)
    for i, load in enumerate(loads):
        rhs = 2.0 / dt * v + load - K * q
        a = equilibrium + D @ q
        ah = np.hypot(1.0, a)
        vm = v
        for it in range(14):
            if area:
                s = a + dt * (D @ vm)
                h = np.hypot(1.0, s)
                combined = ah + h
                ratio = (a + s) / combined
                correction = ratio - f0 - k0 * (0.5 * (a + s) - equilibrium)
                J = dt * ((1.0 - ratio * s / h) / combined - 0.5 * k0)
                jac = linear + D.T @ ((weights * J)[:, None] * D)
                tangent = rhs + D.T @ (weights * (J * (D @ vm) - correction))
            else:
                jac = linear
                tangent = rhs
            trial, c = np.linalg.solve(jac, np.column_stack((tangent, e))).T
            contact = min(up, max(-down, (e @ trial) / (e @ c)))
            val = trial - contact * c
            diff = abs(val - vm).max()
            vm = val
            if not area or diff < 1.0e-11:
                break
        else:
            raise ArithmeticError(("contact residual", i, diff))
        q += vm * dt
        v = 2.0 * vm - v
        de = load @ vm * dt
        dh = vm @ (damping @ vm) * dt
        slide = contact * (e @ vm) * dt
        assert slide >= -1.0e-16
        work += de
        heat += dh
        friction += slide
        step = energy(q, v)
        error += abs(step - previous - de + dh + slide)
        previous = step
        if profiles is not None and i >= len(out) - per:
            profiles[i + per - len(out)] = modes @ q * 1000
        out[i] = (
            (i + 1) * dt,
            1.0e3 * (modes[0] @ q),
            1.0e3 * (e @ q),
            contact * 1.0e3,
            step * 1.0e6,
            work * 1.0e6,
            heat * 1.0e6,
            friction * 1.0e6,
            abs(D @ q).max(),
            error * 1.0e6,
        )
    assert error < 1.0e-12 + 1.0e-6 * max(work, 1.0e-15)
    return out


def measure(out, per=160, n=5):
    r = out[-per * n :]
    return dict(
        center_pp=np.ptp(r[:, 1]),
        wall_pp=np.ptp(r[:, 2]),
        slope=r[:, 8].max(),
        energy_uJ=r[:, 4].max(),
        contact=np.max(abs(r[:, 3])),
        friction_uJ=(r[-1, 7] - out[-per * n - 1, 7]) / n,
        span_pp=np.ptp(out[:, 2]),
        err_nJ=out[-1, 9] * 1.0e3,
        avg_pp=np.ptp(r[:, 2].reshape(n, per), axis=1).mean(),
        drift=abs(out[-per * n - 1, 4] - out[-1, 4]) / n,
        mean_wall=np.mean(r[:, 2]),
    )


if __name__ == "__main__":
    b = Basin()
    g = pack(UPPER, LOWER, b)
    for a in (0.2, 0.8, 1.2):
        for area in (False, True):
            y = motion(g, b.pinned[0] / 2 / pi, a, 0.002, area=area)
            print(a, area, measure(y), flush=True)
