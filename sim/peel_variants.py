"""Processing, physical geometry and clock stress tests for the three pads."""

from dataclasses import replace

import numpy as np
from .peel_read import Substrate, front, readout, reject, history
from .peel_hold import signature, program, stops, ident, fresh

HYPOTHESES = (
    "nominal",
    "fit_167",
    "fit_125",
    "fit_83",
    "far_wall",
    "glass_thin",
    "glass_thick",
    "slide",
    "k4",
    "k7",
    "air_back",
    "slot_small",
    "slot_wide",
    "gap_down",
    "gap_up",
    "radius_shrink",
    "radius_grow",
    "tall",
    "short",
    "void10",
    "void25",
    "bond25",
    "bond50",
)


def variants(rows, mode):
    changes = {
        "nominal": {},
        "fit_167": {"h": 0.05 / 3},
        "fit_125": {"h": 0.0125},
        "fit_83": {"h": 0.05 / 6},
        "far_wall": {"radius": 9.0, "height": 10.0},
        "glass_thin": {"glass": 0.13},
        "glass_thick": {"glass": 0.21},
        "slide": {"glass": 1.0},
        "k4": {"eps": 4.0},
        "k7": {"eps": 7.0},
        "void10": {"bond": 0.010},
        "void25": {"bond": 0.025},
        "bond25": {"bond": 0.025, "fill": 3.0},
        "bond50": {"bond": 0.05, "fill": 3.0},
        "air_back": {"backing": 1.0},
    }
    b = Substrate(**changes.get(mode, {}))
    slot = {"slot_small": 0.05, "slot_wide": 0.15}.get(mode, 0.10)
    scale = {"radius_shrink": 0.95, "radius_grow": 1.05}.get(mode, 1.0)
    lift = {"gap_down": -0.03, "gap_up": 0.03}.get(mode, 0.0)
    stretch = {"tall": 1.05, "short": 0.95}.get(mode, 1.0)
    if mode not in HYPOTHESES:
        raise ValueError(mode)
    geom = []
    for r in rows:
        p = r["p"]
        z = p.z * stretch + (lift if p.z[0] > 0 else 0.0)
        geom.append(
            r | dict(base=r["base"] * scale**2, p=replace(p, r=p.r * scale, z=z))
        )
    return geom, b, slot


def compare(reference, run, tau=20):
    x = signature(reference, tau)[0]
    s, w, e = readout(x, reference.c, reference.time)
    y = signature(run, tau)[0]
    gain = np.sum(w * y)
    bias = np.sum(abs(np.sum(w * run.c, axis=1)))
    r = reject(y - gain * x, reference.c, reference.time)
    own = ident(run, [tau])
    return dict(
        gain=gain,
        liquid_V=bias,
        remains=np.linalg.norm(r),
        own=own["effective"][0],
        clock=own["clock"][0],
        nominal=s,
        worst=e,
    )


def verify(rows, frames, stop=276):
    h = history(rows)
    base = program(frames, h, stop)
    results = []
    for mode in HYPOTHESES:
        geom, b, slot = variants(rows, mode)
        batch = (
            frames if mode in ("nominal", "slot_small", "slot_wide") else front(geom, b)
        )
        prog = program(batch, history(geom), stop, slot=slot)
        r = compare(base, prog)
        trials = stops(batch, history(geom), slot=slot)
        best = max(trials, key=lambda v: v["score"])
        results.append(
            dict(
                mode=mode,
                h=b.h,
                thickness=b.glass,
                k=b.eps,
                slot=slot,
                bond=b.bond,
                fill=b.fill,
                nodes=sum(s.size for s in batch.values()),
                flux=max(np.max(abs(s.C.sum(1))) for s in batch.values()),
                symmetry=max(np.max(abs(s.C - s.C.T)) for s in batch.values()),
                unity=max(np.max(abs(s.w.sum(1) - 1)) for s in batch.values()),
                best=best["stop"],
                score=best["score"],
                **r,
            )
        )
    return results


def timing(p, tau):
    y = signature(p, tau)
    s, w, e = readout(y, p.c, p.time)
    life = np.atleast_1d(tau).astype(float)[:, None]
    # Same time within an interval for that parcel at every read.
    early = np.exp(-p.dtime / life)
    v = fresh(p, life.ravel()) * 0
    for i, t in enumerate(life[:, 0]):
        age = p.time[:, None] - p.epoch
        v[i] = np.where(age < -1.0e-8, 0.0, np.exp(-np.maximum(0, age) / t))
    coef = np.einsum("utk,utj,tjk->uj", w, v, p.deposited)
    return np.sum(np.minimum(coef * early, coef), axis=1), np.sum(
        np.maximum(coef * early, coef), axis=1
    )
