"""Travel clock, load and modal calculations for the two opposed pickups.

All beam matrices use SI units. The bond is ideal and the drive is rigid.
The dynamic check uses the arm's own inertia, a lumped end mass, transverse
gravity and an assumed small cross-axis fraction of the commanded motion.
It does not predict pull-off from the adhesive or the liquid's cohesive force.
"""

from dataclasses import dataclass
from math import pi, sqrt
import numpy as np
from scipy.linalg import eigh
from scipy.optimize import brentq
from scipy.signal import lfilter
from .cup_shape import profile, volume

G = 9.80665
SPAN = 49.0


def motion(t, T=0.4):
    if T <= 0:
        raise ValueError("Positive duration required")
    u = np.clip(np.asarray(t) / T, 0.0, 1.0)
    return SPAN * (u * u * u * (10 + u * (-15 + 6 * u)))


def acceleration(t, T=0.4):
    u = np.clip(np.asarray(t) / T, 0.0, 1.0)
    return 0.001 * SPAN / T**2 * (60 * u * (1 - u) * (1 - 2 * u))


def when(x, T=0.4):
    if not 0 <= x <= SPAN or T <= 0:
        raise ValueError("Check position and duration")
    return brentq(lambda y: float(motion(y, T) - x), 0, T)


def travel(T=0.4):
    if T <= 0:
        raise ValueError("Positive duration required")
    mass = volume(profile()) * 6.25
    peak = 10 / sqrt(3) * SPAN * 0.001 / T**2
    return dict(
        duration=T,
        peak_mm_s=1.875 * SPAN / T,
        accel=peak,
        jerk=0.060 * SPAN / T**3,
        drop_mg=mass,
        max_mN=mass * (G + peak) * 1.0e-3,
        min_mN=mass * (G - peak) * 1.0e-3,
        kinetic_uJ=0.5 * mass * (0.001 * 1.875 * SPAN / T) ** 2,
    )


@dataclass(frozen=True)
class Beam:
    shank: float = 90.0
    steel_r: float = 1.0
    post: float = 26.0
    quartz_r: float = 0.5
    tip_mg: float = 40.0
    lateral_g: float = 0.01
    runout: float = 0.05
    cross: float = 0.02
    damp: float = 0.015


def assembly(b, n=12):
    """Cubic Hermite displacement/rotation elements, consistent translational mass."""
    spans = [
        (b.shank, b.steel_r, 193.0e9, 8000.0),
        (b.post, b.quartz_r, 73.1e9, 2203.0),
    ]
    segments = [
        (length / n * 0.001, r * 0.001, E, rho)
        for length, r, E, rho in spans
        if length > 0
        for _ in range(n)
    ]
    size = 2 * (len(segments) + 1)
    k = np.zeros((size, size))
    m = k.copy()
    for j, (h, r, E, rho) in enumerate(segments):
        sl = slice(2 * j, 2 * j + 4)
        k[sl, sl] += (
            E
            * pi
            * r**4
            / (4 * h**3)
            * np.array(
                [
                    [12, 6 * h, -12, 6 * h],
                    [6 * h, 4 * h * h, -6 * h, 2 * h * h],
                    [-12, -6 * h, 12, -6 * h],
                    [6 * h, 2 * h * h, -6 * h, 4 * h * h],
                ]
            )
        )
        m[sl, sl] += (
            rho
            * pi
            * r**2
            * h
            / 420
            * np.array(
                [
                    [156, 22 * h, 54, -13 * h],
                    [22 * h, 4 * h * h, 13 * h, -3 * h * h],
                    [54, 13 * h, 156, -22 * h],
                    [-13 * h, -3 * h * h, -22 * h, 4 * h * h],
                ]
            )
        )
    m[-2, -2] += b.tip_mg * 1.0e-6
    move = np.zeros(size)
    move[::2] = 1.0
    return k[2:, 2:], m[2:, 2:], (m @ move)[2:], float(move @ m @ move)


def vibration(b=Beam(), T=0.40, n=12, count=5, rate=12000.0):
    k, m, load, mass = assembly(b, n)
    vals, modes = eigh(k, m, subset_by_index=(0, count - 1))
    omega = np.sqrt(vals)
    sag = np.linalg.solve(k, load * b.lateral_g * G)
    t = np.arange(round((T + 0.08) * rate) + 1) / rate
    drive = acceleration(t, T) * b.cross
    part = modes.T @ load
    q = []
    # Exact causal convolution for linearly interpolated base acceleration.
    from scipy.signal import cont2discrete

    for p, w in zip(part, omega):
        a, c, _ = cont2discrete(
            ([-p], [1.0, 2 * w * b.damp, w * w]), 1 / rate, method="foh"
        )
        q.append(lfilter(a.ravel(), c, drive))
    y = modes @ np.array(q) + sag[:, None]

    def peak(series):
        return float(np.max(np.abs(series)))

    return dict(
        arm_mg=mass * 1.0e6,
        hz=omega / (2 * pi),
        sag_um=sag[-2] * 1.0e6,
        tip_um=peak(y[-2]) * 1.0e6,
        peak_um=peak(y[::2]) * 1.0e6,
        angle_deg=peak(y[1::2]) * 180 / pi,
        axial_mN=mass * (G + travel(T)["accel"]) * 1000,
        budget_mm=0.2 - b.runout - peak(y[::2]) * 1.0e3,
    )


def harmonic(b=Beam(), n=12, count=5):
    """Tip displacement per lateral acceleration, complex phasors.
    This translates an accelerometer reading at the support into tip motion
    relative to that support. Frequencies well above the retained modes
    require a larger basis.
    """
    k, m, load, _ = assembly(b, n)
    lam, modes = eigh(k, m, subset_by_index=(0, count - 1))
    freq = np.sqrt(lam) / (2 * pi)
    residue = modes[-2] * (modes.T @ load)
    return dict(hz=freq, tip=residue, damping=b.damp)


def modes_test():
    cases = {
        "nominal": Beam(),
        "long": Beam(shank=0, post=116),
        "tilt": Beam(lateral_g=1.0),
        "side": Beam(cross=1.0),
        "thin": Beam(steel_r=0.95, quartz_r=0.45),
        "shaken": Beam(cross=0.20, damp=0.002),
        "heavy": Beam(tip_mg=80.0),
    }
    return {k: dict(**vibration(b), transfer=harmonic(b)) for k, b in cases.items()}
