"""Verify an area certificate against independent optical calculations."""

import numpy as np
import pytest
from sim import interface
from sim.oil_light import REF, entrance, make, variants
from sim.oil_area import Table, fit, continuous, apply
from sim.oil_box import channel, envelope, EDGES, WIDE, linear_bound


def test_absorption_and_no_oil_limit():
    angles = np.array([70.0, 72.0, 80.0])
    states = [REF] + variants("sobol", 4, 138)
    for pol in ("p", "s"):
        model = make(states, angles, n=5, pol=pol)
        h = np.r_[0.0, 1.0, 10.0, 50.0, 200.0, 300.0, 563.0, 1683.0, 13000.0]
        D = model.value(h)
        assert np.min(D) >= 0 and np.max(D) <= 1.0
        for j, q in enumerate(states):
            ref = interface.read(h[None, :], angles[:, None], pol, q)
            assert abs(D[j] + ref - 1).max() < 1.0e-13
    assert entrance(80.0) == pytest.approx(60.33897, abs=1.0e-5)
    with pytest.raises(ValueError):
        make([REF], [67.0])
    with pytest.raises(ValueError):
        make([REF], angles).tail(10)


def test_curvature_bound_and_single_ray():
    angles = np.array([72.0, 77.0, 80.0])
    light = make([REF], angles, n=1)
    gaps = np.arange(0.0, 6001.0)
    power = light.value(gaps)[0]
    assert np.all(np.abs(np.diff(power, 2)) <= light.limit.T)
    box = tuple((v, v) for v in (633.0, 0.0, 13.5, 1.05, 3.0, 1.82, 1.403, 1.515))
    for j, a in enumerate(angles):
        levels = np.array([0, 5.0, 50.0, 300.0, 560.0, 1200.0, 6000.0])
        fine = np.sort(np.r_[levels, levels + 1.0e-8])
        L, H = channel(a, fine, box, (1,) * 8)
        target = power[j, levels.astype(int)]
        assert np.all(L[::2] <= target)
        assert np.all(H[::2] >= target)
        assert np.all((H - L)[::2] < 2.0e-8)


def test_box_covers_independent_fresnel_values():
    angles = np.array([72.0, 80.0])
    bins = (2, 2, 1, 1, 1, 1, 1, 1)
    q = envelope(angles, bins=bins)
    gaps = np.r_[EDGES[:-1], 0.05, 405.0, 12000.0, 20000.0]
    idx = np.searchsorted(EDGES, gaps, side="right") - 1
    for subset in (0, 1):
        wave, offset, wp, g, thick, n, oil, glass = [s[subset] for s in WIDE]
        ex = interface.Experiment(
            glass=glass, medium=oil, plasma=wp, scattering=g, thickness=thick, oxide=n
        )
        values = 1 - interface.power(
            gaps[None, :], angles[:, None] + offset, "p", wave, ex
        )
        assert (q[:, 0, idx] - values).max() < 1.0e-12
        assert (values - q[:, 1, idx]).max() < 1.0e-12


def test_signed_inequalities_cover_a_mixture_with_exact_contact():
    angles = np.array([72.0, 74.0, 77.0, 80.0])
    model = make([REF], angles)
    levels = np.array([0.0, 0.42, 6.4, 108.0, 342.0, 700.0, 1001.6, 1940.0, 3178.0])
    areas = np.array([0.007, 0.002, 0.005, 0.003, 0.023, 0.16, 0.138, 0.01, 0.45])
    loss = model.value(levels)[0] @ areas
    true = areas[:3].sum()
    s = Table.from_loss(model)
    box = envelope(angles, bins=(4, 1, 1, 1, 1, 1, 1, 1))
    for sign in (-1, 1):
        c, b = linear_bound(box, loss, 10.0, sign)
        assert sign * apply(loss, b, c, sign) >= sign * true
        _, w = fit(s, loss, 10.0, sign=sign)
        _, _, _, alpha = continuous(
            model, w[None, :], np.array([10.0]), np.array([sign])
        )
        assert sign * apply(loss, w, alpha[0], sign) >= sign * true
    with pytest.raises(ValueError):
        linear_bound(box, loss, 11.0)
