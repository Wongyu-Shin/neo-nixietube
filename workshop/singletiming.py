"""Full simulation time steps versus the optical sampling rate."""

from pathlib import Path
import json
import sys
import numpy as np
from . import DATA, save
from .single import setup, signal, drive, FINE
from .quadrant import Surface
from .singleq import fields, measured
from .rockstudy import numbers
from .swirlcheck import sheet


def refined(path, i, case):
    d = case["main"]
    q = setup(path, d["material"], FINE, samples=12)
    hz = d["speed"]
    m = d["per"]
    c, _ = signal(q, hz, power=d["power"])
    out = drive(q, c, hz, d["seam"])[1]
    z = out[0][-2 * m - 1 : -1]
    h = q.heights(z) + q.top * 1000
    s = Surface(48, (q.x * 1.0e3, np.concatenate((h, h[:, ::-1]), axis=1)), dt=1 / (m * hz))
    np.testing.assert_allclose(s.h[:: m // 48], measured(i).h, rtol=1.0e-6)
    return s


def run(path, i):
    case = json.loads((DATA / "single.json").read_text())["cases"][i]
    s = refined(path, i, case)
    tracks = json.loads((DATA / "singleCharge.json").read_text())["tracks"]
    out = []
    for tau in [0, 0.01, 0.001]:
        a = max((r for r in tracks if r["case"] == i and r["tau"] == tau), key=lambda x: x["maxGas"])
        center = a["frame"] * 6
        for k in range(-6, 7):
            frame = (center + k) % s.period
            d = fields(i, 48, 0.9, frame, (tau or np.inf,), surface=s)[0]
            out.append(
                dict(
                    case=i,
                    tau=tau,
                    sample=a["frame"],
                    index=frame,
                    delta=k,
                    dt=s.dt,
                    original=a["maxGas"],
                    volts=d["maxGas"],
                    energy=d["energy"],
                    charge=d["pC"],
                )
            )
    return out


def publish(path):
    data = []
    for i in range(4):
        rows = run(path, i)
        data.extend(rows)
        for t in [0, 0.01, 0.001]:
            v = max((r for r in rows if r["tau"] == t), key=lambda x: x["volts"])
            print(i, t, v["delta"], v["original"], v["volts"], flush=True)
    data = numbers(data)
    save("singleTiming", data)
    sheet(
        "single-timing",
        "case tau_s_0_means_no_leak sampled_frame full_frame delta_steps step_s original_V V pJ pC",
        (r.values() for r in data),
    )


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
