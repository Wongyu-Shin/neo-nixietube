"""Electrostatic equivalence, leakage, moving boundaries and readout."""

import numpy as np
import pytest
from scipy.linalg import expm
from sim.oil_shutter import score, electrode, window
from sim.vane_report import beam, grip
from sim.vane_relax import Record, certify, minimax, cost, fit
from sim.vane_motion import Drainage
from sim.vane_amp import clock, tail, transfer, SEC, source, inputs
from sim.vane_current import solve, audit
from sim.vane_time import TIME
from sim.distribution import WEB
import json


def test_shutter_operator_and_supports():
    point, g, part, A, k, m, _, _ = score(electrode(pitch=0.30), full=True)
    assert np.allclose(k @ A[:, :2], [0.0, 1.0])
    assert point["noise"] > 0 and point["total"] > point["noise"]
    v = g.basis()[:, 1]
    fake = part[1] @ v
    assert 0.91 < fake.sum() < 0.94
    assert min(fake) > -1.0e-10
    for dz in (0.3, 1.0, 2.0):
        air, S = window(g, dz)
        C = g.G.copy()
        C[: g.n, : g.n] += g.oil()
        C[g.n :, g.n :] += air
        q = np.r_[v, -fake]
        u = np.linalg.solve(C, q)
        assert abs(m @ S[:-1] @ u[g.n :]).max() < 1.0e-10
        assert abs(u[g.n :]).max() < 1.0e-10
        assert q @ u > 0.0
    assert beam(0.1)["sag"] / beam(0.2)["sag"] == pytest.approx(4.0)
    assert 0.0 < grip()["distributed"] < grip()["middle"]
    with pytest.raises(ValueError):
        beam(-1.0)


def test_hidden_source_and_leakage():
    a = Record(electrode(pitch=0.32), 0.30)
    x = a.dry(1.0)
    assert abs(x[:, 1] - x[:, 2]).max() < 1.0e-10
    assert fit(x) is None
    y = a.dry(5.0)
    assert abs(y[:, 1] - y[:, 2]).max() > 0.01
    k = fit(y)
    assert np.allclose(k @ y[:, :3], [0.0, 1.0, 0.0])
    rate, U = a.spectral(5.0)
    assert rate.min() >= 0 and rate.max() <= 1.0 + 1.0e-8
    assert np.allclose(U.T @ a.mat @ U, np.eye(len(U)), atol=1.0e-8)
    assert np.linalg.eigvalsh(a.lateral).min() > 0
    with pytest.raises(ValueError):
        a.spectral(0.0)


def test_field_in_the_moving_frame():
    a = Record(electrode(pitch=0.32), 0.3, 0.0)
    d = Drainage(a, 5.0)
    Y, err = d.run(0.0, TIME[:6])
    assert err < 1.0e-8
    assert np.allclose(Y[:2], a.block(5.0, [0.0]))
    # Independent exponential in ordinary charge coordinates.
    t = 0.1
    C = d.combine(d.base, t)
    L = d.j.copy()
    L[: a.n, : a.n] += d.sample(t)
    from sim.vane_relax import T

    plain = expm(-1.75 / T * L @ np.linalg.inv(C)) @ d.src[:, :2]
    assert np.allclose(plain, d.transfer(d.src[:, :2], t, 1.75), atol=2.0e-9)
    with pytest.raises(ValueError):
        d.sample(-1.0)


def test_minimax_dual_checks_and_current_witness():
    a = Record(electrode(pitch=0.32), 0.30)
    t = TIME[::3]
    states = [a.block(5.0, t), a.block(4.85, t, 0.0001)]
    k, J = certify(states, t)
    full, h = minimax(states, t)
    assert J == pytest.approx(h, abs=3.0e-7)
    assert max(cost(full, m) for m in states) == pytest.approx(h, abs=1.0e-7)
    z, E = solve(states, t, 0.002, 0.0)
    assert E["bound"] == pytest.approx(J, abs=5.0e-7)
    k, penalty = solve(states, t, 0.002, 0.10)
    assert audit(k, t, states, 0.002, 0.10) == pytest.approx(
        penalty["bound"], abs=1.0e-7
    )
    s = k.reshape(-1, 2)
    sign = np.sign(tail(s))
    Q = np.vstack([np.zeros(2), np.cumsum(sign * np.diff(t)[:, None] * 1.0e-4, axis=0)])
    assert k @ Q.ravel() == pytest.approx(penalty["extra"], abs=1.0e-8)
    assert k @ Q.ravel() <= clock(s, t)["area"] * 1.0e-4 + 1.0e-9


@pytest.mark.parametrize("r", [0.1, 1.0, 1000.0, 10000.0])
def test_leaky_charge_amplifier(r):
    c = 22.0
    v, leak = transfer(SEC, c, r)
    current = 0.02
    q = current * SEC
    assert np.allclose(v @ q, current * r * (-np.expm1(-SEC / (c * r))), atol=1.0e-10)
    assert np.allclose((c * v + leak) @ q, q)
    # Verify that subdivision of the exponential integral converges.
    raw = json.loads((WEB / "vane-early.json").read_text())["choices"][0]
    drive, k = source(raw)
    A, _ = inputs(raw)
    assert A.shape[:2] == drive.shape
    assert abs(np.sum(drive * k) - 1.0) < 1.0e-4
    coarse = transfer(SEC, c, r, 0.0)[1]
    fine = transfer(SEC, c, r, 1.0 / 16)[1]
    assert (
        np.max(abs((fine - leak) @ drive))
        <= np.max(abs((coarse - leak) @ drive)) + 1.0e-10
    )
    assert np.allclose(k.sum(axis=0), 0.0, atol=1.0e-10)
