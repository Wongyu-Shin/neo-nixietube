"""Invariant checks for a narrow moving contact and a floating reference."""

from dataclasses import replace

import numpy as np
import pytest

from sim.rim import corner, refined
from sim.rim_bounds import certificate, collision, limit, loading, port, record, upper
from sim.rim_energy import cases, coupon, load, solve
from sim.rim_hidden import (
    best_weights,
    contributions,
    distances,
    footprint,
    gas_response,
    windows,
    witness,
)
from sim.rim_study import candidate, signals, timing
from sim.ring_clock import Segment
from sim.ring_design import REC


@pytest.fixture(scope="module")
def edge():
    return refined(replace(coupon("thin", 1.25), height=2.30), 8, 0.018, both=True)


@pytest.fixture(scope="module")
def pair():
    c = candidate(0.025, 0.20, 0.15, 2.85, 1.5, 5.3)
    return [refined(replace(c, height=h), 8, 0.011) for h in [2.24, 2.26]]


def test_corner_and_power(edge):
    for theta in [60, 90, 121.5, 155]:
        assert corner(theta, 1) == pytest.approx(180 / (360 - theta), abs=1.0e-10)
    for theta, k in [(0, 2), (180, 5), (90, 0.5)]:
        with pytest.raises(ValueError):
            corner(theta, k)
    assert corner(REC, 4.6) == pytest.approx(0.59622667, abs=1.0e-7)
    s = signals(edge, np.array([0.10, 0.2, 1.0, 2.0, 5.0, 1.0e6]), n=18)
    assert np.all(s["free"] >= s["external"])
    assert np.all(s["external"] >= s["best"])
    assert np.max(abs(s["pads"].sum(axis=1))) < 1.0e-9
    slope = np.log2(s["ring"][1] / s["ring"][0])
    assert slope == pytest.approx(1 + corner(edge.angle, 4.6), abs=0.03)


def test_no_hanging_nodes_and_unit_sources(edge):
    m = edge.mesh
    assert edge.closure < 1.0e-8
    assert np.max(abs(edge.field.sum(axis=1) - 1)) < 1.0e-8
    # The faces and radius sequences stay in physical correspondence.
    for i in range(2):
        assert np.allclose(m.points[m.faces[i], 0], m.r[i])
        assert np.all(np.diff(m.r[i]) > 0)
    t = edge.triangles
    p = m.points[t]
    q = p[:, 1] - p[:, 0]
    r = p[:, 2] - p[:, 0]
    assert np.min(q[:, 0] * r[:, 1] - q[:, 1] * r[:, 0]) > 0
    e = np.stack((t, np.roll(t, -1, axis=1)), axis=2).reshape(-1, 2)
    edges, n = np.unique(np.sort(e, axis=1), axis=0, return_counts=True)
    assert max(n) == 2
    boundary = edges[n == 1]
    r = m.points[boundary, 0]
    z = m.points[boundary, 1]
    covered = (
        (m.index[boundary] == 6).all(axis=1)
        | (r == 0).all(axis=1)
        | (r == m.cell.wall).all(axis=1)
        | np.isclose(z, -m.cell.thickness).all(axis=1)
        | np.isclose(z, m.cell.height + m.cell.thickness).all(axis=1)
    )
    assert covered.all()


def test_finite_charge_integrals_and_variational_energy(edge):
    m = edge.mesh
    a = load(edge, np.array([1.0, 5.0, np.inf]))
    assert np.allclose(-a[:, [2, 5]].sum(axis=0), np.pi * (m.old**2 - m.cur**2))
    b = signals(edge, np.array([1.0, 5.0]))
    assert np.allclose(b["free"], -a[:, :2].sum(axis=0), rtol=1.0e-5)
    data = []
    for rear in [-1.0, 5.0, 0.0]:
        v, u = solve(m, a, rear)
        assert np.max(abs(v[m.index == 6])) < 1.0e-10
        assert np.allclose(u, 0.5 * (a * v).sum(axis=0))
        assert np.allclose(a.T @ v, v.T @ a, atol=1.0e-10)
        data.append(u)
    assert np.min(np.diff(data, axis=0)) >= -1.0e-8
    table = cases(edge, [5.0], backs=[5.0])
    assert [x["mode"] for x in table] == ["lower", "both", "opposite"]
    assert table[2]["span"] > table[0]["span"]


def test_step_basis_encloses_times_between_knots(edge):
    grid = distances(18)
    p, n, B, ix = footprint(edge, grid)
    row = dict(positive=p, negative=n)
    for i in (0, 1):
        curve = Segment(edge, timing(edge.mesh.cell, 0.005), i, i)
        for j, T in enumerate(grid):
            c = curve.cumulative(T, 1.0)
            y = edge.field[ix[i], :6] @ edge.T[i]
            assert B[i][j] @ y == pytest.approx(c[0] - c[1], abs=2.0e-8)
    mids = np.sqrt(grid[:-1] * np.minimum(grid[1:], 1e5))
    mids[0] = 0.001
    q, w, _, _ = footprint(edge, mids)
    for sign in (1, -1):
        outer = windows([row], sign=sign)
        new = dict(
            positive=np.concatenate((p[:, :1], q), axis=1),
            negative=np.concatenate((n[:, :1], w), axis=1),
        )
        exact = windows([new], sign=sign, inner=True)
        assert np.max(outer - exact) < 1.0e-8


def test_voltage_dual_and_constructive_example(edge):
    grid = distances(11)
    p, n, B, ix = footprint(edge, grid)
    y, pts, _ = gas_response(edge.mesh, ix, B)
    rec = dict(positive=p, negative=n, probe=pts, spans=y)
    out = windows([rec])
    inside = windows([rec], inner=True)
    v, weights, _ = best_weights(out, y[:, 1:], 10.0, 0.05)
    A = np.vstack((out, np.repeat(np.eye(2), len(grid) - 1, axis=1)))
    assert np.min(weights @ A - y[:, 1:].ravel()) >= -1.0e-10
    assert v == pytest.approx(0.05 * weights[:-2].sum() + 10 * weights[-2:].sum())
    lower, mix = witness(rec, inside, 10.0, 0.05)
    assert 0 < lower <= v + 1.0e-6
    assert np.max(inside @ mix.ravel()) <= 0.05 + 1.0e-8
    # Independently solve Poisson for the witness and include all gas vertices.
    m = edge.mesh
    f = np.zeros((len(m.points), 1))
    for side in range(2):
        f[ix[side], 0] = (1 - 2 * side) * mix[side] @ B[side][1:]
    gas = (m.points[:, 1] >= 0) & (m.points[:, 1] <= m.cell.height)
    span = np.ptp(solve(m, f, 5.0)[0][gas])
    assert lower - 1.0e-7 <= span <= v + 1.0e-7
    with pytest.raises(ValueError):
        contributions(edge, 0, np.array([0.0, 1.0, 2.0]), step=-1.0)


def test_opposing_observations_and_passive_gate(pair):
    rs = [record(x) for x in pair]
    trial = collision(pair, rs)
    assert trial["scale"] < 1 and trial["diff"] < 1e-7
    assert trial["settings"][0, 0] == pytest.approx(trial["settings"][1, 0], abs=1e-7)
    assert np.allclose(trial["charges"].sum(axis=1), -trial["settings"][:, 0])
    assert collision(pair, rs, other=0.0)["scale"] > 1
    solved = certificate(rs, mv=1, inner=True, pair=(0, 1))
    assert solved["ceiling"] < 1.0e-7
    pts = [port(d, r) for d, r in zip(pair, rs)]
    assert limit(pts, 0.10, mv=1)[0] > 0.05
    assert limit(pts, 0.10, mv=3)[0] < 0.05
    assert limit(pts, 1.0, mv=1)[0] < limit(pts, 0.1, mv=1)[0]
    for d, r in zip(pair, rs):
        s = loading(d, 0.0, 0.4)
        assert abs(s["qring"] + d.T[0, 0] * s["qref"]) < 1.0e-7
        assert r.signal.sum() == pytest.approx(0.0, abs=1.0e-8)
        a, b = upper(d)
        assert np.allclose(a.sum(axis=0), b.sum(axis=0))
        assert np.all(np.abs(a).sum(axis=0) <= np.abs(b).sum(axis=0) + 1e-10)
    with pytest.raises(ValueError):
        limit(pts, -1.0)
    with pytest.raises(ValueError):
        certificate(rs, (0, 0))
