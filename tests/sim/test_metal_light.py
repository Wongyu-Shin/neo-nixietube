"""Dimensional, conservation and numerical tests for the transient studies."""

import math
from pathlib import Path
import os
import shutil
import subprocess

import numpy as np
import pytest
from scipy import constants

from sim.bridge import bridge, rate
from sim.facing import Pair
from sim.guide import Panel, check, propagate
from sim.induction import Observer
from sim.liner_plate import benchmark
from sim.liner_flex import slope_test
from sim.line_flight import line
from sim.pulse_field import PairBox
from sim.pulse_light import redistribution, cone_fraction, detector
from sim.flash_report import offsets
from sim.uv_report import survival, study


def test_gravity_free_bridge_is_symmetric_and_has_the_right_load():
    for gap in (2.5, 3.0):
        opt = dict(gap=gap, gravity=0)
        a = bridge(**opt)
        assert abs(a["low_mN"] - a["high_mN"]) < 1e-6
        assert abs(a["high_mN"] - rate(**opt)) < 1.0e-5
        assert a["bottom"] == pytest.approx(a["upper"], abs=1e-6)
        assert abs(a["measured"] - a["volume"]) < 1e-6
        assert abs(a["centre"] - gap / 2) < 1e-7
    with pytest.raises(ValueError):
        bridge(gap=0.0)


def test_normal_contact_angles_and_gravity():
    # At a 90 degree contact angle a weightless bridge is exactly a cylinder.
    a = bridge(theta=90, gravity=0, points=101)
    assert np.ptp(a["points"][:, 0]) < 1e-6
    assert a["bottom"] * a["gap"] == pytest.approx(a["volume"])
    b = bridge()
    assert b["bottom"] > b["upper"]
    assert (b["low_mN"] - b["high_mN"]) == pytest.approx(b["mass"] * b["g"], abs=1.0e-6)
    assert rate(gap=b["gap"]) == pytest.approx(b["high_mN"], abs=1.0e-5)


def test_square_plate_central_load_and_nonlinear_gradient():
    assert benchmark(61) == pytest.approx(0.00406235, abs=1.0e-7)
    slope_test()


def test_virtual_electrodes_match_both_independent_solutions():
    b = PairBox(Pair("base"))
    wall = b.surface(70)
    np.testing.assert_allclose(wall.sum((1, 2)), [-70.0, 70.0])
    observer = Observer()
    b.observe = observer.flux
    a = b.solve(wall, 0.0)
    assert a.energy > 0 and abs(a.metal.sum()) < 1.0e-10
    observer.start(b, wall, 0.0)
    gas = np.zeros(b.size)
    gas[2, 10, 19] = 0.02
    gas[4, 15, 23] = -0.15
    c = b.solve(wall, 0.13, gas)
    assert c.residual < 1.0e-8
    observer.tick(1000.0, wall, 0.13, gas, np.zeros(48))
    d = observer.archive()
    assert d["signal"].shape == (2, 8)
    assert d["signal"][0, 1] > 0 and d["signal"][0, 5] < 0
    assert d["error"].max() < 1.0e-11
    assert np.max(abs(d["gas"][1])) > 0.0
    np.testing.assert_allclose(
        d["signal"], d["gas"] + d["surface"] + d["liquid"], atol=1e-10
    )


def test_unmixed_rates_and_transfer_are_probabilities():
    life = np.linspace(15.0, 26.0, 10)
    for p in (0.0, 14.0, 20.0, 80.0):
        for multiplier in (0, 1):
            prob, ns = redistribution(p, life, multiplier=multiplier)
            assert prob.min() >= 0 and ns.min() >= life.min() - 1.0e-9
            assert ns.max() <= life.max() + 1.0e-9
            np.testing.assert_allclose(prob.sum(1), 1.0)
            if not multiplier or not p:
                np.testing.assert_allclose(prob, np.eye(10))
                np.testing.assert_allclose(ns, life)
    with pytest.raises(ValueError):
        redistribution(-1, life)


def test_pupil_integration_and_detector_area():
    for r in (1.0, 3.5):
        w, a = zip(*offsets(r))
        pos = np.asarray(a)
        d2 = np.sum(pos**2, axis=1)
        assert np.sum(w) == pytest.approx(1.0)
        assert w @ d2 == pytest.approx(r * r / 2)
        assert w @ (d2 * d2) == pytest.approx(r**4 / 3)
        assert cone_fraction(2 * r, 300) == pytest.approx(
            (1 - 300 / math.hypot(r, 300)) / 2, abs=1.0e-16
        )
    p = 0.02
    d = 300.0
    value, _ = detector(np.ones((120, 120)) * p * p, p, d)
    assert value == pytest.approx(
        math.pi * (d * math.tan(math.radians(10 / 120))) ** 2, rel=0.001
    )


def test_resonance_line_width_and_probability_mass():
    a, u = line(2, 20, bins=8192)
    b, v = line(4, 20, bins=8192)
    assert a["rate"] > b["rate"] and a["core_mm"] < b["core_mm"]
    assert np.all(np.diff(u) > 0.0) and np.all(np.diff(v) > 0.0)
    assert a["N"] == pytest.approx(20 * 101325 / 760 / (constants.k * 293.15))
    h = np.zeros((4, 4, 6))
    h[:, :, 2] = np.arange(4) * 10.0
    s = survival(h, (0.0, 1.8), a["N"])
    np.testing.assert_allclose(s[:2], 1.0)
    assert np.all(s[2:, -1] < s[2:, 0])
    z, err, span = study(np.ones_like(s), np.ones_like(s))
    assert z == 16 and err == 0 and span > 0


def test_waveguide_stem_cannot_increase_transmission(tmp_path):
    if not shutil.which(os.getenv("CXX", "c++")):
        pytest.skip("needs a C++17 compiler")
    root = Path(__file__).resolve().parents[2]
    subprocess.run(
        [
            os.getenv("CXX", "c++"),
            "-O2",
            "-std=c++17",
            "-fPIC",
            "-shared",
            str(root / "sim/guide.cpp"),
            "-o",
            str(tmp_path / "guide.so"),
        ],
        check=True,
    )
    a = check(tmp_path)
    assert 0 < a["cone"] < a["trap"] < 1.0
    rng = np.random.default_rng(802)
    rays = rng.random((512, 4)) * [35.0, 25.0, 1.0, 1.0]
    guided, _ = propagate(tmp_path, rays, Panel(stem=8.5))
    direct, _ = propagate(tmp_path, rays, Panel())
    assert guided[:, 0].sum() > 0
    assert np.all(guided[:, 0] <= direct[:, 0] + 1e-11)
    np.testing.assert_allclose(guided[:, 0] + guided[:, 8], direct[:, 0], atol=1.0e-10)
