"""Four air-core windings underneath a flat-bottomed open sample.

Only the external copper moves between alternatives. Coordinates in mm,
integration weights in metres. One winding is repeated in four quadrants.
"""

from dataclasses import dataclass
from math import pi, sqrt
import numpy as np
from .swirl import MU0, CU, ring, Series
from .winding import mutual


@dataclass(frozen=True)
class Petal:
    kind: str = "corner"
    gap: float = 8.0
    layers: int = 18
    rows: int = 10
    side: float = 9.0
    pitch: float = 0.6
    wire: float = 0.5
    core: float = 1.8
    clearance: float = 1.5

    @property
    def turns(self):
        return self.layers * self.rows

    @property
    def offset(self):
        return sqrt(2) * (self.core + self.rows * self.pitch + 0.5 * self.clearance)

    @property
    def length(self):
        line = 2 * (1 + sqrt(2)) * self.side if self.kind == "corner" else 0.0
        return 0.001 * self.turns * (line + 2 * pi * (self.core + 0.5 * self.rows * self.pitch))

    @property
    def R(self):
        return CU * self.length / (pi * (self.wire * 0.0005) ** 2)

    @property
    def reach(self):
        if self.kind == "corner":
            return np.hypot(self.offset + self.side, self.side) + self.core + self.pitch * self.rows
        return self.offset + self.core + self.pitch * self.rows

    def outline(self, r, t, weight):
        # A triangle plus a round of radius r. Two straight regions are
        # parallel to quadrant boundaries; the leading corner is round.
        if self.kind == "round":
            segments = [(self.offset, 0.0, 0.0, 2 * pi)]
        else:
            assert self.kind == "corner" and self.side > 0
            x = self.offset + self.side
            segments = [
                (self.offset, 0.0, 0.75 * pi, 0.5 * pi),
                (x, -self.side, 1.25 * pi, 0.75 * pi),
                (x, self.side, 0.0, 0.75 * pi),
            ]
            for i, (u, v, start, _) in enumerate(segments):
                a, b = segments[i - 1][:2]
                dx, dy = u - a, v - b
                yield (
                    a + dx * t + r * np.cos(start),
                    b + dy * t + r * np.sin(start),
                    dx * weight,
                    dy * weight,
                )
        for x, y, start, span in segments:
            a = start + t * span
            yield (
                x + r * np.cos(a),
                y + r * np.sin(a),
                -r * span * weight * np.sin(a),
                r * span * weight * np.cos(a),
            )

    def wires(self, q=2, n=6):
        x, w = np.polynomial.legendre.leggauss(q)
        t, v = np.polynomial.legendre.leggauss(n if self.kind == "corner" else 3 * n)
        lengths = []
        for u, y in zip(x, w):
            r = self.core + (u + 1) * 0.5 * self.rows * self.pitch
            for a, k in zip(x, w):
                z = -self.gap - (a + 1) * 0.5 * self.layers * self.pitch
                h = 0.25 * k * y * self.turns
                for X, Y, dx, dy in self.outline(r, 0.5 * (t + 1), 0.5 * v):
                    lengths.append(np.column_stack((X, Y, np.full_like(X, z), dx * h, dy * h, 0.0 * X)))
        line = np.vstack(lengths) * 0.001
        assert abs(np.linalg.norm(line[:, 3:], axis=1).sum() / self.length - 1) < 1.0e-10
        return line[:, :3], line[:, 3:]


def phase_inductance(coil, q=5, n=10):
    a = coil.wires(q, n)
    b = coil.wires(q + 1, n + 1)
    swap = np.array([-1.0, -1.0, 1.0])
    other = tuple(p * swap for p in a)
    return 2 * (mutual(a, b) - mutual(other, b))


def horizontal(b, m, paths):
    """Fourier coefficient of the imposed magnetic potential in a liquid.
    Project the two Cartesian components of the in-plane current elements
    into the rotating basis by shifting each Fourier order by one.
    """
    assert (m - 1) % 4 == 0
    p, v = paths
    x, y, z = p.T
    dx, dy, dz = v.T
    assert np.all(dz == 0)
    theta = np.arctan2(y, x)
    a = np.hypot(x, y)
    src = np.zeros_like(b.r, dtype=complex)
    for j in (0, 2):
        sl = slice(*b.cut[j : j + 2])
        r = b.r[sl, None]
        hi = b.z[sl, None]

        def component(k, vector):
            d = vector * np.exp(-1j * k * theta)
            val = ring(k, r, a, hi - z)
            return val @ d.real + 1j * (val @ d.imag)

        low = component(m - 1, dx - 1j * dy)
        high = component(m + 1, dx + 1j * dy)
        src[sl] = 0.5 * (low + high) if j == 0 else 0.5j * (low - high)
    return src * (4 * MU0 / (4 * pi)) * b.sq


def couple(b, c, order=(1, -3, 5), q=2, n=6, steps=7, fields=False):
    paths = c.wires(q, n)
    return [Series(b, m, horizontal(b, m, paths), steps, keep_vectors=fields) for m in order]
