"""One-to-one comparison of fixed and charge-updated early histories.
Stop both models at the same sampled ion population, not at a photon count.
The seed names paired random-number streams, not a measured initial state.
"""

from concurrent.futures import ThreadPoolExecutor
from functools import partial
from dataclasses import replace
from pathlib import Path
import argparse
import json
import time

import numpy as np

from .pair_trials import variants
from .pulse import Carriers, E, field_error
from .pulse_trials import fronts, seed_trial


def options():
    pairs = variants()
    return {
        k: pairs[k]
        for k in (
            "pair",
            "thin14",
            "alone",
            "same",
            "half",
            "g1",
            "early",
            "shift",
            "p12",
            "thin",
            "surf",
            "thick",
        )
    } | {
        k: seed_trial(**fronts()[k])
        for k in ("clear", "departure", "high", "lid", "sides", "middle")
    }


def compare(folder, key, n=800):
    t = options()[key]
    name = ("pair-start-" if key in variants() else "single-") + key
    previous = np.load(folder / (name + ".npz"))
    reference = previous["history"]
    assert (
        t.weight == 1
        and t.count == 1
        and vars(t) == json.loads(str(previous["config"]))
    )
    out = folder / f"verify-{key}.npz"
    if out.exists():
        data = np.load(out)
        assert json.loads(str(data["config"])) == vars(t)
        records = data["history"].tolist()
    else:
        records = []
    if len(records) >= n:
        return
    start = time.perf_counter()
    b, q0 = t.domain()
    q = b.surface(t.q)
    first = b.solve(q, q0)
    zero = np.zeros(b.size)
    for k in range(len(records), n):
        trial = replace(t, seed=int(reference[k, 0]))
        wall = q
        liquid = q0
        field = first
        gas = zero
        escaped = 0.0
        error = peak = created = light = launched = initial_error = effect = 0.0
        status = 0
        with Carriers(folder, b, trial) as state:
            for j in range(round(t.until / t.first)):
                dw, new_gas, a, _ = state.push(field, t.first)
                new_wall = wall + dw
                new_liquid = liquid + E * (a[8] - a[0])
                escaped += E * (a[10] - a[2])
                assert (
                    abs(new_wall.sum() + new_liquid + escaped + (a[34] - a[33]) * E)
                    < 1.0e-7
                )
                peak = max(peak, a[34])
                created += a[3]
                light += a[5]
                launched += a[12]
                if peak >= t.onset:
                    status = 1
                elif a[33] + a[34] == 0:
                    status = -1
                if status:
                    break
                updated = b.solve(new_wall, new_liquid, new_gas)
                defect = field_error(
                    field, updated, wall, new_wall, liquid, new_liquid, gas, new_gas
                )
                residual = abs(
                    (a[26] + a[28]) * E - defect + updated.energy - field.energy
                )
                assert residual < 1.0e-5 and defect >= -1.0e-8
                error = max(residual, error)
                delta = abs(updated.phi - first.phi).max()
                if j == 0:
                    initial_error = delta
                effect = max(effect, delta)
                wall, gas, liquid, field = new_wall, new_gas, new_liquid, updated
        records.append(
            [
                trial.seed,
                status,
                t.first * (j + 1),
                peak,
                created,
                light,
                launched,
                a[33],
                a[34],
                effect,
                error,
                initial_error,
            ]
        )
        if (k + 1) % 50 == 0 or k == n - 1:
            temp = out.with_suffix(".new.npz")
            np.savez_compressed(
                temp, config=json.dumps(vars(t)), history=np.array(records)
            )
            temp.replace(out)
            print(
                key,
                len(records),
                round(time.perf_counter() - start, 1),
                np.bincount(np.array(records)[:, 1].astype(int) + 1, minlength=3),
                flush=True,
            )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("names", nargs="*")
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--n", type=int, default=800)
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        list(
            pool.map(
                partial(compare, args.folder, n=args.n), args.names or options().keys()
            )
        )


if __name__ == "__main__":
    main()
