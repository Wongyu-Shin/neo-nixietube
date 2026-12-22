"""Joint screening and charge-limited two-faced histories with per-face ledger."""

import argparse
import json
from pathlib import Path

import numpy as np
from .pair_trials import variants, histories
from .pulse import Faces
from .screen_check import options
from .pulse_report import write, interval, measure
from .feedback_report import csvfile


def tally(h):
    live = h[:, 1] == 0
    hit = h[:, 1] == 1
    gone = h[:, 1] == -1
    assert np.all(live | hit | gone)
    assert np.all(hit == (h[:, 3] >= 1000))
    n = len(h)
    k = int(hit.sum())
    return dict(
        n=n,
        k=k,
        uncertain=int(live.sum()),
        stop=int(gone.sum()),
        median=np.median(h[hit, 2]) / 1000 if k else None,
        interval=interval(k, n),
    )


def start(folder):
    trials = []
    samples = []
    for name, t in variants().items():
        d = np.load(folder / f"pair-start-{name}.npz")
        assert json.loads(str(d["config"])) == vars(t)
        h = d["history"].astype(int)
        assert len(h) == 800
        c = dict(
            name=name,
            q=t.q,
            x=t.x,
            p=t.p,
            gamma=t.gamma,
            ratio=t.ratio,
            variant=t.variant,
            diffusion=t.diffusion,
        )
        samples.append(
            c | tally(h) | dict(flags=np.where(h[:, 1] == 1, h[:, 2] // 500, h[:, 1]))
        )
        for i, r in enumerate(h):
            trials.append(
                c
                | dict(
                    row=i + 1,
                    seed=r[0],
                    outcome=r[1],
                    time_ns=r[2],
                    peak_live=r[3],
                    ions=r[4],
                    direct=r[5],
                    launched=r[6],
                    final_e=r[7],
                    final_ions=r[8],
                )
            )
    csvfile("relay-seeds", trials)
    return samples


def verify(folder, names=()):
    result = []
    trials = []
    for k, t in options().items():
        if names and k not in names:
            continue
        name = ("pair-start-" if k in variants() else "single-") + k
        d = np.load(folder / (name + ".npz"))
        test = np.load(folder / f"verify-{k}.npz")
        assert (
            json.loads(str(test["config"])) == json.loads(str(d["config"])) == vars(t)
        )
        h = d["history"]
        v = test["history"]
        assert len(v) == len(h) == 800 and np.array_equal(v[:, 0], h[:, 0])
        counts = np.zeros((3, 3), int)
        np.add.at(counts, (h[:, 1].astype(int) + 1, v[:, 1].astype(int) + 1), 1)
        for j, (a, b) in enumerate(zip(h, v)):
            trials.append(
                dict(
                    name=k,
                    trial=j + 1,
                    seed=int(a[0]),
                    frozen=int(a[1]),
                    updated=int(b[1]),
                    frozen_ns=a[2],
                    updated_ns=b[2],
                    peak_updated=b[3],
                    created=b[4],
                    direct=b[5],
                    field_change_V=b[9],
                    work_error_pJ=b[10],
                    first_change_V=b[11],
                )
            )
        same = int(counts[2, 2])
        changed = int(counts[2, :2].sum() + counts[:2, 2].sum())
        result.append(
            dict(
                name=k,
                counts=counts,
                frozen=tally(h),
                updated=tally(v),
                overlap=same,
                changed=changed,
                peak=v[:, 9].max(),
                error=v[:, 10].max(),
                flags=np.where(v[:, 1] == 1, v[:, 2] // 500, v[:, 1]).astype(int),
            )
        )
        print(k, counts[2].sum(), counts[:, 2].sum(), same, changed)
    write("screen-check", dict(table=result))
    csvfile("screen-check", trials)


def pulses(folder):
    table = []
    curves = {}
    ticks = []
    frames = []
    for key, t in histories(folder).items():
        summary, rows = measure(folder, key, "pair", Faces)
        ticks.extend(rows)
        with np.load(folder / f"pair-{key}.npz") as d:
            assert json.loads(str(d["config"])) == vars(t)
            patch = d["patch"]
            wall = d["wall"]
            face = wall.sum((-1, -2))
            inside = (wall * patch).sum((-1, -2))
            assert abs(face.sum() - summary["glass"]) < 1e-7
            summary.update(
                lower=face[0],
                upper=face[1],
                lower_patch=inside[0],
                upper_patch=inside[1],
                variant=t.variant,
                diffusion=t.diffusion,
            )
            table.append(summary)
            print(
                key,
                round(summary["duration"], 3),
                round(summary["drop_pJ"] or 0, 3),
                round(summary["lower"], 4),
                round(summary["upper"], 4),
                summary["direct"],
                summary["remaining"],
            )
            if not t.record:
                continue
            fr = d["frames"]
            w = d["frame_wall"].astype(float)
            spread = w.sum((-1, -2))
            part = (w * patch).sum((-1, -2))
            assert np.allclose(spread[-1], face, atol=1e-5)
            v = d["stats"]
            j = np.searchsorted(v[:, 0], fr[1:, 1] - 1e-7)
            assert np.allclose(v[j, 0], fr[1:, 1])
            params = dict(
                t=fr[:, 1] / 1000,
                volts=fr[:, 2],
                reduced=fr[:, 3],
                space=fr[:, 4],
                metal=np.r_[t.q * (1 - t.ratio), v[j, 3]],
                external=np.r_[0, v[j, 4]],
                energy=np.r_[float(d["energy0"]), v[j, 5]],
                ions=np.r_[0, v[j, 49] * t.weight],
                light=np.r_[0, np.diff(np.r_[0, np.cumsum(v[:, 20])[j]]) * t.weight],
                lower=spread[:, 0],
                upper=spread[:, 1],
                below=part[:, 0],
                above=part[:, 1],
            )
            assert abs(params["light"].sum() - summary["direct"]) < 1
            curves[key] = params
            frames.extend(
                [
                    dict(name=key, **{k: a[i] for k, a in params.items()})
                    for i in range(len(fr))
                ]
            )
    csvfile("relay-ledger", table)
    csvfile("relay-clock", ticks)
    csvfile("relay-frames", frames)
    return table, curves


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("study", nargs="+", choices=["relay", "verify"])
    cli.add_argument("--cases", nargs="+", choices=list(options()))
    a = cli.parse_args()
    if "relay" in a.study:
        table, curves = pulses(a.folder)
        write("relay", dict(table=table, curves=curves, samples=start(a.folder)))
    if "verify" in a.study:
        verify(a.folder, a.cases)
