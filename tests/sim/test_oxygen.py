import numpy as np
import pytest
from sim.oil_oxygen import BANDS, RING, C0, NM_PER_UM, Trial, FilmTransport


def test_inventories_and_annuli():
    assert 2.60 < C0 < 2.63 and 0.064 < NM_PER_UM < 0.065
    # Air-saturated oil in the nominal glass cell (4 mm spherical drop).
    n = C0 * (20 * 14 * 9 - 4 * np.pi * 2**3 / 3) * 1e-9
    assert n == pytest.approx(6.508e-6, rel=0.001)
    for i, w in enumerate(BANDS):
        a = FilmTransport(Trial(ring=i))
        assert a.surface == pytest.approx(2 * np.pi * RING * w, rel=1.0e-10)
        assert np.sum(a.weights) == pytest.approx(1.0)
        assert np.min(np.diff(a.e)) > 0


@pytest.mark.parametrize("flow", ["plug", "no-slip"])
def test_free_stream_survives_moving_nonuniform_mesh(flow):
    a = FilmTransport(Trial(rate=0.0, flow=flow, levels=7, dr=2.0))
    c = np.ones((a.nr, a.L))
    h = 2 + 1.7 * np.sin(a.r * 0.015)
    for mult in (1.2, 0.35, 0.51, 0.91, 2.0, 3.0, 0.1):
        v = h * mult + 0.1
        c, inc = a.step(h, v, c, 0.005)
        np.testing.assert_allclose(c, 1.0, rtol=1.0e-9)
        assert inc.sum() == 0.0
        h = v


def test_fixed_slab_matches_exact_one_absorbing_one_reflecting():
    # Bulk at r=RING is many diffusion lengths from the outer reservoir.
    # Compare the integrated amount per area, as an equivalent oil depth.
    H, D = 1.5, 2000.0
    f = FilmTransport(Trial(active="all", levels=24, dr=1.5, diff=D, dt=0.008))
    axis = np.linspace(0, 1350, 24)
    t = np.r_[0.0, 0.0001, 0.0003, 0.0006, 0.001]
    trace = f.run((axis, t, H * np.ones((len(t), len(axis)))), t)
    k = np.arange(1.0, 400.0, 2)
    for v in trace[1:]:
        exact = H * (
            1
            - 8
            / np.pi**2
            * (np.exp(-(k**2) * np.pi**2 * D * v["t"] / (4 * H**2)) / k**2).sum()
        )
        assert v["depth"] == pytest.approx(exact, rel=0.004)
        assert abs(v["error"]) < 1.0e-9


def test_rate_and_dissolved_pool_limits():
    # A finite reaction velocity bounds the access rate by k C0 A.
    w = Trial(ring=1, levels=4, dr=1.0, rate=20.0)
    f = FilmTransport(w)
    r = np.linspace(0, 1430, 31)
    t = np.r_[0.0, 0.001, 0.01, 0.1]
    h = np.full((4, len(r)), 0.6)
    for rec in f.run((r, t, h), t):
        assert rec["depth"] <= rec["t"] * w.rate
        assert 0 <= rec["center"] <= 1.00000001
        assert rec["nm"] == pytest.approx(rec["depth"] * NM_PER_UM)
    for kwargs in [
        dict(dr=0.0),
        dict(levels=0),
        dict(ring=2),
        dict(diff=0.0),
        dict(rate=-1),
    ]:
        with pytest.raises(ValueError):
            Trial(**kwargs)
