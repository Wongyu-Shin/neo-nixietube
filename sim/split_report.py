"""Loss, induced charge, energy, and readback on one model trajectory."""

import argparse
from dataclasses import asdict
import csv
import json
from pathlib import Path

import numpy as np

from .split_path import PLATES, FINAL, SPLIT
from .gallium import ANGLES
from .distribution import PUBLIC
from .pulse_report import write
from .feedback_report import csvfile


def load(key):
    def scalar(s):
        if not s:
            return None
        try:
            v = float(s)
            return int(v) if v.is_integer() else v
        except ValueError:
            return s

    with (PUBLIC / ("metal-split-" + key + ".csv")).open() as f:
        return [{k: scalar(v) for k, v in r.items()} for r in csv.DictReader(f)]


def flight(path, drive=5.0, fill=1.0, speed=100.0, resistance=None, life=None):
    """Positive charge magnitude on each lobe; pads at zero after breakup.

    Fixed-speed mm/s with one resistor in GOhm between drops, life in ms.
    A second optional first-order loss is independent of the resistance.
    """
    if not (
        0 <= drive <= 5
        and 0 <= fill <= 1
        and 0 < speed <= 1000
        and (resistance is None or resistance > 0)
        and (life is None or life > 0)
    ):
        raise ValueError("readout")
    y, cm, tm, cp = np.array([[r[k] for r in path] for k in ("y", "cm", "tm", "cp")])
    if (
        y[0] != 0
        or np.any(np.diff(y) <= 0)
        or np.min(cm) <= 0
        or np.min(cp * cm - tm**2) <= 0
    ):
        raise ValueError("invalid trajectory")
    ms = y * 1000 / speed
    inv = 1 / cm
    rate = 0 * cm
    if resistance is not None:
        rate += 2 * inv / resistance
    if life is not None:
        rate += 1 / life
    loss = np.r_[0.0, np.cumsum(0.5 * (rate[1:] + rate[:-1]) * np.diff(ms))]
    q = tm[0] * drive * 0.5 * fill * np.exp(-loss)
    V = 2 * inv * q
    pad = tm * inv * q
    energy = q**2 * inv
    work = np.r_[0.0, 0.5 * (q[1:] ** 2 + q[:-1] ** 2) * np.diff(inv)]
    heat = np.r_[0.0, -0.5 * (inv[1:] + inv[:-1]) * np.diff(q**2)]
    if abs(energy - energy[0] - np.cumsum(work - heat)).max() > 1.0e-7:
        raise ArithmeticError("discrete energy identity")
    f = np.r_[0.0, work[1:] / np.diff(y) * 1.0e-6]
    return dict(
        time=ms,
        remaining=np.exp(-loss),
        charge=q,
        voltage=V,
        induced=pad,
        energy=energy,
        gasEnergy=energy * np.array([r["gas"] for r in path]),
        work=np.cumsum(work),
        heat=np.cumsum(heat),
        force=f,
    )


def summaries(paths):
    plates = {}
    tests = []
    records = []
    for tag, c in PLATES.items():
        t = [
            {k: r[k] for k in ("y", "gap", "cm", "tm", "cp", "gas")}
            for r in paths
            if r["tag"] == tag and r["group"] == "path"
        ]
        assert len(t) == 29 and t[-1]["y"] == FINAL
        ideal = flight(t)
        for options in [
            {},
            {"speed": 150, "resistance": 120.0},
            {"life": 100.0, "speed": 50.0, "fill": 0.85, "drive": 0.05},
            {"speed": 80.0, "life": 860.0, "resistance": 420.0, "drive": 3.3},
        ]:
            run = flight(t, **options)
            tests.append(
                dict(
                    tag=tag,
                    speed=options.get("speed", 100.0),
                    fill=options.get("fill", 1.0),
                    drive=options.get("drive", 5.0),
                    resistance=options.get("resistance"),
                    life=options.get("life"),
                    peak=max(run["voltage"]),
                    **{k: v[-1] for k, v in run.items()},
                )
            )
            for i, r in enumerate(t):
                records.append(
                    dict(
                        tag=tag,
                        example=len(tests),
                        **r,
                        **{k: v[i] for k, v in run.items()},
                    )
                )
        r = t[0]
        obj = dict(
            **asdict(c),
            mechanics=c.balance(),
            r=c.radius,
            angles=ANGLES[c.kind],
            electric=c.electric,
            path=t,
            touch=c.daughter["low_mN"] * 2,
            start=ideal["charge"][0],
            end=ideal["voltage"][-1],
            peak=max(ideal["force"]),
            before=r["cp"] * 2.5**2,
            after=ideal["energy"][0],
        )
        plates[tag] = obj
    csvfile("split-loss", tests)
    csvfile("split-trace", records)
    return plates, tests


def report(folder):
    rows = load("path")
    plates, tests = summaries(rows)
    capture = load("capture")
    write("split-posts", load("posts"))
    g = load("gas")
    assert all(abs(row["potential"] - 2 * row["q"] / row["cmm"]) < 1e-6 for row in g)
    samples = json.loads((folder / "split-results.json").read_text())
    for item in samples:
        a = np.array(item["alive"])
        mass = np.array(item["fraction"])
        M = np.array(item["M"])
        one = next(
            x
            for x in g
            if x["kind"] == "size"
            and x["tag"] == item["tag"]
            and x["torr"] == item["torr"]
        )
        assert abs(max(abs(np.linalg.eigvals(M))) - one["rho"]) < 1.0e-5
        assert abs(mass @ a[1, :, -1] - one["survival6"]) < 1.0e-6
        item["survive"] = a[:, :, -1].round(6)
        item["series"] = np.einsum("ijk,j->ik", a, mass).round(7)
        del item["alive"]
    # Only the reduced exponents and scan data are needed in the browser.
    write("split-gas", dict(trials=g, matrices=samples))
    write(
        "split",
        dict(
            plates=plates,
            tests=tests,
            travel=FINAL,
            width=SPLIT,
            offset=[v for v in rows if v["group"] == "registration"],
            check=[v for v in rows if v["group"] == "check"],
            capture=capture,
            counts=dict(
                poses=len(rows),
                capture=len(capture),
                trials=len(g),
                electrons=sum(z["samples"] for z in g),
            ),
        ),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    report(parser.parse_args().folder)
