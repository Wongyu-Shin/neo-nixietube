"""Independent checks for the two-plate instrument and its moving boundary."""

from dataclasses import replace
import numpy as np
import pytest

from sim.rings import Mask, Readout, normalize
from sim.ring_design import design, departure, static_error, Budget, wet, _collapse
from sim.ring_bend import bend
from sim.ring_clock import Clock, Segment, bound, grid, replay, example, DATES


@pytest.fixture(scope="module")
def sensor():
    return Readout(design(slot=0.02, level=1.5))


def test_receding_contact_is_not_constant_angle():
    c = design()
    first = departure(c)
    assert first == pytest.approx([2.21123, 2.20052], abs=2e-5)
    r0 = c.state(c.start)["points"][[0, -1], 0]
    for h, locked in [
        (2.1, (True, True)),
        (2.21, (True, False)),
        (2.3, (False, False)),
    ]:
        state = c.state(h)
        r = state["points"][[0, -1], 0]
        a = np.array([state["theta"], state["top"]])
        assert np.all(r <= r0 + 1.0e-8)
        assert np.array_equal(np.isclose(r, r0, rtol=1.0e-8), locked)
        assert np.max(abs((r0 - r) * (a - c.angle))) < 1.0e-7
    with pytest.raises(ValueError):
        replace(c, lower=Mask(inner=1.26)).check()


def test_green_identity_and_reciprocity(sensor):
    d = sensor
    np.testing.assert_allclose(d.F, d.F.T, atol=1e-9)
    np.testing.assert_allclose(d.W.sum(axis=1), 1, atol=1e-9)
    np.testing.assert_allclose(d.F.sum(axis=1), 0, atol=1e-9)
    np.testing.assert_allclose(d.identity, d.whole, atol=1e-8)
    np.testing.assert_allclose(
        d.areas, np.pi * (d.mesh.old**2 - d.mesh.cur**2), atol=1e-8
    )
    for sigma, p in [((-6.0, 3.0), 20.0), ((4.0, -5.0), -30.0), ((0.0, 0.0), 10.0)]:
        q = d.charge(sigma, p)
        np.testing.assert_allclose(d.direct(sigma, p), q, atol=3e-9)
        assert abs(q.sum() + p) < 3e-9
    with pytest.raises(ValueError):
        normalize(np.zeros((6, 6)), d.full, d.kappa)


def test_static_bound_contains_perturbed_recovery(sensor):
    d = sensor
    b = Budget()
    err = static_error(d, b, separate=True)
    assert np.all((err >= static_error(d, b) - 1e-10) & (err < 0.35))
    rng = np.random.default_rng(7)
    sign = lambda size: rng.choice([-1.0, 1.0], size=size)
    ec = b.f * 0.001
    for _ in range(240):
        sigma = sign(2) * b.sheet
        q = d.charge(sigma, sign(1)[0] * b.precharge) + b.q * sign(6)
        f = d.F + ec * sign((6, 6))
        t, _ = normalize(f, d.full, d.kappa)
        full = wet(d)
        full[:3, 0] += ec * sign(3)
        full[3:, 1] += ec * sign(3)
        H = (full - _collapse(d.F) - ec * sign((6, 2))) / (
            d.kappa * (1 + b.gain * sign(1)[0])
        )
        estimate = np.linalg.solve(t @ H, -t @ q)
        assert np.all(abs(estimate - sigma) <= err)
    pinned = Readout(replace(design(), height=2.05))
    np.testing.assert_allclose(pinned.areas, 0, atol=1e-10)


def test_deflection_against_uniform_pressure():
    r = 5.0
    load = 100.0
    p = bend(r, 0.1, 2.0, 0.0, 0.0, background=load, membrane=False)
    x = np.linspace(0.0, r, 21)
    w = load * (r * 0.001) ** 4 / (64 * p["D"]) * 1000
    np.testing.assert_allclose(p["curve"](x), w * (1 - (x / r) ** 2) ** 2, atol=1.0e-10)
    with pytest.raises(ValueError):
        bend(r, 0.1, 5.0, 0, 0)


def test_monotone_clock_and_hold(sensor):
    clock = Clock(sensor.mesh.cell, step=0.05)
    seg = Segment(sensor, clock)
    seg.cross = sum(Segment(sensor, clock, 1, 0).cumulative(np.inf, 1))
    p, n = seg.cumulative(np.inf, 1)
    a, w = seg.quadrature(5.0)
    fast, b = seg.quadrature(20.0, 2.0)
    np.testing.assert_allclose(a / 4 + 2, fast)
    assert w.sum() == pytest.approx(p - n, abs=1e-10)
    assert b.sum() == pytest.approx(
        sensor.T[0] @ sensor.field[:, :6].T @ sensor.track[:, 0], abs=1e-9
    )
    assert np.all(seg.cumulative(1.9, 20.0, 2.0) == 0)
    leading = seg.prompt(0.002, 20.0, 0.0)

    def kernel(age):
        p, n = seg.cumulative(age, 20.0)
        return p - n

    assert 8 * kernel(0.001) - kernel(0.002) == pytest.approx(leading, rel=2e-7)
    rows, box = replay([seg], [5.0, 20.0, 50.0], grid(96))
    truth = example(DATES)
    assert len(rows) == 3 and np.isposinf(box[0, 1])
    assert np.all((box[:, 0] <= truth + 1e-7) & (box[:, 1] >= truth - 1e-7))


def test_contradictory_records_do_not_create_an_estimate():
    x = np.array([[0.0, 0.05, 0.3, 1.0]] * 2)
    edges = np.array([0.0, 0.01, 1.0, np.inf])

    def solve(time):
        return bound(x, 0 * x, np.array([1.0, 20.0]), 0.01, edges, [time], x[:, 1])

    assert np.isnan(solve(0)).all()
    with pytest.raises(ValueError):
        solve(0.03)
