"""Check the physical limits and controller without relying on generated tables."""

import math

import numpy as np
import pytest

from sim import (
    orbit,
    orbit_pressure,
    orbit_lid,
    orbit_flow,
    orbit_wall,
    orbit_focus,
    orbit_lock,
    orbit_oil,
    orbit_season,
)


def test_speed_and_weight():
    metal = orbit.material()
    assert metal["mg"] == pytest.approx(206.05, rel=0.001)
    assert metal["mass"] == pytest.approx(6.28 * math.pi * 8 / 6)
    assert metal["u"] == pytest.approx(7.7317, rel=0.0001)
    assert orbit.material(diameter=4)["u"] == pytest.approx(4 * metal["u"])
    assert orbit.material("air", 4)["u"] < 0
    assert orbit.material("steel", 2, 17.034266)["u"] == pytest.approx(
        metal["u"], rel=1.0e-5
    )
    with pytest.raises(ValueError):
        orbit.material(diameter=0.0)


def test_rotation_cancels_radial_velocity():
    x, y, u = 5.0, -6.0, 5.4
    for w in (-0.9, 0.0, 1.25):
        dt = 1.0e-5
        v = orbit.exact(dt, u, w, x, y)
        rat = (abs(v) ** 2 - x * x - y * y) / (2 * dt)
        assert rat == pytest.approx(
            -u * y + u * w * w / orbit.G * (x * x + y * y), abs=0.001
        )
        assert orbit.exact(2.0, u, 0.0, x, y) == pytest.approx(x + 1j * (y - 2 * u))
    t = orbit.Policy(8.0, 6.0, 1.05)
    a = orbit.scenario(t, speed=[7.7, 7.7], tilt=[0.0, 2.0], y0=2.0)
    assert a["ok"].tolist() == [True, False]
    assert 0 < a["limit"][1] < 60
    with pytest.raises(ValueError):
        orbit.scenario(t, delay=-1)
    with pytest.raises(ValueError):
        orbit.scenario(t, dt=0.016)


def test_spinup_degenerate_relaxation_and_walls():
    tau = 0.08
    p, q, m = orbit_flow.propagator(np.array([1 / tau]), tau, 0.01)
    assert np.allclose(p, q)
    assert m[0] == pytest.approx(p * 0.01 / tau)
    flow = orbit_flow.Drum(orbit.material()["nu"], 0.01, nr=24, nz=24)
    assert 0 < flow.step(0.020, 0.0, 0.0) < flow.step(0.020, 22.0, 0.0) < 1.0
    assert flow.step(0.002, 24.0, 0.0) == pytest.approx(1.0)
    for _ in range(180):
        flow.advance(0.8)
    assert flow.read(0, 0, 0.8)[0] == pytest.approx(0.8, abs=1.0e-7)
    assert orbit_flow.wall_drag(1, 10, True) > orbit_flow.wall_drag(1, 10, False) > 0.0


def test_membrane_volume_and_gradient():
    row = orbit_lid.membrane()
    # Disk integral: the gravitational harmonic is antisymmetric.
    volume = math.pi * 19**2 * (row["A"] / 2 + row["C"] * 2 / 3)
    assert volume == pytest.approx(row["net"])
    assert row["net"] == pytest.approx(72.61, abs=0.03)
    flat = orbit_lid.membrane(temp=20, rpm=0)
    assert flat["inward"] == pytest.approx(flat["outward"])
    assert flat["peakSpeed"] == 0
    assert orbit_lid.membrane(tension=30)["B"] == pytest.approx(row["B"] * 0.5)
    d = orbit_focus.displacement(
        np.array(
            [
                [8.0, 0.0, -13.0],
                [-8.0, 0.0, -13.0],
                [22.0, 0.0, -13.0],
                [8.0, 0.0, 13.0],
            ]
        )
    )
    assert d[2, 0] == pytest.approx(-d[5, 0])
    assert not d[6:].any()


def test_unbounded_sphere_and_confined_response():
    empty = orbit_wall.Chamber(0)
    for free, relative in [(False, 1.0), (True, 1.5)]:
        m = empty.mobility(1, nodes=104, gap=0.33, free=free, audit=False)
        assert np.allclose(m, np.eye(3) * relative, atol=0.0001)
    chamber = orbit_wall.Chamber(4, 1.8, 3).driving(orbit_focus.displacement)
    q = chamber.mobility(1.0, 8.0, 4.0, nodes=68, gap=0.34)
    back = chamber.mobility(1.0, 8.0, -4.0, nodes=68, gap=0.34)
    assert 0 < q["rz"] < q["rx"] < 1.0
    assert q["response"][2] < back["response"][2]
    with pytest.raises(ValueError):
        chamber.mobility(1.0, 23.1, 0.0)


def test_reflection_and_drift(monkeypatch):
    rows = orbit_focus.kernel(4, [0.0, 8.0, 18.0], [-7.0, 0.0, 7.0], nodes=60)
    monkeypatch.setattr(orbit_lock, "field_rows", lambda _: rows)
    d = orbit_lock.Current()
    for z in [0.0, 2.0, 4.0]:
        forward, reverse = d(7.0, z), d(7.0, -z)
        assert forward[6] == pytest.approx(-reverse[9])
        assert forward[3] == pytest.approx(-reverse[3])
    trials = [
        (0.25, 3.0, 0.8, 1.2, 1.0, 0.1, 0.0),
        (-0.25, -3.0, 1.2, 0.8, 1.0, 0.1, 0.0),
    ]
    _, p = orbit_lock.play(d, trials, horizon=4.0, dt=0.05, save=0.1)
    assert np.allclose(p[:, 0, :3], p[:, 1, :3])
    assert np.allclose(p[:, 0, 3], -p[:, 1, 3])
    with pytest.raises(ValueError):
        orbit_lock.play(d, trials, dt=0.035)


def test_oil_thermal_expansion_and_tension():
    assert orbit_season.fluid(10, 25.0) == pytest.approx((975.0, 9.75))
    assert orbit_season.fluid(1, 25.0) == pytest.approx((970.0, 0.97))
    speed, B = orbit_oil.setup(np.array([18.0, 24.0, 30.0]))
    assert np.all(np.diff(speed) > 0)
    assert np.all(np.diff(B) < 0)
    unit, quad = orbit_pressure.basis(14)
    z = unit[:, 2]
    assert orbit_pressure.spectrum(2 + z, quad, 2.0, 0.3)["peak"] < 1.0e-8
    field = (3 * z * z - 1) / 2
    q = orbit_pressure.spectrum(field, quad, 2.0, 0.25)
    assert q["peak"] == pytest.approx(4.0, rel=0.01)
    assert q["percent"] == pytest.approx(0.20, rel=0.01)
    assert q["high"] < 1.0e-9
