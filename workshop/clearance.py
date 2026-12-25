"""Compare bottom drives at an 8 mm stand-off. First-order copper AC budget.

The reference voltages and VA come from the original coupled magnet / liquid
calculation at the revised currents. The small-signal impedance of the driver,
winding eddy feedback and core loss are not part of those electrical values.
"""

from dataclasses import replace
import json
from pathlib import Path
import sys
import numpy as np
from . import save
from .liner import COIL, LONG, R, RADIUS, apparatus, observe, MID, FINE, TOP
from .orbit import Orbit, projection
from .linedata import FIELDS, COLUMNS
from .proximity import losses
from .rockstudy import numbers
from .swirlcheck import sheet

THICK = replace(COIL, pitch=1.1, wire=1.0, rows=3, layers=18)
SHORT = replace(THICK, rows=2)
MIDDLE = replace(COIL, pitch=0.8, wire=0.7, rows=4, layers=25)
SLIM = replace(COIL, pitch=0.9, wire=0.8, rows=3, layers=22)
COILS = (COIL, LONG, THICK, MIDDLE, SLIM, SHORT)
TEST = (7, 10, 42, 14, 96)
EXTRA = "wireDiameter rows layers pitch offset target corrected skin cross axial total estimatedCurrent noCorrectionExtra subdivisions".split()
EXTRA_HEADERS = "bare_mm rows layers pitch_mm offset_mm target_W adjust_current extra_skin_W transverse_W longitudinal_W projected_W uncorrected_A uncorrected_extra_W samples_per_turn"
FREQUENCIES = (1900, 2500, 3000, 3500, 4000, 4500, 5000)


def sample(q, f, speed, group, loss_table=None, nt=16, correct=True, target=4.0, **changes):
    sig = Orbit(speed=speed, carrier=f, current=1.0)
    _, p = projection(q, sig)
    a = q.base.c
    table = losses(q.base, sig, nt) if loss_table is None else loss_table
    assert abs(table[0] - p["copper"]) < 1e-10
    assert min(table) >= 0
    rate = p["copper"] + p["metal"]
    add = table[1:].sum()
    i2 = target / (rate + int(correct) * add)
    mark = observe(q, speed=speed, carrier=f, watts=i2 * rate, **changes)[0]
    assert abs(mark["amps"] - np.sqrt(i2)) < 1e-9
    skin, cross, axial = i2 * table[1:]
    mark.update(
        family=group,
        wireDiameter=a.wire,
        rows=a.rows,
        layers=a.layers,
        pitch=a.pitch,
        offset=a.offset,
        target=target,
        corrected=int(correct),
        skin=skin,
        cross=cross,
        axial=axial,
        total=i2 * (rate + add),
        estimatedCurrent=np.sqrt(target / rate),
        noCorrectionExtra=target * add / rate,
        subdivisions=nt,
    )
    print(
        group,
        q.name,
        q.n,
        a.gap,
        a.wire,
        a.turns,
        f,
        speed,
        round(mark["mean"], 4),
        round(mark["fraction05"], 3),
        round(mark["total"], 3),
        round(mark["noCorrectionExtra"], 3),
        round(mark["va"], 2),
        flush=True,
    )
    return mark


def sweep(folder, index):
    q = apparatus(folder, mesh=TEST, gap=8, coil=COILS[index])
    rows = []
    for f in FREQUENCIES:
        # In the broad comparison freeze only the extra resistance at 6 Hz modulation.
        table = losses(q.base, Orbit(speed=6.0, current=1.0, carrier=f), 8)
        for i in range(8):
            rows.append(sample(q, f, round(5.8 + 0.1 * i, 1), "quick", table, nt=8, count=2, cycles=19))
    return rows


def check(folder, index):
    if index == 0:
        # Previously published points, unchanged current. Spot-check additional heating.
        rows = []
        for coil, liner, target in [(COIL, False, None), (COIL, True, 4.0), (LONG, True, 3.0)]:
            q = apparatus(
                folder,
                kind="muscovite" if liner else "glass",
                mesh=MID,
                gap=5,
                coil=coil,
                radius=R if liner else RADIUS,
            )
            if target is None:
                p = projection(q, Orbit())[1]
                target = p["metal"] + p["copper"]
            rows.append(
                sample(
                    q,
                    4000,
                    6.0 if liner else 6.2,
                    "base",
                    count=2 * int(liner),
                    correct=False,
                    target=target,
                )
            )
        return rows
    if index == 1:
        q = apparatus(folder, mesh=FINE, gap=8, coil=THICK)
        return [
            sample(q, 4500, 6.0, "raw", count=2, correct=False),
            sample(q, 4500, 6.0, "corrected", count=2),
            sample(q, 4500, 6.2, "newSpeed", count=2),
            sample(q, 3000, 6.1, "lower", count=2),
        ]
    if index == 2:
        q = apparatus(folder, kind="glass", mesh=FINE, gap=8, coil=MIDDLE, radius=RADIUS)
        return [sample(q, 3500, hz, "bare") for hz in (6.7, 6.8, 6.9)]
    if index == 3:
        q = apparatus(folder, mesh=MID, gap=8, coil=MIDDLE)
        rows = [sample(q, 3500, 6.1, "resolution", nt=nt, count=2) for nt in (8, 16, 32)]
        for i in range(6):
            rows.append(sample(q, 3500, round(5.9 + 0.1 * i, 1), "speed", count=2))
        return rows
    if index == 4:
        q = apparatus(folder, mesh=FINE, gap=8, coil=MIDDLE)
        table = losses(q.base, Orbit(speed=6.1, carrier=3500, current=1.0), 16)
        return [
            sample(q, 3500, 6.1, "middle", table, **option)
            for option in (
                {},
                {"count": 2},
                {"count": 2, "width": 3},
                {"count": 2, "loss": 0.02},
                {"count": 2, "window": 1.5},
                {"count": 2, "window": 2.0},
            )
        ]
    if index == 5:
        q = apparatus(folder, mesh=TOP, gap=8, coil=MIDDLE)
        table = losses(q.base, Orbit(speed=6.1, carrier=3500, current=1.0), 16)
        return [sample(q, 3500, 6.1, "refined", table, count=2, width=w) for w in (1, 4)]
    if index == 6:
        q = apparatus(folder, mesh=FINE, gap=12, coil=MIDDLE)
        return [sample(q, 3500, hz, "far", count=2) for hz in (6.2, 6.3, 6.4)]
    raise ValueError(index)


GROUPS = {
    **{f"scan{i}": (sweep, i) for i in range(len(COILS))},
    **{f"check{i}": (check, i) for i in range(7)},
}


def compute(folder, name):
    task, i = GROUPS[name]
    dest = folder / name
    dest.mkdir(exist_ok=True, parents=True)
    rows = task(dest, i)
    (dest / "output.json").write_text(json.dumps(numbers(rows), allow_nan=False))


def publish(folder):
    rows = [r for name in GROUPS for r in json.loads((folder / name / "output.json").read_text())]
    fields = FIELDS + EXTRA
    assert len(fields) == len((COLUMNS + " " + EXTRA_HEADERS).split())
    sheet("clearance", COLUMNS + " " + EXTRA_HEADERS, ([row[k] for k in fields] for row in rows))
    selected = "family windings gap speed carrier arcs wireDiameter count width loss window mean whole fraction05 fraction1 amps volts va target power total skin cross axial copper metal estimatedCurrent noCorrectionExtra wire subdivisions".split()

    def brief(row):
        return {k: row[k] for k in selected}

    choices = []
    for i in COILS:
        subset = [r for r in rows if r["family"] == "quick" and r["windings"] == i.turns]
        assert len(subset) == len(FREQUENCIES) * 8
        choices.append(brief(max(subset, key=lambda r: r["mean"])))
    save("clearance", dict(choices=choices, tests=[brief(r) for r in rows if r["family"] != "quick"]))


if __name__ == "__main__":
    folder = Path(sys.argv[1]) / "clearance"
    for name in GROUPS:
        compute(folder, name)
    publish(folder)
