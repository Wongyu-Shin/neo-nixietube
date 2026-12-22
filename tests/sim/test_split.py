"""Metals split in an external field. Exercise real solvers without network or an installed SPICE binary."""

from dataclasses import replace
import numpy as np
import pytest
from sim.split import Cell, Grid, Modes, Twins, stack
from sim.split_path import LARGE, energy_check
from sim.split_report import flight
from sim.split_bend import plate
from sim.split_meter import Probe, stimulus, readings, sample
from sim.split_cycle import CASES, cycle, transient, integrate, closed, deck
from sim.split_null import standards, fast, assess


def test_identical_layer_split_and_long_wavelength_limit():
    k = np.array([1e-6, 0.2, 2.0, 100.0, 1000.0])
    direct = stack(k, [(1.0, 4.0)])
    both = stack(k, [(0.37, 4.0), (0.0, 3.0), (0.63, 4.0)])
    np.testing.assert_allclose(both, direct, rtol=1e-12, atol=1.0e-13)
    # At very large wavelength the field approaches the series-capacitor result.
    for v in stack(k, [(0.1, 4.0), (0.04, 2.0), (0.02, 1.0)]):
        assert v[0] == pytest.approx(1 / (0.025 + 0.02 + 0.02), rel=1e-10)
    with pytest.raises(ValueError):
        stack(np.array([0]), [(1.0, 4.0)])
    with pytest.raises(ValueError):
        Cell(mass=0)


def test_energy_matches_conductor_work_with_two_test_voltages():
    d = Twins(Modes(Cell(), Grid()), 6.0, 1.2)
    C, a, b, info = d.matrix()
    assert C[0, 1] < 0 and info["residual"] < 1e-5 and info["cross"] < 1e-5
    # Cross term independent check. The default energy_check only uses Vp=0.
    u = np.array([0.7, -0.3])
    q, v, _, _ = d.solve(*u)
    np.testing.assert_allclose(q, C @ u, atol=1.0e-6)
    np.testing.assert_allclose(v, a * u[0] + b * u[1], atol=2.0e-6)
    total, gas = energy_check(d, v)
    assert total == pytest.approx(u @ q, rel=2.0e-6)
    assert 0 < gas < total


def test_const_geometry_rc_and_odd_charge_conservation():
    path = [
        dict(y=y, cm=8.0, cp=13.0, tm=4.0, gas=0.4) for y in (0.0, 0.2, 1.1, 3.0, 5.0)
    ]
    r = flight(path, drive=4.0, resistance=10.0, life=100.0)
    np.testing.assert_allclose(r["charge"], 8 * np.exp(-r["time"] * (2 / 80 + 1 / 100)))
    np.testing.assert_allclose(r["work"], 0.0)
    np.testing.assert_allclose(r["heat"] + r["energy"], 8.0)
    np.testing.assert_allclose(r["voltage"], r["charge"] / 4)
    np.testing.assert_allclose(r["induced"], r["charge"] / 2)
    for k in [dict(life=0.0), dict(drive=6.0), dict(resistance=-1.0)]:
        with pytest.raises(ValueError):
            flight(path, **k)
    with pytest.raises(ValueError):
        flight([*path, path[-1]])


def test_plate_reactions_are_unilateral_and_symmetric():
    edge = plate(0.1, "edge", 36)
    holder = plate(0.1, "aligned", 36)
    edge_report, _, _ = edge.state(LARGE, 7.0)
    tight, z, _ = holder.state(LARGE, 7.0)
    free, _, _ = holder.state(LARGE, 7.0, 0.5)
    assert tight["high"] < edge_report["high"] and tight["contact"] > 0
    assert free["high"] == pytest.approx(edge_report["high"]) and free["sum"] == 0
    np.testing.assert_allclose(z, z[::-1, :], atol=1.0e-10)
    defl, f = holder.solve(holder.load(LARGE, 7.0), 0.002)
    gap = 0.002 - holder.modes @ defl.ravel()
    assert f.min() >= 0 and gap.min() > -1e-8
    assert np.max(abs(gap * f)) < 1e-7


def test_bias_reversal_every_channel_and_hand_limits():
    p = Probe()
    _, cm, tm, cp = sample("large", 32)
    through = stimulus(p, "through")
    np.testing.assert_allclose(through["u"], 0.0)
    np.testing.assert_allclose(through["pad"], 0.025 * cp)
    isolated = stimulus(p, "open")
    np.testing.assert_allclose(isolated["q"], 0.0)
    np.testing.assert_allclose(isolated["pad"], 0.025 * (cp - tm**2 / cm))
    q = readings(p, "carry")
    np.testing.assert_allclose(q["q"], 0.025 * tm[0])
    assert min(q["mv"]) == pytest.approx(-22.7, abs=0.02)
    alt = readings(replace(p, drive=-p.drive), "carry")
    for name in ["pad", "pa", "q", "u", "mv", "plus"]:
        np.testing.assert_allclose(q[name], -alt[name], atol=1e-10)
    with pytest.raises(ValueError):
        stimulus(p, "carry", disconnect=1.0, fill=0.5)


def test_same_early_response_class_does_not_imply_final_charge():
    model = Probe()
    active = stimulus(model, "carry", fill=0.5, resistance=10.0)
    end = active["q"][-1] / (0.025 * sample("large", 32)[2][0])
    assert end == pytest.approx(0.00122734, abs=1.0e-7)
    row, s = closed(replace(model, rf=1.0), CASES[3])
    assert row["ratio"] == pytest.approx(0.00083954, abs=1e-7)
    assert row["ratio"] < end
    assert s["ref"][-1] == 0 and s["t"][-1] == 153
    assert "Vbias pos 0 PWL" in deck(replace(model, rf=1.0), s)


@pytest.mark.parametrize("case", CASES, ids=lambda v: v[0])
def test_closed_cycle_kcl_and_independent_calibration(case):
    p = Probe(rf=1.0)
    run = cycle(p, case)
    trace = transient(p, run)
    np.testing.assert_allclose(trace["pad"], trace["kcl"], atol=1e-8)
    for signal in (run, *standards(run)):
        np.testing.assert_allclose(
            fast(p, signal), transient(p, signal)["diff"], atol=1e-9
        )
    if case[0] in ["through", "open"]:
        assert trace["pad"][-1] == 0.0
    elif case[0] == "carry":
        assert trace["pad"][-1] == pytest.approx(0.22389868, abs=1e-7)
    for rf, cf in [(0.7, 10.5), (1.3, 9.5)]:
        result = assess(replace(p, rf=rf, cf=cf), run)
        assert abs(result["read"] - trace["pad"][-1]) < 0.0002
        assert abs(result["naive"] - trace["pad"][-1]) > 0.1


def test_sampled_integral_exact_linear_even_on_nonuniform_grid():
    t = np.array([0, 0.004, 0.008, 0.02])
    y = 0.3 * t
    np.testing.assert_allclose(integrate(y, t, 2, 3), 0.9 * t + 0.075 * t**2)
    with pytest.raises(ValueError):
        integrate(y, t[::-1], 2, 3)
