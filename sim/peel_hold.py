"""Choose a single deliberate hold while testing the lifetime of the trail.

The added interval is counterfactual. The calculation replays the recorded
radius trajectory unchanged except for a stop with no fresh charge, and
tests whether that assumption can be rejected by another camera.
"""

from dataclasses import dataclass

import numpy as np
from .peel_read import SAMPLE, reject, readout

HOLD = (2 / 3, 2.0, 6.0, 18.0, 60.0)
CANONICAL = (1.0, 2.0, 5.0, 10.0, 20.0, 40.0, 80.0, 160.0)
EDGES = (0.50, 1.10, 1.90)


@dataclass
class Schedule:
    time: np.ndarray
    frame: np.ndarray
    c: np.ndarray
    epoch: np.ndarray
    dtime: np.ndarray
    deposited: np.ndarray
    K: np.ndarray
    size: np.ndarray


def program(frames, h, stop=None, pauses=HOLD, edges=EDGES, slot=0.1, sample=SAMPLE):
    """Parcel birth intervals are shifted in time only *after* a hold."""
    if stop is not None and (
        stop not in sample or min(pauses) <= 0 or min(np.diff(pauses)) <= 0
    ):
        raise ValueError("Hold at a recorded pose, in chronological order")
    delays = 0.0 if stop is None else pauses[-1]
    epoch = h.time[1:] - h.time[0]
    if stop is not None:
        epoch = epoch + delays * (np.arange(len(epoch)) + 81 > stop)
    t = []
    seq = []
    c = []
    terms = []
    k = []
    count = []
    for i in sample:
        reading = frames[i].pads(edges, slot)
        arrival = (
            h.time[i - 80]
            - h.time[0]
            + (delays if stop is not None and i > stop else 0.0)
        )
        # dF is negative for positive surface charge, as radius decreases.
        d = np.diff(reading.primitive(h.radius), axis=0)[:, 2:]
        for offset in (0.0, *pauses) if i == stop else (0.0,):
            seq.append(i)
            t.append(arrival + offset)
            c.append(reading.C[2:, 1])
            terms.append(d)
            k.append(reading.C[2:, 2:])
            count.append(frames[i].size)
    return Schedule(
        np.array(t),
        np.array(seq),
        np.array(c),
        epoch,
        np.diff(h.time),
        np.array(terms),
        np.array(k),
        np.array(count),
    )


def fresh(p, tau):
    k = np.atleast_1d(tau).astype(float)[:, None, None]
    if not np.all(k > 0):
        raise ValueError("Positive time constants")
    age = p.time[:, None] - p.epoch[None, :]
    t = p.dtime / k
    mean = -np.expm1(-t) / np.where(t == 0, 1, t)
    return np.where(
        age < -1e-8, 0.0, np.exp(-np.maximum(0.0, age) / k) * np.where(t == 0, 1, mean)
    )


def signature(p, tau, distribution=1.0):
    return np.einsum("utj,tjk->utk", fresh(p, tau) * distribution, p.deposited)


def ident(p, tau=CANONICAL):
    """Local sensitivity to log lifetime after eliminating amplitude and vice versa."""
    t = np.array(tau)
    if not np.isfinite(t).all():
        raise ValueError("Finite lifetime needed for a derivative")
    h = 0.0001
    v, q, y = np.split(
        reject(signature(p, np.r_[t, t * np.exp(h), t * np.exp(-h)]), p.c, p.time), 3
    )
    u = (q - y) / (2 * h)
    a, b = [np.linalg.norm(r, axis=(1, 2)) for r in (v, u)]
    cos = np.sum(v * u, axis=(1, 2)) / (a * b)
    sin = np.sqrt(np.maximum(0.0, 1 - cos * cos))
    return dict(signal=a, slope=b, cosine=cos, effective=a * sin, clock=b * sin)


def stops(frames, h, slot=0.1, edges=EDGES):
    rows = []
    for j in (None, *SAMPLE):
        p = program(frames, h, j, slot=slot, edges=edges)
        r = ident(p)
        rows.append(dict(stop=j, **r))
    top = np.max([s["effective"] for s in rows], axis=0)
    best = np.max([s["clock"] for s in rows], axis=0)
    for row in rows:
        row["score"] = np.min(np.r_[row["effective"] / top, row["clock"] / best])
    return rows


def sweep_traces(p, measured, tau, delta):
    """Necessary intervals assuming bounded charge-domain error per reading.

    Orthogonal projection is not an exact inverse of a hypercube. Report
    only a necessary set here; the companion LP checks feasibility exactly.
    """
    x = signature(p, tau)
    s, w, e = readout(x, p.c, p.time)
    z = reject(measured, p.c, p.time)
    estimate = np.einsum("tij,ij->t", w, z)
    residual = np.linalg.norm(
        z - estimate[:, None, None] * reject(x, p.c, p.time), axis=(1, 2)
    )
    slack = measured.size * delta**2 - residual**2
    d = np.minimum(np.sqrt(np.maximum(0, slack)) / s, e * delta)
    return np.column_stack(
        [estimate, residual, estimate - d, estimate + d, slack >= -1.0e-12]
    )
