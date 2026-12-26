"""Run the browser's frequency and decay tests on complete COIN1 packets.

A matrix with two empty positions, a nearby and a distant load, and a
return to the starting point. The counterexamples use the same code as the
nominal cases and have physically different causes. No device is accessed.
"""

from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess
import sys

import numpy as np

from . import ROOT, PLANS, save
from .coin import Rig, target, STAND
from .diffusion import couple, decay
from .ringbench import Circuit, packet
from .rockstudy import numbers

SEED = 402967
COUNT = 160
CASES = ["two", "noise", "empty", "fixed", "drift", "capacity", "both"]


def models():
    rig = Rig()
    nets = {"empty": rig.empty.net}
    for s in [-1, 0, 1]:
        for g in [-1, 0, 1]:
            body, offset = target(2, 54, 3.1e6 * (1.0 + 0.1 * s))
            for h in [0, 30]:
                nets[s, g, h] = couple(rig.coil, body, STAND + g + offset + h, order=20).net
    return nets


def trial(nets, seed, kind, ideal=False):
    rng = np.random.default_rng(seed)

    def u(lo, hi):
        return (lo + hi) / 2 if ideal else rng.uniform(lo, hi)

    def part():
        return 680.0 * u(0.95, 1.05)

    s, g = (0, 0) if ideal else rng.integers(-1, 2, size=2)
    common = u(0.99, 1.01)
    cap = 220.0e-9 * u(0.95, 1.05)
    p = Circuit(
        V=u(4.75, 5.25),
        pull=part(),
        switch=25.0 if ideal else u(12.0, 50.0),
        shunt=part(),
        cap=cap,
        high=part(),
        low=part(),
    )
    lead = 0.25 if ideal else u(0.1, 0.7)
    res = 0.20 if ideal else u(0.10, 0.40)
    delay = 16.0 if ideal else u(12.0, 21.0)
    out = []
    for j, key in enumerate("QRSTU"):
        near = key == "R"
        model = "empty"
        if kind in ("two", "noise", "fixed"):
            if near:
                model = s, g, 0
            if key == "S":
                model = s, g, 0 if kind == "fixed" else 30
        scale = common * u(0.9998, 1.0002)
        drift = 1.0 - 0.013 * j if kind == "drift" else 1.0
        change = near and kind in ("capacity", "both")
        C = cap * drift * (0.975 if change else 1.0) * u(0.999, 1.001)
        R = res + (0.20 if near and kind == "both" else 0.0) + u(-0.01, 0.01)
        cc = replace(p, width=p.width * scale, cap=C)
        _, trace = decay(nets[model], cc, lead=lead * 1.0e-6, res=R)
        noisy = kind == "noise"
        obs = cc.read(
            trace,
            rng,
            sd=1.6 if noisy else 0.65,
            delay=delay,
            scale=scale,
            jitter=0.25 if noisy else 0.025,
            ripple=0.25,
        )
        out.append(packet(key, *obs, identifier="COIN1"))
    return "".join(out)


def main(folder):
    nets = models()
    samples = {}
    with TemporaryDirectory(dir=folder) as temp:
        data = Path(temp) / "samples.jsonl"
        with data.open("w", encoding="ascii") as f:
            for kind in CASES:
                for i in range(COUNT):
                    print(json.dumps([kind, trial(nets, SEED + i, kind)]), file=f)
                if kind in ["two", "capacity", "both", "fixed", "empty"]:
                    sample = trial(nets, 324, kind, True)
                    (PLANS / ("coin-" + kind + ".txt")).write_text(sample, encoding="ascii")
                    samples[kind] = "example-" + kind
                    print(json.dumps([samples[kind], sample]), file=f)
        results = json.loads(
            subprocess.check_output(["node", str(ROOT / "workshop/tests/coincases.mjs"), str(data)])
        )
    examples = {k: results.pop(v) for k, v in samples.items()}
    save("coinTrials", numbers(dict(seed=SEED, count=COUNT, summary=results, examples=examples)))
    for k, v in results.items():
        print(k, numbers(v))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
