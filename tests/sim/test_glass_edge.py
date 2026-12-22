"""Metrology tests independently of the published JSON tables."""

from dataclasses import replace
from itertools import product
import numpy as np
import pytest

from sim import interface
from sim.glass_edge import Light, N, amplitude, fresnel, led, measure, shot, tuned
from sim.glass_phase import normalized, launch, skin
from sim.glass_bend import cover, trace
from sim.glass_hull import continuous, hull, atlas, bearings, limits, match, interval
from sim.glass_focus import axis, design, budget
from sim.glass_report import motion, split


def test_fresnel_opposite_definition_of_p_amplitude():
    d = interface.Experiment(glass=N)
    g = np.linspace(0.0, 220.0, 113)
    for theta, pol in product([57.0, 75.0, 85.14154], "sp"):
        a = amplitude(theta, pol, films=((1.0, g), (1.82, 3.0)))
        b = interface.amplitude(g, theta, pol, 633.0, d)
        np.testing.assert_allclose(a, b * (-1 if pol == "p" else 1), atol=3e-14)
        assert np.max(abs(a)) < 1.0
        assert fresnel(theta, pol, surface=1.0) == pytest.approx(1.0)
    with pytest.raises(ValueError):
        amplitude(81.0, "z")


def test_standoff_and_geometric_path():
    assert measure(Light(), power=12)["clear"] == 0
    assert measure(tuned(side="out"), power=12)["clear"] == 0
    t = tuned()
    b = shot(t, 16, vector=True)
    assert len(b.total) == 27739 and np.unique(b.total).tolist() == [11]
    s = launch(b)
    assert s.limit > 5.60
    for r in (0.0, 4.611, 4.700, 4.82):
        np.testing.assert_array_equal(s.first <= r, b.ray.hits(r))
    with pytest.raises(ValueError):
        s.sample([(5.8, ())])
    with pytest.raises(ValueError):
        shot(replace(led(), side="both"))


@pytest.mark.parametrize("o", [tuned(), led(), design()])
def test_independent_3d_walk_and_prefixes(o):
    b = shot(o, 12, vector=True)
    s = launch(b)
    radii = np.array([0.0, 4.651, 4.690, 4.711])
    c = skin(3.2)
    intensities = b.scan(radii, c)
    for i, r in enumerate(radii):
        m = trace(radius=r, photo=0.0, gap=3.2, power=12, o=o)
        zones = [(r, c)] if r else []
        np.testing.assert_allclose(s.sample(zones), m["S"], atol=1e-13)
        np.testing.assert_allclose(b.powers(r, c), intensities[:, i], atol=1e-13)
        # Summed Stokes vectors from orthogonal states give the two
        # outputs of the independently propagated coherency matrix.
        A, B = [launch(b, deg).sample(zones) for deg in [0, 90]]
        P, Q = (A + B)[:2]
        np.testing.assert_allclose([(P + Q) / 2, (P - Q) / 2], intensities[:, i], atol=2e-14)
        assert np.linalg.norm(m["q"]) <= 1.0 + 1e-12


@pytest.mark.parametrize("o", [tuned(), design()])
def test_continuous_gap_and_oxide_in_one_patch(o):
    s = launch(shot(o, 10, vector=True))
    rng = np.random.default_rng(45041)
    controls = hull(s, (0.0, 10.0), (2.0, 4.0))
    for _ in range(8):
        real = s.change(
            (
                (1.0, rng.uniform(0, 10, len(s.first))),
                (1.82, rng.uniform(2, 4, len(s.first))),
            )
        )[:3]
        # Per-ray, not ensemble-average, support inequality.
        for w in rng.normal(size=(4, 3)):
            d = w @ real
            z = np.einsum("i,ijk->jk", w, controls)
            assert np.all(d <= z.max(axis=0) + 1e-12)
            assert np.all(d >= z.min(axis=0) - 1e-12)
    with pytest.raises(ValueError):
        hull(s, (0.0, 3.0), (0.0, 200.0))


def test_any_partial_prefix_in_cells_even_for_unresolved_rays():
    s = launch(shot(tuned(), 8, vector=True))
    radii = np.linspace(4.55, 4.85, 61)
    g = continuous(s, radii, (0.0, 3.0), (2.0, 4.0))
    normals = bearings()[::7]
    boxes = atlas(g, normals)
    rng = np.random.default_rng(11)
    for _ in range(10):
        n = g.count[-1]
        choices = rng.integers(0, g.changes.shape[1], n)
        m = g.changes[:, choices, np.arange(n)]
        val = normalized(g.dry[:, None] + np.pad(m.cumsum(axis=-1), ((0, 0), (1, 0))))
        x = normals @ val / 10000
        for j, (a, b) in enumerate(zip(g.count[:-1], g.count[1:])):
            assert np.all(x[:, a : b + 1] >= boxes[:, 0, j, None] * 1e-6)
            assert np.all(x[:, a : b + 1] <= boxes[:, 1, j, None] * 1e-6)
    r0 = normalized(split(s))[:2]
    lo, hi, _ = interval(radii, match(boxes, normals, r0))
    assert lo <= 4.689 <= hi
    d = s.menu(radii=radii)
    for j in (0, 1, 31, 60):
        z = d.curves()[:, 0, j]
        assert d.possible(z, 0.0)[j]
    assert interval(radii, match(boxes, normals, [-1.0, 0.0])) is None


def test_bent_substrate_changes_phase_and_converges():
    p = cover()
    assert p.contact == pytest.approx(4.68504, abs=1.0e-5)
    assert p.slope(p.r[-1]) == pytest.approx(0.0, abs=1e-10)
    a = trace(p, power=11, pieces=16)["q"]
    b = trace(p, power=11, pieces=24)["q"]
    c = trace(p, power=11, photo=0.0)["q"]
    assert np.max(abs(a - b)) < 8e-5 and abs(c[1] - b[1]) > 0.003


def test_two_patterns_share_the_linear_polarizations():
    s = launch(shot(tuned(), 16, vector=True))
    a, b = split(s), split(s, 4.695, 0.005, 0.061923417, 9.7712091)
    assert max(abs(normalized(a)[:2] - normalized(b)[:2])) < 1e-7
    assert abs(a[0] - b[0]) > 2e-4


def test_longitudinal_focus_shutter_and_radiance():
    a, b = map(
        lambda x: launch(shot(x, 12, vector=True)), (led(0.15, 0), led(3.0, 7.15))
    )
    assert b.limit > 4.82
    v = [budget(s.pair.ray.o, split(s)[0], s.sample()[0], 10.0) for s in (a, b)]
    assert 18 < v[1]["uw"] / v[0]["uw"] < 21
    g = continuous(b, np.linspace(4.60, 4.82, 221))
    low, high = limits(g, axis())
    frames = motion(b, False, 5.0, [5.0])
    for z in frames:
        y = axis() @ [z["q"], z["u"]]
        j = int(np.floor((z["r"] - 4.60) * 1e3))
        assert min(low[j - 1 : j + 2]) <= y <= max(high[j - 1 : j + 2])
