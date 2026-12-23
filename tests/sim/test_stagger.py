"""Independent charge, energy, geometry and measurement checks for two taps."""

import csv
import json
from dataclasses import replace
from itertools import chain

import numpy as np
import pytest

from sim.core_amp import integral_at
from sim.stagger_files import LAB, APP
from sim.stagger_field import Pair, pair, endpoints, join
from sim.stagger_runs import STAGES
from sim.stagger_collar import FLOOR, choices
from sim.stagger_bounds import (
    blind,
    certificate,
    coefficients,
    cover,
    kernel,
    pickup,
    profile,
)


def values(name):
    return json.loads((APP / (name + ".json")).read_text())


def rows(name):
    with (LAB / f"metal-stagger-{name}.csv").open() as f:
        return list(csv.DictReader(f))


def test_interrupted_linear_ramp_integral():
    t = np.array([0, 0.003, 0.005, 0.009])
    u = np.array([0, 0.003, 0.0055, 0.009])
    np.testing.assert_allclose(integral_at(t, t, u), u**2 / 2, atol=1e-16)
    with pytest.raises(ValueError):
        integral_at(t, t, np.array([0.012]))


def test_complete_sweep_and_reversal():
    seen = set(chain.from_iterable(g() for g in STAGES.values()))
    raw = rows("audit")
    audit = values("audit")
    assert len(raw) == len(seen) == audit["summary"]["count"] == 480
    assert len(rows("movement")) == 122
    assert len(rows("kernels")) == 2 * 30 * 61
    for r in raw:
        assert float(r["max_residual"]) < 2e-9
        assert abs(float(r["max_symmetry_pF"])) < 1e-10
        assert bool(r["test_A_pC"]) == (float(r["body_mm"]) == 30)
        assert abs(float(r["vol_bore"])) < 0.035
        assert abs(float(r["vol_wall"])) < 0.0006
        assert abs(float(r["vol_gas"])) < 0.00035
    for kind in ("soda", "af"):
        assert audit[kind]["test"]["n"] == 64
        first, covered, _, reverse, _ = audit[kind]["compare"]
        assert max(covered["signal"][0]) < 0
        np.testing.assert_allclose(
            first["signal"][0], reverse["signal"][0][::-1], atol=0.04
        )
        assert all(x > 0 for x in audit[kind]["test"]["gain"])


def test_interchanged_or_unrelated_cells_are_not_joined():
    a, b = pair()
    for bad in [replace(b, kind="af"), replace(b, x=0), replace(b, sensor="split")]:
        with pytest.raises(ValueError):
            join(a, bad)


def test_asymmetric_drive_replay_with_floating_body():
    pytest.importorskip("tetgen")
    pytest.importorskip("pyamg")
    a, b = pair(x=7, h=0.30)
    cell = Pair(replace(a, core_z=0.04), replace(b, opening=11.0))
    t, u = cell.paths(pitch=0.25, n=16)
    r = 0.5 * (t.rhs(1.7) + u.rhs(-0.44))
    assert r.sum() == pytest.approx(0.5 * t.width * 37 * (1.7 - 0.44))
    phi, reaction, energy = cell.replay(r, 87.0)
    assert reaction["drop"] == pytest.approx(87.0, abs=1e-7)
    assert r.sum() + sum(reaction.values()) == pytest.approx(0, abs=1e-7)
    d = cell.unit("drop")
    cap = d @ (cell.k @ d)
    v = (87 + d @ r) / cap
    assert v == pytest.approx(phi[cell.nodes["drop"][0]])
    phi0 = phi - v * d
    assert energy == pytest.approx(
        0.5 * (phi0 @ (cell.k @ phi0) + cap * v * v), rel=1e-8
    )
    for k in ("a", "b"):
        w = cell.unit(k)
        m = -(w @ (cell.k @ d))
        assert 0 < m < cap
        assert w @ r + m * v == pytest.approx(-reaction[k], abs=1e-7)
    marks = endpoints(cell)["marks"]
    assert all(i[1] >= j[1] - 1e-14 for i, j in zip(marks, marks[1:]))
    assert max(cell.errors) < 2e-9


@pytest.mark.parametrize("kind", ["soda", "af"])
def test_counterexample_survives_a_new_mesh(kind):
    t = values("traces")[kind]
    r = {**t, **t["end"]}
    h, p = blind(r)
    np.testing.assert_allclose(h, t["blind"][0]["levels"], atol=1e-10)
    assert abs(h.sum()) < 1e-12
    assert sum(h > 0) and sum(h < 0)
    y, q, _ = pickup(r, p)
    assert np.max(abs(y)) < 1e-10
    assert abs(q) < 1e-10
    assert np.max(abs(np.array(t["signals"]["miss"]))) > 0.45
    assert np.max(abs(pickup(r, p, life=30)[0])) > 0.01
    assert abs(pickup(r, p, life=30)[1]) < 1e-10
    assert max(abs(np.array(t["blind"][1]["signal"]))) < 0.012
    assert 27 < 0.5 * t["width"] * abs(p).sum() < 31
    assert t["blind"][1]["energy"] > 100
    assert len(t["stencil"]) == 65
    a, b = kernel(r) @ profile()[0]
    s = coefficients(t["begin"]) + coefficients(t["end"])
    np.testing.assert_allclose(s, t["gain"])
    out = certificate([a, b], s, floor=cover(r))
    assert out["pos"] > 4 and out["neg"] > 4 and out["upper"] is None
    assert out["minimum"] == pytest.approx(t["example"]["minimum"])


def test_known_physical_inputs_do_not_violate_the_single_sign_guarantee():
    rng = np.random.default_rng(2230)
    for sign in (-1, 1):
        for _ in range(400):
            cap = rng.uniform(0.1, 2, size=2)
            coupling = rng.uniform(0.0, 0.0001, (2, 2)) * cap
            h = rng.uniform(0, 250)
            volts = rng.uniform(-1, 1, 2) * np.sqrt(2e6 * h / cap)
            signals = rng.dirichlet([0.6, 0.7, 1], size=17)[:, :2]
            floor = signals[:8].sum(1).min()
            dose = sign * rng.uniform(0, 1, size=17)
            errors = rng.uniform(-0.06, 0.06, 2) + rng.uniform(-0.1, 0.1, 2)
            y = dose @ signals + coupling @ (volts * [-1, 1]) + errors
            gain = coupling @ np.sqrt(2e6 / cap)
            z = certificate(y, gain, h, 0.1, 0.06, floor=floor)
            assert z["neg" if sign == 1 else "pos"] == 0
            assert z["upper"] >= abs(dose[:8]).sum()
            assert z["minimum"] <= h + 1e-10


def test_limits_are_strict_and_units_retain_a_factor_of_a_million():
    assert certificate([1, -2], [1, 0], 1, 0)["pos"] == 0
    assert certificate([1, -2], [1, 0], 1, 0)["neg"] == 2
    assert certificate([1, -2], [1, 0], 1, 0)["minimum"] == 1
    assert certificate([0, 0], [0, 0], 0, 0, floor=1)["upper"] == 0
    assert np.isinf(certificate([1, -1], [0, 0])["minimum"])
    with pytest.raises(ValueError):
        certificate([np.nan, 1], [1, 0])
    for kw in [dict(floor=0), dict(maximum=1.2), dict(energy=-1), dict(noise=-0.01)]:
        with pytest.raises(ValueError):
            certificate([0, 0], [1, 1], **kw)
    with pytest.raises(ValueError):
        profile(12, 19)
    assert FLOOR == pytest.approx(0.0778855039)
    assert 0.05 * np.sqrt(2 * 130 / FLOOR) + 0.1 == pytest.approx(2.9889, abs=0.0001)


def test_tap_ranking_recomputed_from_separate_end_electrostatics():
    choices = rows("selection")
    assert len(choices) == 117
    for r in choices:
        costs = []
        for ch in "AB":
            g = sum(
                float(r[f"body_{ch}_{side}"]) * np.sqrt(2e6 * float(r[f"C{i}_pF"]))
                for i, side in enumerate(("left", "right"))
            )
            assert g == pytest.approx(float(r[ch + "_pC_per_root_uJ"]))
            costs.append(0.1 + g * np.sqrt(130))
        assert sum(costs) / float(r["min10"]) == pytest.approx(
            float(r["max_pC_if_zero"])
        )
        assert min(float(r[f"cut{x}_mm"]) for x in range(-1, 4)) == float(r["worst_pC"])
        assert float(r["long_mm"]) + float(r["short_mm"]) + float(r["open_mm"]) == 110
    a = max(choices, key=lambda r: float(r["worst_pC"]))
    b = min(choices, key=lambda r: float(r["max_pC_if_zero"]))
    assert (float(a["centre_mm"]), float(a["open_mm"])) == (6, 12)
    assert (float(b["centre_mm"]), float(b["open_mm"])) == (0, 14)


def test_comparison_solid_flux_balance_and_shape():
    collar = values("collar")
    assert len(collar["rows"]) == len(list(choices())) == 28
    for e in collar["rows"]:
        assert e["Cdd_pF"] > FLOOR
        assert e["A_fF"] > 0 and e["B_fF"] > 0
        assert e["Cdd_pF"] + e["guard_pF"] + e["cage_pF"] == pytest.approx(
            0.001 * (e["A_fF"] + e["B_fF"]), abs=1e-7
        )
    for x in (-30, 30):
        subset = [e for e in collar["rows"] if e["x"] == x and e["width"] == 6]
        t = values("traces")["soda"]["begin" if x < 0 else "end"]
        for i, ch in enumerate("AB"):
            assert max(e[ch + "_fF"] for e in subset) > 1e3 * t["body"][i] * t["cap"]


def test_direct_energy_and_independent_circuit_data():
    d = rows("direct")
    assert len(d) == 18
    for r in d:
        assert float(r["U_pJ"]) + 1e-8 >= float(r["U0_pJ"]) >= 0
        assert float(r["balance_pC"]) < 5e-8
        assert float(r["delta_pJ"]) < 1e-6
    phases = rows("phases")
    assert len(phases) == 40
    assert max(float(r["peak_V"]) for r in phases) < 1.25
    spice = rows("spice")
    assert len(spice) == 2
    assert max(float(r["volts"]) for r in spice) < 1e-6
    assert max(float(r["pC"]) for r in spice) < 3e-5
