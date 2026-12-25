"""Finite free-surface column and a reference measurement in a CLOSED vessel.

A fit to an apparent, pressure-equivalent spin rate. This is a falsifiable
low-dimensional model, not a measurement of the free surface or a CFD result.
"""

from functools import lru_cache
from math import pi
import numpy as np
from scipy.optimize import brentq
from scipy.integrate import solve_ivp
from .swirl import Domain, Liquid, Series, driven, Flat, loads
from .winding import supply
from .meniscus import Pool, Glass

# 50 Hz, pressure-based estimator at r=12.5 mm. Measurements 1, table 2.
# https://www.mdpi.com/2075-4701/14/3/368#tab2
# Alternating field strengths split before fitting, high-B points held out.
FIELD = np.array([4.0, 7.7, 14.7, 22.5, 30.8, 37.4, 44.2, 51.6, 57.7, 67.3, 75.9, 81.8, 89.0])
OMEGA = np.array(
    [
        6.3846676,
        13.08333,
        30.458,
        48.14667,
        64.998,
        82.16333,
        96.81667,
        111.784,
        125.286,
        136.904,
        149.5687,
        161.1867,
        169.1413,
    ]
)
CAL = np.array([0, 2, 4, 6, 8])
REFERENCE = Liquid(radius=12.5, height=60.0, sigma=3.58e6, rho=6517.5)
C = Flat(width=6.0, height=17.0, span=16.0, depth=10.8, turns=180, corner=1.8, top=16.0)
L = 788.0e-6  # four-sided winding pair, verify with Neumann integral
BODY = Liquid(height=21.0, roundbase=9.0)
VISC = 0.0024
HARMONICS = (1, -3, 5, -7, 9)
F = 2500.0


def geometry(c, closed=False):
    # Integrate local 1/2 * rho * Cf * v^2 times lever arm over the wall
    # and base. One flat end adds R/5 and a full hemisphere adds 3*pi*R/16.
    length = c.height - c.roundbase
    length += 3 * pi * c.radius / 16 if c.roundbase else c.radius / 5
    if closed:
        length += c.radius / 5
    return c.rho * pi * (c.radius * 0.001) ** 4 * length * 0.001


def re_per_rad(c, visc=VISC):
    return c.rho * (c.radius * 0.001) ** 2 / visc


@lru_cache(maxsize=4)
def fit(n=14):
    cylinder = Domain(REFERENCE, n)
    # Define B as rotating vector length, each transverse component is B/sqrt(2) RMS.
    ser = Series(cylinder, 1, cylinder.uniform(1.0 / np.sqrt(2)))
    torque = ser.power(50.0, FIELD * 0.001, OMEGA)[0]
    coeff = torque / (geometry(REFERENCE, True) * OMEGA**2)
    Re = re_per_rad(REFERENCE, 0.002223) * OMEGA
    a, b = np.polyfit(np.log(Re[CAL]), np.log(coeff[CAL]), 1)
    k = np.exp(b)
    pred = []
    for B in FIELD:
        drag = geometry(REFERENCE, True) * k * re_per_rad(REFERENCE, 0.002223) ** a
        pred.append(
            brentq(lambda v: ser.power(50.0, B * 0.001, v)[0] - drag * v ** (2 + a), 0, 2 * pi * 50)
        )
    pred = np.array(pred)
    valid = np.array([i not in CAL for i in range(len(pred))])
    err = np.abs(pred[valid] / OMEGA[valid] - 1.0)
    return dict(
        power=a,
        coef=k,
        observed=OMEGA,
        predicted=pred,
        field=FIELD,
        Re=Re,
        measuredCf=coeff,
        train=CAL,
        median=np.median(err),
        maximum=err.max(),
        mean=err.mean(),
    )


def drag(c, ratio=1.0, cf=None):
    if cf is not None:
        return geometry(c) * cf, 2.0
    coeff = fit()
    a = coeff["power"]
    g = geometry(c) * coeff["coef"] * re_per_rad(c) ** a * ratio
    return g, 2.0 + a


def coupled(c=C, liquid=BODY, nr=14, modes=HARMONICS, q=3, n=8, steps=7, shape=None):
    domain = Domain(liquid, nr, shape=shape)
    return domain, [Series(domain, m, driven(domain, c, m, q, n), steps) for m in modes]


def equilibrium(c, body, modes, copper=10.0, f=F, ratio=1.0, cf=None):
    k, n = drag(body.c, ratio, cf)
    current = (copper / (4 * c.R)) ** 0.5
    v = brentq(lambda u: loads(modes, f, current, u)[0] - k * u**n, 0.0, min(2 * pi * f, 1000.0))
    out = supply(c, L, modes, f, current, v)
    return dict(speed=v, amperes=current, Re=v * re_per_rad(body.c), **out)


def critical(pool, move=0.0, shape="solid"):
    lower = pool.solve(0.0, s=pool.R)["edge"]
    speed = brentq(lambda v: pool.solve(v, s=pool.A, shape=shape)["edge"] - lower - move, 0.0, 135.0)
    return speed


def power_for(b, p, speed, f=F, c=C, ratio=1.0):
    k, n = drag(b.c, ratio)
    current2 = k * speed**n / loads(p, f, 1.0, speed)[0]
    return 4 * c.R * current2


def cycle(
    b, p, heat=10.0, f=F, on=4.0, off=4.0, ratio=1.0, dt=0.1, shape="solid", coil=C, cf=None, glass=None
):
    """Return a limit cycle including coasting; stator open during the pause.
    No phase reversal is needed to return. End caps and the casing must be
    non-conductive near the coil. This model ignores standstill metal brakes.
    """
    glass = glass or Glass(radius=b.c.radius)
    pool = Pool(glass)
    k, n = drag(b.c, ratio, cf)
    a = (heat / (4 * coil.R)) ** 0.5
    t = np.linspace(0.0, on, round(on / dt) + 1)
    coast = np.linspace(0.0, off, round(off / dt) + 1)

    def decay(v, duration):
        return v / (1 + (n - 1) * k / b.inertia * v ** (n - 1) * duration) ** (1 / (n - 1))

    def integrate(v):
        def rhs(t, y):
            w = y[0]
            return [(loads(p, f, a, w)[0] - k * w**n) / b.inertia]

        res = solve_ivp(rhs, (0.0, on), [v], t_eval=t, rtol=5e-9, atol=2e-10)
        assert res.success
        return res.y[0]

    start = 0.0
    for i in range(30):
        up = integrate(start)
        down = decay(up[-1], coast)
        if abs(down[-1] - start) < 1.0e-6:
            break
        start = down[-1]
    else:
        raise ArithmeticError
    times = np.r_[t, coast[1:] + on]
    v = np.r_[up, down[1:]]
    torque, watts = loads(p, f, a, up)
    heat_m = np.trapezoid(watts, t) / (on + off)
    work = np.trapezoid(torque * up, t) / (on + off)
    # Last two extrema set the periodic wetting state.
    edge = pool.solve(0.0, s=pool.R, shape=shape)["edge"]
    edge = pool.solve(v.max(), pin=edge, shape=shape)["edge"]
    edge = pool.solve(v.min(), pin=edge, shape=shape)["edge"]
    series = []
    for u in v:
        r = pool.solve(u, pin=edge, shape=shape)
        edge = r["edge"]
        series.append(r)
    y = np.stack([r["y"] for r in series])
    center, edge, angle = [np.array([r[k] for r in series]) for k in ["center", "edge", "angle"]]
    assert np.max(abs(y[-1] - y[0])) < 1.0e-5
    return dict(
        t=times,
        omega=v,
        edge=edge,
        center=center,
        angle=angle,
        x=pool.x * 1e3,
        y=y,
        on=on,
        off=off,
        wire=on / (on + off) * heat,
        joule=heat_m,
        work=work,
        delta=float(np.ptp(edge)),
        sag=float(np.ptp(center)),
    )
