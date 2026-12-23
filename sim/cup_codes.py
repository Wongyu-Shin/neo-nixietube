"""AC interference discriminator for the stationary samples in two opposed cups.

Estimate the same change a second way. 13 timestamps per packet let a
third-order zero at each of 60 and 120 Hz coexist with unit DC gain. The
ADC quantises the sum in the stress test. Only the *analogue linear*
susceptibility is bounded by interpolation between sampled frequencies.
"""

import numpy as np
from .cup_trace import DEFAULT, FULL, simulate, times
from .cup_cycle import matched
from .cup_noise import Noise, inputs
from .cup_files import save, table

PERIOD = 1 / 300
STEP = FULL / 32768


def packets(t, duration):
    pre = np.flatnonzero((t >= -0.18) & (t <= -0.01))
    post = np.flatnonzero((t >= duration + 0.01) & (t <= duration + 0.055))
    if len(t) < 39 or np.any(np.diff(t) <= 0) or len(pre) < 26 or len(post) < 13:
        raise ValueError("Need two initial and one final packet of 13 samples")
    return pre[:13], pre[-13:], post[:13]


def clock_weights(t):
    """Fit the zeros and their two frequency derivatives on measured timestamps."""
    if len(t) != 13 or np.any(np.abs(np.diff(t) - PERIOD) > 0.000201):
        raise ValueError("Nonuniform clock beyond supported range")
    x = t - t[6]
    col = [np.ones_like(t)]
    for hz in (60.0, 120.0):
        z = np.exp(2.0j * np.pi * hz * x)
        for i in range(3):
            v = z * (x / 0.02) ** i
            col.extend([v.real, v.imag])
    a = np.stack(col)
    w = np.linalg.solve(a, np.eye(len(t))[0])
    if np.min(w) < 0 or abs(w).sum() > 1.00001:
        raise ArithmeticError("Packet weights are not a convex average")
    return w


def transpose(t, weights, p=DEFAULT):
    """Adjoint of the charge reconstruction including cumulative trapezoids."""
    d = weights.copy() * p.c
    increments = p.conductance * np.diff(t) * 0.5 * np.cumsum(weights[::-1])[::-1][1:]
    d[:-1] += increments
    d[1:] += increments
    return -1000.0 * d


def dual(t, duration=0.4):
    t = np.asarray(t)
    a, b, c = packets(t, duration)
    m = np.zeros((3, len(t)))
    for z, i in zip(m, (a, b, c)):
        z[i] = clock_weights(t[i])
    x, y, z = m @ t
    boost = (z - y) / (y - x)
    raw = m[2] - m[1] - boost * (m[1] - m[0])
    pre = (t >= -0.18) & (t <= -0.01)
    post = (t >= duration + 0.01) & (t <= duration + 0.055)
    base = post / post.sum() - pre / pre.sum()
    r = t[pre] - np.mean(t[pre])
    base[pre] -= ((base @ t) / (r @ r)) * r
    return np.stack([transpose(t, w) for w in (base, raw)])


def band(t, w, multiple=1, steps=1000):
    """Worst fC per mV over ±0.2 Hz and twice that interval for the harmonic."""
    centre = (np.max(t) + np.min(t)) / 2
    x = (t - centre) * 2 * np.pi
    f = np.linspace(59.8, 60.2, steps + 1) * multiple
    v = np.abs((w * 0.001) @ np.exp(1j * x[:, None] * f))
    interp = (np.abs(w) * 0.001) @ (x * x) * (0.4 * multiple / steps) ** 2 / 8
    return v[:, steps // 2], v.max(axis=1) + interp


def offset(t, output, mark):
    # Voltage in V before the final ADC rounding step. Treat the
    # interference amplitude as that remaining after conversion aperture.
    j = np.arange(-15.5, 16, 1) / (32 * 860)
    return np.interp(mark[:, None] + j, t, output).mean(axis=1)


def quantise(signal):
    codes = np.rint(signal / STEP)
    if (np.abs(codes) >= 32767).any():
        raise ArithmeticError("Overload")
    return codes * STEP


def code_trials(t, w, v, target, rng, runs=4096):
    # Model the part of the ADC noise before rounding by subtracting the
    # variance of one uniform step. This decomposition is a hypothesis.
    a, b = inputs(t, DEFAULT, Noise())
    cov = a + b - np.eye(len(t)) * STEP**2 / 12
    noise = rng.standard_normal((runs, len(t))) @ np.linalg.cholesky(cov).T
    f = rng.uniform(59.8, 60.2, (runs, 1))
    phase = 2 * np.pi * f * t
    tone = 0.001 * np.cos(phase + rng.uniform(0, 2 * np.pi, (runs, 1)))
    harmonic = 0.0005 * np.cos(2 * phase + rng.uniform(0, 2 * np.pi, (runs, 1)))
    for name, interference in (
        ("quiet", noise),
        ("tone", tone + harmonic),
        ("both", tone + harmonic + noise),
    ):
        readings = quantise(v + interference) @ w.T - target
        yield name, np.quantile(abs(readings), (0.5, 0.95, 0.99), axis=0)


def build_demo(row, runs=4096):
    rng = np.random.default_rng(2178)
    fields = []
    trials = []
    demo = {}
    for duration in (0.40, 0.27, 0.67):
        time, out, charge, _ = simulate(row, duration=duration)
        for c in (0, 1):
            for jitter in (False, True):
                t = times(c, duration=duration)
                if jitter:
                    # The two independent clock perturbations lie within
                    # ±45 µs of the same nominal schedule, so the alternating
                    # two-channel intervals lie within ±90 µs.
                    t = t + rng.uniform(-45e-6, 45e-6, len(t))
                t = np.round(t, 12)
                v = offset(time, out[0, :, c], t)
                target = charge[0, -1, c]
                w = dual(t, duration)
                y = w @ quantise(v)
                assert abs(y[0] - matched(t, quantise(v), duration)["y"]) < 1e-7
                sigma = np.sqrt(np.diag(w @ sum(inputs(t, DEFAULT)) @ w.T))
                v1, m1 = band(t, w)
                v2, m2 = band(t, w, 2)
                key = dict(
                    duration_s=duration, channel="GM"[c], jitter_us=45 * int(jitter)
                )
                for i in (0, 1):
                    fields.append(
                        dict(
                            **key,
                            grouped=i,
                            target_fC=target,
                            estimate_fC=y[i],
                            sd_fC=sigma[i],
                            tone60=v1[i],
                            tone120=v2[i],
                            range60=m1[i],
                            range120=m2[i],
                            round_fC=np.sum(abs(w[i])) * STEP / 2,
                        )
                    )
                for name, q in code_trials(t, w, v, target, rng, runs):
                    for i in (0, 1):
                        trials.append(
                            dict(
                                **key,
                                grouped=i,
                                condition=name,
                                runs=runs,
                                median_fC=q[0, i],
                                p95_fC=q[1, i],
                                p99_fC=q[2, i],
                            )
                        )
                if duration == 0.4:
                    demo[key["channel"] + str(key["jitter_us"])] = dict(
                        t=t, v=v, target=target, reference=w
                    )
    return dict(fields=fields, trials=trials, examples=demo)


def report(row):
    data = build_demo(row)
    save("codes", data)
    table("clock", data["fields"])
    table("codes", data["trials"])
