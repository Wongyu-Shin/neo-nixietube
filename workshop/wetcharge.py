"""Deposit charge on exposure and erase it on re-wetting.

The geometry is locally axisymmetric. Resolve the wetting and charge history
of each angular patch before taking its mean in the field solve.
"""

from dataclasses import dataclass
from math import pi, acos, degrees
from pathlib import Path
import sys
import numpy as np
from .annulus import S0, A, R
from .stemfield import Field
from .rockstudy import numbers

TIMES = (0.0, 0.1, 0.03, 0.01, 0.003, 0.001)
COS = np.cos(np.deg2rad([A, R]))
HALF = (COS[1] - COS[0]) / 2


@dataclass
class Trace:
    line: np.ndarray
    force: np.ndarray
    time: np.ndarray

    @property
    def per(self):
        return len(self.time) // 2

    @property
    def dt(self):
        return (self.time[-1] - self.time[0]) / (len(self.time) - 1)

    @classmethod
    def load(cls, path, key="main"):
        with np.load(path / "stem" / (key + ".npz")) as data:
            return cls(data["line"], data["angular"], data["time"])

    def cut(self, j):
        # Angles indexed by retrospective distance in time.
        if not 0 <= j < self.per:
            raise ValueError(j)
        u = self.per + j
        z = self.line[j : u + 1][::-1] - self.line[u]
        m = np.maximum.accumulate(z, axis=0)
        t, k = np.nonzero(np.diff(m, axis=0) > 1e-10)
        lower = m[t, k]
        upper = z[t + 1, k]
        slope = self.dt / (upper - z[t, k])
        time = t * self.dt + (lower - z[t, k]) * slope
        np.testing.assert_allclose(np.sum(upper - lower), m[-1].sum(), atol=1.0e-7)
        return lower, upper, time, slope

    def theta(self, j):
        q = np.clip(self.force[self.per + j].mean(), -1.0, 1.0)
        return degrees(acos(S0 - q * HALF))


def exponential(duration):
    """Integral of exp(-x*t) and t*exp(-x*t) over 0<=t<=1."""
    x = duration
    m = x < 1.0e-3
    j = np.empty_like(x)
    k = np.empty_like(x)
    w = x[m]
    j[m] = 1 - w * (0.5 - w * (1 / 6 - w * (1 / 24 - w / 120)))
    k[m] = 0.5 - w * (1 / 3 - w * (1 / 8 - w * (1 / 30 - w / 144)))
    u = x[~m]
    j[~m] = -np.expm1(-u) / u
    k[~m] = (j[~m] - np.exp(-u)) / u
    return j, k


def sources(s, trace, j, taus=TIMES):
    a, b, at, rate = trace.cut(j)
    assert b.max(initial=0) < s.h[-1]
    # Each swept interval ends at a time inferred by linear interpolation.
    # Integrate the two piecewise-linear shape functions exactly with decay.
    i, k = np.nonzero((s.h[1:][None, :] > a[:, None]) & (s.h[:-1][None, :] < b[:, None]))
    left = np.maximum(a[i], s.h[k])
    length = np.minimum(b[i], s.h[k + 1]) - left
    cell = np.diff(s.h)[k]
    mid = left - s.h[k]
    age = at[i] + rate[i] * (left - a[i])
    out = []
    scale = 2 * pi * s.a / trace.line.shape[1]
    for tau in taus:
        if tau > 0:
            base = length * np.exp(-age / tau)
            count, moment = exponential(rate[i] * length / tau)
        else:
            base = length
            count = 1.0
            moment = 0.5
        q = base * count
        hi = base * (mid * count + length * moment) / cell
        n = len(s.h)
        charge = (
            np.bincount(k, weights=q - hi, minlength=n) + np.bincount(k + 1, weights=hi, minlength=n)
        ) * scale
        assert charge.min() > -1e-12
        if not tau:
            np.testing.assert_allclose(charge.sum(), (b - a).sum() * scale, atol=1.0e-9)
        out.append(charge)
    return out


def frame(t, j, a=0.15, res=12, taus=TIMES, **opts):
    theta = t.theta(j)
    # A measured charge curve and a measured angle law for this very rod
    # can replace the provisional unit deposition and transferred angles.
    domain = Field(a, float(theta), res=res, **opts)
    for tau, q in zip(taus, sources(domain, t, j, taus), strict=True):
        v, meta = domain.solve(q)
        ix = np.argmax(v[domain.tag])
        yield (
            dict(j=j, time=t.time[j + t.per], theta=theta, tau=tau, top=domain.h[ix], **meta),
            domain,
            q,
            v,
        )


def series(path, key="main", a=0.15, res=12, step=1):
    trace = Trace.load(path, key)
    out = []
    for j in range(0, trace.per, step):
        out.extend(numbers(m) for m, _, _, _ in frame(trace, j, a=a, res=res))
        if len(out) % (6 * 48) == 0:
            print(key, j, flush=True)
    for tau in TIMES:
        row = max((m for m in out if m["tau"] == tau), key=lambda r: r["peak"])
        print(
            "peak",
            key,
            tau,
            row["j"],
            row["theta"],
            row["pC"] * 30,
            row["pJ"] * 900,
            row["peak"] * 30,
            flush=True,
        )
    return out


# Each output stores one full cycle and all leakage time constants. Include
# coarsening, a second late window and a second mechanical mesh.
TRACES = {
    "main": (0.15, 20),
    "late": (0.15, 12),
    "high820": (0.15, 12),
    "size2": (0.1, 12),
    "size5": (0.25, 12),
    "hot": (0.15, 12),
    "grip": (0.15, 12),
    "plusHalf": (0.15, 12),
    "outer835": (0.15, 20),
    "deep820": (0.15, 20),
    "space9f820": (0.15, 12),
    "resist": (0.15, 12),
    "space10f820": (0.15, 12),
    "space11f820": (0.15, 12),
    "space12f820": (0.15, 12),
    "hd820": (0.15, 12),
}


def outfile(work, key):
    a, r = TRACES[key]
    return work / "stem" / f"loss-{key}-{r}-1.json"


def collect_loss(path, keys=None):
    import json

    for key in keys or TRACES:
        a, r = TRACES[key]
        data = series(path, key, a, r, 1)
        outfile(path, key).write_text(json.dumps(data, allow_nan=False))


if __name__ == "__main__":
    collect_loss(Path(sys.argv[1]), sys.argv[2:])
