"""Cross-check the passive enlargement, foil equilibrium and gas balances."""

from dataclasses import replace
from math import pi
import json

import numpy as np
import pytest

from sim.loupe_rays import Lens, launch, solve, NG, NO, power
from sim.loupe_eye import mask
from sim.loupe_fold import Reflector, energy, rays
from sim.loupe_desk import pool, score, positions
from sim.loupe_vertical import deformation, HEAD
from sim.loupe_film import Film, equilibrium
from sim.loupe_seal import SEATS, conduit, inventory, load_case, AIR, VM, BASE
from sim.loupe_breath import Path, bottle, trace
from sim.loupe_route import row, LIMIT
from sim.transit_run import WEB


@pytest.mark.parametrize("h", [0.0, 0.25, 0.5, 0.75, 1.0])
def test_thick_cardinal_planes_and_plane_plate(h):
    lens = Lens(fraction=h)
    M = lens.matrix()
    assert np.linalg.det(M) == pytest.approx(1)
    assert M[1, 0] == pytest.approx(-1 / 100)
    assert lens.edge > 0
    v = np.array([[0.00001, 0.0], [0.0, 0.00002]])
    eye = np.zeros_like(v)
    u = launch(v, eye, 350, 44, lens)
    d = solve(v, eye, 350, 44, lens)
    assert d["passed"].all()
    np.testing.assert_allclose(u, d["x"], rtol=1e-8, atol=1e-11)
    at = np.array([1, 44 + 2 / NG + 7 / NO]) @ M
    np.testing.assert_allclose(at, lens.paraxial(44))
    assert lens.separation(44) == pytest.approx(44.5099, abs=1e-4)
    assert (lens.back_focus - 44 - 2 / NG - 7 / NO) > 40


def test_ray_symmetry_loss_and_bounds():
    with pytest.raises(ValueError):
        launch(np.zeros(2), np.zeros(2), 350, 0, Lens())
    with pytest.raises(ValueError):
        Lens(fraction=1.2).profile(2)
    p = np.array([[-2.0, -1], [2.0, 1], [0.0, 0.0]])
    hit = solve(p, np.zeros_like(p), 350, 44)
    assert hit["passed"].all() and hit["miss"].max() < 1e-8
    np.testing.assert_allclose(hit["x"][0], -hit["x"][1], atol=1e-8)
    assert (hit["trans"] > 0).all() and (hit["trans"] < 1).all()
    assert power(1.0, 1.0, 1.0, NG) == pytest.approx(4 * NG / (1 + NG) ** 2)
    d = mask(np.array([44.0]), Lens(), 350, 64, 0.0, 0.0, lift=2.0)
    assert d["mag"][0] == pytest.approx(1.9696, abs=0.0002)


def test_folded_distance_polarization_and_plates():
    m = Reflector()
    a = m.seat(450)
    assert np.hypot(*(a - [65.0, 40.0])) == pytest.approx(385)
    case = pool(m)
    rt = positions(m, case)
    assert len(rt) == 27 and all(k["solved"] for k in rt)
    assert max(d["residual"] for d in rt) < 1e-8
    assert rt[1]["sep"] == pytest.approx(8.7892, abs=1e-3)
    ideal = score(m, case, 0, 100)
    assert ideal["bare"] == pytest.approx(0.10, abs=1e-3)
    assert 0 < ideal["ghost"] < 0.0021 and ideal["kept"] > 0.46
    assert score(m, case, 5, 100)["second"] < 0.01 < score(m, case, 5, 50)["second"]
    for q in rays(m):
        p = energy(q, m, rotation=43, extinction=1, pass_p=1)
        np.testing.assert_allclose(p["raw"], p["power"], atol=1.0e-12)
    # Brewster angle, axial ray and transmission aligned to p.
    b = replace(m, lift=2 * np.degrees(np.arctan(1 / m.index)))
    axis = np.array([[0.0, 0.0, 1.0]])
    field = energy(dict(axis=axis, cos=axis @ b.normal, order=0), b, extinction=1.0e12)
    assert field["R_p"].max() < 1.0e-20 and field["power"].max() < 1.0e-12


def test_clamped_film_exact_bending_and_radial_equivalence():
    film = Film(radius=8.0, initial=0.0, modes=9)
    # Linear clamped circular plate under uniform pressure
    # w=w0(1-r²/a²)², V=pi a² w0/3, P=64 D w0/a⁴.
    w0 = 1.0e-6
    d = deformation(film, pi * film.radius**2 * w0 / 3, m=2, head=0)
    assert d["centre"] == pytest.approx(w0, abs=2e-11)
    assert d["pressure"] == pytest.approx(
        64000 * film.flex * w0 / film.radius**4, rel=5e-4, abs=1e-13
    )
    p = replace(film, initial=0.8, modes=18)
    disk = equilibrium(p, 10.0)
    two = deformation(p, 10.0, m=3, head=0)
    for key in ("centre", "pressure", "slope", "energy", "edgeStress"):
        assert two[key] == pytest.approx(disk[key], rel=0.0006)
    assert two["stiffness"] > 0


def test_vertical_hydrostatic_symmetry_and_clamp():
    f = Film(radius=8, initial=0.8, modes=10)
    eq = deformation(f, 0, m=3)
    assert eq["high"] == pytest.approx(-eq["low"], abs=1e-8)
    assert eq["high"] > 0.01 and abs(eq["pressure"]) < 1e-8
    rev = deformation(f, 0, m=3, head=-HEAD)
    np.testing.assert_allclose(eq["profile"][:, 1], rev["profile"][::-1, 1], atol=1e-8)
    assert eq["profile"][0, 1] == eq["profile"][-1, 1] == 0.0


def test_compare_four_stations_and_fill_tolerance():
    cases = [load_case(s, 18, 12, 3) for s in SEATS]
    assert cases[0]["vm"] > 12 > cases[1]["vm"]
    assert all(
        p["wall"] > 0 and p["gas"] < 101.325 and p["pressure"] < 0 for p in cases
    )
    under = load_case(SEATS[2], 18, 12, 3, fill=-10)
    assert under["vm"] > 1.7 * cases[2]["vm"]
    a, b = conduit(radius=0.3)
    c, d = conduit(radius=0.6)
    assert a == pytest.approx(16 * c) and b == pytest.approx(8 * d)


@pytest.mark.parametrize("s", SEATS)
def test_daily_displaced_oil_and_nonnegative_inventory(s):
    p = Path(s, cells=12, amplitude=5.0, stages=24, leak=0.1, direct=0.3)
    assert p.excess() == pytest.approx(s.increase())
    for phase in np.linspace(0, 1, 25):
        vols = p.boundary(phase)
        assert min(vols) > 0 and sum(vols[1:]) == pytest.approx(s.oil)
    for sink in (False, True):
        z = bottle(p, 30.2, 0.1, 0.8, 10.0, sink)
        assert z["mass"] < 1.0e-7 and z["minimum"] >= -1.0e-8
        if sink:
            assert z["stored"] == 0 and z["capture"] > 0.1 * BASE * 0.28 * AIR / VM
        else:
            assert z["stored"] > 0 and z["capture"] == 0
    # In a closed volume with no initial concentration difference,
    # every layer must preserve the same equilibrium.
    z = bottle(replace(p, amplitude=0.0), 365, 1.0, 1 - AIR, AIR * 1e6)
    assert z["stored"] == pytest.approx(BASE * 0.28 * AIR / VM, rel=1e-8)
    assert z["pressure"] == pytest.approx(101.325, rel=1e-8)


def test_reservoir_bottleneck_and_mixing():
    seat = SEATS[1]
    exposed = Path(seat, exposure=True, cells=24)
    supply = inventory(seat, 1, ambient=True, sink=True)
    assert supply["consumed"] == pytest.approx(21.8, abs=0.001)
    z = trace(exposed, 1, sink=True)
    assert z["capture"] == pytest.approx(0.14759, abs=0.00001)
    pulse = replace(exposed, amplitude=5.0, turns=2, cells=96, stages=96)
    stock = trace(pulse, 30)
    assert stock["stored"] < LIMIT < trace(pulse, 365)["stored"]
    thin = replace(pulse, r=0.15)
    assert trace(thin, 30)["stored"] > 1
    assert trace(replace(thin, amplitude=0.0), 30)["stored"] < 0.02
    assert row(0.65, 3, 5.0, 4.0, 0)["at30"] < LIMIT < row(0.65, 3, 5.0, 4.0, 1)["at30"]
    with pytest.raises(ValueError):
        trace(replace(pulse, r=0), 30)


def test_step_balance_and_cavity_lengths():
    for v in json.loads((WEB / "loupe-pack.json").read_text()).values():
        assert v["gas"] == pytest.approx(3000)
        assert v["length"] == pytest.approx(3.35 + v["turns"] * (2.5 + 11 * pi))
        assert abs(v["delta"]) < 0.003 * v["model"]
        assert abs(v["balance"]) < 1.0e-5
