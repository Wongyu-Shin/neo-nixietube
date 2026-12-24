"""Through-focus signals for a slit viewed from the edge of a flat test cell.
One transverse sample at the centre of the plate. All lengths here in µm.
"""

from dataclasses import replace, asdict
from itertools import product
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from .shell_slit import Light, load, entrance, field, image
from .shell_files import save, table
import argparse

MAIN = Light(n=396, dy=0.135, dz=0.18, far_step=0.75, count=8)
FOCUS = [-900, -600, -300, -150, 0, 150, 300, 600, 900]
STOPS = [0.025, 0.05, 0.08, 0.10]
BAND = [0.53, 0.59, 0.635]
POLS = ["TE", "TM"]
LABELS = ["sheet0", "sheet60", "sheet100"]
Y = np.arange(-132.0, 175.0)
WINDOW = (-80, 125)


def collect(args):
    opts, wave, pol = args
    p = replace(opts, pol=pol, wavelength=wave)
    curves = []
    start = entrance(p)
    for name in LABELS:
        beam, log = field(p, load(name), start)
        spectra = []
        for stop in STOPS:
            states = []
            for focus in FOCUS:
                x, raw = image(p, beam, stop, focus)
                view = np.interp(Y, x, raw)
                roi = (x >= WINDOW[0]) & (x < WINDOW[1])
                states.append(
                    dict(
                        y=view,
                        transit=p.dz * raw.sum(),
                        window=p.dz * raw[roi].sum(),
                        peak=view.max(),
                    )
                )
            spectra.append(states)
        curves.append(dict(name=name, log=log, spectra=spectra))
    return curves


def one_check(args):
    tag, p = args
    name = "sheet100"
    beam, log = field(p, load(name))
    x, val = image(p, beam, 0.05, 0, pad=16384)
    return dict(
        tag=tag,
        **log,
        window=p.dz * val[(x >= WINDOW[0]) & (x < WINDOW[1])].sum(),
        peak=val.max(),
        transit=p.dz * val.sum(),
        curve=np.interp(Y, x, val),
    )


def build(jobs):
    cases = list(product([MAIN], BAND, POLS))
    checks = [
        ("main", MAIN),
        ("fast", Light()),
        ("fine", replace(MAIN, n=532, dy=0.090, dz=0.13, far_step=0.43)),
        ("rays", replace(MAIN, count=14)),
        ("zone230", replace(MAIN, half=230)),
        ("zone380", replace(MAIN, half=380)),
        ("tight", replace(MAIN, cone=0.003)),
        ("open", replace(MAIN, cone=0.018)),
    ]
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        runs = list(pool.map(collect, cases))
        convergence = list(pool.map(one_check, checks))
    exact = convergence[0]["curve"]
    for d in convergence:
        delta = d.pop("curve") - exact
        d.update(maxdiff=max(abs(delta)), rms=np.sqrt(np.mean(delta**2)))
    logs = []
    stories = []
    windowed = []
    for j, (case, samples) in enumerate(zip(cases, runs, strict=True)):
        for r in samples:
            logs.append(dict(name=r["name"], micron=case[1], polar=case[2], **r["log"]))
    for i, stop in enumerate(STOPS):
        for b, name in enumerate(LABELS):
            for fn, focus in enumerate(FOCUS):
                states = [r[b]["spectra"][i][fn] for r in runs]
                ref = [r[0]["spectra"][i][fn] for r in runs]
                value = np.mean([s["y"] for s in states], axis=0)
                passed = np.mean([s["transit"] for s in states])
                window = np.mean([s["window"] for s in states])
                ratio = window / np.mean([s["window"] for s in ref])
                ratios = [
                    s["window"] / t["window"] for s, t in zip(states, ref, strict=True)
                ]
                record = dict(
                    stop=stop,
                    name=name,
                    focus=focus,
                    peak=value.max(),
                    transit=passed,
                    window=window,
                    ratio=ratio,
                    low=min(ratios),
                    high=max(ratios),
                )
                stories.append(dict(**record, values=np.round(value, 6)))
                windowed.append(record)
    table("slit", windowed)
    table("wave", logs)
    table("pupil", convergence)
    save(
        "light",
        dict(
            band=BAND,
            pol=POLS,
            stops=STOPS,
            focus=FOCUS,
            names=LABELS,
            source=asdict(MAIN),
            span=WINDOW,
            y=Y,
            profiles=stories,
            check=convergence,
            trials=logs,
        ),
        10,
    )
    return stories


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=2)
    args = p.parse_args()
    build(args.jobs)
