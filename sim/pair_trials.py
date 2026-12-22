"""Paired dielectric pulse tests. Both faces accept deposited charge.

An electron is launched on the lower sheet. In the independent screen
the field remains fixed, then specific histories are re-run with feedback.
"""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from functools import partial
from pathlib import Path
import argparse

import numpy as np
from .pulse import Faces, run
from .pulse_trials import trial_screen


def variants():
    ref = Faces(
        q=70, count=1, weight=1, first=500.0, dt=40.0, until=120000.0, cluster=128
    )
    thin = replace(ref, q=45, variant="pane250")
    return {
        "pair": ref,
        "alone": replace(ref, ratio=0.0),
        "same": replace(ref, ratio=-1.0, q=35),
        "half": replace(ref, ratio=0.5),
        "early": replace(ref, x=0.0),
        "q60": replace(ref, q=60),
        "q65": replace(ref, q=65),
        "p12": replace(ref, p=12),
        "p30": replace(ref, p=30),
        "g1": replace(ref, gamma=0.01),
        "g2": replace(ref, gamma=0.02),
        "shift": replace(ref, variant="shift2"),
        "wide": replace(ref, variant="wide"),
        "wander": replace(ref, diffusion=1.0),
        "thin": thin,
        "thin40": replace(thin, q=40),
        "thin50": replace(thin, q=50),
        "thin14": replace(thin, p=14),
        "thin30": replace(thin, p=30),
        "turn": replace(thin, p=14, x=0.0),
        "thinshift": replace(thin, p=14, variant="paneshift"),
        "surf": replace(thin, p=14, ratio=0.0),
        "thick": replace(thin, p=14, variant="base"),
        "fine": replace(thin, p=14, variant="pane125grid"),
    }


def screen(folder, item, n=800):
    name, trial = item
    file = folder / f"pair-start-{name}.npz"
    if not file.exists():
        trial_screen(folder, name, file, trial, n)


def histories(folder):
    items = {}
    for name, n in [
        ("pair", 3),
        ("thin14", 3),
        ("q65", 1),
        ("thin", 1),
        ("wander", 1),
        ("shift", 1),
        ("g2", 1),
    ]:
        screen = np.load(folder / f"pair-start-{name}.npz")["history"]
        ids = np.flatnonzero(screen[:, 1] == 1)[:n]
        if len(ids) != n:
            raise ArithmeticError(f"insufficient successful histories {name}")
        ref = variants()[name]
        for j, i in enumerate(ids):
            items[f"{name}-{j}"] = replace(
                ref, seed=int(screen[i, 0]), record=True, until=240000.0
            )
        if n == 3:
            for j, i in enumerate(np.flatnonzero(screen[:, 1] != 1)[:2]):
                items[f"{name}-loss{j}"] = replace(
                    ref, seed=int(screen[i, 0]), until=240000.0
                )
            a = items[f"{name}-0"]
            for k, opts in [
                ("halfstep", dict(dt=20.0)),
                ("double", dict(dt=80.0)),
                ("packet", dict(cluster=64)),
                ("surface", dict(feedback="surface")),
            ]:
                items[f"{name}-{k}"] = replace(a, record=False, **opts)
    return items


def evolve(folder, entry):
    name, t = entry
    path = folder / f"pair-{name}.npz"
    if path.exists():
        return
    print("run", name, flush=True)
    run(folder, t, save=path, verbose=1000)
    print("saved", name, flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("mode", choices=["screen", "evolve"])
    cli.add_argument("names", nargs="*")
    cli.add_argument("--jobs", type=int, default=2)
    arg = cli.parse_args()
    options = variants() if arg.mode == "screen" else histories(arg.folder)
    job = screen if arg.mode == "screen" else evolve
    cases = ((k, options[k]) for k in (arg.names or options.keys()))
    with ThreadPoolExecutor(max_workers=arg.jobs) as pool:
        list(pool.map(partial(job, arg.folder), cases))


if __name__ == "__main__":
    main()
