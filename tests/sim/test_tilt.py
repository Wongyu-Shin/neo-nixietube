"""Independent physics, readout, and numerical invariants for the IPS proposal."""

import json
from dataclasses import replace
import pytest
import numpy as np
from sim.tilt_static import (
    Cell,
    EPS,
    layer,
    load_front,
    optics,
    optics_derivative,
    indices,
    response,
)
from sim.tilt_cell import Section, average, tensor, transport, bernoulli
from sim.tilt_light import image, signal, sequence, spectrum
from sim.tilt_prism import A, B, reflect, pair_image, route
from sim.tilt_wave import Grating
from sim.tilt_null import cascade, ideal, Plate
from sim.tilt_decode import lower_bound, recover
from sim.tilt_skin import admittance
from sim.tilt_bench import View
from sim.tilt_runs import APP


def test_angular_derivative_center_and_walkoff():
    assert np.allclose(indices(589.0), [1.5217, 1.7472])
    for a in (-60.0, 0.0, 35.0, 50.0):
        w, s = optics(a, 589.0, 0.0)
        t = np.sin(np.deg2rad(a))
        n, e = indices(589.0)
        assert w == pytest.approx((e - n) * np.sqrt(1 - (t / n) ** 2))
        assert s == pytest.approx(e * t / n / np.sqrt(n * n - t * t))
        derivative = (optics(a, 589.0, 1e-6)[0] - optics(a, 589.0, -1e-6)[0]) * 5e5
        assert derivative == pytest.approx(optics_derivative(a, 589.0), abs=1e-9)
        assert optics(-a, 589.0, -0.08)[0] == pytest.approx(optics(a, 589.0, 0.08)[0])
    with pytest.raises(ValueError):
        indices(704.0)


def test_cascade_and_homogeneous_fields():
    c = Cell()
    k = np.array([0.0, 10.0, 3000.0, 1e7])
    d, f = layer(k, 130.0e-6, 6.0)
    a, b = layer(k, 70.0e-6, 6.0)
    truth = layer(k, 200.0e-6, 6.0)
    x, y, z = cascade((d, f, d), (a, b, a))
    assert np.allclose(x, z) and np.allclose(x, truth[0]) and np.allclose(y, truth[1])
    diagonal, m, metal = load_front(c, k)
    assert diagonal[0] == pytest.approx(1.0 / (c.front / c.glass + c.gap))
    assert m[0] == pytest.approx(diagonal[0] * c.gap)
    assert diagonal[0] == pytest.approx(metal[0])
    x, ex, ez = response(c, 48, [0.2 * c.d, 0.7 * c.d], charge=2e-6)
    assert np.allclose(ex, -ex[:, ::-1], atol=1e-7)
    assert np.allclose(ez, ez[:, ::-1], atol=1e-7)
    assert ez.real.mean() < 0


def test_finite_element_torque_is_negative_energy_derivative():
    rng = np.random.default_rng(124)
    c = Cell(flex=-8e-12)
    g = Section(c, 16, 12)
    t, ions = g.state()
    t[1:-1] = rng.normal(size=t[1:-1].shape) * 0.04
    v = g.field(t, ions, 4e-6, 5.0)

    def energy(angle):
        at = average(angle)
        e = g.form(*tensor(at, c.parallel, c.normal))
        k = g.form(*tensor(at, c.bend, c.splay))
        u = angle.ravel()
        z = v.ravel()
        return 0.5 * u @ (k @ u) - EPS * 0.5 * z @ (e @ z) + g.polarization(angle) @ z

    delta = rng.normal(size=t.shape)
    delta[[0, -1]] = 0
    eps = 2e-6
    deriv = (energy(t + eps * delta) - energy(t - eps * delta)) / (2 * eps)
    assert deriv == pytest.approx(-np.sum(delta * g.torque(t, v)), rel=1e-7)


def test_charge_conservation_boltzmann_equilibrium_and_screening():
    c = Cell()
    assert c.debye * 1e9 == pytest.approx(50.55837, rel=1e-6)
    assert 1.76 < c.screening * 1000 < 1.78
    x = np.array([0.0, 0.000001, -0.1, 2.0, 10.0])
    np.testing.assert_allclose(bernoulli(-x), np.exp(x) * bernoulli(x))
    g = Section(c, 24, 20)
    t, ions = g.state()
    p = np.cos(g.x * 2 * np.pi / c.pitch) * (g.z[:, None] / c.d - 0.2)
    state = np.stack([np.exp(-p), np.exp(p)])
    stepped = transport(c, state, c.vt * p, t + 0.2, g.dx, g.dz, g.w, 0.0001)
    np.testing.assert_allclose(stepped, state, rtol=1e-12)
    f = next(sequence(g, [0.002], charge=10e-6, bias=5))
    assert np.max(abs(g.inventory(f["ions"]) - 1)) < 1e-12
    assert f["ions"].min() > 0
    assert np.all(f["theta"][[0, -1]] == 0)


def test_floating_lid_and_exact_low_voltage_control():
    g = Section(Cell(), 24, 18, periods=3, return_length=np.inf)
    s = g.state()
    assert np.allclose(g.field(*s, 8e-6, 3), g.field(*s, 0.0, 3))
    with pytest.raises(ValueError):
        g.field(*s, 1e-6, 1.0, plate=1.0)
    h = 140.0e-6
    for k in (0, 1, 2):
        w = k * 2 * np.pi / (3 * g.c.pitch)
        pattern = np.cos(w * g.x + 0.3)
        a = g.field(*s, pattern * 1.0e-7, 3.0, gap=h)
        b = g.field(*s, 0.0, 3.0, gap=h)
        assert (np.max(abs(a - b)) < 1.0e-10) == (k == 0)
        ref = Section(g.c, 24, 18, periods=3)
        c = ref.field(*s, pattern * 1.0e-7, 3.0, gap=h)
        d = ref.field(*s, 0.0, 3.0, plate=ideal(w, h) * pattern, gap=h)
        assert np.max(abs(c - d)) < 1.0e-10
    assert ideal(2 * np.pi / 450e-6, h) == pytest.approx(2.799002, rel=2e-7)
    target = Plate(g.c, 24, 18, periods=3)
    assert np.allclose(
        target.field(*s, 0.0, 2.0, plate=1.0),
        target.field(*s, 0.0, 2.0, plate=np.ones(3)),
    )


def test_dc_swap_and_complementary_readout():
    c = Cell(pretilt=0.032, front=155e-6)
    g = Section(c, 32, 24)
    a, b = [
        next(sequence(g, [0.002], charge=sign * 10e-6, speed=0.01)) for sign in [1, -1]
    ]
    np.testing.assert_allclose(a["theta"], np.roll(b["theta"], 16, 1), atol=1e-10)
    np.testing.assert_allclose(a["ions"], np.roll(b["ions"][::-1], 16, 2), atol=1e-9)
    assert signal(a["pair"]) == pytest.approx(-signal(b["pair"]))
    for index, cam in enumerate((A, B)):
        angles, nm, wt = spectrum(cam)
        assert wt.sum() == pytest.approx(1)
        assert np.ptp(angles) > 0 and np.ptp(nm) > 1
        d = route(c, cam, cam.angle, cam.nm)[4]
        assert abs(d * 1e6 - [299.0, 400.0][index]) < 0.3
        p = pair_image(g, a["theta"], cam)
        q = pair_image(g, b["theta"], cam)
        assert np.allclose(p, np.roll(q, 16))
    bad = replace(A, angle=30.0)
    with pytest.raises(ValueError):
        pair_image(g, a["theta"], bad)
    assert np.allclose(image(g, a["theta"]), a["line"])


def test_tir_fresnel_and_modal_lossless_solution():
    u = np.array([1.02, 1.10, 1.21])
    rp, rs = reflect(u, 1.52)
    r0, s0 = admittance(u, 1.52, 1.90, 0.0, 611.0)
    assert np.allclose([rp, rs], [r0, s0])
    assert np.allclose(abs(rp), 1.0) and np.allclose(abs(rs), 1.0)
    r1, s1 = admittance(u, 1.52, 1.90, 3.0, 611.0)
    assert np.allclose(abs(r1), 1.0) and not np.allclose(r1 / s1, r0 / s0)
    c = Cell(front=155e-6, pretilt=0.02)
    g = Section(c, 32, 12)
    # No ITO contrast or angled grating. Every outgoing propagating mode
    # sees TIR and p,s return separately without net power loss.
    z = Grating(g, B.angle, B.nm, B, h=4, nito=B.ng)
    result = z.observe(g.state()[0], passes=10)
    assert max(abs(result[p] - 1) for p in ("p", "s")) < 1e-10
    assert np.ptp(result["line"]) < 1e-10


def test_frequency_bound_reconstruction_and_focus():
    val, x = lower_bound()
    assert val == pytest.approx(0.4606798195)
    z = np.linspace(0, np.pi, 40001)
    a = np.hypot(np.cos(0.75 * z), np.sin(z)) * np.cos(0.25 * z)
    assert a.min() >= val - 1.0e-10
    assert abs(a.min() - val) < 1e-7
    rows = np.array([[1.0, -1, 2, 1, 1], [0.0, 1, -1, 0, 2]])
    target = np.arange(5.0)
    intensity = np.fft.ifft(np.fft.fft(rows) * np.fft.fft(target), axis=-1).real
    got, left = recover(intensity, rows, ridge=0.0)
    assert np.allclose(got, target) and np.allclose(left, 0.0)
    for j in (0, 1):
        v = View(j)
        assert 2.55 < v.stop < 3.2
        for x in [-0.9, 0.9]:
            assert v.spread(x, True)["rms"] < v.spread(x, False)["rms"] * 0.1


def test_exported_artifacts():
    def get(file):
        return json.loads((APP / (file + ".json")).read_text())

    r = get("paths")
    assert r["mass"] < 1.0e-10 and r["solves"] >= 100
    assert r["cases"]["wave/3"]["ampB"] > 40 * r["cases"]["wave/3"]["ampA"]
    assert get("fields")["start"][-1]["ratio"] == pytest.approx(1.0, abs=0.002)
    v = get("voltages")["results"]
    assert v["matched"]["worst"] > 0.4 and v["fine"]["worst"] < 0.01
    assert max(get("dose")["volts"]) < 2.25
    wave = get("modal")

    def err(cal):
        return next(
            t["rmse"]
            for t in wave["test"]
            if t["sensor"] == "wave"
            and t["cal"] == cal
            and t["key"] == "truth"
            and t["arms"] == "AB"
        )

    assert 0.1 < err("wave") < 0.2 and err("ray") > 0.6
    assert len(get("pack")["parts"]) == 190
    assert get("profiles")["values"][-1] > 0.9
