"""Can the rotating signal be produced without any new contact charging?

Compare two placements of the same four pickups. In the second placement
two heights are measured on each flank at the same time. The active spot
and the deliberately imposed static background are distinct hypotheses.
"""

from math import pi
import numpy as np
from .quadrant import Surface, Barrel, Pickup, OUT, R, PER, DT
from .orbitfield import TIMES
from .orbitstudy import numbers
from .swirlcheck import sheet
from . import save

WINDOWS = (1.0, 4.0, 6.0, 10.0)
BACKGROUNDS = [(5.2, 6.4), (5.0, 5.4), (6.0, 6.5)]


def fixed(g, a=5.2, b=6.4):
    y = g.y[:, g.band]
    assert y[:, 0].max() < a < b < y[:, -1].min()
    z = np.zeros_like(g.y)
    left, right = y[:, :-1], y[:, 1:]
    lo, hi = np.maximum(a, left), np.minimum(b, right)
    length = np.maximum(0.0, hi - lo)
    frac = (0.5 * (hi + lo) - left) / (right - left)
    z[:, g.band[:-1]] += (1 - frac) * length * R * g.s.step
    z[:, g.band[1:]] += frac * length * R * g.s.step
    np.testing.assert_allclose(z.sum(), 2 * pi * R * (b - a))
    return z


class Twin(Barrel):
    """Opposed 60-degree arcs with an uninstrumented guard gap."""

    def __init__(self, surface, j, scale, shift=0.0, eps=4.6):
        self.window = np.array(WINDOWS) + shift
        super().__init__(surface, j, scale, eps=eps, levels=self.window)

    def plates(self, angle):
        mask = np.zeros(self.y.shape, dtype=np.int8)
        outer = self.X == OUT
        for i, (a, b) in enumerate(self.window.reshape(2, 2)):
            band = outer & (self.Z >= a) & (self.Z <= b)
            for k in (0, 1):
                active = np.cos(self.s.phi - k * pi) >= np.cos(np.deg2rad(angle * 0.5)) - 1.0e-12
                mask[active[:, None] & band] = 2 * i + k + 1
        return mask


class Around(Barrel):
    def __init__(self, surface, j, scale, shift=0.0, eps=4.6):
        self.window = np.array([2.0, 7.0]) + shift
        super().__init__(surface, j, scale, eps=eps, levels=self.window)

    def plates(self, angle):
        mask = np.zeros(self.y.shape, dtype=np.int8)
        band = (self.X == OUT) & (self.Z >= self.window[0]) & (self.Z <= self.window[1])
        for k in range(4):
            active = np.cos(self.s.phi - k * pi / 2) >= np.cos(np.deg2rad(angle * 0.5)) - 1.0e-12
            mask[active[:, None] & band] = k + 1
        return mask


def inputs(g):
    rows = [g.deposit(t) for t in TIMES] + [fixed(g, *band) for band in BACKGROUNDS]
    narrow = rows[4] * np.where(np.cos(g.s.phi - 0.25) > 0.5, 3.0, 0.0)[:, None]
    return rows + [narrow, rows[4] * np.cos(g.s.phi * 2)[:, None], rows[0] + rows[4], rows[0] - rows[4]]


NAMES = [
    "keep",
    "slow",
    "brief",
    "fast",
    "fixed",
    "lower",
    "upper",
    "patch",
    "alternating",
    "plus",
    "minus",
]


def sample(g):
    # The response is linear in the two charge distributions at fixed shape.
    b = Pickup(g)
    signals = inputs(g)
    # With four or more RHS, use reciprocity to reuse the same weighting fields.
    data = np.zeros((len(signals), 4))
    for k in range(4):
        w = b.weight((b.plates.ravel() == k + 1).astype(float))
        data[:, k] = [np.sum(w * layer) for layer in signals]
    return data


def analyze(data, vertical=False):
    e, n, w, s = np.moveaxis(data, -1, 0)

    def ft(a):
        return np.fft.rfft(a, axis=0) * 2 / len(a)

    if vertical:
        first = abs(ft(e - n)[1])
        second = abs(ft(w - s)[1])
    else:
        x, y = ft((e - w) / 2), ft((n - s) / 2)
        first = np.hypot(abs(x[1]), abs(y[1])) / np.sqrt(2.0)
        second = abs(ft((e + w - n - s) / 4)[2])
    return np.stack([first, second, second / np.maximum(first, 1.0e-14)], -1)


def trial(n, scale, window, shift=0.0, eps=4.6, step=3):
    s = Surface(n)
    data = []
    for j in range(0, PER, step):
        g = window(s, j, scale, shift, eps)
        row = sample(g)
        if j == 0:
            np.testing.assert_allclose(row[0], Pickup(g).measure()[0]["image"], atol=1.0e-6)
        data.append(row)
    return np.array(data)


def solve(window):
    upright = window == Twin
    name = "twin" if upright else "around"
    all_rows = []
    tests = []
    opts = [(48, 0.78, 3, 0.0, 4.6), (72, 1.0, 3, 0.0, 4.6), (96, 1.25, 1, 0.0, 4.6)]
    shifts = (-0.25, -0.10, 0.10, 0.25) if upright else (-1.0, -0.5, 0.5, 1.0)
    opts.extend((48, 0.78, 3, shift, eps) for shift in shifts for eps in (4.0, 4.6, 6.0))
    for n, scale, step, z, eps in opts:
        data = trial(n, scale, window, z, eps, step)
        stats = analyze(data, upright)
        if step == 1:
            source = data
            sheet(
                "orbit-" + name,
                "time_s model ch1_pC ch2_pC ch3_pC ch4_pC",
                [[j * DT, nm, *data[j, i]] for j in range(PER) for i, nm in enumerate(NAMES)],
            )
        for nm, row in zip(NAMES, stats):
            all_rows.append([nm, n, scale, PER // step, z, eps, *row])
        tests.append(dict(angles=n, scale=scale, frames=PER // step, shift=z, eps=eps, values=stats))
        print(name, n, z, eps, stats[:, 2].round(3).tolist(), flush=True)
    sheet(
        "orbit-" + name + "-grid",
        "model angles radial_scale frames shift_mm eps first_pC second_pC ratio",
        all_rows,
    )
    records = dict(names=NAMES, measurements=source.transpose(1, 0, 2), tests=tests)
    save("orbitTwin" if upright else "orbitAround", numbers(records))


if __name__ == "__main__":
    solve(Around)
    solve(Twin)
