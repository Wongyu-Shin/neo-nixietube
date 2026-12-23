"""Electrostatic response above residual surface charge."""

import numpy as np
from scipy.special import j1
from scipy.integrate import quad
from sim.force_plate import (
    CF,
    G,
    kernel,
    vertical,
    j,
    guard,
    best_interval,
    load,
    gap_mm,
    radial_moments,
    air_drag,
    wave,
)
from sim.force_map import CONFIG, analytic_ring, batch


def test_wave_and_vertical():
    for lay in CONFIG:
        for h in (0.05, 0.15):
            ks = np.array((0, 0.2, 3, 8, 17, 42))
            for k, truth in zip(ks, kernel(ks, h, *lay)):
                approx = vertical(k, h, 400, *lay)
                refined = vertical(k, h, 800, *lay)
                assert abs(truth - refined) <= abs(truth - approx) * 0.26 + 1e-9
                assert abs(truth - refined) < 1e-5
            assert np.all(np.diff(kernel(ks, h, *lay)) < 0)
            lo, hi = best_interval(h, *lay)
            assert lo < j(h, *lay) < hi
            assert hi / lo < 1.00005
    assert abs(wave(0.05, 1) - 2.0847) < 0.0001
    assert abs(air_drag(0.05) - 28.65773) < 0.0001


def test_stepped_glass_or_vacuum():
    for t in (0.06, 0.15, 0.50):
        for h in (0.04, 0.19):
            k = np.geomspace(0.01, 40, 100)
            d = 1.2
            a = kernel(k, h, t, 1.0, d)
            assert np.allclose(a, np.sinh(k * d) / np.sinh(k * (d + t + h)))
            assert np.allclose(a, kernel(k, h + t, d, 1, 0))


def test_guard_bound_and_moments():
    for layer in CONFIG:
        for h in (0.05, 0.15):
            m2, m4 = radial_moments(h, *layer)
            w0 = float(kernel(0, h, *layer))
            k = 0.008
            calc = float(kernel(k, h, *layer)) / w0
            assert abs(calc - 1 + k * k * m2 / 4 - k**4 * m4 / 64) < 1.0e-10
            eta, c = guard(h, *layer)
            coverage = quad(
                lambda u: j1(u) * float(kernel(u / 4, h, *layer)) / w0,
                0,
                2200,
                epsabs=1e-10,
                limit=900,
            )[0]
            assert 1 - eta - 1e-8 < coverage < 1 + 1e-8
            assert c >= 1


def test_cross_terms():
    for layer in CONFIG:
        for r in (0.01, 0.1, 0.5, 1.0):
            b = [j(h, *layer, r=r) / j(h, *layer) for h in (0.05, 0.1, 0.15)]
            assert 0 < b[0] < b[1] < b[2] < 1
    # In the periodic spectral computation a same-sign compact patch
    # obeys the one-sign ceiling. The broad stripe can cross it.
    layer = CONFIG[2]
    n, f = 0.05, 0.15
    r = j(n, *layer) / j(f, *layer) * guard(f, *layer)[1]
    data = list(batch(32, 1 / 16, ["single", "wide"], [layer], [n, f]))
    assert data[0]["mg"] < r * data[1]["mg"]
    assert data[2]["mg"] > r * data[3]["mg"]
    assert abs(data[2]["q"]) < 1e-9
    assert abs(data[2]["mg"] - 1.91953) < 0.00001


def test_bias_and_total_variation():
    y = np.array([8, -7, 2, 6, -2], dtype=float)
    for layer in CONFIG:
        h = 0.05
        mg = [load(y, 2, h, v, *layer) for v in [-5, 0, 5]]
        assert (
            abs((mg[2] - mg[0]) * G * 1000 * gap_mm(h, *layer) / 10 - y.sum() * 2)
            < 1e-9
        )
        assert mg[2] + mg[0] > 2 * mg[1]
        for width in [0.07664, 0.01722, 0.00365]:
            row = analytic_ring(0.925, width, h, layer)
            assert np.sqrt(CF * row["mg"] / j(h, *layer)) < row["signed"]
            assert abs(row["signed"] - 2 * np.pi * 0.925 * width * 10) < 1e-11
            assert row["error"] < 1.0e-10
