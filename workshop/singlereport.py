"""Pack the four connected-surface experiments for the browser and Cycles.

Each film contains 96 frames from the last two cycles of a 24-cycle run.
The binary shape is (case,frame,cosine order,radial node), little-endian
float32 millimetres above the liquid floor, including static curvature.
"""

from pathlib import Path
import json
from math import pi
import sys
import numpy as np

from . import save, PLANS
from .rockstudy import numbers
from .swirlcheck import sheet
from .singleruns import FREQUENCIES
from .single import Winding
from .swirl import RHO

FIELDS = """
material group shift gap mu arcs levels radial cells per cut postPanels samples residual
speed carrier order power amps volts va peakA boundV face0 faceBound metal copper skin cross axial L
cycles loss window seam width patch pinned circumference rest
peak mean whole area center surface lowest edgeMin stationary above01 above05 above1 drift
work heat friction energy err dual
"""
HEADER = """
material family offset_mm gap_mm relative_mu arcs radial_modes radial_elements em_cells steps_per_cycle cut post_panels wire_samples field_residual
speed_Hz carrier_Hz order target_W rms_A rms_V VA peak_A peak_bound_V tip_t0_mT tip_bound_mT alloy_W winding_W extra_skin_W transverse_W longitudinal_W self_uH
cycles damping adhesion seam sectors_per_seam seam_each_mm pinned_Hz perimeter_mm rest_edge_mm
peak_mm mean_mm all_min_cycle_mm swept_mm2 center_mm any_surface_mm min_depth_mm min_edge_mm pinned_motion_mm fraction_above_0p1 fraction_above_0p5 fraction_above_1 five_cycle_range_mm
work_uJ viscous_uJ wall_uJ stored_uJ energy_error slip_error
"""
SHOW = "group speed arcs per peak mean whole above01 above05 above1 center surface seam patch stationary drift loss window order shift mu gap volts amps peakA boundV faceBound"


def pack(path):
    rows = []
    films = []
    traces = []
    for wall in FREQUENCIES:
        folder = path / wall
        items = json.loads((folder / (wall + ".json")).read_text())
        rows.extend(items)
        for trial in (x for x in items if x["group"] == "film"):
            w = trial["power"]
            src = folder / (wall + "-" + str(w).replace(".", "_") + ".npz")
            with np.load(src) as data:
                t = data["t"]
                r = data["r"]
                h = data["weights"].transpose(0, 2, 1)
                a = data["wall"]
            assert h.shape == (96, 24, 97)
            # Exact integral of the sampled linear segments over radius.
            dr = np.diff(r)
            v = 2 * pi * dr**2
            volume = (
                v
                @ (
                    (1.0 / 6 + 0.5 * np.arange(96)) * h[:, 0, :-1]
                    + (1.0 / 3 + 0.5 * np.arange(96)) * h[:, 0, 1:]
                ).T
            )
            np.testing.assert_allclose(volume, 16 * 1.0e6 / RHO, rtol=2.0e-11)
            theta = pi * (np.arange(24) + 0.5) / 24.0
            np.testing.assert_allclose(
                h[:, :, -1] @ np.cos(np.outer(np.arange(24), theta)), a, atol=1.0e-10
            )
            np.testing.assert_allclose(t, np.arange(96) / 48.0, atol=1.0e-10)
            films.append(h)
            same = [r for r in items if r["power"] == w and r["group"] != "film"]
            field = trial.pop("film")
            field.pop("wall")
            field.pop("theta")
            field.pop("centre")
            trace = dict(
                angles=len(theta),
                frames=len(t),
                start=22.0 / trial["speed"],
                top=[trial["rest"]],
                width=field["widths"],
                exposed=numbers(a),
            )
            view = dict(
                radius=r[-1],
                main=trial,
                data=trace,
                variants=[{k: r[k] for k in SHOW.split()} for r in same],
            )
            traces.append(view)
    assert len(traces) == 4 and len(FIELDS.split()) == len(HEADER.split())
    sheet("single", HEADER, ([r[k] for k in FIELDS.split()] for r in rows))
    np.array(films, dtype="<f4").tofile(PLANS / "single-surface.f32")
    c = Winding()
    result = dict(
        count=len(rows),
        cases=traces,
        wire=c.wire,
        pitch=c.pitch,
        rows=c.rows,
        layers=c.layers,
        inner=c.bore,
        setback=c.setback,
        turns=c.turns,
        outer=c.bore + c.pitch * c.rows,
        copper=c.copper,
    )
    save("single", numbers(result))
    print(len(rows), "trials", [(x["main"]["material"], x["main"]["mean"]) for x in traces])


if __name__ == "__main__":
    pack(Path(sys.argv[1]))
