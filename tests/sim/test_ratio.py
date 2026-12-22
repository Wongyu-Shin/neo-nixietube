"""Isolation of the motion signal from contact charge and perimeter errors."""

import json
import numpy as np
import pytest

from sim.distribution import PUBLIC, WEB
from sim.ratio import Gap, standard, channels, matrix, pose, prior
from sim.ratio_fit import BIAS, Read, bound, matches, travel
from sim.ratio_report import apply
from sim.rim_board import Board


def test_frozen_contact_moves_the_outline():
    c = standard()
    a = matrix(c)
    b = matrix(pose(c, 0, 0, 20))
    assert abs(a.mesh.state["measured"] - b.mesh.state["measured"]) < 1e-8
    assert np.allclose(a.mesh.cur, b.mesh.cur, atol=1e-9)
    assert b.mesh.profile[:, 0].max() > a.mesh.profile[:, 0].max() + 0.06
    assert b.mesh.state["theta"] > 134.0
    assert np.allclose(channels(a), channels(matrix(c, Board())), atol=1e-8)
    assert prior(c, 100, 45.0, 45.0, 1.0, np.zeros(4), Gap()) is None
    with pytest.raises(ValueError):
        pose(c, -1)
    with pytest.raises(ValueError):
        matrix(c, Gap(0.01, offset=(-10.0, 0.0)))


def test_no_net_charge_does_not_imply_quiet_contacts():
    a = matrix(standard())
    d = apply(a)
    np.testing.assert_allclose(
        -np.array([d["qref"], d["qring"]]),
        0.0002 * channels(a).reshape(3, 3).sum(axis=1)[:2],
        atol=2e-9,
    )
    assert 0.26 < d["edge0_1"] < 0.28
    v = a.coupling[3:]
    s = apply(a, weights=(-sum(v[1:]) / v[0], 1.0, 1.0))
    assert abs(s["liquid"]) < 1.0e-10
    assert abs(s["edge0_1"]) < 0.002
    assert abs(s["edge1_1"]) > 0.50


def test_ratio_bound_and_readout_fail_closed():
    a = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
    b = np.array([0.0, 1.0, 1.0])
    w, m, score = bound(a, b, np.array([0.0, 1.0]))
    assert np.max(a @ w - b) <= m + 1e-10
    assert sum(abs(w)) <= 1.00001 and score > 0.59
    age = np.arange(0.0, 301.0, 10.0)
    pair = np.column_stack([5250 + 0 * age, 1200 + 0.48 * age])
    result = travel(age, pair)
    assert 28 <= result[-1] <= 31
    assert np.all(np.diff(result) >= 0)
    assert np.all(travel(age, np.column_stack([5250 + 0 * age, 1200 + 0.1 * age])) == 0)
    assert not matches(5250, 1200, 0.05, 61.0)
    with pytest.raises(ValueError):
        travel(age, pair, Read(bias=6.0))
    with pytest.raises(ValueError):
        travel(age[::-1], pair)
    with pytest.raises(ValueError):
        travel(age, pair, Read(gain=70.0))
    with pytest.raises(ValueError):
        travel(age, pair + np.c_[age, age])
    with pytest.raises(ValueError, match="slope"):
        travel(age, pair + np.c_[9 * age, age])
    with pytest.raises(ValueError, match="calibration"):
        travel(age, pair / 1000, Read(window=0.0))


def test_exported_bound_survives_the_extreme_cases():
    data = json.loads((WEB / "ratio.json").read_text())
    assert max(z["high"] for z in data["audit"]) < BIAS
    assert max(z["over"] for z in data["audit"]) == 293
    assert sum(z["count"] for z in data["audit"]) == 7776
    arr = np.fromfile(PUBLIC.parent / "optics" / "ratio-load.bin", dtype="<f8").reshape(
        -1, 69
    )
    assert arr.shape == (1862, 69)
    assert np.min(np.diff(arr[:, 8:], axis=1)) >= 0
    assert matches(arr[:, 1], arr[:, 2], 0.05).sum() == 209
    assert len(np.unique(arr[:, 0])) == 1862
