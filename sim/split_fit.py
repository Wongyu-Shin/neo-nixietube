"""Compare discrete symmetric layouts at equal pressure.

A support is a round unilateral constraint on the mean displacement of
one pane. Its base is rigid and its ends are frictionless. Measured sag
would also contain cover compliance, contact indentation and initial bow.
These diagnostics never constitute a strength or sealing certification.
"""

from itertools import product

import numpy as np

from .split_bend import Navier, X, Y, BUTTON
from .split_path import LARGE
from .feedback_report import csvfile
from .pulse_report import write


def array(x, y, n=6):
    if x <= 0 or y <= 0 or n not in (4, 6, 8):
        raise ValueError("post pairs")
    return [
        (X / 2 + u * x, Y / 2 + v * y)
        for u, v in product((-1, 1), np.linspace(-1, 1, n // 2))
    ]


def survey():
    b = Navier(n=36)
    loads = [b.load(LARGE, y) for y in np.arange(0.0, 14.01, 1.0)]
    data = []
    for cnt in (4, 6, 8):
        for x in np.arange(3.5, 6.51, 0.25):
            for y in np.arange(
                3.0 if cnt == 4 else 5.5, 8.01 if cnt == 4 else 10.51, 0.25
            ):
                panel = Navier(n=36, positions=array(x, y, cnt))

                def peak(slack):
                    return max(
                        abs(panel.map(panel.solve(f, slack)[0], 72, 96)).max() * 1e3
                        for f in loads
                    )

                data.append(
                    dict(count=cnt, x=x, y=y, nominal=peak(0.0), play=peak(0.005))
                )
        print(
            cnt,
            sorted(
                (float(q["play"]), float(q["x"]), float(q["y"]))
                for q in data
                if q["count"] == cnt
            )[:6],
            flush=True,
        )
    return data


def screen(data):
    checked = []
    for cnt in (4, 6, 8):
        top = sorted([z for z in data if z["count"] == cnt], key=lambda r: r["play"])[
            :6
        ]
        for z in top:
            panel = Navier(n=90, positions=array(z["x"], z["y"], cnt))
            scores = []
            for y in np.arange(0.0, 14.01, 0.5):
                f = panel.load(LARGE, y)
                scores.append(
                    [
                        abs(panel.map(panel.solve(f, d)[0], 180, 240)).max() * 1e3
                        for d in (0.0, 0.005, 0.010)
                    ]
                )
            extrema = np.max(scores, axis=0)
            checked.append(
                dict(
                    count=cnt,
                    x=z["x"],
                    y=z["y"],
                    nominal=extrema[0],
                    play=extrema[1],
                    twice=extrema[2],
                )
            )
    return sorted(checked, key=lambda r: (r["count"], r["play"]))


def sensitivity(x, y, n=60):
    panel = Navier(n=n, positions=array(x, y, 6))
    data = []
    for d in np.arange(0.0, 14.01, 0.5):
        f = panel.load(LARGE, d)
        for code, p in enumerate(product((0.0, 0.005), repeat=6)):
            z, k = panel.solve(f, np.array(p))
            shape = panel.map(z, 120, 160)
            data.append(
                dict(
                    x=x,
                    y=y,
                    pos=d,
                    code=code,
                    peak=abs(shape).max() * 1e3,
                    twist=abs(shape - shape[::-1, :]).max() * 1e3,
                    max_force=k.max(),
                    touch=int((k > 1e-7).sum()),
                )
            )
    return data


def run():
    data = survey()
    csvfile("split-array", data)
    checked = screen(data)
    csvfile("split-shift", checked)
    out = []
    details = []
    best = next(i for i in checked if i["count"] == 6)
    for x, y in ((5.0, 10.0), (best["x"], best["y"])):
        q = sensitivity(x, y)
        details.extend(q)
        out.append(
            dict(
                x=x,
                y=y,
                peak=max(q, key=lambda a: a["peak"]),
                twist=max(q, key=lambda a: a["twist"]),
                force=max(q, key=lambda a: a["max_force"]),
            )
        )
    print(checked[6], out, flush=True)
    csvfile("split-tilt", details)
    write(
        "split-fit",
        dict(
            checked=checked,
            details=out,
            choices=len(data),
            corner=len(details),
            radius=BUTTON,
        ),
    )


if __name__ == "__main__":
    run()
