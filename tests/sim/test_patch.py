"""Conservation, independent inverse checks and physical units for the short track."""

from types import SimpleNamespace

import numpy as np
import pytest
from scipy.linalg import expm

from sim.gallium import EPS0, drop
from sim.patch import Board, mask, solve, lattice_energy
from sim.patch_rate import clock, interval, BOARDS
from sim.reader_check import ratio_bound, merge, floor
from sim.track_reader import advance, footprints, direct, response, weighting
from sim.sliding import Grid, Pose


def test_square_work_agrees_with_full_volume(tmp_path):
    board = Board(half=12, side=7, above=7, below=4)
    grid = board.domain()
    shape = drop(0.5, "soda")
    assert not mask(grid, board, -6, shape).any()
    with pytest.raises(ValueError):
        mask(grid, board, 0.01, shape)
    origin = solve(grid, board, 0, shape)
    moved = solve(grid, board, 2, shape, tmp_path / "two.npz")
    assert origin["area"] == pytest.approx(16)
    assert moved["area"] == origin["area"]
    assert moved["energy"] > origin["energy"] > 0
    assert moved["err"] < 1e-8 and moved["balance"] < 1e-8
    assert 0 < moved["above"] < 1
    with np.load(tmp_path / "two.npz") as read:
        assert not (read["metal"][0] & read["free"]).any()
        assert read["free"].sum() * board.step**2 == pytest.approx(16)
        assert read["gas"].max() < 1e-6


def test_constant_field_energy_in_each_layer():
    m = Board(step=0.2, half=8, side=5, above=8, below=4).domain()
    volts = 3.5 * m.z[:, None, None] * np.ones((1, 6, 7))
    z = (m.z[1:] + m.z[:-1]) * 0.5
    eps = np.where((z < 0) & (z > -m.stack.glass), m.stack.eps, 1.0)
    target = 0.5 * EPS0 * eps * 3.5**2 * 42 * m.step**2 * np.diff(m.z)
    assert np.allclose(lattice_energy(m, volts), target, rtol=1e-12)
    assert np.allclose(lattice_energy(m, volts + 7), target)


def test_clearance_time_and_segment_scaling():
    assert BOARDS["spec"].epsilon == 2
    assert clock(2, 0.08, 0.08) == pytest.approx(25000)
    assert clock(2, 0.08, 20) == pytest.approx(1000 * (0.4 / 20.08 + 1.8 / 20))
    assert clock(0.1, 10, 10) == pytest.approx(10.0)
    assert interval(0, 1, 13)[0] == pytest.approx(5.0)
    assert np.allclose(
        interval(-2, 0.1, 13) + interval(0.1, 2, 13), interval(-2, 2, 13)
    )


def test_resistive_sheet_with_nonzero_system_charge():
    h = np.array([[4.0, 1.0], [1.0, 3.0]])
    s = SimpleNamespace(w=np.array([0.17, 0.35]), cap=2.0, H=h)
    L = np.array([[1.5, -1.0], [-1.0, 1.5]])
    x = np.array([0.4, -0.21])
    output = advance(
        s, [L], 0.016, np.tile(x[:, None, None], (1, 1, 3)), np.full(3, 83.2)
    )
    for j in range(3):
        gen = np.zeros((3, 3))
        gen[:2, :2] = -0.001 * L @ h
        if j == 2:
            gen[:2, 2] = 0.001 * L @ s.w / (2 * EPS0 * s.cap)
        ref = expm(83.2 * gen) @ np.r_[x, 1.0]
        assert np.allclose(output[:, 0, j], ref[:2], rtol=1e-11, atol=1e-12)


def test_bottom_flux_agrees_with_weighting():
    grid = Grid(step=0.4, radius=14)
    mesh = grid.model
    pads = footprints(mesh, 0.2)
    assert np.allclose(pads.sum(axis=(1, 2)) * 0.4**2, 72.0)
    fields = np.stack([weighting(mesh, pad) for pad in pads])
    scene = Pose(grid, 2, factor=False)
    w, zero = response(scene, fields)
    q = np.random.default_rng(9).normal(size=len(scene.free))
    for net in (-8.0, 0.0, 15.0):
        expected = direct(scene, pads, q, net)
        assert np.allclose(w @ q + zero * net, expected, rtol=1e-10, atol=1e-11)


def test_projective_interval_handles_open_denominators():
    assert ratio_bound(np.eye(3), np.array([10, 1, -2]), 0.1) == pytest.approx(
        [0.9 / 10.1, 1.1 / 9.9]
    )
    assert ratio_bound(np.eye(3), np.array([0, 0, 1]), 1.0) == [-np.inf, np.inf]
    assert ratio_bound(np.eye(3), np.array([-2, 0, 0]), 1.0) is None
    assert floor(np.eye(3), np.array([-2, 0, 0])) == pytest.approx(2.0)
    assert merge([[0.3, 0.6], [0.1, 0.25], [0.21, 0.29]]) == [[0.1, 0.29], [0.3, 0.6]]


def test_low_and_high_dose_distance_on_diagonal_matrix():
    from sim.reader_design import distance

    a = np.eye(3)
    delta, small, big = distance(a, a)
    # Compare [90,9] with [90-d,9+d] on H=0.2M.
    assert delta == pytest.approx(3.75)
    assert np.max(abs(a @ small - a @ big)) == pytest.approx(2 * delta)
    assert small[1] / small[0] <= 0.1 + 1e-12 and big[1] / big[0] >= 0.2 - 1e-12


def test_closest_calibration_air_gap_has_a_grounded_boundary():
    from sim.track_reader import bottom_c
    from sim.gallium import Stack
    from sim.pickup3d import Window

    model = Window(0.2, 7, Stack(half=7, glass=1, below=1.3))
    assert bottom_c(model) * (model.z[1] - model.z[0]) == pytest.approx(0.04)
