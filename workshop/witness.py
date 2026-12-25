"""Suspended, shorted copper winding in air. No liquid and no pressure load.

A/B are orthogonal pairs of opposing stator coils. Use the variation of
mutual inductance with angle to estimate torque rather than treating the
rotor as a permanent magnet. The open loop is the same piece with a gap.
"""

from dataclasses import dataclass, replace
from math import pi
import numpy as np
from scipy.spatial.distance import cdist
from .column import C, L
from .winding import paths, mutual
from .swirl import CU, MU0, Flat
from .swirlcheck import sheet
from . import save

HZ = 16.0e6 / 510 / 32


@dataclass(frozen=True)
class Loop:
    w: float = 14.0
    h: float = 16.0
    corner: float = 2.0
    turns: int = 6
    strand: float = 0.5
    spacing: float = 0.6

    @property
    def length(self):
        return 0.001 * (2 * (self.w + self.h) + (2 * pi - 8) * self.corner) * self.turns

    @property
    def R(self):
        return self.length * CU / (pi * (self.strand * 0.0005) ** 2)

    @property
    def area(self):
        return (self.h * self.w - (4 - pi) * self.corner**2) * 1.0e-6

    @property
    def mass(self):
        return self.length * pi * (self.strand * 0.0005) ** 2 * 8960

    def ring(self, order=12):
        # A single rounded turn in the y-z plane. Measure z about the stator centre.
        shape = Flat(
            radius=0.001,
            depth=0.0,
            width=0.0,
            span=self.w,
            height=self.h,
            turns=1,
            top=0.5 * self.h,
            corner=self.corner,
        )
        x, y, z, u, v = replace(shape, radius=self.w).quadrature(1, n=order).T
        xyz = np.stack((x * 0.0, y, z), axis=1)
        dl = np.stack((x * 0.0, u, v), axis=1)
        assert abs(np.linalg.norm(dl, axis=1).sum() * self.turns - self.length) < 1.0e-12
        return xyz, dl

    @property
    def inertia(self):
        p, d = self.ring()
        y2 = np.average(p[:, 1] ** 2, weights=np.linalg.norm(d, axis=1))
        return (y2 + (self.turns**2 - 1) * (self.spacing * 0.001) ** 2 / 12) * self.mass

    def self_L(self, n=96):
        # Neumann integral with low-frequency geometric mean distance
        # exp(-1/4) * wire radius, other turns at their centre spacing.
        p, d = self.ring(n)
        r2 = cdist(p, p, "sqeuclidean")
        dot = d @ d.T
        radius = self.strand * 0.0005 * np.exp(-0.25)
        return (
            MU0
            / (4 * pi)
            * sum(
                (self.turns if j == 0 else 2 * (self.turns - j))
                * np.sum(dot / np.sqrt(r2 + (radius if j == 0 else self.spacing * j * 0.001) ** 2))
                for j in range(self.turns)
            )
        )


def linkage(c=C, loop=Loop(), samples=32, q=3, n=8, lift_mm=0.0):
    s, d = paths(c, q, n)
    # Current enters the same labelled terminal of opposite bobbins
    # with opposite signs. At 0 angle the suspended coil faces A+.
    s[:, 2] -= (c.top - (c.height + c.width) * 0.5) * 0.001
    flip = np.array([-1, -1, 1])
    both = (np.vstack([s, s * flip]), np.vstack([d, -d * flip]))
    pts, dl = loop.ring(n)
    p = np.repeat(pts, loop.turns, axis=0)
    p[:, 2] += lift_mm * 0.001
    p[:, 0] = np.tile(np.arange(loop.turns) - 0.5 * (loop.turns - 1), len(pts)) * loop.spacing * 0.001
    dl = np.repeat(dl, loop.turns, axis=0)
    values = []
    for a in np.arange(samples // 4 + 1) * 2 * pi / samples:
        rot = np.array([[np.cos(a), np.sin(a), 0.0], [-np.sin(a), np.cos(a), 0.0], [0.0, 0.0, 1.0]])
        values.append(mutual(both, (p @ rot, dl @ rot)))
    assert abs(values[-1]) < 1.0e-11
    full = np.r_[values, -np.array(values)[-2:0:-1]]
    full = np.r_[full, -full]
    assert len(full) == samples
    F = np.fft.fft(full) / samples
    assert abs(F.imag).max() < 1.0e-11
    return F.real


def reconstruct(coeff, angle):
    # Periodic Fourier interpolation and its analytic angular derivative.
    j = np.arange(1, len(coeff) // 2)
    val = 2 * np.array(coeff)[j]
    u = np.asarray(angle)[..., None] * j
    return np.cos(u) @ val, -np.sin(u) @ (j * val)


def moment(coef, ind, angle, current=0.32, phase=90, contact=0.01, loop=Loop(), hz=HZ):
    ma, da = reconstruct(coef, angle)
    mb, db = reconstruct(coef, np.asarray(angle) - pi / 2)
    a, b = current, current * np.exp(1j * np.deg2rad(phase))
    total = contact + loop.R
    y = 2j * pi * hz
    # exp(-i w t) RMS, rotor at rest; torque ripple at twice the
    # excitation frequency removed. A change of phase flips rotation.
    induced = y * (ma * a + mb * b) / (total - y * ind)
    torque = np.real(np.conj(induced) * (da * a + db * b))
    return dict(torque=torque, current=abs(induced), heat=abs(induced) ** 2 * total)


def pulse(v, ind, amp, phase=90.0, theta=0.0, contact=0.01, period=0.0, ratio=1.0, duration=0.2):
    """Small suspended test piece. Drop 2*Hz ripple, retain change in angle.
    Infer linear damping and stiffness from a free decay over one period.
    """
    from scipy.integrate import solve_ivp

    loop = Loop()
    decay = -np.log(ratio) / period if period > 0 else 0.0
    k = (2 * pi / period) ** 2 + decay**2 if period > 0 else 0.0

    def rhs(_, state):
        x, y = state
        t = moment(v, ind, theta + x, amp, phase, contact, loop)["torque"]
        return y, t / loop.inertia - 2 * decay * y - k * x

    r = solve_ivp(rhs, (0, duration), [0.0, 0.0], rtol=2e-10, atol=1.0e-12)
    assert r.success
    return np.degrees(r.y[0, -1])


def heights(base, ind):
    records = []
    coils = []
    for lift in [0, 4, 8, 12]:
        v = base if not lift else linkage(samples=48, lift_mm=lift)
        coils.append(v[: len(v) // 2] * 1.0e6)
        x, d = reconstruct(v, 0.0)
        check = linkage(samples=24, q=4, n=10, lift_mm=lift)
        err = abs(reconstruct(check, 0)[0] / x - 1.0)
        assert err < 0.002
        for amps in (0.08, 0.16, 0.32):
            for T, R in [(0.0, 1.0), (2.0, 1.0), (1.0, 0.7), (0.5, 0.5)]:
                q = moment(v, ind, 0.0, amps)
                angle = pulse(v, ind, amps, period=T, ratio=R)
                reverse = pulse(v, ind, amps, phase=-90.0, period=T, ratio=R)
                assert abs(angle + reverse) < 1.0e-9
                records.append(
                    [lift, 12.1 + lift, amps, T, R, x * 1e6, q["torque"] * 1.0e6, angle, reverse, err]
                )
    sheet(
        "loop-height",
        "lift_mm center_above_ring_mm rms_A free_period_s remaining_fraction M_uH initial_uNm forward_deg reverse_deg M_change_fraction",
        records,
    )
    return coils


def run():
    loop = Loop()
    Ind = loop.self_L(224)
    for n in (48, 96, 160):
        print("self uH", n, loop.self_L(n) * 1e6, flush=True)
    v = linkage(samples=48)
    print("inductive uH", Ind * 1.0e6, v[:6] * 2.0e6, flush=True)
    check = linkage(samples=16, q=4, n=9)
    assert abs(reconstruct(check, 0)[0] - reconstruct(v, 0)[0]) < abs(check[1]) * 0.003
    M = []
    for j in np.arange(360):
        (x, y), (dx, dy) = reconstruct(v, [np.deg2rad(j), np.deg2rad(j) - pi / 2])
        M.append([j, x * 1e6, y * 1e6, dx * 1e6, dy * 1e6])
    sheet("linkage", "deg A_uH B_uH dA_uH_rad dB_uH_rad", M)
    a = np.arange(360) * pi / 180
    conditions = []
    src = []
    for extra in (0.0, 0.01, 0.03, 0.1, 1.0):
        for amp in (0.08, 0.16, 0.32):
            for phase in (-90.0, 0.0, 90.0):
                d = moment(v, Ind, a, amp, phase, extra)
                t = d["torque"]
                conditions.append(
                    [
                        extra,
                        amp,
                        phase,
                        t.min() * 1e6,
                        t.mean() * 1e6,
                        t.max() * 1e6,
                        max(d["current"]),
                        max(d["heat"]) * 1e3,
                    ]
                )
                if extra == 0.01 and amp == 0.32 and phase == 90.0:
                    src = d
    sheet(
        "loop",
        "extra_ohm A_rms delta_deg min_uNm mean_uNm max_uNm peak_position_Arms peak_position_loss_mW",
        conditions,
    )
    print(
        "range",
        np.percentile(src["torque"] * 1e6, [0, 50, 100]),
        loop.inertia,
        loop.mass,
        loop.R,
        flush=True,
    )
    record = dict(
        w=loop.w,
        h=loop.h,
        turns=loop.turns,
        spacing=loop.spacing,
        diameter=loop.strand,
        corner=loop.corner,
        length=loop.length,
        R=loop.R,
        g=loop.mass * 1000,
        J=loop.inertia * 1.0e9,
        L=Ind * 1.0e6,
        byHeight=heights(v, Ind),
        Hz=HZ,
        pairL=L * 1.0e6,
        pairR=2 * C.R,
        angle=conditions,
    )
    # Keep small Fourier components and loop resistance at solver precision.
    # Rounding the input here biases derivatives and angular travel.
    save("witness", {**record, "byHeight": np.asarray(record["byHeight"]).tolist()})


if __name__ == "__main__":
    run()
