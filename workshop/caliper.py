"""Local constant-curvature recovery. The free wire and the tool have
different centres. Reconstruct each tool centre from its incoming tangent.
Angles in degrees, coordinates and arclengths in mm.
"""

import numpy as np
from .push import pose
from .cell import metal
from .wire import geometry, standard
from . import PLANS, save
import csv


def recover(i, delta):
    k = 1 - delta / 90
    r = 1.7 / k
    p, b, L, _ = geometry(metal(i, 0), pin=2 * r - 0.4)
    for j, g in enumerate(b):
        g["freepin"] = g["pin"]
        g["pin"] = g["start"] + (g["pin"] - g["start"]) * k
        assert abs(g["through"] - g["at"] - np.deg2rad(abs(g["angle"]) / k) * 1.7) < 1e-7
    return dict(length=L, blank=p, pegs=b)


def cases():
    result = []
    with (PLANS / "relax.csv").open("w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(
            [
                "opening_at_90_deg",
                "digit",
                "bend",
                "peg_x_mm",
                "peg_y_mm",
                "wind_deg",
                "straight_mm",
                "entry_mm",
                "exit_mm",
                "length_mm",
                "tool_margin_mm",
                "tail_margin_mm",
                "overhang_mm",
            ]
        )
        for delta in np.arange(0, 8.01, 0.5):
            lows = []
            series = []
            for i in range(10):
                r = recover(i, delta)
                row = []
                for j, peg in enumerate(r["pegs"]):
                    margins = pose(r, j, delta)
                    lows.append(margins)
                    writer.writerow(
                        [
                            delta,
                            i,
                            j + 1,
                            *np.round(
                                [
                                    *peg["pin"],
                                    peg["angle"] / (1 - delta / 90),
                                    peg["run"],
                                    peg["at"],
                                    peg["through"],
                                    r["length"],
                                    *margins,
                                ],
                                6,
                            ),
                        ]
                    )
                    row.append([*peg["pin"], peg["at"], peg["through"]])
                series.append([r["length"], row])
            print(delta, np.min(lows, axis=0).round(3), flush=True)
            result.append(dict(opening=delta, margin=np.min(lows, axis=0), plan=series))
    save("caliper", standard(result))


if __name__ == "__main__":
    cases()
