"""Jointly search ring layout and pause timing without re-solving the fields.

One independent unknown liquid potential per exposure. For an additional
radial contrast, the derivative is evaluated at a uniform deposited charge.
Whitened comparisons here assume equal independent per-exposure noise.
"""

import numpy as np
from .peel_read import SAMPLE, reject
from .peel_hold import CANONICAL, fresh, program, EDGES
from .peel_inverse import masks


def weights(p, tau=CANONICAL):
    a = fresh(p, tau)
    t = np.asarray(tau)[:, None, None]
    u = p.dtime / t
    age = np.maximum(0.0, p.time[:, None] - p.epoch)
    # d / d log(tau) of the birth-interval average
    return a, a * (age / t + 1.0 - u / np.expm1(u))


def trial(p, delta, tau=CANONICAL):
    a, da = weights(p, tau)
    rel = np.r_[a, da, a * delta]
    pose = np.searchsorted(SAMPLE, p.frame)
    return p.time, pose, rel


def orthogonal(x, y):
    return x - y * (np.sum(x * y, axis=-1) / np.sum(y * y, axis=-1))[:, None]


def metric(c, d, plan):
    t, pose, rel = plan
    raw = np.einsum("ltj,tjk->ltk", rel, d[pose])
    clean = reject(raw, c[pose], t).reshape(len(rel), -1)
    v, g, w = np.split(clean, 3)
    # Unknown contrast is an additional nuisance parameter.
    v2 = orthogonal(v, w)
    g2 = orthogonal(g, w)
    return np.array(
        [
            np.linalg.norm(orthogonal(x, y), axis=1)
            for x, y in ((v, g), (g, v), (v2, g2), (g2, v2))
        ]
    )


def scan(frames, h, scores):
    plan = []
    delta = np.diff(-masks(h.radius, 2), axis=0)[0]
    for i in (None, *SAMPLE):
        p = program(frames, h, i)
        plan.append(trial(p, delta))
    out = []
    for r in scores:
        p = program(frames, h, edges=r["edges"])
        for i, item in enumerate(plan):
            out.append(metric(p.c, p.deposited, item))
    return np.array(out).reshape(len(scores), len(plan), 4, -1)


def ranking(quality, scores):
    """Relative worst sensitivity across both parameters and all lifetimes."""
    n = np.array([d["n"] for d in scores])
    samples = np.array([15] + [20] * len(SAMPLE))
    strategies = []
    for two in (False, True):
        for fixed in (False, True):
            x = quality[:, :, 2 * two : 2 * two + 2]
            if fixed:
                x = x * np.sqrt(60 / (n[:, None] * samples))[:, :, None, None]
            top = x.max(axis=(0, 1))
            score = (x / top).min(axis=(2, 3))
            strategies.append(score)
    return np.array(strategies)


def run(frames, h, scores):
    from .peel_digest import table, save

    q = scan(frames, h, scores)
    f = ranking(q, scores)
    show = []
    for i, row in enumerate(scores):
        for j, stop in enumerate((None, *SAMPLE)):
            show.append(
                dict(
                    pads=row["n"],
                    edges_mm=" ".join(map(str, row["edges"])),
                    stop=stop,
                    uniform=f[0, i, j],
                    uniform_time=f[1, i, j],
                    split=f[2, i, j],
                    split_time=f[3, i, j],
                )
            )
    table("joint", show)
    save(
        "joint",
        [
            dict(
                edges=r["edges"],
                fraction=r["fraction"],
                strength=r["strength"],
                score=f[:, i],
            )
            for i, r in enumerate(scores)
        ],
        7,
    )
    best = [np.unravel_index(x.argmax(), x.shape) for x in f]
    ref = next(i for i, d in enumerate(scores) if tuple(d["edges"]) == EDGES)
    for k, (i, j) in enumerate(best):
        print(
            k,
            scores[i]["edges"],
            (None, *SAMPLE)[j],
            f[k, i, j],
            "reference",
            f[k, ref, 13],
            flush=True,
        )
    return q, f
