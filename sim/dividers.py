"""Suppress unintended emission behind a thin liner. Split only its rear spaces.
Gas is at equal pressure throughout. Mechanics, spacers, seals and charge
exchange around the edges or between compartments are outside this screen.
"""

import argparse
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from dataclasses import replace
from .facing import Facing, output
from .liner import geometry
from .rear_gap import run as behind
from .feedback_report import csvfile
from .pulse_report import write


def designs():
    c = next(s for s in geometry() if s.name == "film-s200")
    yield "open", c, ()
    for first in (0.3, 0.5, 0.75, 0.975, 1.2, 1.45, 1.65):
        key = f"s{round(1000 * first)}"
        yield key, c, ((first, first + 0.05, 2.1),)
    for k in (3, 4):
        d = (2 - 0.05 * (k - 1)) / k
        yield (
            "n" + str(k),
            c,
            tuple(
                (d + i * (0.05 + d), (i + 1) * (0.05 + d), 2.1) for i in range(k - 1)
            ),
        )
    for k, eps in [("pet", 3.1), ("glass", 4.6)]:
        yield k, c, ((0.975, 1.025, eps),)
    for h in (0.125, 0.1):
        yield "fine" + str(round(h * 1000)), replace(c, h=h), ((0.975, 1.025, 2.1),)


def pockets(d):
    return list(zip([0.0] + [b for _, b, _ in d], [a for a, _, _ in d] + [2.0]))


def cases(key):
    for q in (70,):
        yield 0, q, 20, "base"
    if key in ("open", "s500", "s975", "n3", "n4"):
        for q in (55, 60, 65):
            yield 0, q, 20, "base"
        yield 1, 45, 20, "base"
        for p in (10, 14, 30, 40):
            yield 0, 70, p, "pressure"
    if key in ("open", "s975", "n3"):
        for tag in ("refine", "wider", "long"):
            yield 0, 70, 20, tag


def sample(folder, s, pairs, c):
    r, q, p, tag = c
    front = output(
        folder,
        s,
        (
            "barrier" + tag,
            q,
            r,
            p,
            19200 if tag != "base" else 9600,
            5 if tag == "refine" else 3,
            10 if tag == "refine" else 5,
            tag == "long",
        ),
    )
    rear = []
    for i, part in enumerate(pairs):
        for f in ("lower", "upper"):
            rear.append(
                behind(folder, s, (r, q, f, p, tag), part)
                | dict(index=i, offset=part[0])
            )
    total = front["frac"] + sum(z["share"] for z in rear)
    assert 0 < total < 1
    return front | dict(
        barrier=tag, gas_share=total, max_rear=max(z["rho"] for z in rear)
    ), rear


def main(folder, jobs):
    front = []
    back = []
    models = {}
    for key, c, cuts in designs():
        p = pockets(cuts)
        s = Facing(replace(c, name="barrier-" + key), dividers=cuts)
        models[key] = dict(cuts=cuts, spaces=p)
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            for a, b in pool.map(partial(sample, folder, s, p), cases(key)):
                front.append(a)
                back.extend(b)
                print(
                    "summary",
                    key,
                    a["lower"],
                    a["pressure"],
                    a["barrier"],
                    round(a["rho"] * 0.03, 3),
                    round(a["max_rear"] * 0.03, 3),
                    flush=True,
                )
        del s
    csvfile("dividers", front)
    csvfile("dividers-rear", back)
    write("dividers", dict(front=front, back=back, models=models))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("--jobs", type=int, default=2)
    a = cli.parse_args()
    main(a.folder, a.jobs)
