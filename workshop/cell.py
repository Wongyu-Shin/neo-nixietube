"""9+1 gravity-supported test insert. No glass in this assembly
is a pressure boundary. Nominal square edges omit factory chamfers.
The slides rest flat. Edge support strips are dimension references.
"""

from pathlib import Path
import sys
from itertools import combinations
import csv
import numpy as np
from . import PLANS, save
from .wire import geometry, active, standard
from .stack import sweep, box, export, design
from .lead import inlet, search
from .form import wind
from .compare import engine, probe, views, summary
from .design import layout
from .elastic import gravity, check_bars

ORDER = [3, 7, 2, 1, 5, 0, 4, 8, 9, 6]


def metal(i, amount=1):
    x = 5.5 * (ORDER.index(i) - 4) if i != 6 else 0.0
    return inlet(i, design()["rows"][i], x, 1, amount)


def solids(pair=False):
    selected = ORDER[-2:] if pair else ORDER
    for j, i in enumerate(selected):
        yield f"wire-{i}", sweep(metal(i), -j * 1.5)
    bottom = len(selected) - 1
    for j in range(bottom + 1):
        yield f"lower-{j}", box(0, -32.5, 0.75 - j * 1.5, 75, 25, 1.1)
    for j in [bottom, bottom + 1]:
        yield f"upper-{j}", box(0, 32.5, 0.75 - j * 1.5, 75, 25, 1.1)
    yield "datum", box(0, -32.5, 0.75 - bottom * 1.5 - 1.3, 75, 25, 1.5)


def stability():
    rows = []
    for i in range(10):
        curve = active(geometry(metal(i), tol=0.00003)[0])
        z = gravity(curve, n=5000)
        j = gravity(curve, n=1500)
        assert abs(z["offset"] - j["offset"]) < 0.00001
        rows.append(
            dict(
                mass=z["mass"],
                max=z["offset"],
                coarse=j["offset"],
                tip=z["deflection"][-1, -1],
                x=gravity(curve, (9.80665, 0, 0))["offset"],
                y=gravity(curve, (0, 9.80665, 0))["offset"],
                root=np.linalg.norm(z["root"]) * 1e6,
            )
        )
    # Sum of absolute displacements is conservative even when both sag
    # in the same direction. No claim about random shocks or slippage.
    gap = []
    for j, (a, b) in enumerate(zip(ORDER, ORDER[1:])):
        gap.append(1.0 - rows[a]["max"] - rows[b]["max"])
    return dict(rows=rows, worst=min(gap), straight=check_bars())


def optic(folder):
    results = search(folder)
    assert results[2][-1] == "".join(map(str, ORDER))
    check = engine(folder)
    selected = layout()[1]
    angles = views(0.5)
    for i, info in enumerate(selected):
        active_curve = active(geometry(metal(i))[0])
        selected[i] = (*info[:4], active_curve, info[5])
    records = []
    with (PLANS / "bank-views.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["pitch_mm", "yaw_deg", "pitch_deg", *range(10)])
        for pitch in (1.4, 1.5, 1.6):
            r = probe(check, selected, ORDER, angles, 1536, np.arange(10) * pitch)
            all_views = (r >= 0.2**2).mean(axis=-1)
            for a, s in zip(angles, all_views):
                writer.writerow([pitch, *a, *s.round(6)])
            records.append(
                dict(
                    pitch=pitch,
                    score=summary(r),
                    center=all_views[len(angles) // 2],
                    minimum=all_views.min(axis=0),
                )
            )
            del r
    return dict(search=results, records=records)


def generate(folder):
    rows = []
    with (PLANS / "metal-bends.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "digit",
                "layer",
                "x_terminal_mm",
                "y_terminal_mm",
                "step",
                "peg_x_mm",
                "peg_y_mm",
                "bend_deg",
                "mark_start_mm",
                "mark_end_mm",
                "cut_length_mm",
                "sweep_bound_mm",
            ]
        )
        for i in range(10):
            v = metal(i)
            initial = metal(i, 0)
            p, b, L, _ = geometry(initial)
            final, _, M, _ = geometry(v)
            assert abs(L - M) < 1.0e-7
            moves = wind(initial, steps=720)
            clear = min(a["clearance"] for a in moves)
            assert clear > 0
            d = min(np.linalg.norm(a["pin"] - q["pin"]) - 3 for a, q in combinations(b, 2))
            for j, (bend, check) in enumerate(zip(b, moves)):
                writer.writerow(
                    [
                        i,
                        ORDER.index(i) + 1,
                        *np.round(
                            [
                                *v[0],
                                j + 1,
                                *bend["pin"],
                                bend["angle"],
                                bend["at"],
                                bend["through"],
                                L,
                                check["clearance"],
                            ],
                            6,
                        ),
                    ]
                )
            rows.append(dict(lead=v[0], blank=p, points=final, pegs=b, length=L, clear=clear, tool=d))
    # The returning lead slides up with the lower half of the preform.
    lengths = [geometry(metal(8, t))[2] for t in np.linspace(0, 1, 101)]
    assert np.ptp(lengths) < 1e-7
    data = dict(
        order=ORDER,
        rows=rows,
        sag=stability(),
        pair=export("pair", list(solids(True))),
        stack=export("bank", list(solids())),
        eye=optic(folder),
    )
    save("bank", standard(data))
    print(sum(r["length"] for r in rows), data["sag"]["worst"], data["stack"]["gap"])
    print([r["score"][:5] for r in data["eye"]["records"]])


if __name__ == "__main__":
    generate(Path(sys.argv[1]))
