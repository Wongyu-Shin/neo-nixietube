"""Recover nine lateral surface-charge samples from two interleaved views.

The low-amplitude circulant calibration and validation inputs are distinct.
The solver never supplies the inverse with the validation profiles or their
latent material variables. Boundary and dose mismatches are intentionally
retained. Unknown mean is not filled in for floating metal.
"""

from argparse import ArgumentParser
from dataclasses import replace
from itertools import product
import numpy as np
from .tilt_light import signal
from .tilt_runs import write, store, map_order, integrate
from .tilt_paths import OPT, frames, TIMES, A, B

N = 9
TRAIN = replace(OPT, repeat=N, nx=40, nz=28)
CAM = (A, B)
RIDGE = 0.025
LINE = np.array([3.0, -7.0, 9.0, -4.0, -2.0, 6.0, 4.0, -6.0, -3.0])
assert abs(LINE.sum()) < 1.0e-12
CODES = np.eye(N)[0]


def interpolate(line, u):
    """Trigonometric interpolant at dimensionless cell indices."""
    w = np.fft.fftfreq(len(line))
    return (np.exp(2j * np.pi * np.outer(u, w)) @ (np.fft.fft(line) / len(line))).real


def shape(key, u):
    jj = 2 * np.pi * u / N
    if key == "six":
        return 8 * np.cos(3 * jj + 0.27)
    if key == "fold":
        return 8 * np.cos(6 * jj - 0.27)
    if key == "mix":
        return (
            4 * np.cos(jj + 0.75)
            - 6 * np.sin(3 * jj - 0.4)
            + 1.5 * np.cos(4 * jj + 0.1)
        )
    if key == "fine":
        return 7 * np.cos(4 * jj + 0.2)
    if key == "flat":
        return np.ones_like(u)
    return interpolate(CODES if key == "train" else LINE, u)


def sample(label):
    key = "line"
    amp = 1.0
    mean = 0.0
    shift = 0.0
    p = TRAIN
    cam = CAM
    if label in ("six", "fold", "mix", "fine", "flat"):
        key = label
    if label in ("plus", "minus"):
        key = "train"
        amp = 0.3 if label == "plus" else -0.3
    elif label == "blank":
        amp = 0.0
    elif label == "truth":
        p = replace(p, nx=56, nz=36, dt=100)
    elif label == "flex":
        p = replace(p, flex=10)
    elif label == "lens":
        cam = tuple(replace(a, angle=a.angle + 0.4) for a in CAM)
    elif label == "blur":
        cam = tuple(replace(a, blur=12e-6) for a in CAM)
    elif label == "faint":
        amp = 0.1
    elif label == "bright":
        amp = 3.0
    elif label == "velocity":
        p = replace(p, speed=4)
    elif label == "ions":
        p = replace(p, ions=2.0)
    elif label == "front":
        p = replace(p, front=160.0)
    elif label == "cell":
        p = replace(p, cell=10.2)
    elif label == "mean":
        mean = 5.0
    elif label in ("free", "free0"):
        p = replace(p, length=-1)
        mean = 5.0 if label == "free" else 0.0
    elif label == "delay":
        p = replace(p, start=2.0)
    elif label == "shift":
        shift = 0.35
    elif label == "pilot":
        p = replace(p, bias=-5.0)
    elif label == "flat":
        amp = 6.0

    def source(u):
        return mean + amp * shape(key, u - shift)

    return p, cam, source


def example(label):
    p, cam, source = sample(label)
    truth = source(np.arange(N, dtype=float))
    g, ts = frames(p, charge=lambda g: source(g.x / g.c.pitch - 0.5), cam=cam)
    pair = integrate(TIMES, [r["pair"] for r in ts])
    lines = integrate(TIMES, [r["line"] for r in ts])
    return dict(
        key=label,
        q=truth.tolist(),
        pair=pair.tolist(),
        value=(100 * signal(pair)).tolist(),
        line=np.round(lines, 7).tolist(),
        conserve=max(r["balance"] for r in ts),
    )


def transfer(results):
    return (
        np.array(results["plus"]["value"]) - np.array(results["minus"]["value"])
    ) / 0.6


def recover(values, kernel, arms=(0, 1), ridge=RIDGE, ignore_mean=False):
    """values in percentage points. One spatial DFT per arm."""
    y = np.fft.fft(values, axis=-1)
    h = np.fft.fft(kernel, axis=-1)
    fit = np.array(arms)
    q = (h[fit].conj() * y[..., fit, :]).sum(axis=-2) / (
        (abs(h[fit]) ** 2).sum(axis=0) + ridge**2
    )
    if ignore_mean:
        q[..., 0] = 0.0
    projection = h * q[..., None, :]
    return np.fft.ifft(q, axis=-1).real, np.fft.ifft(y - projection, axis=-1).real


def rms(x):
    return np.sqrt(np.mean(x**2))


def metrics(results, kernel):
    rows = []
    for k, r in results.items():
        truth = np.array(r["q"])
        for name, ch in [("A", (0,)), ("B", (1,)), ("AB", (0, 1))]:
            q, res = recover(r["value"], kernel, ch)
            rows.append(
                dict(
                    key=k,
                    arms=name,
                    rmse=rms(q - truth),
                    maxerr=max(abs(q - truth)),
                    shape=rms(q - q.mean() - truth + truth.mean()),
                    used=rms(res[list(ch)]),
                    both=rms(res),
                    matches=int(np.sum((truth * q > 0) & (abs(truth) >= 0.5))),
                    count=int(np.sum(abs(truth) >= 0.5)),
                )
            )
    return rows


def noise_trials(results, kernel, count=4096):
    rng = np.random.default_rng(724229)
    rows = []
    # Exposure in electrons at normalized transmission one per bucket.
    # 32 independent photosites per bucket, no clipping, 2 e- read noise.
    for k, exposure in product(
        ("line", "mix", "six", "faint", "fine", "blank"), (10000, 50000, 200000, 800000)
    ):
        sample = results[k]
        target = np.array(sample["q"])

        def acquire(key):
            mean = np.array(results[key]["pair"]) * exposure
            size = (count,) + mean.shape
            e = rng.poisson(mean, size=size) + rng.normal(0, 2 * 32**0.5, size=size)
            return signal(e) * 100 / exposure

        values = acquire(k) - acquire("blank")
        for name, ch in [("A", (0,)), ("B", (1,)), ("AB", (0, 1))]:
            q, res = recover(values, kernel, ch)
            err = np.sqrt(np.mean((q - target) ** 2, axis=1))
            take = abs(target) >= 0.5
            hit = np.mean((q[:, take] * target[take]) > 0) if take.any() else None
            rows.append(
                dict(
                    key=k,
                    electrons=exposure,
                    arms=name,
                    runs=count,
                    median=np.median(err),
                    p95=np.quantile(err, 0.95),
                    peak95=np.quantile(abs(q - target).max(axis=1), 0.95),
                    residue95=np.quantile(np.sqrt(np.mean(res**2, axis=(1, 2))), 0.95),
                    sign=hit,
                )
            )
    return rows


def lower_bound():
    # Real nonnegative amplitude squared for ideal equalized arms.
    from numpy.polynomial import Polynomial

    x = Polynomial([0.0, 1.0])
    energy = ((1 + 4 * x**3 - 3 * x) / 2 + 4 * x**2 * (1 - x**2)) * (1 + x) / 2
    points = [0.0, 1.0] + [
        float(t.real)
        for t in energy.deriv().roots()
        if abs(t.imag) < 1e-12 and 0 < t.real < 1
    ]
    return min(((float(np.sqrt(energy(t))), t) for t in points))


def save(trials):
    results = {r["key"]: r for r in trials}
    kernel = transfer(results)
    rows = metrics(results, kernel)
    noise = noise_trials(results, kernel)
    write("decode", rows)
    write("noise", noise)
    records = []
    for name, r in results.items():
        for i in range(N):
            records.append(
                dict(
                    name=name,
                    index=i,
                    x=(i + 0.5) * OPT.pitch,
                    charge=r["q"][i],
                    A=r["value"][0][i],
                    B=r["value"][1][i],
                    L1=r["pair"][0][i][0],
                    R1=r["pair"][0][i][1],
                    L2=r["pair"][1][i][0],
                    R2=r["pair"][1][i][1],
                )
            )
        if name not in ("line", "mix", "truth", "six", "blank", "free", "fold", "fine"):
            r.pop("line")
    write("blind", records)
    h = np.fft.rfft(kernel, axis=1)
    store(
        "inverse",
        dict(
            data=results,
            metrics=rows,
            noise=noise,
            kernel=kernel.tolist(),
            bound=lower_bound(),
            amp=abs(h).tolist(),
            ridge=RIDGE,
        ),
    )


def main(jobs):
    labels = "plus minus blank line truth six mix flat fine fold mean free free0 velocity ions shift lens blur front cell flex faint bright delay pilot".split()
    save(map_order(example, labels, jobs))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    main(parser.parse_args().jobs)
