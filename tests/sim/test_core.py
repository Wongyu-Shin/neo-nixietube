"""Independent checks for potentials, variational work and charge readout."""

import csv
import json
from dataclasses import replace
from pathlib import Path
import shutil
import numpy as np
import pytest
from scipy.integrate import quad

from sim.core_amp import (
    Probe,
    check,
    digitize,
    inputs,
    integral,
    netlist,
    phase_scan,
    response,
)
from sim.core_certificate import read as read_test, verify, prism, SCALE, UNITS, touches
from sim.core_mesh import Sample, AIR, GLASS
from sim.core_work import TestFunction as Trial, gravity, angle, prices
from sim.core_field import Solver, Trail, stiffness
from sim.core_inverse import transfer, blocks, matrices, traces
from sim.core_report import APP, LAB
from sim.core_runs import STAGES, coax
from sim.core_sign import past_limits
from sim.gallium import EPS0


def data(k):
    return json.loads((APP / (k + ".json")).read_text())


def test_linear_tetrahedra_are_positive_and_exact_for_affine_fields():
    p = np.array(
        [
            [0.0, 0.0, 0.0],
            [2.0, 0.0, 0.0],
            [0.3, 2.0, 0.0],
            [-0.7, 0.1, 1.0],
            [0.0, 0.0, -2.0],
        ]
    )
    cells = np.array([[0, 1, 2, 3], [0, 2, 1, 4]])
    eps = 7.2
    k, vol = stiffness(p, cells, np.array([GLASS, AIR]), eps)
    a = k.toarray()
    assert np.max(abs(a - a.T)) < 1e-14
    assert np.max(abs(a @ np.ones(5))) < 1e-14
    assert np.linalg.eigvalsh(a)[1] > 1.0e-5
    assert vol[GLASS] == pytest.approx(4 / 6)
    b = np.array([1.12, -2.05, 4.83])
    y = p @ b + 0.813
    assert y @ a @ y == pytest.approx(2 * EPS0 * (4 * eps + 8) / 6 * (b @ b))
    with pytest.raises(ArithmeticError):
        stiffness(p, cells[:, [0, 2, 1, 3]], np.array([AIR, AIR]), eps)


def test_geometry_checks_and_coaxial_pairs():
    for kw in [
        dict(core_z=0.151),
        dict(eccentric=0.11),
        dict(centre=45.0),
        dict(opening=99.0),
        dict(x=45.0),
        dict(wall=0.9),
        dict(wire=0),
    ]:
        with pytest.raises(ValueError):
            Sample(**kw)
    p = Sample()
    left, right = coax(p)
    assert left == right == pytest.approx(4 * np.pi * EPS0 * 38.4 / np.log(2))
    assert min(coax(replace(p, core_z=-0.08))) > left
    assert np.array_equal(coax(replace(p, sensor="empty")), [0.0, 0.0])
    assert len(set(item for gen in STAGES.values() for item in gen())) == 990


def test_moving_charge_direct_and_reciprocal_solutions():
    pytest.importorskip("tetgen")
    pytest.importorskip("pyamg")
    s = Solver(Sample(h=0.30, x=7.0))
    t = Trail(s, pitch=0.25, n=12)
    rng = np.random.default_rng(9131)
    src = t.rhs(rng.normal(size=t.x.shape))
    body = 17.0
    u, q, en = s.replay(src, body)
    assert q["drop"] == pytest.approx(body, abs=1.0e-7)
    assert sum(q.values()) + src.sum() == pytest.approx(0.0, abs=2.0e-7)
    assert en == pytest.approx(
        0.5 * (src @ u + body * u[s.nodes["drop"][0]]), rel=1.0e-8
    )
    for key in ["cage", "wire", "right", "left"]:
        w, b = s.weight(key)
        assert q[key] == pytest.approx(-(w @ src + body * b), abs=1.0e-7)
        assert max(s.errors) < 2.0e-9
    c, b = s.weight("wire")
    r, d = s.weight("right")
    assert max(abs((d * c - b * r)[s.nodes["drop"]])) < 1.0e-12
    lo, hi = past_limits(s, (d * c - b * r) / (d + b), 7.0)
    assert lo >= -1.0e-4 and 0.1 < hi < 0.4


def test_inverse_detects_rank_and_nuisance_charge():
    rng = np.random.default_rng(43)
    h = rng.normal(size=(180, 61))
    k = rng.normal(size=(180, 60))
    a = blocks(k, [-30, -10, -5, 0, 5, 10, 30])
    d, _ = transfer(h, a)
    assert np.max(abs(d @ h)) < 1.0e-11
    assert np.max(abs(d @ a - np.eye(6))) < 1.0e-11
    y = np.sign(d[4]) * 0.01
    assert (d @ y)[4] == pytest.approx(abs(d[4]).sum() * 0.01)
    with pytest.raises(ValueError):
        transfer(h, h[:, :4])
    with pytest.raises(ValueError):
        blocks(k, [-30, 0, 0, 30])
    with pytest.raises(ValueError):
        matrices([])
    with pytest.raises(ValueError):
        traces([], np.ones(61))


def test_analytic_trial_integrated_without_its_primitive():
    f = Trial()
    for er in [1.0, 4.6, 7.2, 9.0]:
        norm = f.norm(er)
        assert f.trace(f.inner, er) == pytest.approx(0.0)
        assert f.trace(1.0, er) == pytest.approx(1.0)
        vals = [(f.inner, f.bore, 1), (f.bore, 1.0, er)]
        radial = sum(
            quad(lambda r: e * r * f.trace(r, er) ** 2, a, b)[0] for a, b, e in vals
        )
        tang = sum(
            quad(lambda r: 1 / (e * r * f.resistance(er) ** 2), a, b)[0]
            for a, b, e in vals
        )
        assert radial == pytest.approx(norm["radial"], abs=1.0e-12)
        assert tang == pytest.approx(1.0 / f.resistance(er), abs=1.0e-12)
        assert f.minimum(er, 3.02)["minimum"] > 0
    assert f.norm(7.2)["pF"] == pytest.approx(3.303821296, abs=1.0e-8)
    with pytest.raises(ValueError):
        Trial(inner=0.6)
    with pytest.raises(ValueError):
        Trial(up=7.2)
    assert gravity(0) == 0 and gravity(90) == pytest.approx(129447780.0)
    assert angle(gravity(15, 1)) == pytest.approx(15.0)
    assert angle(gravity(90, 1) + 1) is None
    with pytest.raises(ValueError):
        prices(np.array([0, 1, 2]), np.array([0, 2, 3]), 1.3)


def test_trial_prism_gradient_exact_for_linear_potential():
    # Triangle (0,0),(2,0),(0,3) extruded 5 um. f=(2x+3y-4z+90)/100.
    dy, dz = (2, 0, -2), (-3, 3, 0)
    v = [9000, 9600, 7800]
    w = [q + 1000 for q in v]
    got = prism(6, dy, dz, 5, v, w) / UNITS
    assert 0 <= got - 15 * 29 / 1.0e4 < 1.001 / UNITS
    assert prism(6, dy, dz, 5, [SCALE] * 3, [SCALE] * 3) == 0
    assert touches([(-2, -1), (2, -1), (0, 2)], 0)
    assert touches([(-4, 1), (5, 1), (0, 8)], 1)
    assert not touches([(-4, 2), (5, 2), (0, 8)], 1)


def test_proof_replays_and_rejects_damaged_geometry_or_boundary():
    item = read_test(LAB / "metal-core-witness.json.gz")
    result = verify(item)
    assert result == data("certificate")
    assert result["prisms"] == 65100
    assert result["lower"] > result["gravity"] + 2.0e6
    assert result["lower"] / 1.0e6 == pytest.approx(132.011835, abs=1.0e-5)
    with pytest.raises(ValueError):
        verify({**item, "faces": item["faces"][1:]})
    item["values"][-1][0] = 1
    with pytest.raises(ValueError):
        verify(item)


@pytest.mark.parametrize("profile", ["pair", "uniform"])
def test_two_front_ends_and_converter(profile):
    k, patterns = inputs()
    y = patterns[profile]
    p = Probe()
    t, vs, dev = response(p, k, [y])
    v = vs[0]
    assert dev[0] < 4.0e-6
    assert np.min(np.linalg.eigvalsh(k)) > 3.0
    for j in [0, 1]:
        integral_q = p.c * v[:, j] + p.conductance * integral(t, v[:, j])
        assert max(abs(integral_q[:1921:32] - y[:, j])) < 0.0007
    scan = phase_scan(p, t, v, y, 650)
    assert scan and scan["C30"] < 0.005
    if profile == "pair":
        assert scan["R7"] < 0.018
        assert v[37 * 32, 0] * p.c > 0 and y[37, 0] < 0
    assert digitize(p, t, v[:, 0] + 3.0, 0) is None
    with pytest.raises(ValueError):
        digitize(p, t, v[:, 0], 0, clock=-1.0)
    with pytest.raises(ValueError):
        response(p, k, [y[2:]])
    body = netlist(p, k[37], y)
    assert "I0 0 n0 PWL" in body and "Ccross n0 n1" in body
    assert body == (LAB / f"metal-core-{profile}.cir").read_text()
    if exe := shutil.which("ngspice"):
        check_result = check(p, k[37], y, body, Path(exe))
        assert check_result["volts"] < 2.0e-5 and check_result["pC"] < 0.001


def test_constant_uncompensated_leakage_uses_elapsed_time():
    k, _ = inputs()
    p = Probe()
    t, v, _ = response(p, k, [np.arange(61)[:, None] / p.speed * np.array([2, -2])])
    for j, sign in enumerate((1, -1)):
        z = v[0, :, j]
        q = p.c * z + p.conductance * integral(t, z)
        assert q[60 * 32] == pytest.approx(sign * 1.2, abs=4.0e-6)


def test_field_map_and_independent_sign_totals():
    with (LAB / "metal-core-sections.csv").open() as file:
        records = list(csv.DictReader(file))
    assert len(records) == 12
    assert {(r["probe"], float(r["x_mm"]), r["profile"]) for r in records} == {
        (s, x, p)
        for s in ("window", "whole", "empty")
        for x in (7.0, 30.0)
        for p in ("uniform", "pair")
    }
    assert len(data("fields")) == 9
    for d in records:
        assert float(d["U_pJ"]) >= 0
        assert (
            abs(sum(float(d[k]) for k in ("C_pC", "L_pC", "R_pC", "shell_pC"))) < 1.0e-5
        )
    for kind in ("soda", "af"):
        r = data("audit")[kind]
        assert max(t["high"] for t in r["groups"]) <= 0.40
        assert min(t["low"] for t in r["groups"]) >= 0.13
        assert r["minimum"] >= 0 and r["peak"] <= 1
        assert max(r["inverse"]["window"][-1]["errorPerPC"]) < 12.0
        assert r["guard"][0] < 2.0e-4 and r["guard"][1] < 2.0e-6
