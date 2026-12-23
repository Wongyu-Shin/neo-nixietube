"""Use a full sensor line to separate TIR phase artifacts from charge.

Nine electrical samples, 27 optical thickness samples. A periodic 1.8 mm
field is read every 10 um in two channels. Optical nuisance columns are
calibrated about zero thickness, with the two independent optical paths.
"""

from argparse import ArgumentParser
from dataclasses import replace
import json
import numpy as np
from .tilt_runs import map_order, write, store, APP
from .tilt_decode import N, TRAIN, example
from .tilt_paths import READERS
from .tilt_skin import simulate, admittance, BANDS
from .tilt_prism import pair_image

SITES = 3 * N
PIX = N * 20
READ = 5.0
LIGHT = 5000.0


def response(task):
    if task in ["plus", "minus"]:
        return np.array(example(task)["line"])
    if task in ("blank", "faint", "line", "mix"):
        return simulate(task, True)
    g, q = TRAIN.build()
    local = replace(TRAIN, repeat=1)
    unit, _ = local.build()
    theta = np.tile(next(local.run(unit, 0.0, [10.0]))["theta"], (1, N))
    delta = np.eye(SITES)[task]

    def film(x, u, nm, ng):
        phase = x / g.c.pitch * SITES / N
        z = phase[..., None] * np.fft.fftfreq(SITES)
        d = (np.exp(2j * np.pi * z) @ np.fft.fft(delta)).real / SITES
        return admittance(u, ng, 1.90, step * d, nm)

    out = []
    for step in [0.04, -0.04]:
        out.append(
            np.array([pair_image(g, theta, eye, coating=film) for eye in READERS])
        )
    return (out[0] - out[1]) / 0.08


def rows(a):
    return a.reshape(2, PIX, -1).mean(axis=2)


def design(solutions):
    basis = (rows(solutions[0]) - rows(solutions[1])) / 0.6
    electrical = np.stack([np.roll(basis, k * (PIX // N), axis=1) for k in range(N)])
    optical = np.stack([rows(v) for v in solutions[-SITES:]])
    return 100 * np.vstack([electrical, optical]).reshape(N + SITES, -1).T


def decoder(matrix, reg=(0.05, 0.05)):
    penalty = np.diag(np.repeat(reg, [N, SITES]) ** 2)
    return np.linalg.solve(matrix.T @ matrix + penalty, matrix.T)


def stats(matrix, records):
    inv = json.loads((APP / "inverse.json").read_text())
    ref = rows(records[0]["line"])
    fit = decoder(matrix)
    spectra = np.linalg.svd(matrix, compute_uv=False)

    def rms(v):
        return np.sqrt(np.mean(v * v))

    report = []
    light = []
    rng = np.random.default_rng(98223)
    for r in records:
        key = r["key"]
        peak, mode, scale = BANDS[r["film"]]
        film = peak * (
            1
            - scale
            + scale * np.cos(2 * np.pi * mode * np.arange(SITES) / SITES + 0.31)
        )
        truth = np.asarray(inv["data"][key]["q"])
        signal = rows(r["line"])
        diff = 100 * (signal - ref).ravel()
        coefs = fit @ diff
        e = coefs[:N] - truth
        entry = dict(
            key=key,
            film=r["film"],
            error=rms(e),
            peak=max(abs(e)),
            optical=rms(coefs[N:] - film),
            residue=rms(matrix @ coefs - diff),
        )
        report.append(entry)
        for count in [16, 450]:
            # 16 or 450 independent red sites per 10 um across one stripe.
            std = (
                100
                * np.sqrt(
                    ((signal + ref) * LIGHT + 2 * (READ**2 + (10000 / 1023) ** 2 / 12))
                    / count
                )
                / LIGHT
            )
            samples = diff + rng.normal(size=(2048, 2 * PIX)) * std.ravel()
            estimates = samples @ fit[:N].T
            err = np.mean((estimates - truth) ** 2, axis=1) ** 0.5
            light.append(
                dict(
                    key=key,
                    film=r["film"],
                    count=count,
                    median=np.median(err),
                    p95=np.quantile(err, 0.95),
                )
            )
        r["line"] = np.round(signal, 7).tolist()
        r.update(pred=coefs[:N].tolist(), glass=coefs[N:].tolist())
        r.pop("pair")
    write("profiles", report)
    write("row-noise", light)
    store(
        "profiles",
        dict(data=records, stats=report, light=light, values=spectra.tolist()),
    )


def main(jobs):
    jobspec = ["plus", "minus", "blank", "faint", "line", "mix", *range(SITES)]
    # Repeated fields share the same electrical state during a film scan.
    solutions = map_order(response, jobspec, jobs)
    a = design(solutions)
    write(
        "basis",
        [
            dict(
                arm="AB"[i // PIX],
                pixel=i % PIX,
                **{f"q{k}": v for k, v in enumerate(x[:N])},
                **{f"t{k}": v for k, v in enumerate(x[N:])},
            )
            for i, x in enumerate(a)
        ],
    )
    stats(a, sum(solutions[2:6], []))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    main(parser.parse_args().jobs)
