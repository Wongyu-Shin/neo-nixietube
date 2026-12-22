"""One-electron screening and follow-up with stored field and surface charge."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from functools import partial
import json
from pathlib import Path

import numpy as np
from .pulse import Trial, Carriers, run


def fronts():
    return dict(
        clear={},
        departure=dict(x=0.0),
        energy=dict(q=85.2257),
        low=dict(q=90.0),
        high=dict(q=100.0),
        deep=dict(p=40.0),
        few=dict(gamma=0.02),
        frequent=dict(gamma=0.04),
        **{k: dict(box=k) for k in ("sides", "lid", "tight", "middle")},
    )


def seed_trial(**kw):
    return Trial(count=1, weight=1, first=500.0, dt=40.0, until=120000.0, **kw)


def seeds(folder, entry, n=800):
    """Screen a fixed number of uniformly chosen launches before model selection.

    All charges are individual units. Stop a history at the first sampled
    crossing, no live particles, or the stated observation horizon.
    """
    name, changes = entry
    file = folder / f"single-{name}.npz"
    if file.exists():
        return
    trial_screen(folder, name, file, seed_trial(**changes), n)


def trial_screen(folder, name, file, t, n):
    b, q0 = t.domain()
    field = b.solve(b.surface(t.q), q0)
    # These independent tally buffers do not feed back in the frozen screen.
    wall = np.zeros(b.patch.shape)
    volume = np.zeros(b.size)
    image = np.zeros((b.size[0], b.size[2]))
    out = np.zeros(48)
    rows = []
    for i in range(n):
        trial = replace(t, seed=30107 + 14731 * i)
        status = 0
        ions = emitted = direct = peak = 0.0
        with Carriers(folder, b, trial) as state:
            for j in range(round(t.until / t.first)):
                out.fill(0.0)
                error = state.lib.pulse_step(
                    state.state,
                    t.first,
                    field.liquid,
                    field.phi.ctypes.data,
                    wall.ctypes.data,
                    volume.ctypes.data,
                    out.ctypes.data,
                    image.ctypes.data,
                )
                if error:
                    raise ArithmeticError(error)
                peak = max(peak, out[34])
                ions += out[3]
                direct += out[5]
                emitted += out[12]
                if peak >= t.onset:
                    status = 1
                    break
                if out[33] + out[34] == 0:
                    status = -1
                    break
        rows.append(
            [
                trial.seed,
                status,
                (j + 1) * trial.first,
                peak,
                ions,
                direct,
                emitted,
                out[33],
                out[34],
            ]
        )
        if i == 127:
            print(
                name,
                "first launches",
                [(k, int(r[0]), int(r[2])) for k, r in enumerate(rows) if r[1] == 1][
                    :6
                ],
                flush=True,
            )
    rows = np.array(rows)
    print(name, n, np.bincount(rows[:, 1].astype(int) + 1, minlength=3), flush=True)
    np.savez_compressed(file, config=json.dumps(vars(t)), history=rows)


def series():
    return dict(
        lifted=dict(dt=40.0, record=True),
        **{
            k: dict(dt=40.0, box=k, record=True)
            for k in ("sides", "lid", "tight", "middle")
        },
        original=dict(dt=40.0, record=True, x=0.0),
        secondary=dict(dt=40.0, gamma=0.02),
        matched=dict(dt=40.0, q=85.2257),
        low=dict(dt=40.0, q=90.0),
        high=dict(dt=40.0, q=100.0),
        dense=dict(dt=40.0, p=40.0),
        fast=dict(dt=40.0, mobility=1.1),
        slow=dict(dt=40.0, mobility=0.9),
        brownian=dict(dt=40.0, diffusion=1.0),
        cloud=dict(dt=40.0, feedback="surface"),
        coarse=dict(dt=100.0),
        medium=dict(dt=20.0),
        short=dict(dt=10.0),
        lighter=dict(dt=40.0, count=400, weight=64),
        heavier=dict(dt=40.0, count=100, weight=256),
        mesh=dict(dt=40.0, box="mesh"),
        farther=dict(dt=40.0, box="large"),
        **{f"s{i}": dict(dt=40.0, seed=23971 + 11701 * i) for i in range(5)},
        **{f"zero{i}": dict(dt=40.0, x=0.0, seed=23971 + 11701 * i) for i in range(5)},
    )


def histories(folder):
    # The first three screen crossings are chosen by row, never by brightness.
    # Include the earlier launches too, regardless of their ultimate fate.
    row = np.load(folder / "single-clear.npz")["history"]
    ids = np.flatnonzero(row[:, 1] == 1)[:3]
    if len(ids) != 3:
        raise ArithmeticError("run the seed screen before histories")
    opts = dict(until=320000.0, count=1, weight=1, dt=40.0, first=500.0, cluster=128)
    cases = {
        f"one{j}": opts | dict(seed=int(row[i, 0]), record=True)
        for j, i in enumerate(ids)
    }
    for i in range(ids[0]):
        cases[f"miss{i}"] = opts | dict(seed=int(row[i, 0]))
    cases.update(
        {
            name: opts | dict(seed=int(row[ids[0], 0])) | settings
            for name, settings in [
                ("packet64", dict(cluster=64)),
                ("packet256", dict(cluster=256)),
                ("tick20", dict(dt=20.0)),
                ("tick100", dict(dt=100.0)),
            ]
        }
    )
    return cases


def batch(folder, entry):
    name, opts = entry
    target = folder / f"pulse-{name}.npz"
    if target.is_file():
        return
    print("run", name, flush=True)
    t = Trial(**(dict(until=160000.0) | opts))
    run(folder, t, verbose=1000, save=target)
    print("saved", name, flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    p.add_argument("mode", choices=["seeds", "batch", "histories"])
    p.add_argument("keys", nargs="*")
    p.add_argument("--jobs", default=3, type=int)
    args = p.parse_args()
    options = (
        fronts()
        if args.mode == "seeds"
        else histories(args.folder)
        if args.mode == "histories"
        else series()
    )
    worker = seeds if args.mode == "seeds" else batch
    keys = args.keys or list(options)
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        list(pool.map(partial(worker, args.folder), [(k, options[k]) for k in keys]))
