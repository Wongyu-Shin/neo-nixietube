"""Dimension, force, time and independent electrostatic benchmarks for release."""

from __future__ import annotations
import math
import numpy as np
import pytest
from scipy.integrate import quad
from sim.turn_cap import cap_path, brenner, part
from sim.turn_rise import Release
from sim.turn_report import last_cross, summarize
from sim.turn_bem import green, panels, shape, Coupling
from sim.turn_field import (
    Band,
    OIL,
    EPS0,
    TAU,
    NARROW,
    line,
    normal,
    stripe_ratio,
    WIDTH,
    transfer,
)


def test_cap_height_first_moment_and_sphere():
    b = 0.74
    v, edge, g, k, z, j = cap_path(0.0, 2.0, b)
    top = 1 + np.sqrt(1 - b * b)
    assert z == pytest.approx(top, abs=2.0e-11)
    assert v == pytest.approx(z * z * (1 - z / 3), abs=3.0e-11)
    assert j == pytest.approx(z * v - 2 * z**3 / 3 + z**4 / 4, abs=3.0e-11)
    assert edge == pytest.approx(2.0)
    assert g == pytest.approx(b / (z - 1))
    x = cap_path(-0.35, 2.3, 0.74, 201)
    assert np.all(np.diff(x[:, 1]) > 0)
    assert len(x) == 201
    assert x[-1, 0] == pytest.approx(b)


def test_rigid_drag_integral_and_far_limit():
    b = 0.73882161353876
    assert brenner(0.01) == pytest.approx(101.89617, rel=1e-6)
    for h in (0.00028, 0.01, 0.05, 0.25):
        ref = quad(lambda r: r**3 / (h + 1 - math.sqrt(1 - r * r)) ** 3, 0.0, b)[0]
        assert part(h, b) == pytest.approx(ref, rel=1.0e-8)
        assert brenner(h) > ref
    assert brenner(100) == pytest.approx(1 + 9 / (8 * 101), rel=0.00014)
    with pytest.raises(ValueError):
        part(0.01, 1)


def test_final_crossings_need_a_later_sample():
    t = np.arange(5, dtype=float)
    x = np.array([0.2, 2, 0.3, 0.5, 1.5])
    assert last_cross(t, x, 0.1) == 0.0
    assert last_cross(t, x, 1) == 3.5
    assert last_cross(t, x, 2) is None


@pytest.fixture(scope="module")
def case():
    return Release(n=360, L=13, N=33)


def test_early_motion_and_volume(case):
    rows = case.run(last=2.0, fraction=0.035)
    result = summarize(rows)
    assert result["closure"] < 3.0e-8
    assert result["volume"] < 1.0e-13
    assert result["error"] < 1.0e-11
    assert result["cm100"] == pytest.approx(0.314, abs=0.005)
    assert result["minimum"] < 0.93 * result["start"]
    assert result["h100"] is None
    with pytest.raises(ValueError):
        case.exterior(case.h, 0)


def test_strip_and_annular_transforms():
    h = 0.00056059
    for w in (WIDTH, NARROW):
        b = Band(width=w)
        p = quad(lambda u: float(normal(u * w, h, w) ** 2), 0, 10, points=[0.5])[0] * 2
        assert stripe_ratio(h, w) == pytest.approx(p, abs=5.0e-6)
        assert b.spectral(h) == pytest.approx(b.force * stripe_ratio(h, w), rel=1.0e-4)
        assert b.spectral(h, filament=True) == pytest.approx(line(40, h), rel=1.0e-5)
        assert Band(width=w, q=-20).force == pytest.approx(b.force / 4)
    assert transfer(np.array([0.0]), h)[0] == pytest.approx(1.0)
    assert TAU == pytest.approx(24.437558, rel=1.0e-7)
    with pytest.raises(ValueError):
        Band(width=0.0)


def test_local_traction_and_jacobian(case):
    eq = Band(lifetime=TAU).couple(case, nq=3)
    h = case.h
    p, d = eq(0.0)(h)
    q, _ = eq(TAU)(h)
    assert q == pytest.approx(p * math.exp(-2))
    assert np.all(p > 0)
    factor = 1.0e-5
    diff = (eq(0.0)(h * (1 + factor))[0] - eq(0.0)(h * (1 - factor))[0]) / (2 * factor)
    assert np.allclose(d * h, diff, rtol=1.0e-5, atol=2.0e-9)
    rows = case.run(last=0.02, source=eq)
    assert rows[0]["electric"] == pytest.approx(0.0385, abs=0.001)
    assert max(abs(r["balance"]) for r in rows) < 1.0e-9


def test_ring_kernel_and_isolated_sphere():
    a, z = 2.0, 0.42
    factor = 1 / (4 * np.pi * OIL * EPS0)
    assert green(0.0, a, z) == pytest.approx(factor / np.hypot(a, z))
    change = (green(1.0, a, z + 0.00001) - green(1.0, a, z - 0.00001)) / 0.00002
    assert green(1.0, a, z, True) == pytest.approx(change, rel=2.0e-7)
    t = np.linspace(0.0, np.pi, 129)
    sphere = np.column_stack((a * np.sin(t), 3.0 - a * np.cos(t)))
    sphere[-1, 0] = 0.0
    ((row, samples),) = panels(sphere, Band(q=0.0), metal=[40.0], nu=0.0)
    assert row["cap"] == pytest.approx(a / factor, rel=0.0001)
    assert row["force"] == pytest.approx(0.0, abs=1.0e-8)
    assert row["V"] == pytest.approx(40 * factor / a, rel=0.0001)
    assert np.max(abs(samples[:, 2] - 40 / (4 * np.pi * a * a))) < 0.003


def test_floating_metal_force_and_charge(case):
    case.f.cap.bo = case.B
    band = Band()
    surface = shape(case, case.h, band)
    values = panels(surface, band)
    for row, q in values:
        assert row["metalError"] < 1.0e-9
        assert row["residual"] < 1.0e-9
        assert row["force"] == pytest.approx(row["energyForce"], rel=0.001)
        assert np.isfinite(q).all()
    assert 65 < values[0][0]["force"] < 69
    assert values[1][0]["force"] > 61
    v = Coupling(case, band, scale=0.8)
    rows = case.run(last=0.004, fraction=0.035, monitor=v.monitor, source=v)
    assert len(v.history) == len(rows)
    assert max(abs(r["balance"]) for r in rows) < 1.0e-9
    assert max(abs(r["front"] - r["whole"]) for r in v.history) < 1.0e-5
