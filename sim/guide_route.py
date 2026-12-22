"""Repeat with independent flash paths and an explicit lead to the near edge.

The converters replace ideal observation regions only for optical accounting.
Their influence on the primary discharge is not included. On touched faces
only collect VUV outside a 7.2 mm wide central mechanical exclusion strip.
"""

from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
from dataclasses import replace
import argparse
import numpy as np
from .guide import Panel, choices, incident, evaluate
from .line_flight import sample
from .uv_report import history, survival, line, CASES, emission, face
from .pulse_report import write
from .feedback_report import csvfile


def optics():
    cases = dict(choices())
    yield "full", cases["reference"]
    yield "fullPlus", cases["ceiling"]
    for k in range(5):
        p = cases[f"cut{k}"]
        ext = 12.5 - p.H / 2
        for tag, kws in [
            ("lead", {}),
            ("rough", dict(finish=0.98)),
            ("mirror", dict(jacket=0.98)),
            ("dense", dict(inner=0.90)),
            ("cup", dict(cosine=True)),
            ("bright", dict(absorption=5000.0, inner=0.999, edge=0.99, limit=2048)),
        ]:
            yield f"{tag}{k}", replace(p, stem=ext, **kws)
        yield f"direct{k}", p
        yield f"rim{k}", cases[f"rim{k}"]
    for i, dy in enumerate([-6, -4, -2, -1, 0, 1, 2, 4, 6]):
        yield f"shift{i}", replace(cases["cut2"], y=dy, stem=8.5 + dy)
    for i, dx in enumerate([-6, -4, -2, -1, 1, 2, 4, 6]):
        x = -2.25 + dx
        yield f"x{i}", replace(cases["cut2"], x=x, port=x, stem=8.5)


def windows(folder, key, torr):
    box, paths, w = history(folder, key)
    cool = survival(paths, CASES["coolen"], line(2, torr)[0]["N"])
    for loc in ("bottom", "top"):
        mask, x, y = face(paths, loc)
        yield (
            loc,
            (x, y, w, cool * mask * (np.abs(y) >= 3.6), emission(folder)),
            float((cool * mask * w).sum()),
            int((paths[:, :, 0] == 0).sum()),
            float(((paths[:, :, 0] == 6) * w).sum()),
        )


def side_samples(key):
    # aperture on the nearest side without a lead. It lies outside the
    # trajectory of the bridge. Coverage of the *far* strip is not counted.
    for j, (W, H) in enumerate(
        ((35.0, 8.9), (18.0, 8.9), (12.0, 8.9), (12.0, 5.0), (8.0, 4.0))
    ):
        x = 0.0 if W == 35 else -4.0
        p = Panel(W=W, H=H, x=x, y=-12.5 + H * 0.5, port=-4.0)
        yield f"side{j}", p
        yield (
            f"gloss{j}",
            replace(p, inner=0.999, edge=0.99, absorption=5000.0, limit=2048),
        )
        yield f"bad{j}", replace(p, inner=0.90)
        if j == 2:
            yield "short", replace(p, H=5.0, y=-6.1, stem=3.9)
            yield "broad", replace(p, cosine=True)


def more(folder, item):
    name, source, index, paired, n, torr = item
    sample(folder, name, dict(source=source, n=n, paired=paired, stream=index))
    return name, torr


def audit_cases():
    yield "fresh", "one0", 50, False, 65536, 20
    for k, source in enumerate(
        ["pair-0", "pair-2", "thin14-0", "thin14-1", "q65-0", "shift-0"]
    ):
        yield (
            "bridge-" + source,
            source,
            51 + k,
            True,
            32768,
            (14 if source.startswith("thin14") else 20),
        )


def study(folder, jobs):
    cases = dict(optics())
    extras = list(audit_cases())
    table = []
    detail = []
    paths = []
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        sources = list(pool.map(partial(more, folder), extras))
        for j, s in enumerate(
            [
                "one0",
                "one1",
                "one2",
                "fresh",
                "memory50",
                "memory90",
                "narrow",
                "broad",
                "mobile",
            ]
        ):
            data = incident(folder, s)
            keys = (
                cases
                if j == 0
                else [
                    "full",
                    "lead1",
                    "lead2",
                    "direct2",
                    "mirror2",
                    "bright1",
                    "rim1",
                    "cup2",
                    "dense2",
                ]
            )
            job = partial(
                evaluate, folder, data, repeat=2 if j == 0 else 4, seed=39034 + 103 * j
            )
            rows = list(pool.map(job, [(k, cases[k]) for k in keys]))
            for row, _ in rows:
                table.append(dict(source=s, **row))
        for i, (s, torr) in enumerate(sources[1:]):
            for j, (loc, data, total, cap, clip) in enumerate(windows(folder, s, torr)):
                job = partial(evaluate, folder, data, repeat=4, seed=40461 + 17 * i + j)
                designs = list(side_samples(s))
                rows = list(pool.map(job, designs))
                paths.append(
                    dict(
                        source=s,
                        face=loc,
                        torr=torr,
                        cap=cap,
                        clipped=clip,
                        total=total,
                        allowed=rows[0][0]["input"],
                    )
                )
                for row, _ in rows:
                    detail.append(dict(source=s, face=loc, **row))
    csvfile("guide-route", table)
    csvfile("guide-bridge", detail)
    csvfile("guide-window", paths)
    write("guide-route", dict(table=table, detail=detail, paths=paths))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("--jobs", type=int, default=2)
    a = cli.parse_args()
    study(a.folder, a.jobs)
