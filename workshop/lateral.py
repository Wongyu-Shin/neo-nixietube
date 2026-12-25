"""A dry test for lateral induction on the same copper ring.

Reversing one stator coil changes the symmetry. A two-string pendulum keeps
the loop vertical, with free pitch about its two upper attachment points.
All high-current results in rockstudy stay separate from this 5 V test.
"""

from functools import lru_cache
from math import pi
from dataclasses import dataclass
import numpy as np
from scipy.linalg import eigh
from .poleprobe import (
    GAPS,
    COIL,
    Loop,
    panels,
    cloud,
    normal_drive,
    pair_L,
    rotor,
    mutual,
    clamped,
    END,
    loop_inductance,
    response,
    ring_response,
)
from .swirl import G
from . import save
from .swirlcheck import sheet


@lru_cache(maxsize=3)
def parts(res):
    geom = panels(COIL, *res)
    pack = []
    for k in range(3):
        R = response(geom, COIL.mu, phase=k)[:-1]
        src = cloud(geom, R @ normal_drive(geom, COIL, phase=k))
        pack.append((R, src, pair_L(COIL, src, phase=k)))
    return geom, pack


def tilt(p, d, angle):
    mid = p.mean(axis=0)
    a, b = np.cos(angle), np.sin(angle)
    mat = np.array([[a, 0, -b], [0, 1, 0], [b, 0, a]])
    return (p - mid) @ mat.T + mid, d @ mat.T


class Reading:
    def __init__(self, d=5.0, n=8, res=(12, 16, 3), h=1.0e-6):
        g, components = parts(res)
        p, ds = rotor(Loop(), 0, n, d)

        def flux(x, dl):
            a, b, c = [mutual(x, dl, COIL, z[1], k) for k, z in enumerate(components)]
            return np.array([b.real, 0.5 * (a - c).real])

        M = flux(p, ds)
        da = (flux(p + [h, 0, 0], ds) - flux(p - [h, 0, 0], ds)) / (2 * h)
        j = 100 * h
        db = (flux(*tilt(p, ds, j)) - flux(*tilt(p, ds, -j))) / (2 * j)
        np.testing.assert_allclose([M[1], da[0], db[0]], 0.0, atol=1.0e-12)
        L0, L1, L2 = [z[2] for z in components]
        a = loop_inductance() + ring_response(p, ds, g, components[1][0])
        self.L = np.array([[L1, 0.0, M[0]], [0.0, 0.5 * (L0 + L2), 0.0], [M[0], 0.0, a]])
        self.grad = np.r_[0.0, da[1], 0.0]
        self.arm = db[1] / da[1]

    def matrix(self, theta):
        return self.L, self.grad

    def get(self, mode="f", level=2, joint=0.010):
        # clamped() returns iᵀ(dL/dq)i/2. Here q is translation rather than angle.
        result = clamped(self, 0.0, joint, level, mode)
        f = result.pop("torque")
        return f, self.arm * f, result


@dataclass(frozen=True)
class Suspension:
    length: float = 600.0
    mass_factor: float = 1.08
    keep: float = 0.7
    h: float = 8.0

    def response(self, force, moment, t):
        """Turn on at 0, off at END. Return centre x [m] and pitch [rad]."""
        m = Loop().mass * self.mass_factor
        length = self.length * 0.001
        lever = self.h * 0.001
        # Reuse the moment about in-plane z after exchanging height and width.
        inertia = Loop(w=16.0, h=14.0).inertia * self.mass_factor
        M = np.diag([m, inertia])
        K = m * G / length * np.array([[1.0, -lever], [-lever, lever * (lever + length)]])
        freq, phi = eigh(K, M)
        # Each mode is assigned the same amplitude retention per cycle.
        beta = -np.log(self.keep) / (2 * pi)
        omega = np.sqrt(freq / (1.0 + beta * beta))
        gamma = omega * beta

        def step(tt):
            u = np.maximum(tt, 0.0)[:, None]
            return 1.0 - np.exp(-gamma * u) * (np.cos(omega * u) + beta * np.sin(omega * u))

        gain = (phi.T @ np.array([force, moment])) / freq
        return 2 * pi / omega, ((step(t) - step(t - END)) * gain) @ phi.T


def generate():
    rows = []
    cases = []
    refs = []
    apparatus = Suspension()
    for gap in GAPS:
        c = Reading(gap, 10, (16, 20, 4))
        for joint in [0.005, 0.01, 0.05]:
            for level in (1, 2):
                for tag in ("f", "r", "a", "b", "s"):
                    f, t, event = c.get(tag, level, joint)
                    period, trace = apparatus.response(f, t, np.arange(1001) * 0.001)
                    predicted = trace[500, 0] * 1000
                    rows.append(
                        [
                            gap,
                            joint,
                            level,
                            tag,
                            *event["rms"],
                            *event["peak"],
                            event["energy"],
                            f * 1.0e6,
                            t * 1.0e9,
                            predicted,
                            event["change"] * 1.0e6,
                        ]
                    )
                    cases.append(
                        dict(
                            d=gap,
                            level=level,
                            tag=tag,
                            ohm=joint,
                            force=f * 1.0e6,
                            arm=c.arm * 1000,
                            travel=predicted,
                            amp=event["rms"][:2].tolist(),
                        )
                    )
                    if level == 2 and joint == 0.01 and tag in ("f", "r"):
                        refs.append([gap, tag, *trace[500] * 1000, *period])
    sheet(
        "lateral",
        "gap_mm joint_ohm PWM order rms_A rms_B rms_loop sampled_peak_A sampled_peak_B sampled_peak_loop input_W mean_uN moment_nNm centre_mm_at_0.5s startup_uN",
        rows,
    )
    check = []
    for res, n, delta in [
        ((10, 14, 3), 7, 2.0e-6),
        ((16, 20, 4), 10, 1.0e-6),
        ((20, 28, 5), 12, 5.0e-7),
    ]:
        t = Reading(5.0, n, res, delta)
        f, m, _ = t.get()
        check.append([*res, n, delta, t.L[0, 2], t.grad[1], f, m])
    sheet(
        "lateral-check",
        "sides heights bands quadrature h_m MA_H gradientB_H_per_m force_N torque_Nm",
        check,
    )
    mass = Loop().mass
    r2 = Loop(w=16.0, h=14.0).inertia / mass
    save("lateral", dict(mass=mass, rg2=r2, gravity=G, pulse=END, rows=cases, refs=refs))


if __name__ == "__main__":
    generate()
