"""Independent bounds, mechanics, electrical clocks and inverse checks."""

from dataclasses import replace
import json
import numpy as np
import pytest
from scipy.special import j0, j1
from sim.cup_bound import Passage, certificate, effective_length
from sim.cup_shape import APP, LAB, Tubes, profile, volume
from sim.cup_field import solve, disk_average
from sim.cup_runs import program
from sim.cup_motion import Beam, assembly, harmonic, travel, motion, acceleration, when
from sim.cup_codes import clock_weights, dual, band, quantise, STEP
from sim.cup_trace import DEFAULT, times, recover
from sim.cup_noise import inputs, covariance, gain
from sim.cup_inverse import invert, read
from sim.cup_cycle import matched, bound, decision, hat, pair, ingest


def document(name):
    return json.loads((APP / (name + ".json")).read_text())


def test_leakage_envelope_across_continuous_range():
    record = certificate()
    assert record["limits"][10] == dict(mm=20, parts_per_billion=739172)
    assert document("proof")["limits"] == record["limits"]
    k = record["k"]
    rng = np.random.default_rng(527)
    for b, e in [
        (0.0, 1),
        (0.55, 4.6),
        *zip(rng.uniform(0, 0.55, 77), rng.uniform(1, 4.6, 77)),
    ]:
        p = Passage(stem=b, eps=e)
        assert p.f(k, p.radius) > 0.129
        for row in record["limits"]:
            assert p.envelope(row["mm"], k) <= row["parts_per_billion"] * 1e-9
        r = np.linspace(0, p.radius, 60)
        assert np.max(np.diff([p.f(k, v) for v in r])) <= 0
        assert np.min(np.diff([p.g(v) for v in r])) >= 0
        if b > 0.03:
            h = 1.0e-6
            assert p.f(k, b) == j0(k * b)
            assert (p.f(k, b + h) - p.f(k, b)) / h == pytest.approx(
                -k * e * j1(k * b), abs=5e-7
            )
            assert (p.g(b + h) - p.g(b)) / h == pytest.approx(2 * b * e, abs=5e-6)
    p = Passage()
    k, depth = p.required(0.001)
    assert p.envelope(depth, k) == pytest.approx(0.001)
    assert p.best(depth)[1] == pytest.approx(0.001)
    assert effective_length(21, 3.35, 0.5) > 20.90
    with pytest.raises(ValueError):
        p.envelope(20, 0.7)


def test_core_capacity_from_direct_integration():
    # Integral of squared gradient in three rectangular annuli.
    r, h, d = 2.4, 2.75, 0.5
    q, w = np.polynomial.legendre.leggauss(12)
    total = 0.0
    for u0, u1, du in [(0, r, 0.0), (r, r + d, -1 / d)]:
        for a, b, dz in [(0, h, 0.0), (h, h + d, -1 / d)]:
            x = u0 + (q[:, None] + 1) * (u1 - u0) / 2
            z = a + (q[None, :] + 1) * (b - a) / 2
            val = (du * (1 + (z - a) * dz)) ** 2 + (dz * (1 + (x - u0) * du)) ** 2
            total += np.sum(x * val * w[:, None] * w[None, :]) * (u1 - u0) * (b - a) / 4
    assert total * 4 * np.pi * 0.00886 * 4.6 == pytest.approx(hat()["cap"])
    assert hat()["cap"] < 11.31
    assert bound()["total"] == pytest.approx(50.47082)
    assert decision([230, -230])["balance"]
    assert not decision([230, -30])["balance"]
    assert not decision([230, -50])["opposite"]


def test_sensitivity_volume_and_travel_grid():
    a = profile()
    assert not a.flags.writeable
    assert a[0, 1] == pytest.approx(0.133333)
    for flex in (-0.15, 0, 0.15):
        for swell in (0.9, 1, 1.1):
            b = profile(276, swell, flex)
            assert volume(b) == pytest.approx(volume(a), abs=1.0e-10)
            assert b[-1, 0] == a[-1, 0]
            if swell == 1:
                np.testing.assert_allclose(b[:, 1], a[:, 1])
    with pytest.raises(ValueError):
        profile(274)
    assert len(list(program(True))) == len(list(program(False))) == 878
    assert 197 == len([a for a in program(True) if a[0] == "base"])
    r = np.array([0, 0.5, 0.77, 1.2, 2.0])
    for d in (0.25, 0.623, 1.75):
        a = disk_average(r, np.column_stack([r, 1 - r]), d)
        np.testing.assert_allclose(a, [2 * d / 3, 1 - 2 * d / 3], atol=1e-12)


@pytest.mark.parametrize("x", [0.0, 26.0, 49.0])
def test_weighting_field_reciprocity_and_floating_balance(x):
    pytest.importorskip("gmsh")
    s = solve(Tubes(exposed=26.0), x, pitch=1.9)
    assert s.residual < 1.0e-9
    np.testing.assert_allclose(s.C, s.C.T, atol=2.0e-10)
    np.testing.assert_allclose(s.C.sum(axis=1), 0, atol=2.0e-9)
    assert np.min(np.linalg.eigvalsh(s.K)) > 0
    for j in range(2):
        v = np.zeros(6)
        v[1 + j] = 1.0
        v[3] = s.liquid[j]
        q = s.C @ v
        assert abs(q[3]) < 1.0e-10
        np.testing.assert_allclose(s.K[:, j], q[1:3], atol=1.0e-9)
        np.testing.assert_allclose(s.chuck()[j], -q[4:], atol=1.0e-9)
    if x == 0:
        assert max(abs(np.r_[s.plate(), s.liquid])) < 0.00074
    if x == 49:
        assert s.plate()[0] > 1 - 0.00074 and s.liquid[1] > 1 - 0.00074
        assert max(abs(s.plate()[1]), abs(s.liquid[0])) < 0.00074


def test_acceleration_and_tip_compliance():
    t = np.linspace(0, 0.4, 2001)
    x = motion(t)
    assert np.max(np.abs(x + x[::-1] - 49)) < 1.0e-11
    np.testing.assert_allclose(
        np.gradient(np.gradient(x * 0.001, t), t)[2:-2],
        acceleration(t)[2:-2],
        atol=1.0e-5,
    )
    for d in np.arange(0, 49.1, 2.45):
        assert motion(when(d)) == pytest.approx(d)
    assert max(abs(acceleration(t))) == pytest.approx(travel()["accel"], rel=1e-6)
    for a in (Beam(), Beam(shank=0, post=116), Beam(steel_r=0.95)):
        k, m, load, mass = assembly(a)
        assert np.linalg.eigvalsh(m)[0] > 0
        xy = harmonic(a, count=12)
        assert np.all(np.diff(xy["hz"]) > 0) and mass > 0
        direct = np.linalg.solve(k, load)[-2]
        modal = np.sum(xy["tip"] / (2 * np.pi * xy["hz"]) ** 2)
        assert direct == pytest.approx(modal, rel=0.0001)


def test_regular_and_perturbed_clocks():
    t = times(0)
    coeff = np.convolve(np.convolve([1] * 5, [1] * 5), [1] * 5) / 125.0
    np.testing.assert_allclose(clock_weights(t[:13]), coeff, atol=1.0e-12)
    r = np.random.default_rng(738)
    for dt in [0, 4.5e-5]:
        t = np.round(times(0) + r.uniform(-dt, dt, len(t)), 12)
        v = r.normal(size=len(t)) * 1.0e-4
        w = dual(t)
        assert w[0] @ v == pytest.approx(matched(t, v)["y"], abs=1e-9)
        np.testing.assert_allclose(w @ np.ones_like(t), 0, atol=1e-8)
        for freq in (1, 2):
            _, limit = band(t, w, freq, steps=120)
            grid = r.uniform(59.8, 60.2, 107)
            real = abs(w @ np.exp(2j * np.pi * freq * t[:, None] * grid)) * 0.001
            assert np.all(real.max(axis=1) < limit)
            assert limit[1] < 0.02
    with pytest.raises(ValueError):
        dual(t[:-10])
    with pytest.raises(ValueError):
        clock_weights(t[:12])
    with pytest.raises(ArithmeticError):
        quantise(np.array([-0.256 + STEP]))
    np.testing.assert_allclose(
        quantise(STEP * np.array([2.5, 3.5, -0.5])), STEP * np.array([2.0, 4.0, 0.0])
    )


def test_recovered_noise_against_analytic_integrator():
    t = times(0)
    a, _ = inputs(t, DEFAULT)
    q = a[-1, -1] * (1.0e3 * DEFAULT.c) ** 2
    assert q == pytest.approx(
        gain(DEFAULT)["parallel"] ** 2 * (t[-1] - t[0]) / 2, rel=0.001
    )
    left, right = covariance(0)
    # Multiple interpolated positions may share the same pair of ADC samples.
    eig = np.linalg.eigvalsh(left + right)
    assert -1e-12 * eig[-1] <= eig[0] < 1e-10
    assert np.sqrt((left + right)[-1, -1]) == pytest.approx(3.89067, abs=1e-5)
    p = replace(DEFAULT, c=100.0, r=1e9)
    bias = 240.0
    y, slope = recover(t, -(22.0 + bias * t) / 1e5, p)
    assert slope == pytest.approx(bias, rel=1e-8)
    np.testing.assert_allclose(y, 0, atol=2.0e-6)


def test_ambiguous_profiles_and_solver_witness():
    h = document("hidden")
    assert h["hidden"] > 200
    np.testing.assert_allclose(np.array(h["front"]) + h["stem"], h["net"])
    assert max(abs(np.array(h["net"]))) < 2.000001
    for c in (0, 1):
        m = read(c, nominal=True)
        x = np.zeros(m.size)
        x[0] = 220
        x[6] = -40
        x[-1] = 80
        y = m.A @ x
        r = invert(m, y, 1.0)
        assert r["required"] < 1.0e-5
        assert r["low"] <= 180 <= r["high"]
        out = invert(m, y, 1.0, [0, 0, 0])
        assert out["required"] == pytest.approx(np.max(abs(y)))
        assert "high" not in out


def test_return_pairs_and_corrupted_channels(tmp_path):
    for k, z in document("return")["cases"].items():
        paths = [LAB / f"metal-cups-leg-{name}.csv" for name in z["names"]]
        q = pair(paths, z["time"])
        np.testing.assert_allclose(q["delta"], z["delta"], atol=1.0e-9, err_msg=k)
        if k == "normal":
            assert q["verdict"]["opposite"]
        if k == "same":
            assert not q["verdict"]["opposite"]
    for bad in [
        "-0.19,M,0.01",
        "-0.19,G,NaN",
        "-0.19,G,-0.256",
        "-0.19,G,0\n-0.16,M,0",
    ]:
        f = tmp_path / "invalid.csv"
        f.write_text("t_s,channel,out_V\n" + bad + "\n")
        with pytest.raises(ValueError):
            ingest(f)
