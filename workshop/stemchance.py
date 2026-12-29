"""Extinction of one electronic seed in the specified, frozen field.

One primary produces a correlated vector of ion arrival counts across
surface bins. Resample entire families, rather than inventing independent
Poisson counts per bin. Each returned unit charge is a Bernoulli opportunity
for *one* secondary, with a common probability p = 0 ... 0.10.
"""

from pathlib import Path
import sys
import numpy as np
from . import PLANS
from .stemgas import cases, GROUPS, source_hash
from .stemavalanche import getblocks
from .swirlcheck import sheet

PROB = np.arange(101) * 0.001
DEPTH = (1, 4, 8, 16)


def recurrence(landings, probability=PROB, depth=DEPTH, poisson=False):
    """Return mean over equiprobable seed bins, and extremes at final depth."""
    n, trials, m = landings.shape
    assert n == m and len(probability) and depth[0] > 0 and np.all(np.diff(depth) > 0)
    assert np.min(landings) >= 0 and np.min(probability) >= 0 and np.max(probability) < 1
    # Independent trials within a stage. This is not independence of the
    # sibling counts: the product is evaluated before averaging over families.
    a = landings.reshape(n * trials, n).astype(float)
    keep = a.sum(1) > 0
    a = a[keep]
    zone = np.nonzero(keep)[0] // trials
    h = np.ones((n, len(probability)))
    history = []
    if not a.size:
        return np.zeros((len(probability), len(depth) + 2))
    first = np.r_[0, np.nonzero(np.diff(zone))[0] + 1]
    who = zone[first]
    for k in range(1, depth[-1] + 1):
        yield_prob = h * probability
        logq = -yield_prob if poisson else np.log1p(-yield_prob)
        success = -np.expm1(a @ logq)
        next_h = np.zeros_like(h)
        next_h[who] = np.add.reduceat(success, first, axis=0) / trials
        assert (next_h <= h + 1.0e-11).all() and next_h.min() >= 0
        h = next_h
        if k in depth:
            history.append(h.mean(0))
    result = np.column_stack([*history, h.min(0), h.max(0)])
    assert np.all(np.diff(result, axis=0) >= -1.0e-11)
    return result


def families(raw):
    # Raw: block, launch, primary, return (last column off-band).
    a = raw["offspring"]
    m, g, n, k = a.shape
    assert np.all(a.sum(axis=2) == np.rint(raw["matrix"] * n))
    assert k == g + 1
    return a[:, :, :, :g].transpose(1, 0, 2, 3).reshape(g, m * n, g)


def report(work):
    ver = source_hash()
    all_curves = []
    rows = []
    idx = -1
    for group in GROUPS:
        for spec in cases(group):
            idx += 1
            if group == "check":
                continue
            raw = getblocks(work, ver, spec)
            counts = families(raw)
            curves = recurrence(counts)
            all_curves.append(curves)
            # Cross-check the model of secondary emission and sample batches.
            opts = np.array([0.005, 0.01, 0.02, 0.05])
            p0 = recurrence(counts, opts, poisson=True)
            part = np.array([recurrence(a[:, :, :-1], opts) for a in raw["offspring"]])
            for j, p in enumerate(opts):
                rows.append(
                    [
                        idx,
                        p,
                        *curves[round(1000 * p)],
                        p0[j, 3],
                        part[:, j, 3].min(),
                        part[:, j, 3].max(),
                    ]
                )
            print(
                idx,
                spec.key,
                spec.torr,
                spec.sign,
                spec.atom,
                curves[10, [0, 3, 5]].round(7),
                flush=True,
            )
    PLANS.mkdir(parents=True, exist_ok=True)
    np.stack(all_curves).astype("<f4").tofile(PLANS / "fiber-chance.f32")
    sheet(
        "fiber-chance",
        "id gamma p1 p4 p8 p16 min_zone16 max_zone16 poisson16 min_block16 max_block16",
        rows,
    )


if __name__ == "__main__":
    report(Path(sys.argv[1]))
