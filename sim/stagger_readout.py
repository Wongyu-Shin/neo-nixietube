"""Both taps under sequential sampling. Voltages in the data file use
the physical polarity of the inverting amplifier, relative to common.
"""

from argparse import ArgumentParser
from dataclasses import replace
from pathlib import Path
import numpy as np
from .core_amp import Probe, response, digitize, raw_samples, netlist, check
from .stagger_files import LAB, save, table
from .stagger_report import series, tests, path
from .stagger_bounds import coefficients, certificate


def main(root, exe):
    readings = []
    records = []
    summary = {}
    proofs = []
    for kind in ("soda", "af"):
        track = series(root, kind)
        gains = coefficients(track[0]) + coefficients(track[-1])
        K = np.array([t["K"] for t in track])
        K = 0.5 * (K + K.swapaxes(1, 2))
        traces = {k: path(track, u) for k, u in tests(track[-1]).items()}
        p = Probe()
        data = raw_samples(p, K, traces)
        for key, rows in data.items():
            for point in rows:
                point["channel"] = {"C": "A", "R": "B"}[point["channel"]]
            table(f"{kind}-{key}", rows)
        if kind == "soda":
            for key in ("pair", "miss"):
                y = traces[key]
                # Frozen matrix at the centre of the travel, only for SPICE.
                body = netlist(p, K[30], y)
                (LAB / f"metal-stagger-{key}.cir").write_text(body)
                if exe:
                    proofs.append(dict(pattern=key, **check(p, K[30], y, body, exe)))
        for speed in (20.0, 60.0, 100.0, 150.0, 300.0):
            test = replace(p, speed=speed)
            t, v, peak = response(test, K, list(traces.values()), res=32)
            for i, (key, y) in enumerate(traces.items()):
                vals = v[i]
                estimates = np.array(
                    [
                        np.column_stack(
                            [
                                digitize(test, t, vals[:, ch], ch, phase, partial=True)
                                for ch in (0, 1)
                            ]
                        )
                        for phase in np.arange(16) / 16.0
                    ]
                )
                err = abs(estimates - y)
                if np.max(abs(vals)) >= 1.25:
                    raise ArithmeticError("clipped")
                margin = [certificate(z, gains) for z in estimates[:, -1]]
                combined = min(min(a["pos"], a["neg"]) for a in margin)
                row = dict(
                    kind=kind,
                    pattern=key,
                    speed_mm_s=speed,
                    peak_V=abs(vals).max(),
                    peak_input_uV=peak[i] * 1.0e6,
                    peak_error_pC=err.max(),
                    end_error_pC=err[:, -1].max(),
                    A_pC=estimates[0, -1, 0],
                    B_pC=estimates[0, -1, 1],
                    minimum_pC=combined,
                    energy_uJ=min(a["minimum"] for a in margin),
                )
                records.append(row)
                if test != p:
                    continue
                summary[kind + key] = dict(
                    v=(-vals[::32][:61]).tolist(), q=estimates[0].tolist(), stats=row
                )
                for j in range(61):
                    readings.append(
                        dict(
                            kind=kind,
                            pattern=key,
                            x_mm=j - 30,
                            t_s=j / p.speed,
                            A_pC=y[j, 0],
                            B_pC=y[j, 1],
                            outA_V=-vals[j * 32, 0],
                            outB_V=-vals[j * 32, 1],
                            readA_pC=estimates[0, j, 0],
                            readB_pC=estimates[0, j, 1],
                        )
                    )
    table("phases", records)
    table("response", readings)
    save("readout", summary)
    if exe:
        table("spice", proofs)
        save("spice", proofs)
    print(proofs, flush=True)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("work", type=Path)
    parser.add_argument("--spice", type=Path)
    opts = parser.parse_args()
    main(opts.work, opts.spice)
