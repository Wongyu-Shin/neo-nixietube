"""Independent limiting cases for the flow, interface and indicator studies."""

from pathlib import Path
import shutil
import subprocess

import numpy as np
import pytest

from sim.gallium import G, GAMMA, RHO, profile, drop
from sim.diaphragm import Film, Circular, deform, contact, restored
from sim.squeeze import Flow, throat, duct
from sim.pressure_field import Field
from sim.mirror import Plate, signal
from sim.interface import Experiment, power, dielectric
from sim.porro import folded
from sim.elastic import beam
from sim.planar import floating
from sim.distribution import operator
from sim.fusion import Capillary
from sim.cascade import piece, sweep

ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.parametrize("angle", [3, 75, 90, 134.15, 165])
def test_zero_g_laplace_matches_spherical_cap(angle):
    r, z, v, b = profile(0.5, angle, gravity=0.0)
    h = b * (1.0 - np.cos(np.deg2rad(angle)))
    np.testing.assert_allclose(r * r + (z - h + b) ** 2, b * b, rtol=2e-8)
    assert v == pytest.approx(0.5 * 1e6 / RHO)
    assert v == pytest.approx(np.pi * h * h * (b - h / 3))


def test_laplace_weight_and_contact_line():
    r, z, _, b = profile(0.5, 134.15)
    thrust = np.pi * r[-1] ** 2 * (2 * GAMMA / b + RHO * G * z[0] * 1e-6)
    lift = 2 * np.pi * r[-1] * GAMMA * np.sin(np.deg2rad(134.15))
    assert thrust - lift == pytest.approx(0.5 * G, rel=1e-7)
    assert drop(0.5, "soda")["angle"] > drop(0.5, "af")["angle"]
    with pytest.raises(ValueError):
        profile(1, 180)


def test_two_touching_drops_lose_energy_but_keep_mass():
    m = Capillary(dx=0.2)
    u = m.initial()
    for _ in range(20):
        e = m.energy(u)
        u, _ = m.advance(u)
        assert m.energy(u) < e
        assert m.volume(u) == pytest.approx(m.target, rel=1e-9)


def test_mirror_pair_rejects_local_dipole():
    k = np.array([0.0, 0.1, 1, 3, 5])
    q, d = signal(Plate(), k)
    np.testing.assert_allclose(q, 1 / np.cosh(k))
    np.testing.assert_allclose(d, 0, atol=1e-14)
    assert abs(signal(Plate(b=0.025), k)[1][1]) > 1e-6


def test_layer_absorption_and_phase_limits():
    exp = Experiment(thickness=0.0)
    direct = (
        abs(
            (exp.glass - np.sqrt(dielectric(633.0, exp)))
            / (exp.glass + np.sqrt(dielectric(633.0, exp)))
        )
        ** 2
    )
    for pol in ["s", "p"]:
        assert power(0.0, 0.0, pol, 633.0, exp) == pytest.approx(direct)
        assert power(1.0e5, 60.0, pol, 633.0) == pytest.approx(1.0)
    s, p = folded(1.49, 0.0)
    assert abs(s) == pytest.approx(abs(p))
    assert abs(s.imag) > 1e-5 and abs(s - p) > 1e-3


def test_volume_fractions_and_swept_cut_cell():
    q = np.linspace(-1, 4, 257)
    np.testing.assert_allclose(piece(q, 1.0, 2.0) + piece(3 - q, 1.0, 2.0), 1.0)
    f = np.linspace(0, 1, 81)
    np.testing.assert_allclose(sweep(f, 0.8, 0.6, 1.0), f, atol=1e-12)
    np.testing.assert_allclose(
        sweep(f, 0.8, 0.6, 0.3) - sweep(f, 0.8, 0.6, -0.7), f, atol=1e-12
    )


def test_free_digits_do_not_absorb_net_charge():
    rng = np.random.default_rng(8)
    c = rng.random((11, 11))
    c = -(c + c.T)
    c[np.diag_indices(11)] -= c.sum(axis=1)
    for digit in range(10):
        v = floating(c, digit)
        assert v[digit] == 0 and v[-1] == 1
        q = c @ v
        np.testing.assert_allclose(np.delete(q, [digit, 10]), 0, atol=1e-12)
        assert q[digit] == pytest.approx(-q[-1])


def test_elastic_cantilever_not_artificially_stiff():
    v = beam(0.25)
    assert abs(v["relative"]) < 0.001
    assert abs(v["curve"]) < 1.0e-6


def test_return_operator_distinguishes_one_pass_from_regeneration():
    grid = np.array([0, 1, 1])
    counts = np.array([[[0.0, 50.0], [0.0, 0.0], [0.0, 0.0]]])
    _, one = operator(grid, counts)
    assert one == 0
    counts[0, 1, 0] = 4
    M, loop = operator(grid, counts)
    assert M[1, 0] == 2
    assert loop == pytest.approx(10.0)


@pytest.fixture(scope="module")
def loaded():
    c = Circular(Film(depth=0.0125, tension=10.0), 48)
    x, p, o, d = deform(c, 0.5, 134.15)
    return c, x, p, o, d, contact(c, x, p, o, d)


def test_dry_contact_load_obstacle_and_seal(loaded):
    c, x, p, o, d, r = loaded
    assert abs(o["balance"]) < 1e-8
    assert max(x[::3]) <= c.f.gap + 1e-10
    assert p.sum() == pytest.approx(2.439, rel=0.005)
    np.testing.assert_allclose(p * (c.f.gap - x[::3]), 0.0, atol=1e-10)
    assert np.pi * r * r == pytest.approx(3.92, rel=0.02)
    sealed = Circular(Film(closed_height=0.05), 48)
    x, p, s, _ = deform(sealed, 0.5, 134.15)
    assert p.sum() < 1e-8
    assert s["air"] * 1e3 == pytest.approx(239.0, rel=0.01)
    assert sealed.f.gap - x[0] > 0.004


def test_energy_gradient_under_equal_and_opposite_fixed_charges(loaded):
    c, _, _, _, _, r = loaded
    m = Field(c, r, 0.07)
    x, ref = restored(c, r, 50.0)
    assert ref["pressure"] == pytest.approx(141.176, rel=1e-4)
    assert abs(m.charge.sum()) < 1e-9
    f, u = m.compute(x, 50.0)
    np.testing.assert_allclose(m.compute(x, -50.0)[0], f, atol=1e-11)
    assert m.compute(x, 100.0)[1]["energy_nj"] == pytest.approx(4 * u["energy_nj"])
    h = 1e-5

    def displacement(a):
        return m.compute((1 + a) * x, 50.0)[1]["energy_nj"]

    work = -(displacement(h) - displacement(-h)) / (2 * h)
    assert work == pytest.approx((f @ x) * 1000.0, rel=2e-5)
    sol = m.equilibrate(50.0)
    assert sol["gap_um"] > ref["open"] * 1e3
    assert 0 < sol["glass_nj"] < sol["energy_nj"]


def test_gas_film_dissipates_and_bore_removes_only_its_area(loaded):
    c, _, _, _, _, _ = loaded
    for port in [0.0, 0.0527, 0.15]:
        gas = Flow(c, duct(c.f.gap), port=port)
        x = np.zeros_like(c.volume)
        assert gas.area.sum() == pytest.approx(np.pi * (c.f.radius**2 - port**2))
        M = gas.damping(gas.resistance(x))
        np.testing.assert_allclose(M, M.T, atol=1.0e-10)
        v = np.random.default_rng(47).normal(size=M.shape[0])
        assert v @ M @ v > 0
        x[::3] = 0.0495 * (1 - (c.nodes / c.f.radius) ** 2)
        x[1::3] = -0.099 * c.nodes * c.h / c.f.radius**2
        geom = throat(c, x, port, True)
        assert geom["rim"] == pytest.approx(port)
        assert geom["land12"] == pytest.approx(
            np.pi * (c.f.radius**2 * 0.0007 / 0.0495 - port**2)
        )
    assert duct(0.025) / duct(0.05) == pytest.approx(
        8 * (1 - 0.63 * 0.05 / 0.4) / (1 - 0.63 * 0.025 / 0.4)
    )


def test_step_glass_bore_and_clearance():
    from cad.diaphragm import parts

    for radius in [0.0, 0.05, 0.075]:
        items = list(parts(vent=radius))
        assert len(items) == 7
        assert items[0][1].Volume() == pytest.approx(np.pi * (36 - radius**2))
        assert all(p.isValid() for _, p in items)
        assert sum(label == "rail" for label, _ in items) == 4


def test_native_transport_and_optical_boundaries(tmp_path):
    compiler = shutil.which("c++")
    if not compiler:
        pytest.skip("needs a C++17 compiler")
    exe = tmp_path / "test-native"
    subprocess.run(
        [
            compiler,
            "-std=c++17",
            "-I",
            str(ROOT / "sim"),
            str(ROOT / "tests/sim/native.cpp"),
            str(ROOT / "sim/neon.cpp"),
            str(ROOT / "sim/avalanche.cpp"),
            "-o",
            str(exe),
        ],
        check=True,
    )
    subprocess.run([exe], check=True)
