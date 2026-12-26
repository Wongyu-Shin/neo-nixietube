"""Free decay of the dry winding pair. SI units. No liquid or power driver.

The five resistors are nominally identical. While D4 sinks, the 5 V divider
seen from P becomes a Thevenin source in series with the D4 path. On release
both pins are high impedance. The ADC source impedance is small compared with
the datasheet's 10 kOhm recommendation. Parasitic loading is a lab check.
"""

from math import pi
from dataclasses import dataclass
import numpy as np
from scipy.linalg import expm


@dataclass(frozen=True)
class Circuit:
    V: float = 5.0
    pull: float = 680.0
    switch: float = 25.0
    shunt: float = 680.0
    series: float = 1.0
    cap: float = 220e-9
    high: float = 680.0
    low: float = 680.0
    width: float = 14.0e-6
    cycles: int = 4

    @property
    def base(self):
        return self.V * self.low / (self.low + self.high)

    @property
    def supply(self):
        return self.low * self.high / (self.low + self.high)

    def matrix(self, L, on):
        # State (v_X-v_P, i from X to P through inductor, unity).
        g = 1.0 / (self.pull + self.switch + self.supply) if on else 0.0
        return np.array(
            [
                [-(1.0 / self.shunt + g) / self.cap, -1 / self.cap, -g * self.base / self.cap],
                [1 / L, -self.series / L, 0.0],
                [0.0, 0.0, 0.0],
            ]
        )

    def stimulus(self, on, off):
        hit = expm(on * self.width)
        first = hit[:, -1]
        if self.cycles == 1:
            return first
        assert self.cycles > 1
        period = hit @ expm(off * self.width)
        return np.linalg.matrix_power(period, self.cycles - 1) @ first

    def release(self, L):
        return self.stimulus(self.matrix(L, True), self.matrix(L, False))

    def free(self, L, t, initial=None):
        v, i, _ = self.release(L) if initial is None else initial
        a, w = self.poles(L)
        slope = -(i + v / self.shunt) / self.cap
        x = np.exp(-a * t) * (v * np.cos(w * t) + ((slope + a * v) / w) * np.sin(w * t))
        return x + self.base

    def poles(self, L):
        u, v = self.series / L, 1 / (self.shunt * self.cap)
        return (u + v) / 2, np.sqrt(1 / (L * self.cap) - 0.25 * (u - v) ** 2)

    def panel(self, L):
        t = np.arange(192) * 1e-6 + 16e-6
        x = self.free(L, t)
        a, w = self.poles(L)
        return [
            w / (2 * pi),
            w / (2 * a),
            np.ptp(x[:96]) / self.V * 1024,
            np.ptp(x[96:]) / self.V * 1024,
        ]

    def measure(self, L, random, sd, delay, scale, jitter=0.025, ripple=0.0):
        """Two blocks, alternating sweep directions, first column = step index.

        Delay in microseconds, scale = actual period divided by nominal.
        Noise and asynchronous perturbation are in converter counts.
        """
        initial = self.release(L)
        return self.read(lambda t: self.free(L, t, initial), random, sd, delay, scale, jitter, ripple)

    def read(self, trace, random, sd=0.65, delay=16.0, scale=1.0, jitter=0.025, ripple=0.0):
        t0 = np.arange(192)
        v = []
        for i in range(4):
            t = 1e-6 * (delay + scale * t0 + random.normal(0.0, jitter, len(t0)))
            y = trace(t) * 1024 / self.V
            r = t0 if i % 2 == 0 else t0[::-1]
            signal = ripple * np.cos(2 * pi * 0.41 * r + random.uniform(0, 2 * pi))
            v.append(np.floor(y + signal + random.normal(0.0, sd, len(y))).astype(int))
        base = round(self.base * 1024 / self.V + random.normal(0.0, sd))
        return np.vstack([t0, v[0] + v[1], v[2] + v[3]]).T, base


def packet(key, table, v, identifier="RING1"):
    assert table.shape == (192, 3)
    data = "\n".join(",".join(map(str, line)) for line in table)
    return f"{identifier},{key},{v}\n{data}\nEND,{key}\n"


def packets(c, right, left, rng, sd=0.65, delay=16.0, scale=1.0, lead=0.25e-6):
    """right and left are the inductance pairs in microhenries."""
    blocks = []
    for tag, L in zip("ABCD", (*right, *left)):
        blocks.append(packet(tag, *c.measure(L * 1e-6 + lead, rng, sd, delay, scale)))
    return "".join(blocks)
