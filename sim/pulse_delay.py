"""Time of first-generation Ne ion returns and growth in the frozen field."""

from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
import argparse
import json

import numpy as np
from scipy.optimize import brentq

from .distribution import buckets
from .pulse import Box, Trial, Carriers
from .feedback_report import bootstrap, survival


def cases():
    return dict(
        departure=dict(x=0.0),
        clear=dict(x=2.0),
        energy=dict(x=2.0, q=85.2257),
        deep=dict(x=2.0, p=40.0),
        low=dict(q=90.0),
        high=dict(q=100.0),
        diffusion=dict(diffusion=1.0),
        wide=dict(diffusion=10.0),
        fine=dict(box="fine"),
        ground=dict(box="base"),
        **{k: dict(box=k) for k in ("sides", "lid", "tight", "middle")},
    )


def sample(folder, config, repeat=24):
    name, options = config
    path = folder / f"delay-{name}.npz"
    if path.exists():
        return
    seed = 73422 + list(cases()).index(name) * 1091
    t = Trial(**options, weight=1, gamma=0.0, until=120000.0, seed=seed)
    b = Box(t.board(), t.x)
    reps = max(8, round(repeat * 400 / len(b.sites)))
    starts = np.tile(b.sites, (reps, 1))
    t = Trial(**(vars(t) | dict(count=len(starts))))
    field = b.solve(b.surface(t.q), t.q)
    with Carriers(folder, b, t, starts) as state:
        a, events = state.scan(field)
    assert np.all(a[:, 33] == 0)
    assert np.all(events[:, 2] > 0.0) and np.all(events[:, 2] <= t.until)
    print(
        name,
        len(a),
        len(events),
        np.quantile(events[:, 2], [0.5, 0.9, 0.99]),
        round(a[:, 34].sum() / a[:, 3].sum(), 5),
        flush=True,
    )
    np.savez_compressed(
        path,
        config=json.dumps(vars(t)),
        patch=b.patch,
        starts=len(starts),
        counts=a,
        primary=events[:, 0].astype(np.int32),
        target=events[:, 1].astype(np.int32),
        us=events[:, 2] / 1000.0,
    )


class Arrival:
    def __init__(self, data, rows=5, cols=10):
        patch = data["patch"].astype(bool)
        labels = buckets(patch, rows, cols)
        self.sites = labels[patch]
        self.size = rows * cols
        n = len(data["counts"])
        self.reps = n // len(self.sites)
        self.groups = np.tile(self.sites, self.reps)
        self.primary = data["primary"]
        self.target = labels.ravel()[data["target"]]
        if self.target.min() < 0:
            raise ValueError("target not on patch")
        self.us = data["us"]
        self.index = self.groups[self.primary] * self.size + self.target
        self.mass = np.bincount(self.groups)
        self.counts = (
            np.bincount(self.primary * self.size + self.target, minlength=n * self.size)
            .reshape(self.reps, len(self.sites), self.size)
            .astype(float)
        )
        assert np.array_equal(self.counts.sum(2).ravel(), data["counts"][:, 11])

    def matrix(self, r=0.0):
        w = None if r == 0 else np.exp(-r * self.us)
        m = np.bincount(self.index, weights=w, minlength=self.size**2)
        return m.reshape(self.size, self.size) / self.mass[:, None]

    def rho(self, r=0.0):
        return float(abs(np.linalg.eigvals(self.matrix(r))).max())

    def rate(self, gamma):
        if self.rho() * gamma <= 1.0:
            return None
        return float(brentq(lambda r: self.rho(r) * gamma - 1.0, 0.0, 200.0))

    def summary(self, seed=5163):
        _, rho, lo, hi = bootstrap(self.counts, self.sites, seed, 256)
        assert abs(rho - self.rho()) < 1.0e-8
        trace = survival(
            self.counts, self.sites, gammas=[0.02, 0.03, 0.04, 0.05], steps=20
        )
        return dict(
            rho=rho,
            lo=lo,
            hi=hi,
            trace=trace,
            rates=[self.rate(g) for g in [0.02, 0.03, 0.04, 0.05]],
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("tags", nargs="*")
    parser.add_argument("--jobs", type=int, default=2)
    args = parser.parse_args()
    config = cases()
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        list(
            pool.map(
                partial(sample, args.folder),
                [(k, config[k]) for k in args.tags or config],
            )
        )
