"""Photon-limited calibration, including 10-bit quantization and holdout traces."""

import json
import numpy as np
from .tilt_runs import APP, store, write
from .tilt_decode import N, RIDGE
from .tilt_null import Plate, TRAIN, DOSE

SAT = 10000.0
READ = 5.0
STEP = SAT / 1023
EXPOSE = 5000.0
TARGET = 0.1
LIMIT = 2.5
TRIALS = 4096


def noise(level, pixels, e=EXPOSE):
    return 50 * np.sqrt(2 * (level * e + READ**2 + STEP**2 / 12) / pixels) / e


def input_modes():
    """Synchronous drive for one real cosine mode per cycle."""
    g = Plate(TRAIN.build()[0].c, n=40, m=28, periods=N)
    g.density = 2
    grid = 2 * np.pi * np.arange(N) / N
    basis = np.cos(np.outer(np.arange(5), grid))
    hs = np.arange(1, 225, 2) * 0.625e-6
    inputs = []
    for h in hs:
        inputs.append(np.stack([g.voltages(h, pat, True) for pat in basis]))
    volts = np.stack(inputs, axis=1)
    end = np.stack([g.voltages(0.000140, pat, True) for pat in basis])
    peak = np.maximum(np.max(abs(volts), axis=(1, 2)), np.max(abs(end), axis=1))
    # Reserve 10 percent of the command range before rounding.
    gain = np.floor((LIMIT * 0.90 / peak) * 1000) / 1000
    records = []
    for i, mode in enumerate(volts):
        for h, r in zip(hs, mode * gain[i]):
            records.append(
                dict(
                    mode=i,
                    ms=h * 1e5,
                    dose=gain[i],
                    **{f"V{j}": v for j, v in enumerate(r)},
                )
            )
    write("modes", records)
    return gain, peak


def qualify(kernel, baseline, pixels, gain):
    h = np.fft.rfft(kernel)
    strength = np.linalg.norm(h, axis=0)
    q = noise(baseline, pixels)
    # Unnormalized DFT. Each measured component has N independent slots,
    # with an independent positive and negative exposure divided by two.
    scale = np.linalg.norm(q) * np.sqrt(N / 2)
    impulse = scale / (DOSE * strength)
    amplitude = gain * np.array([N] + [N / 2] * 4)
    tones = scale / (amplitude * strength)
    basic = np.ceil((impulse / TARGET) ** 2).astype(int)
    count = np.ceil((tones / TARGET) ** 2).astype(int)
    rows = []
    for k in range(5):
        rows.append(
            dict(
                pixels=pixels,
                k=k,
                H=strength[k],
                dose=gain[k],
                DFT=amplitude[k],
                initial=impulse[k],
                isolated=tones[k],
                point=int(basic[k]),
                cycles=int(count[k]),
                error=tones[k] / np.sqrt(count[k]),
            )
        )
    return rows


def ensemble(sources, baseline, gain, cycles, kernel, data, pixels, systematic=0.0):
    # Independent additive Gaussian approximation for summed counts at
    # high signal. A static gain error is drawn once for each simulated
    # camera, held fixed across all calibration repetitions.
    rng = np.random.default_rng(73255)
    h = np.fft.rfft(kernel)
    drift = 1 + systematic * rng.normal(size=(TRIALS, 2, 1))
    measure = noise(baseline, pixels)
    sampled = h[None, :, :] * drift
    amp = gain * np.array([N] + [N / 2] * 4)
    for k, reps in enumerate(cycles):
        err = (
            rng.normal(size=(TRIALS, 2, N)) * measure[None, :, None] / np.sqrt(2 * reps)
        )
        sampled[:, :, k] += np.fft.rfft(err)[:, :, k] / amp[k]
    results = []
    for label in sources:
        sample = data[label]
        true = np.asarray(sample["q"])
        pair = np.array(sample["pair"])
        read = pair.mean(axis=-1)
        # Actual measured slice is 32 red sites per stripe after a blank.
        # Drift is an unmatched calibration-to-test sensitivity change.
        sig = np.sqrt(noise(read, 32) ** 2 + noise(baseline[:, None], 32) ** 2)
        errors = rng.normal(size=(TRIALS, 2, N)) * sig[None, :, :]
        measured = np.asarray(sample["value"])[None, :, :] + errors
        y = np.fft.rfft(measured)
        z = (sampled.conj() * y).sum(axis=1) / (
            (abs(sampled) ** 2).sum(axis=1) + RIDGE**2
        )
        got = np.fft.irfft(z, n=N)
        rmse = np.mean((got - true[None, :]) ** 2, axis=1) ** 0.5
        maximum = abs(got - true[None, :]).max(axis=1)
        results.append(
            dict(
                key=label,
                pixels=pixels,
                mismatch=systematic,
                runs=TRIALS,
                median=np.median(rmse),
                p95=np.quantile(rmse, 0.95),
                max95=np.quantile(maximum, 0.95),
            )
        )
    return results


def main():
    inverse = json.loads((APP / "inverse.json").read_text())
    train = json.loads((APP / "voltages.json").read_text())
    baseline = np.array(inverse["data"]["blank"]["pair"]).mean(axis=(1, 2))
    kernel = np.array(train["results"]["twice"]["kernel"])
    gain, peak = input_modes()
    summary = []
    studies = []
    for n in (32, 256, 900, 2700):
        rows = qualify(kernel, baseline, n, gain)
        summary.extend(rows)
        cycles = np.array([r["cycles"] for r in rows])
        for err in [0.0, 0.05]:
            studies.extend(
                ensemble(
                    ["truth", "six", "fold", "blank", "ions", "faint", "mix"],
                    baseline,
                    gain,
                    cycles,
                    kernel,
                    inverse["data"],
                    n,
                    err,
                )
            )
    write("dose", summary)
    write("ensemble", studies)
    store(
        "dose",
        dict(
            amp=gain.tolist(),
            volts=(peak * gain).tolist(),
            blank=baseline.tolist(),
            target=TARGET,
            sat=SAT,
            read=READ,
            exposure=EXPOSE,
            counts=summary,
            results=studies,
        ),
    )


if __name__ == "__main__":
    main()
