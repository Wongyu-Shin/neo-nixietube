"""Exercise the exact browser estimator on simulated circuit packets. Node >=22.18.

Only the summary is published. Run with a scratch directory, e.g.
python -m workshop.probetest /tmp/neo-probe
"""

from dataclasses import replace
from pathlib import Path
import json
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from . import ROOT, save
from .ringbench import Circuit, packet
from .probereport import DRY, PICK, couple, LOCATIONS, EXTRA
from .rockstudy import numbers

COUNT = 160
SEED = 81429


def bench(rng):
    # Keep the same wire packs, pitch and component errors for four placements.
    u = rng.uniform
    c = replace(DRY, bore=u(5.4, 5.8), pitch=u(1.05, 1.15))
    p = replace(PICK, bore=u(5.4, 5.8), pitch=u(1.05, 1.15), above=u(7.0, 9.0))
    out = []
    for x, d in zip(LOCATIONS, EXTRA):
        q = replace(c, shift=x + u(-1.0, 1.0))
        out.append(
            [
                couple(q, replace(p, shift=y + u(-1.0, 1.0), above=p.above + d), nt=32)
                for y in [10.0, -10.0]
            ]
        )
    q = replace(c, shift=u(-1.0, 1.0))
    out.append(
        [
            couple(q, replace(p, shift=y + u(-1.0, 1.0), above=p.above + 30.0), nt=32)
            for y in [10.0, -10.0]
        ]
    )
    return out


def make(rng, layout, kind, reference=False):
    u = rng.uniform

    def resistor():
        return 680.0 * u(0.95, 1.05)

    noisy = kind == "noise"
    losses = kind == "copper"
    t = Circuit(
        V=u(4.75, 5.25),
        pull=resistor(),
        switch=u(12.0, 50.0),
        shunt=resistor(),
        cap=220e-9 * u(0.95, 1.05),
        high=resistor(),
        low=resistor(),
        series=u(1.5, 3.5) if noisy else u(2.4, 3.6) if losses else u(0.35, 1.6),
    )
    if reference:
        t = replace(t, width=16e-6, cycles=1)
    scale = u(0.99, 1.01)
    t = replace(t, width=t.width * scale)
    delay = u(12.0, 21.0)
    lead = u(0.1, 1.0)
    outputs = []
    for j, x in enumerate(LOCATIONS):
        control = 4 if j == 3 else 1
        data = layout[control if kind in ("still", "lead", "mimic") else j]
        block = []
        for side, coil in enumerate(data):
            for inv, label in enumerate(("plus", "minus")):
                n = 2 * side + inv
                L = coil[label] * (0.93 if losses else 1.0) + lead + u(-0.05, 0.05)
                # Constructed counterexample. The high-inductance connection
                # follows the placement label even with the source centred.
                if kind in ("lead", "mimic"):
                    weight = 0.0 if kind == "mimic" and j == 3 else 1.0
                    L += 4.0 + weight * (-1) ** (side + inv) * x * 0.38
                v = replace(t, series=t.series + u(-0.08, 0.08))
                pts, b = v.measure(
                    L * 1e-6,
                    rng,
                    sd=2.0 if noisy else 0.65,
                    delay=delay,
                    scale=scale,
                    jitter=0.4 if noisy else 0.025,
                    ripple=0.25,
                )
                block.append(packet("ABCD"[n], pts, b))
        outputs.append("".join(block))
    return outputs


def main(folder):
    rng = np.random.default_rng(SEED)
    secondary = np.random.default_rng(SEED + 1)
    baseline = np.random.default_rng(SEED + 1)
    specs = ["standard", "noise", "still", "lead", "mimic"]
    with TemporaryDirectory(dir=folder) as tmp:
        f = Path(tmp) / "trials.jsonl"
        with f.open("w", encoding="ascii") as out:
            for _ in range(COUNT):
                layout = bench(rng)
                for kind in specs:
                    print(json.dumps([kind, make(rng, layout, kind)]), file=out)
                print(json.dumps(["single", make(baseline, layout, "copper", True)]), file=out)
                print(json.dumps(["copper", make(secondary, layout, "copper")]), file=out)
        source = ROOT / "workshop" / "tests" / "ringbench.mjs"
        report = json.loads(subprocess.check_output(["node", str(source), str(f)]))
    result = dict(seed=SEED, sets=COUNT, summary=report)
    print(result, flush=True)
    save("dryTest", numbers(result))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
