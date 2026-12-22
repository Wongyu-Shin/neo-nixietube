"""Independent invariants for the sealed, unpowered witness computation."""

from itertools import product

import numpy as np
import pytest
from sim.bounce import Mesh, Vessel, Drop, area_average
from sim.bounce_fit import family, LAYOUTS, layout, optimize, Bounds
from sim.bounce3d import solve, stiffness
from sim.bounce_meter import CASES, Probe, ascent, estimate, simulate, gates, summarize


def test_area_nonuniform_cutoff():
    r = np.array([0.0, 0.127, 0.55, 1.0, 2.0, 3.0, 3.75])
    for end in [0.1, 0.55, 0.955, 2.0, 2.13, 3.75]:
        assert area_average(r, 2 * r + 1, end) == pytest.approx(1 + 4 * end / 3)
    for end in [0, -1, 4]:
        with pytest.raises(ValueError):
            area_average(r, r, end)


def test_source_reciprocity_and_partition():
    rng = np.random.default_rng(76)
    for a, t, flip in [(2.0, 0.75, False), (1.45, 1.25, True), (32.0, 1.0, False)]:
        m = Mesh(Vessel(), Drop(a, t, 1.01), 0.30, flip)
        s, w = m.solution()
        np.testing.assert_allclose(w.sum(axis=1), 1.0, atol=2.0e-12)
        np.testing.assert_allclose(s.C, s.C.T, atol=1.0e-12)
        assert np.linalg.eigvalsh(s.C[1:, 1:]).min() > 0
        assert np.max(abs(s.C.sum(axis=0))) < 1e-11
        load = rng.normal(size=len(m.face))
        volts = rng.normal(size=len(s.metal))
        q = -2.71
        obs, vm, energy = m.direct(q, load, volts)
        np.testing.assert_allclose(
            obs, s.C @ volts - s.metal * q - load @ s.glass, atol=1e-10
        )
        assert abs(obs.sum() + q + sum(load)) < 1.0e-10
        assert energy > 0
        delta = 1.0e-5
        du = m.direct(q + delta, load, volts)[2] - m.direct(q - delta, load, volts)[2]
        assert du / (2 * delta) == pytest.approx(vm - s.metal @ volts, rel=1e-7)
        patch = area_average(s.r, np.eye(len(s.r)), 1.56)
        pair = m.direct(q + 0.25, load - 0.25 * patch, volts)[0] - obs
        np.testing.assert_allclose(pair, 0.25 * s.gain(1.56), atol=1e-10)


def test_hole_has_one_floating_boundary_and_no_hanging_nodes():
    for d in [1.5, 2.0, 14.0, 32.0, 36.0]:
        m = Mesh(drop=Drop(d), h=0.225)
        a = np.sort(
            np.concatenate([m.tri[:, [i, (i + 1) % 3]] for i in range(3)]), axis=1
        )
        edges, count = np.unique(a, axis=0, return_counts=True)
        assert np.max(count) == 2
        e = edges[count == 1]
        outer = np.all(m.index[e] == 0, axis=1)
        metal = np.all(m.index[e] == len(m.cell.names), axis=1)
        axis = np.all(m.p[e][:, :, 0] == 0, axis=1)
        assert np.all(outer | metal | axis)
        assert len(m.p) - len(edges) + len(m.tri) == 1


def test_3d_origin_symmetry_and_convergence():
    m = Mesh(drop=Drop(2.0, 1.25), h=0.28)
    axis = m.solution()[0]
    v = solve(m, 0.0, modes=2)
    assert v.metal == pytest.approx(axis.metal[3:].sum(), abs=1e-11)
    np.testing.assert_allclose(v.face[0], axis.glass[:, 3:].sum(axis=1), atol=1e-10)
    plus = solve(m, 0.5, 3)
    minus = solve(m, -0.5, 3)
    assert plus.metal == pytest.approx(minus.metal, abs=1.0e-10)
    np.testing.assert_allclose(
        plus.face, minus.face * np.array([[1], [-1], [1], [-1]]), atol=1e-9
    )
    np.testing.assert_allclose(plus.cap.sum(), 0.0, atol=1e-11)
    angle = np.linspace(0, 2 * np.pi, 1000)
    low, high = plus.ring_range(2.35)
    for r in np.linspace(0, 2.35, 35):
        y = plus.surface(r, angle)
        assert y.min() >= low - 1.0e-10 and y.max() <= high + 1.0e-10
    assert abs(plus.metal - solve(m, 0.5, 2).metal) < 0.0002
    assert solve(Mesh(drop=Drop(1.45, 1.25, 1.01)), 1).jacobian > 0.20
    with pytest.raises(ValueError):
        stiffness(m, 4.0)


def test_no_unphysical_geometry():
    for c in [Vessel(floor=-0.1), Vessel(view=7.75), Vessel(eps=0.9)]:
        with pytest.raises(ValueError):
            Mesh(c)
    for trial in [Drop(0.95), Drop(2.0, 0.0), Drop(36.5)]:
        with pytest.raises(ValueError):
            Mesh(drop=trial)


def test_robust_weighting_uses_one_signed_patch():
    s = family(radii=(0.98,), h=0.28)
    for name in LAYOUTS:
        o = optimize(s, name)
        assert o and o["lo"] == pytest.approx(1.0)
        w = np.array(o["w"])
        assert np.allclose(w, layout(name) @ o["x"])
        for j, k in product(range(9), repeat=2):
            err = 10 * abs((s.metal[0, j] - s.metal[0, k]) @ w)
            err += abs((s.old[0, j] - s.old[0, k]) @ w).max()
            err += 0.001 * abs((s.cap[0, j] - s.cap[0, k]) @ w).sum()
            err += np.sum(abs(np.array(o["x"]))) * 0.01
            assert 2 * err <= o["floor"] + 1.0e-8
    a = optimize(s, "floor")
    assert a["floor"] <= optimize(s, "disk")["floor"]
    assert optimize(s, "two")["floor"] <= a["floor"] + 1.0e-8
    assert optimize(s, "sleeve", Bounds(incoming=0.1))["floor"] < 0.3


def test_crossing_and_discharge_blind_spot():
    assert ascent(2.0, 0.1) is None
    assert np.all(np.diff(gates()) > 0)
    p = Probe(drive=0.0, rf=1.0)
    byname = {case.name: case for case in CASES}
    for name in ["noStep", "pulse", "negative", "fast", "prior", "strong"]:
        case = byname[name]
        r = simulate(case, p)
        obs = estimate(case, p, r)
        assert np.max(abs(r["pad"] - r["kcl"])) < 1.0e-7
        if name == "noStep":
            assert abs(obs["endpoint"][1]) > 0.10
            assert abs(obs["obs"][1]) < 1.0e-4
        if name == "negative":
            assert obs["endpoint"][1] > 0 and obs["obs"][1] < 0
        if name == "fast":
            assert max(r["q"]) > 0.99 and abs(obs["truth"][1]) < 1.0e-5
        if name == "pulse":
            assert summarize(case, p, r, 16)["fits"]
            assert not summarize(case, p, r, 16, 12)["fits"]
        if name in ("prior", "strong"):
            assert not summarize(case, p, r, 16)["fits"]
