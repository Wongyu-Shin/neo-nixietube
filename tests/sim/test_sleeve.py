"""Check geometry, charge balance, identification and gas accounting without downloads."""

import os
import subprocess
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
import pytest

from sim.annular_pickup import Pickup, coefficients, response
from sim.sleeve import SETUPS, distribution, solve
from sim.footprint_trials import NOMINAL, criterion
from sim.meridian import domain, native
from sim.meridian_alias import AREA, find_pair
from sim.meridian_glass import recurrence
from sim.meridian_zoom import resolved

ROOT = Path(__file__).parents[2]


def test_electrode_flux_and_reciprocity():
    for layout in (*SETUPS.values(), NOMINAL):
        field = solve(layout, h=0.29)
        m = field.mesh
        closed, _ = m.solution()
        both = closed.gain(1.56)
        np.testing.assert_allclose(field.charge, both, atol=1.0e-9)
        np.testing.assert_allclose(closed.C.sum(0), 0.0, atol=1.0e-9)
        np.testing.assert_allclose(
            field.energy * 2, field.footprint @ field.surface, atol=2.0e-9
        )
        assert field.gap == pytest.approx(1.02)
    with pytest.raises(ValueError):
        Pickup(slot=0.01).mesh()
    with pytest.raises(ValueError):
        distribution(m, radius=1.0, inner=1.01)


def test_concentric_and_displaced_print():
    m = NOMINAL.mesh(h=0.2)
    v = response(m, 0.0, 2)
    assert v.plate.shape[0] == 3
    for inner in (0.0, 1.4):
        t = solve(NOMINAL, h=0.2, inner=inner)
        np.testing.assert_allclose(
            v.read(inner=inner), [*t.charge[1:3], t.gain], atol=1e-9
        )
        for y in (0.0, 0.125, 0.5, 1.0):
            c = coefficients(2, tuple(m.r), 1.56, inner, y)
            np.testing.assert_allclose(c[0].sum(), 1.0, atol=1e-10)
            assert c[0].min() > -1.0e-12
            np.testing.assert_allclose(
                v.read(inner=inner, dx=y, angle=0),
                v.read(inner=inner, dx=y, angle=0.93),
                atol=1.0e-9,
            )


def test_covariance_can_separate_overlapping_marginals():
    disk = np.array([[0.30, 1.1], [0.19, 0.7]])
    ring = np.array([[0.25, 1.2], [0.13, 0.6]])
    b = {
        "approach": np.zeros(2),
        "memory": np.zeros(2),
        "offset": np.zeros(2),
        "diskLo": disk.min(0),
        "diskHi": disk.max(0),
        "ringLo": ring.min(0),
        "ringHi": ring.max(0),
        "diskJoint": disk,
        "ringJoint": ring,
    }
    t = criterion(b, cal=0)
    assert t["independent"] < 0 < t["margin"]
    unit = np.array([1.0, -t["scale"]]) / (1 + t["scale"])
    assert min(disk @ unit) == pytest.approx(-max(ring @ unit))
    assert min(disk @ unit) * t["minQ"] == pytest.approx(0.01)


def test_ambiguity_on_an_independent_polynomial_objective():
    v = find_pair()
    u = find_pair(4.0, (1.1, 2.0))
    assert 80 < v["diff"] < 94
    assert 30 < u["diff"] < v["diff"]
    for r in (v, u):
        np.testing.assert_allclose(r["density"] @ AREA, 1.0)
        assert np.min(r["density"]) >= -1.0e-9
        assert np.max(r["density"]) < 4.0000001
        np.testing.assert_allclose(*r["signal"], atol=1.0e-9)
        assert np.ptp(r["axis"]) == pytest.approx(r["diff"])
    assert abs(find_pair(1.0)["diff"]) < 1e-7
    with pytest.raises(ValueError):
        find_pair(0.8)


def test_unreachable_branch_does_not_raise_reproduction_number():
    counts = np.repeat(np.array([[[1.0, 0.0], [0.0, 100.0]]]), 4, axis=0)
    a, s = recurrence(counts, np.ones(2), np.array([1.0, 0.0]), gamma=[0.5])
    assert a == pytest.approx(1.0)
    np.testing.assert_allclose(s[0], 0.5 ** np.arange(1, 7))
    a, s = recurrence(counts, np.zeros(2), np.array([1.0, 0.0]), gamma=[0.5])
    assert a == 0 and not s.any()
    with pytest.raises(ValueError):
        recurrence(counts, np.ones(2), np.array([1.0, 0.0]), gamma=[1.0])


@pytest.fixture(scope="module")
def gas_inputs(tmp_path_factory):
    work = tmp_path_factory.mktemp("meridian")
    subprocess.run(
        [
            os.getenv("CXX", "c++"),
            "-std=c++17",
            "-O2",
            "-fPIC",
            "-shared",
            str(ROOT / "sim/meridian.cpp"),
            "-o",
            str(work / "meridian.so"),
        ],
        check=True,
    )
    # Synthetic cross sections for accounting only. Thresholds in eV.
    sigma = np.zeros((70001, 50))
    sigma[:, 0:2] = 0.12
    sigma[1800:, 6] = 0.10
    sigma[2200:, 47] = 0.09
    sigma.tofile(work / "wide.bin")
    loss = np.full(48, 18.0)
    loss[45:] = 22.0
    loss.tofile(work / "loss.bin")
    yield work
    native.cache_clear()


def test_monte_carlo_counts_and_custom_cuts(gas_inputs):
    p = resolved("pair", 1.4, 0.17, True, 2)
    intervals = np.array([0.0, 0.43, 1.4, 1.56, 4.0])
    for sign in (1, -1):
        args = dict(
            repeat=24,
            rings=4,
            cuts=intervals if sign > 0 else None,
            images=True,
            stop=6000,
        )
        x, b, maps = p.track(gas_inputs, 38.0 * sign, 20.0, **args)
        assert x.shape == (24, 4, 32)
        np.testing.assert_array_equal(b.sum(2) + x[:, :, 28:30].sum(2), x[:, :, 3])
        np.testing.assert_array_equal(x[:, :, [0, 1, 2, 8, 12]].sum(2), 1 + x[:, :, 3])
        assert x[:, :, 8].sum() + x[:, :, 29].sum() == 0
        assert x[:, :, 10].max() < 1.0e-8
        assert x[:, :, 3].sum() > 0 and x[:, :, 5].sum() > 0
        np.testing.assert_array_equal(maps.sum((1, 2)), x[:, :, [5, 3]].sum((0, 1)))
    with pytest.raises(ValueError):
        p.track(gas_inputs, 38.0, 20.0, rings=3, cuts=intervals)
    with pytest.raises(ValueError):
        p.track(gas_inputs, -38.0, 20.0, rings=4, cuts=intervals)
    with pytest.raises(ValueError):
        p.track(gas_inputs, 3.0, -20.0)
    with pytest.raises(ValueError):
        domain(solve(NOMINAL, h=0.2)).track(gas_inputs, 200.0, 20.0)


def test_pcb_locations_and_scale():
    from cad.annular_cam import FACES, LINES, VIAS, PTH, sheet

    assert len(VIAS["G"]) == 6
    assert FACES[0][2] + NOMINAL.slot == FACES[1][1]
    assert FACES[2][1] - FACES[1][2] == pytest.approx(0.20)
    for k in ("Q", "R"):
        assert LINES[k][0] == VIAS[k][0]
        r = abs(LINES[k][0][0])
        assert max(2.50 - r, r - 4.0) - PTH / 2 >= 0.149
    tree = ElementTree.fromstring(sheet())
    assert tree.attrib["width"] == "210mm" and tree.attrib["height"] == "297mm"
    assert tree.attrib["viewBox"] == "0 0 210 297"


def test_rear_trace_projection_and_slot_refinement():
    from sim.annular_route import fractions, circle, samples

    r = np.linspace(0.0, 8.0, 100001)
    a, g = fractions(r)
    for d in (1.6, 4.3):
        density = circle(r, d, 0.35)
        assert np.trapezoid(density * r * 2 * np.pi, r) == pytest.approx(
            np.pi * 0.35**2, rel=1.0e-5
        )
    assert a.max() < 0.5 and g.min() >= 0.0
    # An independent Cartesian integration of the trace in the shield.
    y = np.linspace(-0.15, 0.15, 3000)
    for i, d in enumerate((1.6, 4.3)):
        outer = np.sqrt(8.0**2 - y * y)
        start = d + np.sqrt(0.35**2 - y * y)
        area = np.pi * 0.35**2 + np.trapezoid(outer - start, y)
        assert np.trapezoid(a[i] * r * 2 * np.pi, r) == pytest.approx(area, rel=1.0e-5)
    c, w = samples(0.16, True, levels=3)
    for u in (c, w):
        assert u["resid"] < 1.0e-8
        assert u["low"] < u["delta"] < u["high"] < 2.0
        assert u["bottom"] > 15.0
    assert w["base"] < 0.0 < c["base"]
