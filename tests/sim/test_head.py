"""Physical, convergence and adversarial checks for the external detector."""

from math import pi
import numpy as np
import pytest

from sim.head_plate import MG, MU, buckling, equilibrium, exact_zero, sample
from sim.head_ports import Ports, VENTED, resistance
from sim.head_motion import model, path, sweep, settle, electric
from sim.head_cell import chamber, window, REAR, P0, T0, EXP
from sim.head_read import properties, dry_force, static, plan, cap
from sim.head_breath import system, Back, event
from sim.head_disk import verify, overlap
from sim.head_edge import open_result
from sim.head_wall import result, gap_loss, moment_limits
from sim.force_plate import radial_moments, j


def test_annular_shapes_and_tension():
    for d in [VENTED, REAR, VENTED.resized(t=8e-6, stress=2e6)]:
        free = d.resized(stress=0)
        assert abs(equilibrium(free)[0] / exact_zero(free) - 1) < 2e-8
        k, m, w = equilibrium(d)
        assert m > d.disk_mass > 0 and k > exact_zero(free)
        r = np.linspace(0, 1.1 * d.b, 500)
        p, slope, _ = sample(d, w, r)
        assert np.max(np.diff(p)) < 1e-13
        assert np.max(slope) < 1e-9
        assert np.min(p[r <= d.a]) == 1 and np.max(abs(p[r >= d.b])) == 0
    assert 1.09 < buckling(VENTED)[0] / 1e6 < 1.10


def test_sensing_direction_and_force():
    d = VENTED
    p = properties()
    assert abs(p["k"] - 301.009) < 0.001
    assert 7.33 < p["slope"] < 7.35 and p["bias"] < 0.049
    assert static(0)[0] < 0 < static(1)[0]
    assert static(0, u=5)[2] > static(0)[2] > static(0.01)[2] > static(1)[2]
    assert 0.99 < (static(0)[2] - static(1)[2]) / p["slope"] < 1
    n, area = dry_force(gap=65)
    f = dry_force(gap=300)[0]
    assert pi * d.a**2 < area < pi * d.b**2
    assert n / f == pytest.approx((300 / 65) ** 2)
    assert n == pytest.approx(4 * dry_force(gap=65, u=2.5)[0])
    assert cap(d.read, d.gap, 0.001) == cap(d.read, d.gap, -0.001)
    with pytest.raises(ValueError):
        cap(d.read, d.gap, 0.02)


def test_vented_damping_units_and_mass_balance():
    # Without a hole, fixing the pressure on the edge of a circular
    # face gives 3 pi mu R^4 /(2 g^3) exactly.
    assert abs(resistance(Ports(count=0), 96).factor(50e-6) - 1) < 2e-4
    b = resistance(nr=192)
    assert 0 < b.short < b.factor(50e-6) < b.factor(50e-6, 2) < b.blocked < 1
    assert 0.57 < b.escaped(50e-6) < 0.61
    p = model(VENTED, 3)
    _, a = system(p, nr=120)
    _, x = system(p, nr=120, outer=False)
    _, y = system(p, nr=120, interior=False)
    assert a["residual"] < 1e-8 and 0.39 < a["drained"] < 0.42
    assert 0.14 < a["relative"] < 0.19 < y["relative"] < 1 < x["relative"]
    assert x["drained"] == pytest.approx(1)
    assert y["drained"] == 0
    with pytest.raises(ValueError):
        system(p, outer=False, interior=False)
    d = VENTED
    # Static, uniform rear translation with no aperture.
    mat, _ = p.damping(1e4, np.zeros(3))
    assert mat[0, 0] == pytest.approx(1.5 * pi * MU * d.a**4 / d.gap**3)


def test_path_endpoints_derivative_and_empty_settle():
    t = np.linspace(0, 0.25, 501)
    for m in (0, 1, 2, 3, -120, -200):
        h, v = path(t, 0.25, m, 300e-6, 65e-6)
        assert h[0] == pytest.approx(300e-6) and h[-1] == pytest.approx(65e-6)
        assert max(abs(v[0]), abs(v[-1])) < 1e-14 and np.all(np.diff(h) <= 0)
        forward = path(t + 1e-7, 0.25, m, 300e-6, 65e-6)[0]
        reverse = path(t - 1e-7, 0.25, m, 300e-6, 65e-6)[0]
        assert max(abs((forward - reverse) / 2e-7 - v)) < 3e-11
    p = model(VENTED, 3)
    x = sweep(
        p,
        duration=0.25,
        power=-200,
        end=0.75,
        near=65e-6,
        far=300e-6,
        rear=resistance(nr=192).factor,
    )
    assert 0.430 < settle(x) < 0.435
    y = event(p, Back(p, nr=96))
    assert 0.420 <= y["settle"] <= 0.425
    assert 5.2 < y["peak"] < 5.4 and y["stop"] < -23


def test_pressure_both_directions_and_window_thermal_expansion():
    assert window(0.01)[1] == pytest.approx(pi * 1e-4 / 3)
    assert (
        window(0.01, strain=-1e-5)[0] > window(0.01)[0] > window(0.01, strain=1e-5)[0]
    )
    for temp, bar in [(1, 0), (-1, 0), (-2, 200), (0.5, -200), (0, 0)]:
        fixed = chamber(10, temp, bar, None)
        new = chamber(10, temp, bar)
        vol = (
            new["initial"] * (1 + 3 * EXP * temp)
            + new["volume"]
            + pi * 10**2 * new["glass"] * 0.001 / 3
        )
        assert (new["pressure"] + P0 + bar) * vol == pytest.approx(
            P0 * new["initial"] * (1 + temp / T0), rel=1e-9
        )
        assert abs(new["glass"]) <= abs(fixed["glass"]) + 1e-7
    assert chamber()["glass"] == pytest.approx(0.143111, abs=1e-5)
    assert chamber(piston=None)["glass"] > 7.22
    assert chamber(bonded=True)["glass"] < 0.131


def test_upper_side_effect_and_numerical_controls():
    b = result(10, 65, 300)
    a = open_result(10, 65, 300)
    e = open_result(10, 65, 300, offset=0.05)
    assert b["original"] < b["ratio"] < a["ceiling"] < e["ceiling"] < 7.85
    assert 0 < a["increment"] < 0.0013
    assert a["increment"] > open_result(10, 65, 300, steps=4096)["increment"]
    assert a["increment"] > open_result(10, 65, 300, weight=True)["increment"]
    assert open_result(10, 65, 300, B=12.6)["ceiling"] > 50
    with pytest.raises(ValueError):
        open_result(10, 65, 300, offset=0.7)
    for h in [0.05, 0.15, 0.3, 0.4]:
        delta = j(h, 0.1, 6, 6.05) - j(h, 0.1, 6, 5.95)
        assert 0 < delta <= gap_loss(h, 0, 0.1, 0, 6, 0, 6, 0.05)
        m2, m4, w = moment_limits(h, 0.1, 6, 6, 0.002, 0.003, 0.15, 0.05)
        for air in [h - 0.002, h + 0.002]:
            for glass in [0.097, 0.103]:
                for er in [5.85, 6.15]:
                    for d in [5.95, 6.05]:
                        v, y = radial_moments(air, glass, er, d)
                        assert (
                            v < m2
                            and y < m4
                            and w <= 1 / (1 + (air + glass / er) / d) + 1e-12
                        )


def test_bessel_disk_and_periodic_plane():
    for m in (0, 1, 7):
        assert np.allclose(overlap(m, 8, 8, 16, 16), np.eye(16), atol=1e-12)
    checks = verify(n=92, angular=36, scenarios=("wide", "single"))
    for c in checks:
        assert c["foil"] == pytest.approx(
            electric(c["case"])(c["h"] * 1e-6) / MG, rel=0.0003
        )
        assert c["disk"] <= c["foil"] + 1e-8 <= c["full"] + 1e-7
    ratios = [c["foil"] / checks[i + 2]["foil"] for i, c in enumerate(checks[:2])]
    assert ratios[0] > 27 > 7.85 > ratios[1] > 1


def test_whole_trial_threshold():
    n = 1.3744725882185294
    for b in [0.0001, 0.001]:
        x = plan(10, 65, 300, 0.68, spread=0.02, edge=True, offset=0.05, bg=b)
        assert (x["worst"] is None) == (x["need"] >= n)
        if x["worst"]:
            y = n * np.exp(-1.36 / x["worst"])
            assert y == pytest.approx(x["need"])
            assert 2 < x["center"] < 3 < x["worst"] < 6.66
            assert plan(10, 65, 300, 1.36, spread=0.02, edge=True, offset=0.05, bg=b)[
                "worst"
            ] == pytest.approx(x["worst"] * 2)
