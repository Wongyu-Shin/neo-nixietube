"""Calibrate a charge readout from a zero-charge cycle and a known step.

Two linear observations can fit the capacitance and the conductance
without trusting either component label. Units ms, V, Gohm, pF, pC.
"""

from itertools import product
from dataclasses import replace
import numpy as np
from scipy.signal import lfilter

from .split_meter import Probe
from .split_cycle import cycle, transient, CASES, RATE, RAMP, END
from .pulse_report import write
from .feedback_report import csvfile
from .distribution import PUBLIC

C_REF = 10.0
STEP = 0.1
REF = C_REF * STEP
BLANK = 2.0


def fast(p, s):
    from .split_cycle import state_matrix

    t, v, pad = [s[k] for k in ("t", "ref", "pad")]
    a = state_matrix(p, t[1])
    # The same ramp/hold transition as the charge audit with two states.
    source = np.stack((v[:-1], np.diff(v) / t[1], np.diff(pad) / t[1]))
    k = a[:2, 2:5] @ source
    den = [1.0, -a[0, 0] - a[1, 1], a[0, 0] * a[1, 1] - a[1, 0] * a[0, 1]]
    y = k[1].copy()
    y[1:] += a[1, 0] * k[0, :-1] - a[0, 0] * k[1, :-1]
    return np.r_[0.0, lfilter([1.0], den, y)] - v


def standards(signal):
    t, v = signal["t"], signal["ref"]
    blank = dict(t=t, ref=v, pad=BLANK * v)
    rising = np.clip((t - t[-1] + RAMP + END) / RAMP, 0.0, 1.0)
    step = dict(t=t, ref=np.zeros_like(v), pad=rising * REF)
    return blank, step


def features(t, d):
    duration = t[-1] - t[0]
    return np.array(
        [d[-1] - d[0], np.sum(0.5 * (d[1:] + d[:-1]) * np.diff(t))]
    ), duration


def fit(zero, standard, q=REF):
    matrix = np.stack([zero, standard])
    if np.linalg.cond(matrix) > 1e6:
        raise ValueError("cannot separate the two coefficients")
    c, g = np.linalg.solve(matrix, np.array([0.0, q]))
    if not min(c, g) > 0.0:
        raise ValueError("calibration not passive")
    return c, g


def assess(p, s):
    blank, step = standards(s)
    z, a, b = [features(s["t"], fast(p, u))[0] for u in (s, blank, step)]
    c, g = fit(a, b)
    nominal = 0.1 if p.rf < 0.2 else 1.0
    return dict(
        delta=z[0],
        area=z[1],
        a0=a[0],
        a1=a[1],
        b0=b[0],
        b1=b[1],
        c=c,
        g=g,
        truth=s["pad"][-1],
        read=z[0] * c + z[1] * g,
        naive=z[0] * 10.0 + z[1] / nominal,
    )


def error_bounds(
    a, b, z, seconds_ms, err_delta, err_mean, err_ref, err_scale, err_extra, scale
):
    """Vertex test. The determinant and numerator are separately affine
    in each feature, hence so is each sign test. The quotient is monotone
    in one feature while the other five are held fixed, or constant.
    """
    values = np.array([*a, *b, *z])
    err = np.array([err_delta, err_mean * seconds_ms] * 3) * 1.0e-6
    bounds = []
    for choices in product((-1, 1), repeat=6):
        u, v, w = (values + err * np.array(choices)).reshape(3, 2)
        try:
            c, g = fit(u, v)
        except ValueError:
            return None
        if np.sign(u[0]) != np.sign(a[0]):
            return None
        nominal = c * w[0] + g * w[1]
        bounds.extend(
            (nominal * (1 + d * err_ref) + e * err_extra / 1000)
            / ((1 + k * err_scale) * scale)
            for d, e, k in product((-1.0, 1.0), repeat=3)
        )
    return dict(lo=min(bounds), hi=max(bounds))


def examples():
    p = Probe(rf=1.0)
    examples = []
    for case in CASES:
        signal = cycle(p, case)
        t = signal["t"]
        z, a, b = [fast(p, w) for w in (signal, *standards(signal))]
        stamp = np.column_stack((t, z * 1e3, a * 1e3, b * 1e3))
        # Expose adjusted traces in mV. No arbitrary units, clipping or noise.
        np.savetxt(
            PUBLIC / ("metal-split-input-" + case[0] + ".csv"),
            stamp,
            fmt="%.12g",
            delimiter=",",
            header="t_ms,target_mV,blank_mV,cal_mV",
            comments="",
        )
        hz, ha, hb = (features(t, w)[0] for w in (z, a, b))
        for width in [0.0, 1.0, 5.0, 10.0, 50.0]:
            result = error_bounds(
                ha,
                hb,
                hz,
                t[-1],
                100.0,
                width,
                0.05,
                0.03,
                5.0,
                0.5 * p.drive * signal["tm"][0] * signal["tm"][-1] / signal["cm"][-1],
            )
            examples.append(dict(kind=case[0], mean=width, bounds=result))
    return examples


def sim():
    points = []
    tests = []
    for rf in (0.1, 1.0):
        nominal = Probe(rf=rf)
        dr = 0.05 if rf == 0.1 else 0.30
        for case in CASES:
            s = cycle(nominal, case)
            for u in (s, *standards(s)):
                if max(abs(fast(nominal, u) - transient(nominal, u)["diff"])) > 1e-9:
                    raise ArithmeticError("state reduction")
            for f, c, cp, bw in product(
                [1.0 - dr, 1.0, 1.0 + dr],
                [0.95, 1.0, 1.05],
                [20.0, 60.0, 220.0],
                [700.0, 1400.0, 2100.0],
            ):
                p = replace(nominal, rf=rf * f, cf=c * 10.0, cp=cp, gbw=bw)
                z = assess(p, s)
                points.append(
                    dict(r=rf, kind=case[0], rf=p.rf, cf=p.cf, cp=p.cp, gbw=p.gbw, **z)
                )
                if cp == 60.0 and bw == 1400.0:
                    tests.append(points[-1])
    base = cycle(Probe(rf=1.0), CASES[0])
    scale = base["pad"][-1]
    rows = []
    for rf in (0.1, 1.0):
        for case in CASES:
            x = [z for z in points if z["kind"] == case[0] and z["r"] == rf]
            lo, hi = min(z["read"] for z in x), max(z["read"] for z in x)
            rows.append(
                dict(
                    kind=case[0],
                    rf=rf,
                    n=len(x),
                    truth=x[0]["truth"] / scale,
                    lo=lo / scale,
                    hi=hi / scale,
                    nominalLo=min(z["naive"] for z in x) / scale,
                    nominalHi=max(z["naive"] for z in x) / scale,
                )
            )
    csvfile("split-null", points)
    write(
        "split-null",
        dict(
            sweep=rows,
            settings=tests,
            scale=scale,
            ref=REF,
            rate=RATE,
            examples=examples(),
        ),
    )
    for z in rows:
        if z["kind"] in ("carry", "fool", "open", "short"):
            print(z)


if __name__ == "__main__":
    sim()
