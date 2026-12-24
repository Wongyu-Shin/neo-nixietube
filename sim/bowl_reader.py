"""Conditioning of a camera-only differential test near a proposed load change.

The observable is signed arc displacement (pixels) in two repeated releases.
A camera phase offset is different from load timing uncertainty.
"""

from dataclasses import replace
import numpy as np
from .bowl_energy import advance
from .bowl_switch import run

OFFSETS = np.arange(-12, 13, 2)
MODES = ("last", "drift", "phase", "curve", "both")


def weights(mode, template, rate):
    # Return weights calibrated to an electrical fraction of 1. No clipping.
    if mode not in MODES:
        raise ValueError("Unknown camera model")
    q = OFFSETS / 12
    if mode == "last":
        return np.eye(len(q))[-1] / template[-1]
    columns = [np.ones(len(q)), q]
    if mode in ("curve", "both"):
        columns.append(q * q)
    if mode in ("phase", "both"):
        columns.append(rate)
    design = np.column_stack(columns)
    residual = template - design @ np.linalg.lstsq(design, template, rcond=None)[0]
    if np.linalg.norm(residual) < 1e-6:
        raise ValueError("No independent signal")
    return residual / (residual @ template)


def nuisance(s, par, at, radius, base):
    t = at + OFFSETS
    # One standard deviation of mismatch for a pair. These are design assumptions.
    obs = [np.ones(len(t)) * 0.5, OFFSETS / 12 * 0.25]
    for spec, skip, cond in [
        (s, 0.25, par),
        (replace(s, first=s.first + 0.5), 0.0, par),
        (replace(s, initial=s.initial + 0.01), 0.0, par),
        (s, 0.0, par * [1, 1.02, 1, 1]),
        (s, 0.0, par * [1, 1, 1.02, 1]),
        (s, 0.0, par * [1, 1, 1, 1.02]),
    ]:
        obs.append((advance(spec, cond, t + skip)[0] - base[0]) * radius)
    return np.stack(obs)


def optimal(signature, patterns, pixel=0.2):
    cov = patterns.T @ patterns + 2 * pixel**2 * np.eye(len(signature))
    v = np.linalg.solve(cov, signature)
    return v / (v @ signature)


def estimate(s, par, design):
    result = []
    for row in design["test"]:
        at = row["at"]
        if at < 12 or row["eta"] != 0.1:
            continue
        t = at + OFFSETS
        base = advance(s, par, t)
        rate = base[1] * design["px"] / (s.clock * 1000)
        template = np.r_[np.zeros(7), row["after"]] / 0.1
        # When the two camera clocks differ, an open release itself produces displacement.
        exact = (advance(s, par, t + 0.25)[0] - base[0]) * design["px"]

        error = nuisance(s, par, at, design["px"], base)
        row_weights = []
        for mode in (*MODES, "mix"):
            w = (
                optimal(template, error)
                if mode == "mix"
                else weights(mode, template, rate)
            )
            budget = np.sqrt(np.linalg.norm(error @ w) ** 2 + 0.08 * (w @ w))
            row_weights.append(
                dict(
                    mode=mode,
                    wt=w,
                    budget=budget,
                    sources=error @ w,
                    norm=np.linalg.norm(w),
                    box=np.linalg.norm(w, 1),
                    linear=w @ rate,
                    shift=w @ exact,
                )
            )
        result.append(
            dict(
                at=at,
                rate=rate,
                open=base[0] * design["px"],
                sensitivity=template,
                mismatch=exact,
                filters=row_weights,
            )
        )
    best = {}
    for j, mode in enumerate(MODES):
        best[mode] = min(result, key=lambda row: row["filters"][j]["norm"])["at"]
    best["mix"] = min(result, key=lambda row: row["filters"][-1]["budget"])["at"]
    return dict(offsets=OFFSETS, results=result, opt=best)


def perturb(s, par, d, resp):
    choices = sorted({d["delay"], resp["opt"]["phase"], resp["opt"]["mix"]})
    res = []
    for at in choices:
        row = next(v for v in resp["results"] if v["at"] == at)
        t = at + OFFSETS
        x = row["open"]
        for change, spec, eta, skip, switch, cond in [
            ("null", s, 0.0, 0.0, at, par),
            ("ref", s, 0.1, 0.0, at, par),
            ("one", s, 0.01, 0.0, at, par),
            ("phase", s, 0.0, 0.25, at, par),
            ("slow", s, 0.1, 0.25, at, par),
            ("trigger", s, 0.1, 0.0, at + 1.0, par),
            ("launch", replace(s, first=s.first + 0.5), 0.0, 0.0, at, par),
            ("pre", replace(s, initial=0.01), 0.0, 0.0, at, par),
            ("contact", s, 0.0, 0.0, at, np.array(par) * [1.0, 1.02, 1.0, 1.0]),
            ("lag", s, 0.0, 0.0, at, np.array(par) * [1.0, 1.0, 1.02, 1.0]),
        ]:
            z, _, _ = run(spec, cond, eta, t + skip, switch)
            y = z[0] * d["px"]
            res.append(
                dict(
                    at=at,
                    change=change,
                    eta=eta,
                    values=[w["wt"] @ (y - x) for w in row["filters"]],
                    diff=y - x,
                )
            )
    return res
