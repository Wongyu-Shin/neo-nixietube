"""Propagate independent perturbations of *both* releases through nonlinear ODEs."""

import numpy as np
from .bowl_reader import OFFSETS
from .bowl_switch import TAU_MS


def exposures(s, par, at, eta, rand, drift, noise, loaded=True, refine=1, stress=1):
    # Paired perturbations have std 1. Single-release deviations need factor 1/sqrt(2).
    vals = rand * stress / np.sqrt(2)
    b, k, lam, mu = par
    x = np.radians(s.first + 0.5 * vals[3] - s.ref)
    z = s.initial + 0.01 * vals[4]
    state = np.stack((x, np.zeros(len(x)), z, z))
    k = k * (1 + 0.02 * vals[5])
    lam = lam * (1 + 0.02 * vals[6])
    mu = mu * (1 + 0.02 * vals[7])

    def evolve(dt, maximum, load):
        n = max(1, int(np.ceil(np.max(dt) / maximum * refine)))
        step = dt / (1000 * s.clock * n)

        def rhs(q):
            u, v, h, e = q
            rate = lam + mu * abs(v)
            return np.stack(
                (
                    v,
                    (-np.sin(u) - b * v - k * ((1 - eta) * h + eta * e)) / s.inertia,
                    v - rate * h,
                    v - (rate + load) * e,
                )
            )

        for j in range(n):
            a = rhs(state)
            bc = rhs(state + 0.5 * step * a)
            c = rhs(state + 0.5 * step * bc)
            d = rhs(state + step * c)
            state[:] += (step / 6) * (a + 2 * (bc + c) + d)

    shots = []
    previous = 0.0
    start = at + 0.2 * drift * stress
    for dt in OFFSETS:
        instant = at + dt + 0.25 * vals[2]
        if np.min(instant - previous) < 0:
            raise ValueError("Nonmonotone or negative camera time")
        # Partition each interval exactly at the load edge. The times of both
        # camera and switch change between trials.
        division = np.minimum(instant, np.maximum(start, previous))
        if np.max(division - previous) > 0:
            evolve(division - previous, 0.45, 0.0)
        if np.max(instant - division) > 0:
            evolve(instant - division, 0.08, 1000 * s.clock / TAU_MS if loaded else 0.0)
        previous = instant
        shots.append(state[0].copy())
    bias = 0.5 * vals[0, :, None] + 0.25 * vals[1, :, None] * OFFSETS / 12 + 0.2 * noise
    return np.array(shots).T, bias


def compare_noise(s, par, resp, design, n=4096):
    rng = np.random.default_rng(76029)
    pair = [
        (
            rng.standard_normal((8, n)),
            rng.standard_normal(n),
            rng.standard_normal((n, len(OFFSETS))),
        )
        for j in range(2)
    ]
    outputs = []
    for at in sorted({design["delay"], resp["opt"]["phase"], resp["opt"]["mix"]}):
        row = next(v for v in resp["results"] if v["at"] == at)
        for eta, stress in [(0.0, 1), (0.01, 1), (0.1, 1), (0.1, 2)]:

            def shot(idx, refine, limit=n):
                ran, drift, add = pair[idx]
                a, b = exposures(
                    s,
                    par,
                    at,
                    eta,
                    ran[:, :limit],
                    drift[:limit],
                    add[:limit],
                    bool(idx),
                    refine,
                    stress,
                )
                return design["px"] * a + b

            diff = shot(1, 1) - shot(0, 1)
            use = min(80, n)
            test = shot(1, 2, use) - shot(0, 2, use)
            assert np.max(abs(test - diff[:use])) < 0.002
            stats = []
            for f in row["filters"]:
                error = diff @ f["wt"] - eta
                stats.append(
                    dict(
                        bias=error.mean(),
                        rms=np.sqrt(np.mean(error**2)),
                        p95=np.quantile(abs(error), 0.95),
                        over=np.mean(error + eta > 0.05),
                        mid=np.median(error),
                    )
                )
            outputs.append(
                dict(
                    at=at,
                    eta=eta,
                    n=n,
                    stress=stress,
                    stats=stats,
                    check=np.max(abs(test - diff[:use])),
                )
            )
    return outputs
