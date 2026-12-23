"""False signals from a spatially varying transparent overlayer at the TIR face.

Two strips sample different points. Before subtraction, interpolate the
second onto the grid of the first by a half-pitch Fourier shift. This removes
a common *band-limited additive* optical contribution, not all residue errors.
"""

import argparse
import json
import numpy as np
from .tilt_runs import store, write, APP, integrate, map_order
from .tilt_decode import N, RIDGE, sample
from .tilt_paths import TIMES
from .tilt_light import buckets
from .tilt_prism import pair_image


def admittance(u, ng, index, d, nm):
    """s and p reflection from a local isotropic film. d and nm in nm."""
    wg = np.sqrt(ng**2 - u**2)
    w = np.sqrt(index**2 - u**2 + 0j)
    va = np.sqrt(1 - u**2 + 0j)
    f = np.exp(4j * np.pi * w * d / nm)

    def lift(a, b, c):
        r = (a - b) / (a + b)
        t = (b - c) / (b + c) * f
        return (r + t) / (1 + r * t)

    return lift(ng**2 / wg, index**2 / w, 1 / va), lift(wg, w, va)


BANDS = {
    "bare": (0.0, 0, 0.0),
    "plain": (3.0, 0, 0.0),
    "large": (3.0, 1, 0.5),
    "narrow": (3.0, 3, 0.5),
    "limit": (3.0, 4, 0.5),
    "wide10": (10.0, 3, 0.5),
    "alias": (3.0, 5, 0.5),
    "alias10": (10.0, 5, 0.5),
    "carrier": (3.0, 9, 0.5),
}


def simulate(label, full=False):
    p, cameras, source = sample(label)
    g, _ = p.build()
    q = source(g.x / g.c.pitch - 0.5) * 1.0e-6
    frames = list(p.run(g, q, TIMES, orders=(1, 1)))
    results = []
    for k, (peak, mode, scale) in BANDS.items():

        def film(x, u, nm, ng):
            h = peak * (
                1
                - scale
                + scale * np.cos(2 * np.pi * mode * x / (N * g.c.pitch) + 0.31)
            )
            return admittance(u, ng, 1.90, h, nm)

        strips = []
        image = []
        for r in frames:
            lines = [pair_image(g, r["theta"], cam, coating=film) for cam in cameras]
            image.append(lines)
            strips.append([buckets(g, line, cam) for line, cam in zip(lines, cameras)])
        pair = integrate(TIMES, strips)
        results.append(
            dict(key=label, film=k, peak=peak, mode=mode, pair=pair.tolist())
        )
        if full:
            results[-1].update(line=integrate(TIMES, image))
    return results


def separate(pair, corrected):
    y = np.fft.rfft(np.asarray(pair), axis=1)
    shift = np.exp(-1j * np.pi * np.fft.rfftfreq(N)) if corrected else 1.0
    return 50 * (y[:, :, 0] - y[:, :, 1] * shift), 50 * (
        y[:, :, 0] + y[:, :, 1] * shift
    )


def inspect(inputs, source):
    rows = []
    for r in inputs:
        s = source["data"]
        truth = np.asarray(s[r["key"]]["q"])
        for align in [False, True]:

            def obs(k):
                return np.array(separate(s[k]["pair"], align))

            # Empirical differential and common-mode responses.
            h, m = (obs("plus") - obs("minus")) / 0.6
            y, a = np.array(separate(r["pair"], align)) - obs("blank")
            q = (h.conj() * y).sum(axis=0) / ((abs(h) ** 2).sum(axis=0) + RIDGE**2)
            fit = np.fft.irfft(q, n=N)
            residual = np.fft.irfft(y - h * q, n=N)
            common = np.fft.irfft(a - m * q, n=N)
            rows.append(
                dict(
                    key=r["key"],
                    film=r["film"],
                    peak=r["peak"],
                    mode=r["mode"],
                    align=int(align),
                    error=np.mean((fit - truth) ** 2) ** 0.5,
                    worst=max(abs(fit - truth)),
                    rms=np.mean(residual**2) ** 0.5,
                    common=np.mean(common**2) ** 0.5,
                    **{f"q{i}": v for i, v in enumerate(fit)},
                )
            )
    return rows


def main(jobs):
    batches = map_order(simulate, ["blank", "faint", "line", "mix"], jobs)
    source = json.loads((APP / "inverse.json").read_text())
    inputs = sum(batches, [])
    rows = inspect(inputs, source)
    store("skin", dict(data=inputs, rows=rows))
    write("film", rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    main(parser.parse_args().jobs)
