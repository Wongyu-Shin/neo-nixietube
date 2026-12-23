"""Independent charge, timing and symmetry checks for the glass cell."""

import numpy as np
import pytest
from sim.oil_shell import Jar, tau
from sim.oil_memory import basis, table_row
from sim.oil_gate import chord, jar, fit, analyze
from sim.oil_filter import Run, timing_kernel


def test_partition_and_energy():
    frame = Jar(pitch=0.30).frame()
    for state in (frame.pose(0.0), frame.pose(28800.0), frame.pose(ball=4.5)):
        w = state.weight()
        assert abs(w.sum(axis=0) - 1).max() < 1.0e-7
        assert np.min(w) > -1.0e-4
        assert np.allclose(state.C, state.C.T)
        q = basis(frame)
        assert np.allclose(q.sum(axis=0), [1.0, 0.0, 0.0])
        s = table_row(state)
        assert np.min(s["energy"]) > 0.0
        assert abs(state.C @ state.potentials(q) - q).max() < 1.0e-7
    assert tau(2.76, 1.0) == pytest.approx(24.437558, rel=2.0e-6)


def test_two_independent_charge_balances_and_lead():
    wall = Jar(pitch=0.30).frame()
    p = wall.pose(3_600.0)
    modes = p.modes()
    q = basis(wall)
    for oil, glass in [(32.0, 32.0), (12.0, 56.0), (120.0, 7.0), (np.inf, np.inf)]:
        end, lead, conduction = modes.step(q, 20.0, oil, glass)
        assert np.allclose(end[-1], np.exp(-20.0 / oil) * q[-1], atol=1.0e-8)
        assert np.allclose(
            end.sum(axis=0), np.exp(-20.0 / glass) * q.sum(axis=0), atol=1.0e-8
        )
        assert np.allclose(lead, -p.weight() @ (end - q) + conduction, atol=1.0e-8)
        if oil == glass:
            assert np.max(abs(lead)) < 1.0e-9
        mid, f, g = modes.step(q, 7.0, oil, glass)
        late, h, j = modes.step(mid, 13.0, oil, glass)
        assert np.allclose(end, late, atol=1.0e-8)
        assert np.allclose(lead, f + h, atol=1.0e-8)
        assert np.allclose(conduction, g + j, atol=1.0e-8)
    with pytest.raises(ValueError):
        modes.step(q, -1.0, 1.0, 1.0)


def test_pass_and_irregular_clock():
    for t in ([1.0, 4.0, 12.0], [12.0, 4.0, 1.0]):
        w = chord(t)
        assert abs(w @ np.asarray(t)) < 1.0e-13 and abs(w.sum()) < 1.0e-13
    with pytest.raises(ValueError):
        chord([2.0, 4.0, 3.0])
    r = Run(jar(pitch=0.32), n=4)
    for t in ([0.0, 0.5, 1.0], [0.0, 0.465, 1.0]):
        w, v = fit(r.ext[::2], t)
        assert np.allclose(w @ v[:, :2], [0.0, 1.0], atol=1.0e-10)
    assert abs(analyze(jar(pitch=0.26))["alias"]) < 0.001


def test_time_perturbation_matches_generalized_eigenproblem():
    r = Run(jar(pitch=0.31), n=6)
    kernel = timing_kernel(r)
    for i, delta in enumerate(r.derivative()):
        assert np.allclose(kernel[i] @ np.diff(r.time), delta[:, :, 0], atol=1.0e-10)
        h = 1.0e-5
        trial, balance = r.exact(
            1.0, 1.0 / h if i == 0 else np.inf, np.inf if i == 0 else 1.0 / h
        )
        ref, _ = r.exact(1.0, np.inf, np.inf)
        assert balance < 1.0e-7
        assert abs((trial - ref) / h - delta).max() < 1.0e-5
