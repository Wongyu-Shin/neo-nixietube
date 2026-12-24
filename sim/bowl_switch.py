"""A force with two indistinguishable realizations, plus a load intervention.

eta partitions an effective spring constant, not the observed total loss.
This is a falsification experiment on a separate instrumented specimen.
No electrode, capacitor or measured voltage is attributed to Chen & Lee.
"""

import numpy as np
from scipy.integrate import solve_ivp
from .bowl_energy import G, advance

TAU_MS = 0.25


def scales(s, par, portion, cap_pf):
    if cap_pf <= 0 or not 0 <= portion <= 1:
        raise ValueError("Invalid split or capacitance")
    _, k, lam, mu = par
    spring = portion * k * s.mass * G / s.length
    cap = cap_pf * 1e-12
    gamma = np.sqrt(spring * cap)
    return dict(
        k=spring,
        pCmm=gamma * 1e9,
        volt=gamma * s.length / cap,
        tMs=1000 * s.clock / lam if lam > 0 else None,
        length=s.len_mm / mu if mu > 0 else None,
    )


def run(s, par, portion, millis, at=None, tau=TAU_MS):
    """Track motion and all dissipated energy on the same time axis.

    Open means there is no *additional* load. The state still relaxes.
    The switched trajectory remains passive. Integrate on either side of
    the discontinuity instead of rounding its time to a sample.
    """
    b, k, lam, mu = par
    if not 0 <= portion <= 1 or tau <= 0:
        raise ValueError("Invalid load")
    t = np.asarray(millis, float)
    if t.ndim != 1 or not len(t) or t[0] < 0 or np.any(np.diff(t) <= 0) or t[-1] <= 0:
        raise ValueError("Time axis must increase")
    tunit = s.clock * 1000
    d = t / tunit
    z = np.zeros((7, len(d)))
    y0 = [np.radians(s.first - s.ref), 0, s.initial, s.initial, 0, 0, 0]

    def interval(left, right, init, load):
        def rhs(u, y):
            x, v, h, e = y[:4]
            rate = lam + mu * abs(v)
            force = k * ((1 - portion) * h + portion * e)
            return (
                v,
                (-np.sin(x) - b * v - force) / s.inertia,
                v - rate * h,
                v - (rate + load) * e,
                b * v**2 + k * (1 - portion) * rate * h * h,
                k * portion * rate * e * e,
                k * portion * load * e * e,
            )

        sol = solve_ivp(
            rhs,
            (left, right),
            init,
            method="DOP853",
            rtol=1e-9,
            atol=1e-11,
            dense_output=True,
        )
        if not sol.success:
            raise ArithmeticError(sol.message)
        use = (d >= left) & (d <= right)
        if np.any(use):
            z[:, use] = sol.sol(d[use])
        return sol.y[:, -1]

    cut = np.clip(at / tunit, 0, d[-1]) if at is not None else d[-1]
    if cut > 0:
        y0 = interval(0, cut, y0, 0.0)
    if cut < d[-1]:
        interval(cut, d[-1], y0, tunit / tau)
    x, v, h, e, mechanical, leak, external = z
    store = (
        1
        - np.cos(x)
        + 0.5 * s.inertia * v**2
        + 0.5 * k * ((1 - portion) * h * h + portion * e * e)
    )
    total = store + mechanical + leak + external
    expected = 1 - np.cos(np.radians(s.first - s.ref)) + 0.5 * k * s.initial**2
    if np.max(abs(total - expected)) > 2e-7:
        raise ArithmeticError("Energy balance failed")
    return z, store, total


def design(s, par, wall):
    # Exposure schedule from the real 500 Hz source, synthetic independent repeats.
    t = np.arange(0.0, 112.01, 0.25)
    radius = s.len_mm * wall.ppm
    y, _, _ = run(s, par, 0, t)
    outcomes = []
    for at in range(0, 69, 2):
        for portion in [0.01, 0.1, 0.5, 1]:
            z, en, total = run(s, par, portion, t, at)
            signed = (z[0] - y[0]) * radius
            sample = np.arange(4 * at + 8, 4 * at + 49, 8)
            differences = signed[sample]
            j = np.argmax(abs(signed))
            outcomes.append(
                dict(
                    at=at,
                    eta=portion,
                    after=differences,
                    peak=signed[j],
                    when=t[j],
                    nJ=z[-1, -1] * s.energy * 1e9,
                    residual=np.ptp(total) * s.energy * 1e9,
                )
            )
    nominee = max(
        (p for p in outcomes if p["eta"] == 0.1),
        key=lambda p: np.linalg.norm(p["after"]),
    )
    at = nominee["at"]
    # Start the matching state mechanical, electrical or coupled.
    examples = []
    for fraction, closed in [
        (0.0, False),
        (0.1, False),
        (1.0, False),
        (0.01, True),
        (0.1, True),
        (0.5, True),
        (1.0, True),
    ]:
        z, en, total = run(s, par, fraction, t, at if closed else None)
        units = scales(s, par, fraction, 1.0)
        sample = slice(None, None, 4)
        examples.append(
            dict(
                eta=fraction,
                closed=closed,
                at=at,
                theta=np.degrees(z[0, sample]) + s.ref,
                speed=z[1, sample] * s.len_mm / s.clock,
                voltage=z[3, sample] * units["volt"],
                px=(z[0, sample] - y[0, sample]) * radius,
                stored=en[sample] * s.energy * 1e9,
                energy=z[4:, sample] * s.energy * 1e9,
                scale=units,
            )
        )
    check = advance(s, par, t)
    return dict(
        delay=at,
        tau=TAU_MS,
        test=outcomes,
        px=radius,
        examples=examples,
        check=np.max(abs(y[:3] - check)),
        budget=[
            dict(eta=f, cap=c, **scales(s, par, f, c))
            for f in [0.01, 0.1, 0.5, 1.0]
            for c in [0.1, 1.0, 10.0]
        ],
    )
