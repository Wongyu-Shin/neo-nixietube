"""End leakage of a shielded pass-through induction electrode.

The sleeve and each guard contain a straight cylindrical passage. In the
length used for the estimate the only permitted inclusion is an insulating
straight circular stem parallel to *the local analysis axis*. A bore may
be eccentric or tilted inside the enclosing cylinder of radius R. Everything
at the two cut planes is treated adversarially. All lengths are in mm.

For a unit weighting field w, use u=1-w inside a pickup and u=w outside a
shield. On the side of a straight buffer u=0 and at its far end 0<=u<=1.
Let M be the maximum on all near cuts and consider each buffer separately.

    u <= M [1 + 3x/(4A^3) (2x^2/3 - g(r) - A^2)]
         + f(r)/f(R) sinh(k x)/sinh(k L).

Div(eps grad g)=4 eps, g(0)=0, A^2=g(R). Div(eps grad f)=-eps k^2 f.
The bracket is nonnegative and equal to one at x=0. If M exceeded
4Ak/(3 f(R) sinh(k L)), the axial derivative of the right hand side at
every near cut would be strictly negative. Enlarge the protected domain
by an arbitrarily short slice of every buffer. The maximum principle
then gives a contradiction. No assumption on axial symmetry of the body
between the buffers is needed. Insulated floating conductors have zero
net charge in the weighting problem, so they create no new extrema.

This bounds electrostatic weighting only, not charge relaxation, offsets,
conductive bridges, coupling through a readout lead or moving cable noise.
"""

from dataclasses import dataclass
from fractions import Fraction as Q
from math import asinh, ceil, log, pi, sin, sinh, sqrt
from scipy.special import j0, j1, y0
from scipy.optimize import minimize_scalar, brentq


@dataclass(frozen=True)
class Passage:
    radius: float = 3.35
    stem: float = 0.55
    eps: float = 4.6

    def check(self):
        if not (
            0 < self.radius <= 100
            and 0 <= self.stem <= 0.2 * self.radius
            and 1 <= self.eps <= 30
        ):
            raise ValueError(
                "Require positive R, 0<=b<=R/5 and dielectric contrast >=1"
            )

    def g(self, r):
        if r <= self.stem or not self.stem:
            return r * r
        return r * r + 2 * (self.eps - 1) * self.stem**2 * log(r / self.stem)

    def f(self, k, r):
        """Regular radial solution, f(0)=1. Match f and eps times f' at r=b."""
        t = k * r
        b = k * self.stem
        if r <= self.stem or not self.stem:
            return j0(t)
        green = pi / 2 * (j0(b) * y0(t) - y0(b) * j0(t))
        return j0(t) - (self.eps - 1) * b * j1(b) * green

    def limit(self):
        self.check()
        upper = 2.4 / self.radius
        if self.f(upper, self.radius) > 0:
            return upper
        return brentq(lambda k: self.f(k, self.radius), 1e-9, upper)

    def envelope(self, length, k):
        self.check()
        if not (length > 0 and 0 < k * self.radius <= 2.4):
            raise ValueError("Outside the comparison range")
        f = self.f(k, self.radius)
        if not f > 0:
            raise ValueError("Radial solution is not strictly positive")
        return 4 * sqrt(self.g(self.radius)) * k / (3 * f * sinh(k * length))

    def best(self, length):
        kmax = self.limit()
        opt = minimize_scalar(
            lambda k: self.envelope(length, k),
            bounds=(1e-7, kmax * (1 - 1e-8)),
            method="bounded",
            options={"xatol": 1e-12},
        )
        if not opt.success:
            raise ArithmeticError(opt.message)
        return float(opt.x), float(opt.fun)

    def required(self, err):
        if not (0 < err < 1):
            raise ValueError("Absolute error must lie in (0,1)")
        kmax = self.limit()
        a = sqrt(self.g(self.radius))

        def need(k):
            return asinh(4 * a * k / (3 * err * self.f(k, self.radius))) / k

        opt = minimize_scalar(
            need,
            bounds=(1e-7, kmax * (1 - 1e-8)),
            method="bounded",
            options={"xatol": 1e-12},
        )
        if not opt.success:
            raise ArithmeticError(opt.message)
        return float(opt.x), float(opt.fun)


def effective_length(depth, radius, tilt_degrees):
    """Guaranteed projection, rounded down by dropping the 1/cos(theta) factor."""
    if not 0 <= tilt_degrees < 90:
        raise ValueError("Tilt magnitude in degrees required")
    return max(0.0, depth - 2 * radius * sin(pi * tilt_degrees / 180))


def _series(x, terms=18):
    """Exact rationals bounding J0, x J1 and the regular part of (pi/2)Y0.

    Terms alternate and decrease after n=2 for 0 <= x <= 2.4.
    Consecutive partial sums bracket each value.
    """
    if terms < 4 or not 0 <= x <= Q(12, 5):
        raise ValueError("Unsupported argument or series length")
    u = x**2 / 4
    h, term = Q(0), Q(1)
    j, z, p = term, Q(0), Q(0)
    for i in range(1, terms + 2):
        before = (j, z, p)
        term *= -u / (i * i)
        h += Q(1, i)
        j += term
        z -= 2 * i * term
        p -= h * term
    return [tuple(sorted((a, b))) for a, b in zip(before, (j, z, p))]


def _log_bounds(r, terms=100):
    """Positive atanh series with the remainder bounded by a geometric series."""
    if r < 1:
        raise ValueError("Need r >= 1")
    t = (r - 1) / (r + 1)
    value = sum(2 * t ** (2 * i + 1) / (2 * i + 1) for i in range(terms))
    return value, value + 2 * t ** (2 * terms + 1) / ((2 * terms + 1) * (1 - t * t))


def _sinh_floor(x, terms=29):
    s = term = x
    for i in range(1, terms):
        term *= x * x / ((2 * i) * (2 * i + 1))
        s += term
    return s


def certificate():
    """Prove a rounded upper bound without evaluating special functions in floats.

    At R=3.35, b<=0.55, eps<=4.6. For t=kb, g is largest at the largest
    permitted b, and the loss t J1(t)G(R,b) increases with b:
      G(R,b)=J0(kR)J0(t) integral_b^R 1/(s J0(ks)^2) ds.
    Its derivative has the sign of
      t (J0(t)^2-J1(t)^2)*integral - J1(t)/J0(t).
    For t<=.48, J0>=.9375, J1<=t/2 and integral>=log(5)>1.
    The derivative is positive. f(r)/J0(kr) is nonincreasing in r.
    """
    r, b, k, e = Q(335, 100), Q(55, 100), Q(55, 100), Q(46, 10)
    (lo, hi), _, (_, p_hi) = _series(k * r)
    (a_lo, a_hi), (_, z_hi), (p_lo, _) = _series(k * b)
    _, log_hi = _log_bounds(r / b)
    assert _series(Q(12, 5))[0][0] > 0 and lo > 0 and p_lo > 0
    green_hi = a_hi * hi * log_hi + a_hi * p_hi - p_lo * lo
    f_min = lo - (e - 1) * z_hi * green_hi
    a2 = r * r + 2 * (e - 1) * b * b * log_hi
    A = Q(3894, 1000)
    assert f_min > Q(129, 1000) and a2 < A * A
    rows = []
    for mm in range(10, 31):
        d = _sinh_floor(k * mm)
        bound = 4 * A * k / (3 * f_min * d)
        rounded = ceil(bound * 10**9)
        assert Q(rounded, 10**9) >= bound
        rows.append(dict(mm=mm, parts_per_billion=rounded))
    if rows[10]["parts_per_billion"] >= 740000:
        raise ArithmeticError("20 mm target failed")
    return dict(
        k=float(k),
        R=float(r),
        b=float(b),
        eps=float(e),
        a_upper=float(A),
        f_lower=0.129,
        limits=rows,
    )
