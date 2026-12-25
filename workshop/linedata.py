"""Comparison at matched dissipation, sensitivity to seams and placement."""

import json
from pathlib import Path
import sys
from . import save
from .rockstudy import numbers
from .liner import apparatus, observe, profiles, LOW, MID, FINE, TOP, PAIRS, RADIUS, FREQ, COIL, LONG
from .swirlcheck import sheet


def trial(q, family, options, keep=False):
    a, out, widths = observe(q, **options)
    print(
        family,
        a["material"],
        a["arcs"],
        a["gap"],
        a["windings"],
        a["power"],
        a["speed"],
        a["count"],
        round(a["mean"], 4),
        round(a["fraction05"], 3),
        round(a["peak"], 4),
        round(a["repeat"], 4),
        flush=True,
    )
    a["family"] = family
    if keep:
        a["sample"] = profiles(q, out, widths)
    return a


def materials(folder):
    rows = []
    for name in PAIRS:
        q = apparatus(folder, name, LOW, radius=RADIUS)
        for f in FREQ:
            rows.append(trial(q, "surface", dict(speed=f, cycles=19)))
    return rows


def anchors(folder):
    rows = []
    for mesh in (MID, FINE, TOP):
        q = apparatus(folder, mesh=mesh)
        for n in (0, 2):
            rows.append(trial(q, "grid", dict(count=n), mesh == TOP))
    return rows


def reference(folder):
    rows = []
    for kind, hz in [("glass", 6.9), ("af", 6.1), ("muscovite", 5.9)]:
        q = apparatus(folder, kind, FINE, radius=RADIUS)
        rows.append(trial(q, "check", dict(speed=hz, cycles=19)))
    return rows


def extended(folder):
    rows = []
    for turns, power in [(COIL, 4.0), (LONG, 3.0)]:
        for gap, speed in [(5, 6.0), (8, 6.2), (12, 6.4)]:
            q = apparatus(folder, mesh=FINE, gap=gap, coil=turns)
            rows.append(trial(q, "heat", dict(count=2, watts=power, speed=speed)))
    return rows


def seam(folder):
    q = apparatus(folder, mesh=MID)
    rows = []
    for n, w, rot, k in [
        (1, 1, 0, 20.0),
        (2, 1, 0, 1.0),
        (2, 1, 0, 2.0),
        (2, 1, 0, 4.0),
        (2, 1, 0, 10.0),
        (2, 1, 0, 20.0),
        (2, 1, 4, 20.0),
        (2, 1, 8, 20.0),
        (2, 2, 0, 20.0),
        (2, 3, 0, 20.0),
        (3, 1, 0, 20.0),
        (4, 1, 0, 20.0),
    ]:
        rows.append(trial(q, "joint", dict(count=n, width=w, phase=rot, multiplier=k), True))
    for change in [
        dict(loss=0.02),
        dict(loss=0.05),
        dict(window=1.5),
        dict(window=2.0),
        dict(window=3.0),
        dict(reverse=-1),
        dict(cycles=72),
    ]:
        rows.append(trial(q, "sensitivity", dict(count=2, **change)))
    return rows


def bands(folder):
    # Hold the width at ~5.2 mm per defect instead of shrinking
    # each patch to one angular sample during refinement.
    rows = []
    for mesh, w in [(MID, 2), (FINE, 3), (TOP, 4)]:
        q = apparatus(folder, mesh=mesh)
        rows.append(trial(q, "band", dict(count=2, width=w), mesh == TOP))
    return rows


def voltage(folder):
    rows = []
    for coil, ws in [(COIL, 4.0), (LONG, 3.0)]:
        for gap in (5, 8, 12):
            q = apparatus(folder, mesh=LOW, gap=gap, coil=coil)
            for f in [round(5.7 + k / 10, 1) for k in range(10)]:
                rows.append(trial(q, "speed", dict(count=2, watts=ws, speed=f)))
            if gap == 5:
                for f in (1900.0, 2400.0, 3000.0, 3500.0, 4500.0, 5000.0):
                    rows.append(trial(q, "carrier", dict(count=2, watts=ws, carrier=f)))
                for watts in (1.0, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5):
                    rows.append(trial(q, "power", dict(count=2, watts=watts)))
    return rows


def collect(name, folder):
    folder.mkdir(parents=True, exist_ok=True)
    rows = JOBS[name](folder)
    (folder / (name + ".json")).write_text(json.dumps(numbers(rows), allow_nan=False))
    return rows


JOBS = {fn.__name__: fn for fn in (materials, anchors, reference, extended, seam, voltage, bands)}

FIELDS = """family material radius advance recede arcs rate cycles power gap windings speed carrier reverse count width arcLength phase multiple loss window free pinned edge limit mean whole peak fraction05 fraction1 repeat rotations area minimumHeight maximumHeight lowest pinnedPeak pinMotion wire ohm amps volts peakA peakV va copper metal work heat friction energy err dual""".split()
COLUMNS = """family material radius_mm advance_deg recede_deg sectors steps_per_cycle cycles power_W gap_mm turns speed_Hz carrier_Hz direction seams sectors_per_seam sector_mm offset_sectors threshold_multiplier damping wall_multiplier free_Hz pinned_Hz rest_edge_mm line_limit_mN_per_m mean_mm all_min_cycle_mm peak_mm share_ge_0.5mm_both share_ge_1mm_both drift_5cycles_mm rotations_last2 swept_mm2 min_edge_mm max_edge_mm min_depth_mm max_seam_force_ratio seam_motion_mm total_wire_m coil_ohm coil_rms_A coil_rms_V max_rms_envelope_A max_rms_envelope_V total_VA all_copper_W alloy_W input_uJ viscous_uJ line_uJ stored_uJ relative_energy_error relative_slip_error"""


def publish(folder):
    assert len(FIELDS) == len(COLUMNS.split())
    rows = [case for name in JOBS for case in json.loads((folder / (name + ".json")).read_text())]
    sheet(
        "liner-study",
        "run " + COLUMNS,
        ([i, *[case[k] for k in FIELDS]] for i, case in enumerate(rows, 1)),
    )
    frames = []
    data = {
        "surfaces": [],
        "checks": [],
        "grids": [],
        "sensitivity": [],
        "joints": [],
        "heat": [],
        "movies": [],
    }
    for i, row in enumerate(rows, 1):
        part = row["family"]
        wanted = {
            "surface": "surfaces",
            "check": "checks",
            "grid": "grids",
            "joint": "joints",
            "heat": "heat",
            "sensitivity": "sensitivity",
            "band": "grids",
        }.get(part)
        if wanted:
            record = dict(run=i)
            for (
                k
            ) in "material speed mean whole peak fraction05 fraction1 area limit advance recede".split():
                record[k] = row[k]
            if part in ("grid", "joint", "sensitivity", "band"):
                for k in "family arcs count width arcLength multiple phase reverse window loss cycles repeat rotations pinMotion".split():
                    record[k] = row[k]
            if part == "heat":
                for k in "power gap windings wire ohm amps volts va copper metal".split():
                    record[k] = row[k]
            data[wanted].append(record)
        if "sample" not in row:
            continue
        s = row["sample"]
        for frame, (z, load) in enumerate(zip(s["wall"], s["pressure"])):
            for j, (height, f) in enumerate(zip(z, load)):
                frames.append(
                    [
                        i,
                        frame,
                        round(frame * 1000 / (48 * row["speed"]), 7),
                        j,
                        s["centres"][j],
                        height,
                        s["widths"][j],
                        f,
                        s["headings"][frame],
                    ]
                )
        if row["arcs"] == 63 or (row["count"] in (1, 4) and row["arcs"] == 31):
            data["movies"].append(
                dict(
                    run=i,
                    arcs=row["arcs"],
                    count=row["count"],
                    width=row["width"],
                    arc=row["arcLength"],
                    fraction=row["fraction05"],
                    one=row["fraction1"],
                    edge=row["edge"],
                    excursion=s["widths"],
                    heading=s["headings"],
                    angles=s["centres"],
                    wall=[[round((z - row["edge"]) * 1000) for z in line] for line in s["wall"]],
                )
            )
    sheet(
        "liner-profile",
        "run frame ms sector angle_deg height_mm smaller_span_mm reaction_over_clean_limit heading_deg",
        frames,
    )
    save("liner", data)


if __name__ == "__main__":
    folder = Path(sys.argv[1]) / "liner"
    for name in JOBS:
        collect(name, folder)
    publish(folder)
