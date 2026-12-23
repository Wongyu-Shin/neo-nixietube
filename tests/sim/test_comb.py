"""Checks independent of the large neon run folders."""

from pathlib import Path
import os
import shutil
import subprocess

import numpy as np
import pytest
from scipy.integrate import dblquad

from sim.filament import REF, Wire, emission, int_k, kappa, rho
from sim.filament_time import enthalpy, advance, stable
from sim.wire_drive import tension
from sim.wire_clock import width, PERIOD, LIMIT, READ, STEP
from sim.wire_heat import pair, summary
from sim.wire_grid import Solver
from sim.wire_runs import instrument, source, temperature_split
from sim.wire_hood import aperture, acceptance
from sim.wire_circuit import Driver, network, capacitance
from sim.wire_report import SCREEN, STUDIES, runs, trials
from sim.wire_light import rgb, Y


def test_frozen_tungsten_and_hot_wire_balance():
    w = source(instrument()).wire
    assert w.length_mm == 44 and w.diameter == pytest.approx(12e-6)
    assert 5.2e-8 < rho(300.0) < 5.9e-8
    assert emission(REF) == 1.0
    grid = np.linspace(310.0, 950.0, 80)
    for fn, df in [(int_k, kappa), (lambda a: enthalpy(w, a), w.capacity)]:
        np.testing.assert_allclose(
            (fn(grid + 0.01) - fn(grid - 0.01)) / 0.02, df(grid), rtol=2e-8
        )
    T, A = w.steady()
    np.testing.assert_allclose(T, T[::-1], atol=1.0e-8)
    assert T.max() == pytest.approx(REF)
    heat = w.power(T, A)
    assert heat["gas"] > heat["radiation"] > 0
    assert sum(heat[k] for k in ("gas", "radiation", "ends")) == pytest.approx(
        heat["input"], rel=2.0e-10
    )
    assert 0.06 < A < 0.07
    np.testing.assert_allclose(
        advance(w, T, A * w.resistance(T), 0.0001), T, atol=2.0e-6
    )
    off = advance(w, T, 0.0, 0.001)
    assert np.all(off[1:-1] < T[1:-1]) and np.min(off) >= w.cold


def test_emitted_area_sag_and_series_resistance():
    w = source(instrument()).wire
    g = pair(nominal=w)
    f = summary(g)
    assert f["pairR"] == pytest.approx((f["coreR"] + 0.4) / 2 + 0.16)
    assert f["peak"] / np.sqrt(2) == pytest.approx(f["vrms"])
    assert f["area"] < np.pi * 2 * w.length_mm * w.diameter * 1e3
    assert f["needed"] * f["area"] == pytest.approx(1000.0)
    assert 0.1 < tension(w)["extra"] < 0.13
    assert 0.004 < tension(w)["sag"] < 0.006
    assert tension(w, pre=0.10)["sag"] is None
    with pytest.raises(ValueError):
        Wire(cells=77)


def test_eventual_stability_excludes_brief_crossings():
    r = [dict(on=1.0, off=0.005), dict(on=0.89, off=0.0), dict(on=1.01, off=0.01)]
    assert stable(r) is r[2]
    assert stable(r[:2]) is None
    assert stable([dict(on=1.0, off=0.011)]) is None


def test_current_sharing_swaps_left_and_right():
    b = source(instrument())
    (t, p, frac), cp = temperature_split(b, 10.0)
    (s, q, other), cp2 = temperature_split(b, -10.0)
    np.testing.assert_allclose(t, s[::-1], rtol=1e-8)
    np.testing.assert_allclose(p, q[::-1], rtol=1e-8)
    assert np.all(p[:, 0] == 0) and np.all(p[:, -1] == 1) and np.all(np.diff(p) >= 0)
    np.testing.assert_array_equal(cp, -cp2)
    assert 0.56 < frac < 0.57
    assert frac + other == pytest.approx(1.0)


def test_timing_budget_and_compensation():
    for rail in (10.8, 11.0, 11.1, 11.2):
        for target in np.linspace(7.0, 8.5, 20):
            ns, clipped = width(target, rail)
            assert ns % STEP == 0 and ns <= LIMIT
            assert PERIOD - READ - ns >= 512
            integrated = rail**2 * (ns - 50.0) / PERIOD
            if not clipped:
                assert (
                    abs(integrated - target**2)
                    <= rail**2 * STEP * 0.5 / PERIOD + 1.0e-9
                )
            else:
                assert ns == LIMIT and integrated < target**2


def test_shade_factor_by_independent_quadrature():
    for x, y in [(0.0, 0.0), (19.0, -15.0), (-23.0, 10.0)]:
        z = 24.0
        exact = dblquad(
            lambda v, u: z**2 / (np.pi * (z * z + (x - u) ** 2 + (y - v) ** 2) ** 2),
            -30.0,
            30.0,
            lambda _: -22.0,
            lambda _: 22.0,
        )[0]
        assert aperture(x, y, z) == pytest.approx(exact, abs=1e-9)
        assert aperture(x, y, 0.0) == 1.0
    assert 25.0 < acceptance(14.0) < 27.0
    assert acceptance(36.0) < acceptance(24.0) < acceptance(14.0)


def test_masks_and_contacts():
    from cad.comb_card import geometry
    from cad.hot_panel import profiles, guard, parts, inspect

    a = instrument()
    assert len(geometry()) == 10
    assert len(guard(a).interiors) == 5
    assert len(list(profiles(a))) == 11
    check = inspect(list(parts(a)))
    assert check["parts"] == 45 and check["nets"] == {"K": 12, "G": 11}
    assert check["closest"][0][0] == pytest.approx(0.30)
    assert (
        len([p for p in check["contacts"] if any(x.startswith("wire") for x in p)])
        == 20
    )


@pytest.fixture(scope="module")
def solver():
    return Solver(instrument(h=0.4))


def test_physical_boundaries_and_charge_response(solver):
    s = solver
    p, check = s.field(0, full=True)
    assert check["residual"] < 1.0e-6
    np.testing.assert_allclose(p[-1], 0.3, atol=2e-8)
    np.testing.assert_allclose(p[0], 0.6, atol=2e-8)
    levels = p[s.planes][s.ix]
    for tags, expected in [
        (s.tag == 0, 20.72),
        (s.tag == 1, 0.60),
        (s.tag == 20, 0.6),
        ((s.tag >= 10) & (s.tag < 20), 0),
    ]:
        assert np.any(tags)
        np.testing.assert_allclose(levels[tags], expected, atol=2.0e-6)
    q = np.zeros_like(p)
    q[s.planes[1] + 1, s.ny // 2, s.nx // 2] = -0.012
    first, r = s.response(q)
    second, _ = s.response(-q * 2.0)
    assert abs(r["charge"]) < 1.0e-5 and first.min() < -0.001
    np.testing.assert_allclose(first * 2, -second, atol=1.0e-8)
    assert np.max(np.abs(first[s.planes][s.ix])) < 1.0e-6


def test_passive_maxwell_matrix_and_spice_timing(solver):
    c = capacitance(solver.a)
    x = np.array(c["pF"])
    assert x.shape == (13, 13)
    assert np.min(x.sum(axis=1)) > 0 and np.min(c["eigen"]) > 0
    np.testing.assert_allclose(x, x.T)
    assert np.max(x - np.diag(x.diagonal())) <= 1e-7
    a = network(c, Driver(dead=256), width=21488, bus=11.0)
    assert "21913n 11" in a and "22169n 3.8" in a
    with pytest.raises(ValueError):
        network(c, width=40000.0)


def test_rebuild_set_names_and_primary_totals():
    raw = [
        (n, len(digits) * len(ps))
        for s in SCREEN
        for _, digits, ps, n in getattr(trials, s)()
    ]
    assert sum(j for _, j in raw) == 137
    assert sum(n * j for n, j in raw) == 50400000
    for groups, exp in [
        (STUDIES, (276, 82088000)),
        (["stress"], (99, 35541000)),
        (["balance"], (45, 27630000)),
        (["verify"], (40, 28600000)),
    ]:
        items = {
            group + "-" + key: sum(sizes)
            for group in groups
            for key, _, sizes in getattr(runs, group)()
        }
        assert (len(items), sum(items.values())) == exp


def test_optical_rgb_gamut_preserves_luminance():
    xyz = np.array([[0.8, 0.11, 0.001], [0.04, 0.7, 1.6], [0.0, 0.0, 0.0]])
    out = rgb(xyz)
    assert np.all(out >= 0)
    np.testing.assert_allclose(out @ Y, xyz[:, 1])


def test_native_hot_paths_in_zero_excitation_mock(tmp_path, solver):
    compiler = shutil.which(os.getenv("CXX", "c++"))
    if not compiler:
        pytest.skip("C++ compiler required")
    root = Path(__file__).resolve().parents[2]
    subprocess.run(
        [
            compiler,
            "-std=c++17",
            "-O2",
            "-fPIC",
            "-shared",
            str(root / "sim/hot.cpp"),
            "-o",
            str(tmp_path / "steady.so"),
        ],
        check=True,
    )
    # Only elastic scattering, so there is no possible visible event.
    xs = np.zeros((70001, 50))
    xs[:, :2] = 0.1
    xs.tofile(tmp_path / "wide.bin")
    np.full(48, 100.0).tofile(tmp_path / "loss.bin")
    np.zeros((32001, 15)).tofile(tmp_path / "neon.bin")
    s = solver
    p, _ = s.field(1, full=True)
    b = source(s.a, digit=6, current=1000.0)
    for cfg in [None, temperature_split(b, 10.0)[0]]:
        q, r, view, front, _ = b.paths(tmp_path, s, p, 1000, 499197, launch=cfg)
        assert r["birth"] == r["trials"] == 0 and np.all(front == 0.0)
        assert view.weight.size == 0 and r["covered"] == 0.0
        assert r["hits"].sum() == pytest.approx(1.0)
        assert r["energy"] < 1e-8 and r["residual"] < 1e-9
        assert q.sum() < 0 and r["ns"] > 0


def test_no_gas_or_radiation_leaves_two_thermal_sinks():
    w = Wire(torr=0, epsilon=0)
    T, I = w.steady()
    loss = w.power(T, I)
    assert T.max() == pytest.approx(REF)
    assert loss["gas"] == loss["radiation"] == 0
    assert loss["ends"] == pytest.approx(loss["input"], rel=3e-8)
    for h in (-0.1, 0, np.nan):
        with pytest.raises(ValueError):
            instrument(h=h).domain()
