"""Test energy derivatives, drag, closures and the independent camera inverse."""

import json

import numpy as np
import pytest

from sim.transit_flow import balance
from sim.transit_forms import Drop
from sim.transit_report import gates, rise, slope
from sim.transit_run import Trial, WEB, load_numbers, point
from sim.transit_stokes import Tank, stokes, exact_shell


def test_sphere_and_surface_derivatives():
    bo, tau = load_numbers()
    assert tau == pytest.approx(0.0375)
    assert bo == pytest.approx(0.40019, rel=2e-5)
    sphere = Drop.sphere(2.25, 6)
    g = sphere.loads(bo)
    assert g["centre"] == pytest.approx(2.25)
    assert g["area"] == pytest.approx(2.0)
    assert g["force"][0] == pytest.approx(bo * 2 / 3)
    assert np.linalg.norm(g["force"][1:]) < 1e-12
    # Non-spherical surface with no odd/even symmetry.
    drop = Drop.constrained(1.7, np.array([0.02, -0.13, 0.004, 0.003, 0.002]))
    result = drop.loads(bo)
    for step in np.eye(drop.order) * 1.0e-6:
        hi, lo = [drop.step(d).loads(bo) for d in (step, -step)]
        assert hi["vol"] == pytest.approx(2 / 3, abs=1.0e-13)
        assert (lo["energy"] - hi["energy"]) / 2 == pytest.approx(
            result["force"] @ step, abs=1.0e-13
        )
        np.testing.assert_allclose(
            (lo["force"] - hi["force"]) / 2, result["H"] @ step, atol=1.0e-13
        )


@pytest.mark.parametrize("slip", [True, False])
def test_shell_pressure_drag_and_velocity(slip):
    # Free-space drag (relative to 6*pi*eta*a*U) at large shell radius.
    assert exact_shell(1e6, slip) == pytest.approx(2 / 3 if slip else 1, rel=5e-6)
    drop = Drop.sphere(2.25, 4)
    for radius in (1.2, 2.0, 4.0):
        r = stokes(
            drop,
            Tank(radius, spherical=True),
            8,
            24,
            0,
            rigid=True,
            slip=slip,
            fields=True,
        )
        assert r["drag"] == pytest.approx(exact_shell(radius, slip), rel=2e-4)
        assert abs(r["monopole"]) < 1e-9
        assert not r["vel"][:, -1].any()  # fixed outer wall
        assert not r["vel"][0, :, [0, -1]].any()  # radial motion on axis
        assert r["cost"] == pytest.approx(r["work"], rel=1e-10)
        assert r["rate"] > 0


def test_balanced_transport_and_physical_wall():
    bo, _ = load_numbers()
    tank = Tank(4.72)
    drop = Drop.sphere(tank.height / 2, 8)
    result = []
    for slip in (False, True):
        flow = stokes(drop, tank, 8, 36, bo, slip=slip, fields=True)
        oil, metal = balance(tank, drop, flow)
        assert -oil == pytest.approx(metal, rel=2e-4)
        assert metal > 0
        result.append(metal)
    assert result[1] > result[0]
    with pytest.raises(ValueError):
        stokes(Drop.sphere(0.5), tank, 6, 24, bo)


def test_lift_shape_and_anchor_frames():
    drop, row, err = Trial(modes=48).initial()
    assert err * 2000 < 0.2
    assert point(drop, 0)["upper"] * 2000 == pytest.approx(row[1], abs=0.2)
    t = json.loads((WEB / "transit.json").read_text())
    trials = {q["key"]: q for q in t["trials"]}
    assert len(trials) == 28
    for side in ("held", "free"):
        ref = trials["ref-" + side]
        assert ref["y3"] < ref["centre"] < ref["y6"] < ref["y7"] < ref["close"]
        assert abs(ref["energy"]) < 0.003
        assert ref["volume"] < 1e-10
        early = trials["early-" + side]
        assert abs(early["sweep"] - trials["standard-" + side]["sweep"]) < 2e-4
    assert trials["ref-free"]["close"] < trials["ref-held"]["close"]


def test_forward_and_back():
    z = np.linspace(-4.5, 4.5, 91)
    d = np.linspace(5.0, 9.0, len(z))
    np.testing.assert_allclose(rise(slope(z, d), d), z, atol=1e-10)
    assert gates(np.arange(9), np.arange(9))["ratio"] == pytest.approx(1 / 3)
    with pytest.raises(ValueError):
        gates([0, 1, 2], [2, 1, 8])
