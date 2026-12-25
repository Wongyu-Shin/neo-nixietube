"""Horizontal force from one stationary, air-cored coil on a second,
electrically isolated winding. No metal liquid and no pressure equipment.

The browser solves the coupled moving circuit. This reference separately
computes the exact periodic two-circuit solution with a clamped position,
then integrates the mechanical response to its cycle-averaged force.
"""

from dataclasses import replace
from math import pi
import re
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.integrate import solve_ivp
from . import PLANS, save
from .induction import DEFAULT, parts, incident
from .ripple import Winding
from .swirlcheck import sheet

CLOCK = 16.0e6
PER = 510

SUPPLY = 5.0
BALLAST = 9.4
BRIDGE = 0.36
SHUNT = 0.2
COIL = replace(DEFAULT, top=1.5)
RING = Winding(inner=15, layers=4, turns=5, top=1.5)
PATTERN = (PLANS / "SpinLoop.ino").read_text()
FRAMES = int(re.search(r"uint16_t FRAME=(\d+)U;", PATTERN)[1])
TAKE = int(re.search(r"uint16_t PULSE=32U\*(\d+)U;", PATTERN)[1]) * 32
DURATION = FRAMES * PER / CLOCK
DUTY = [int(x) for x in re.search(r"sineTable\[32\] PROGMEM=\{([^}]+)\}", PATTERN)[1].split(",")]


def signal(setting):
    """Ticks about TOP. The preceding width determines the up-count edge.
    BRAKE uses both low-side devices. The nominal shunt drop is on-drive only.
    """
    ticks = (np.abs(DUTY) * 50 * setting + 64) // 128
    assert len(ticks) == 32 and not np.any(ticks > 255)
    for j, current in enumerate(ticks):
        for k, incr in ((j - 1, True), (j, False)):
            a = int(ticks[k])
            u = SUPPLY * np.sign(DUTY[k])
            for v, d in [(0, 255 - a), (u, a)] if incr else [(u, a), (0, 255 - a)]:
                if d:
                    yield v, d / CLOCK


def winding(c):
    pos, L, R = parts(c)
    return pos, dict(
        radius=c.inner,
        turns=c.turns,
        layers=c.layers,
        length=c.length,
        L=L.sum() * 1.0e6,
        R=R.sum(),
        grams=8960 * (pi * (c.strand * 0.0005) ** 2) * c.length * 1000,
    )


class Pair:
    def __init__(self, pitch=0.60):
        self.pitch = pitch

        def change(c):
            return winding(replace(c, pitch=pitch, top=c.turns * pitch / 2))

        self.x, self.drive = change(COIL)
        self.y, self.ring = change(RING)
        self.L1 = self.drive["L"] * 1e-6
        self.L2 = self.ring["L"] * 1e-6

    def m(self, mm, flip=False):
        x = self.x
        y = self.y + np.array([0, mm * 0.001])
        if flip:
            x, y = y, x
        # dA/dz = -Br. Moving the source instead flips the derivative.
        a, b, _ = incident(x, y, np.ones(len(x)))
        s = 2 * pi * y[:, 0]
        return s @ a, (1 if flip else -1) * (s @ b)

    def circuit(self, mm, contact):
        m, _ = self.m(mm)
        return np.array([[self.L1, m], [m, self.L2]]), np.array(
            [self.drive["R"] + BALLAST + BRIDGE, self.ring["R"] + contact]
        )

    def fixed(self, mm, setting=4, contact=0.01):
        """Solve the exact affine map for each constant-voltage subinterval.
        Integrate by Gauss-Legendre quadrature. Periodic initial conditions.
        """
        L, R = self.circuit(mm, contact)
        _, grad = self.m(mm)
        v, w = np.polynomial.legendre.leggauss(9)
        ops = {}
        B = np.eye(3)
        blocks = []
        for u, dt in signal(setting):
            if (u, dt) not in ops:
                rho = R + [SHUNT if u else 0, 0]
                W, Q = np.linalg.eig(np.linalg.solve(L, np.diag(rho)))
                A = np.linalg.inv(Q)
                dc = np.array([u / rho[0], 0])
                dt_list = np.r_[dt, 0.5 * dt * (1 + v)]
                T = Q @ (np.exp(-dt_list[:, None, None] * W[None, :, None]) * A)
                P = np.concatenate([T, (dc - T @ dc)[:, :, None]], axis=2)
                ops[u, dt] = np.vstack([P[0], [0, 0, 1]]), P[1:]
            mat, samples = ops[u, dt]
            blocks.append((samples @ B, dt, u))
            B = mat @ B
        start = np.linalg.solve(np.eye(2) - B[:2, :2], B[:2, 2])
        a, h, U = zip(*blocks)
        i, j = (np.array(a) @ np.r_[start, 1]).transpose(2, 0, 1)
        k = 0.5 * np.outer(h, w) / sum(h)
        u = np.array(U)[:, None]
        R1 = R[0] + (u != 0) * SHUNT
        np.testing.assert_allclose(np.sum(k * (u * i - i * i * R1 - j * j * R[1])), 0, atol=1.0e-12)
        return dict(
            force_uN=np.sum(k * i * j) * grad * 1.0e6,
            primary=np.sqrt(np.sum(k * i * i)),
            secondary=np.sqrt(np.sum(k * j * j)),
            total_W=np.sum(k * i * u),
            ring_mW=np.sum(k * j * j * R[1]) * 1.0e3,
        )


def motion(pair, setting=4, contact=0.01, grams=4, period=0.78, ratio=0.75):
    """Slow motion at the clamped mean force. Linearized free swing."""
    grid = np.arange(4.75, 20.2501, 0.25)
    records = [pair.fixed(d, setting, contact) for d in grid]
    force = CubicSpline(grid, [v["force_uN"] for v in records], extrapolate=False)
    damp = -np.log(ratio) / period
    stiffness = (2 * pi / period) ** 2 + damp**2

    def run(gap):
        def rhs(_, s):
            x, v = s
            return v, force(gap + x) / grams - stiffness * x - 2 * damp * v

        result = solve_ivp(rhs, [0, DURATION], [0, 0], rtol=2e-11, atol=1e-13, max_step=0.002)
        assert result.success
        return result.y[0, -1]

    return run


def table():
    row = []
    ref = []
    for pitch in (0.55, 0.575, 0.6):
        pair = Pair(pitch)
        series = []
        for d in np.arange(4, 24.00001, 0.125):
            m, g = pair.m(d)
            assert g < 0 and 0 < m < np.sqrt(pair.L1 * pair.L2)
            series.append([m * 1e6, g * 1e3])
            row.append([pitch, d, m * 1e6, g * 1e3])
        ref.append(dict(pitch=pitch, drive=pair.drive, ring=pair.ring, values=series))
    sheet("swing-field", "pitch_mm gap_centres_mm mutual_uH gradient_uH_per_mm", row)
    rows = []
    for extra in (0.01, 0.1):
        for level in (1, 2, 4):
            compare = motion(pair, level, extra)
            for d in (5.5, 6, 8, 10, 12):
                current = pair.fixed(d, level, extra)
                rows.append([level, d, extra, *current.values(), compare(d)])
    sheet(
        "swing-check",
        "level separation_mm joint_ohm start_uN primary_Arms ring_Arms total_W ring_mW travel_at_marker_mm",
        rows,
    )
    save(
        "swing",
        dict(
            packs=ref,
            clock=CLOCK,
            per=PER,
            frames=FRAMES,
            take=TAKE,
            source=SUPPLY,
            ballast=BALLAST,
            bridge=BRIDGE,
            shunt=SHUNT,
            counts=DUTY,
        ),
    )
    print("Checked", len(row), "gaps and", len(rows), "pulse references")


if __name__ == "__main__":
    table()
