"""Audit the fixed-field, opposed-wall sweep and export the browser assets."""

import argparse
from dataclasses import asdict
import json
from pathlib import Path

import numpy as np
from .facing import models, Facing, survey
from .pulse_report import write
from .feedback_report import csvfile, width


def thumbnail(s):
    m = s.m
    area = abs(m.x + 1.5) < 8.5
    mid = m.ny // 2
    x = m.x[area]
    # Keep the absolute potential. The charge on the floating liquid is
    # already included in each basis field.
    data = np.stack([field[s.slice, :, mid][:, area] for field in s.fields])
    body = s.metal[:, mid, :][:, area]
    for frame, vm in zip(data, s.vm):
        assert abs(frame[body > 0] - vm).max() < 1e-7
    return dict(
        step=s.c.h, x=x[0], a=np.rint(data * 10000).astype(int), mask=body, vm=s.vm
    )


def report(folder):
    table = []
    kinds = []
    maps = {}
    progress = {}
    for c in models():
        s = Facing(c)
        kinds.append(asdict(c))
        if c.name in (
            "base",
            "pane250",
            "pane2000",
            "pane150",
            "shift2",
            "shiftBack",
            "start",
        ):
            maps[c.name] = thumbnail(s)
        for tag, q, r, p, n, rows, cols, advanced in survey(s):
            idx = f"{c.name}-{tag}-{q:.5f}-{r}-{p}"
            path = folder / ("facing-" + idx + ".npz")
            with np.load(path) as f:
                row = json.loads(str(f["row"]))
                out = f["matrix"]
                codes = f["sites"]
                assert (
                    row["n"] >= n
                    and row["area"] == 4 * c.width
                    and row["groups"] == 2 * rows * cols
                    and row["ticks"] == (800 if advanced else 320)
                )
                assert abs(row["lower"] + q) < 1e-9 and row["case"] == c.name
                assert abs(row["lower"] + row["upper"] + row["droplet"]) < 1e-9
                assert np.isclose(row["rho"], width(out[None])[0])
                assert np.isclose(row["energy"], s.at(r)[1]["energy"] * q**2)
                assert abs(row["balance"]) < 1.0e-6
                if tag == "amount" or (
                    c.name == "pane250" and tag == "window" and p == 20
                ):
                    key = str(r) if tag == "amount" else c.name
                    bins = rows * cols
                    # Preserve the first 6 expected generations, without normalizing
                    # the count between generations. One electron on lower glass.
                    start = np.bincount(
                        codes[: len(codes) // 2], minlength=bins * 2
                    ) / (len(codes) // 2)
                    assert np.isclose(start[:bins].sum(), 1.0)
                    seed = start.copy()
                    profiles = [seed]
                    for _ in range(6):
                        seed = seed @ out
                        profiles.append(seed)
                    progress[key] = dict(groups=profiles, matrix=out)
                table.append(row)
        del s
    print(
        len(table),
        sum(d["n"] for d in table),
        max(abs(d["balance"]) for d in table),
        max(d["lost"] for d in table),
        max(d["error"] for d in table),
    )
    write("facing", dict(table=table, models=kinds, maps=maps, trace=progress))
    csvfile("facing", table)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    report(cli.parse_args().folder)
