"""Independent contact, geometry and wiring checks for the external reader."""

from dataclasses import replace
from io import BytesIO
from zipfile import ZipFile
import numpy as np
import pytest
from scipy.integrate import quad

from sim.rim_board import Board, pattern, radial, challenge
from sim.rim import refined
from sim.rim_bounds import exposed
from sim.glass_history import cumulative, integrate_lower
from cad import board_cam


@pytest.fixture(scope="module")
def trial():
    return refined(replace(pattern(1.25), height=1.08), 8, 0.014, False, True, Board())


def test_ring_geometry_and_admittance(trial):
    assert len(list(challenge())) == 446
    assert np.allclose(
        pattern().lower.edges().ravel(), [3.60, 3.80, 4.38, 4.58, 5.18, 5.38]
    )
    assert max(abs(trial.F.sum(axis=0))) < 1e-7
    assert trial.F == pytest.approx(trial.F.T, abs=1e-7)
    assert trial.F[0, 0] == pytest.approx(9.1398, abs=0.002)
    assert trial.F[1, 1] == pytest.approx(5.2214, abs=0.002)
    assert trial.T[0, 0] == pytest.approx(-trial.F[1, 3] / trial.F[0, 3])
    assert trial.T[0, 1] == pytest.approx(1.0)
    assert min(np.linalg.eigvalsh(trial.F)) > -1e-7


def test_clearance_and_reciprocity(trial):
    r, z = exposed(trial, 0)
    w = z @ trial.T[0]
    v = radial(trial)
    assert v["minimum"] == 0.0 and v["minus"] == 0.0
    assert v["lower"][10] == pytest.approx(0.28024, abs=0.00015)
    assert np.all(np.diff(v["lower"]) > 0)
    assert np.isclose(v["area"], cumulative(r, w, 2000))
    # Compare the independent 24-point Gaussian calculation with adaptive integration.
    for j, val in enumerate([1.0, 5.0, 11.0, 200.0]):
        area = quad(
            lambda x: (
                np.interp(x, r, w) * 2 * np.pi * x * np.exp(-(x - r[0]) * 1e3 / val)
            ),
            r[0],
            r[-1],
            epsabs=1e-11,
            points=r[1:-1],
            limit=len(r) * 2,
        )[0]
        assert 6 * area == pytest.approx(v["lower"][[0, 4, 10, 18][j]], abs=1e-8)


def test_no_time_interpolation(trial):
    r, w = exposed(trial, 0)
    prefix = cumulative(r, w @ trial.T[0], np.arange(181))
    a = integrate_lower(
        prefix, [25.0, 50.0, 100.0], [4.0, 7.0, 15.0], lambda t: np.exp(-t / 100)
    )
    b = integrate_lower(prefix, [50.0, 100.0], [7.0, 15.0], lambda t: np.exp(-t / 100))
    c = integrate_lower(
        prefix, [25.0, 50.0, 100.0], [4.0, 7.0, 15.0], lambda t: np.exp(-t / 100), 5.0
    )
    assert a > b > 0
    assert c / a == pytest.approx(np.exp(-0.05))
    assert b == pytest.approx(
        prefix[7] * np.exp(-0.5) + (prefix[15] - prefix[7]) * np.exp(-1.0)
    )
    with pytest.raises(ValueError):
        integrate_lower(prefix, [10, 10], [3, 5], lambda t: t)
    with pytest.raises(ValueError):
        cumulative(r, -(w @ trial.T[0]), np.arange(10))
    x = np.array([1.0, 2.0, 5.0])
    assert cumulative(x, x, 500) == pytest.approx(2 * np.pi * (1.5**3 - 1) / 3)


@pytest.mark.parametrize("economy", [False, True])
def test_independent_read_of_artwork(economy):
    pytest.importorskip("gerbonara")
    from cad.board_check import check, read

    buf = BytesIO()
    with ZipFile(buf, "w") as f:
        for name, body in board_cam.art(economy).items():
            f.writestr(name, body)
    with ZipFile(buf) as f:
        layers = read(f)
    p = check(layers, economy)
    assert p["front_gap"] == (0.17 if economy else 0.20)
    assert p["annular"] == (0.17 if economy else 0.19)
    assert sorted(map(len, p["nets"])) == [1, 1, 2, 4]
    assert p["rear_gap"] == 0.25
    # A copper bridge across the sense and guard must be rejected.
    from shapely import box

    bad = dict(layers, gtl=layers["gtl"].union(box(19.96, 15.01, 20.7, 15.21)))
    with pytest.raises((AssertionError, ValueError)):
        check(bad, economy)
