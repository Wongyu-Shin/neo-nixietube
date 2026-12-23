"""Independent geometry, electrostatic, timing and inverse checks for the peel study."""

import csv
import json
import os
from dataclasses import replace
from pathlib import Path
import shutil
import numpy as np
import pytest

from sim import peel_amp as amp
from sim.peel_balance import gradients, modes, energy, check, shape, G
from sim.peel_continuous import Interval, load
from sim.peel_depth import elliptic, axes
from sim.peel_digest import APP, LAB
from sim.peel_eccentric import modal, disk, stiffness
from sim.peel_field import solve, Substrate, Reading, designs
from sim.peel_frames import (
    Shape,
    frusta,
    sides,
    contact,
    motion,
    elapsed,
    scale,
    COUNTS,
)
from sim.peel_hold import fresh, signature, ident, EDGES, CANONICAL
from sim.peel_inverse import demo, bounds, ingest, masks, GRID, kernel
from sim.peel_joint import trial, metric
from sim.peel_read import reject, readout, history, source_charge
from sim.peel_sources import bend, source
from sim.peel_variants import timing


def info(key):
    return json.loads((APP / f"{key}.json").read_text())


def data(key):
    with (LAB / f"metal-peel-{key}.csv").open() as f:
        return list(csv.DictReader(f))


def bridge(n=65):
    z = np.linspace(0, 1.3, n)
    return Shape(z, 1.0 + 0.16 * np.cos(2 * np.pi * z / 1.3), np.zeros_like(z))


def test_media_audit_and_source_integrity(tmp_path):
    assert sum(COUNTS.values()) == 2876
    assert elapsed(2, 260) - elapsed(2, 80) == pytest.approx(120)
    assert elapsed(3, 1150) - elapsed(3, 250) == pytest.approx(600)
    assert elapsed(6, 275) - elapsed(6, 120) == pytest.approx(15.5)
    assert scale(6) == 73
    f = tmp_path / "nx-jung-3.avi"
    f.write_bytes(b"wrong resource")
    with pytest.raises(ValueError):
        source(tmp_path, 1)
    a = info("motion")
    assert [x["firstGap"] for x in a] == [175, 275, 1545]
    assert [len(x["records"]) for x in a] == [43, 289, 251]
    assert a[1]["records"][274]["gap"] == 0
    assert a[1]["records"][275]["gap"] > 0
    assert a[2]["lastSpan"] > 2.8
    assert len(data("side")) == 583
    assert len(data("depth")) == 486
    assert len(data("sensitivity")) == 1080
    assert len(data("edge-tests")) == 126
    a = info("evidence")
    assert sum(len(v["frames"]) for v in a["marks"]) == len(data("edge-frames"))
    assert a["angle"]["scale"] * bend(0) > 60
    with pytest.raises(ValueError):
        bend(90)
    assert [x["growing"] for x in a["sensitivity"]] == [0, 528]


def test_detect_known_edge_and_displacement():
    pytest.importorskip("cv2")
    a = np.full((1080, 1310), 255, np.uint8)
    a[:, 894:965] = 10
    a[:350, 811] = 0
    assert contact(a) == 894
    lo, hi = sides(a[:1], 120)
    assert (lo[0], hi[0]) == (894.0, 965.0)
    with pytest.raises(ValueError):
        contact(np.full_like(a, 255))
    p = np.random.default_rng(77).integers(0, 255, a.shape, dtype=np.uint8)
    q = np.roll(p, (13, 203), axis=(0, 1))
    x, y, c = motion(q, p, 902, 671)
    assert (x, y) == (203, 13)
    assert c > 0.999


def test_deflection_gradients_and_gravity_units():
    p = bridge()
    v, s, m = gradients(p)
    for j, mode in enumerate(modes(p)):
        a, b = [
            energy(replace(p, r=p.r + sign * 1.0e-6 * mode), gamma=1, rho=1.0e6 / G)
            for sign in (1, -1)
        ]
        got = [(a[x] - b[x]) / 2e-6 for x in ("volume", "side", "gravity")]
        np.testing.assert_allclose(got, [v[j], s[j], m[j]], atol=2.0e-8)
    q = check(p)
    assert abs(q["direction"] @ v) < 1.0e-11
    assert q["bounded"] <= q["norm"]
    np.testing.assert_allclose(elliptic(p, p.r)[:3], frusta(p), rtol=1.0e-12)
    z = axes(p, 3.0, 0.12)
    assert elliptic(p, z)[0] == pytest.approx(3.0)
    assert energy(p)["zbar"] == pytest.approx(0.65)


def test_reference_cylinder_and_spherical_segment():
    p = bridge(161)
    cyl = replace(p, r=np.ones_like(p.r))
    np.testing.assert_allclose(frusta(cyl), np.pi * np.array([1.3, 2.6, 1]))
    assert check(cyl, rho=0)["norm"] < 1.0e-11
    result = shape(cyl, rho=0)
    assert result["rms"] < 1.0e-6
    assert result["pressure"] == pytest.approx(624.0)
    R = 1.25
    p = replace(p, r=np.sqrt(R**2 - (p.z - 0.65) ** 2))
    eq = shape(p, rho=0)
    assert eq["rms"] < 0.01
    assert eq["pressure"] == pytest.approx(2 * 0.624 * 1e3 / R, rel=0.0001)
    assert eq["balance"] < 1.0e-6
    assert len([r for r in info("mechanics") if r["model"]]) == 14


def test_radial_integral_and_offset_disk():
    grid = np.linspace(0, 2.5, 32)
    r = np.array([0.0, 0.111, 0.251, 0.8, 1.92])
    mat = np.column_stack((np.ones_like(grid), grid))
    x = Reading(grid, None, mat)
    np.testing.assert_allclose(
        x.primitive(r), np.c_[np.pi * r**2, 2 * np.pi * r**3 / 3], atol=2e-14
    )
    with pytest.raises(ValueError):
        x.primitive([3])
    w = np.zeros((2, len(grid), 2))
    w[0, :, 0] = 1.0
    w[1, :, 1] = grid
    with pytest.raises(ValueError):
        disk(grid, w, r, r * 0.22)  # beyond the 2 mm taper
    z = np.minimum(r * 0.22, 0.06)
    i = disk(grid, w, r, z)
    np.testing.assert_allclose(
        i, np.pi * r[:, None] ** 2 * np.c_[np.ones_like(r), z], atol=1e-12
    )
    with pytest.raises(ValueError):
        disk(grid, w, r, r + 0.1)


def test_fe_mesh_two_independent_solvers_and_invalid_slots():
    pytest.importorskip("gmsh")
    p = bridge(13)
    b = Substrate(h=0.05)
    f = solve(p, b)
    v = f.pads(EDGES)
    np.testing.assert_allclose(v.C, v.C.T, atol=5e-12)
    np.testing.assert_allclose(v.C.sum(1), 0, atol=5e-12)
    np.testing.assert_allclose(v.w.sum(1), 1, atol=5e-12)
    assert (v.C[2:, 1] < 0).all()
    assert np.linalg.eigvalsh(v.C)[1] > 0.01
    assert f.residual < 1e-10
    grid, w, c, j = modal(p, b, 0, 0, order=2)
    np.testing.assert_allclose(c, v.C, atol=2e-11)
    np.testing.assert_allclose(grid, v.grid, atol=1.0e-10)
    np.testing.assert_allclose(w[0], v.w, atol=1.0e-10)
    np.testing.assert_allclose(w[1:], 0, atol=1.0e-10)
    assert j == pytest.approx(1.0)
    for edges in ((0.05,), (0.74, 1.1), (3,), (0.5, 0.51)):
        with pytest.raises(ValueError):
            f.pads(edges)
    with pytest.raises(ArithmeticError):
        stiffness(
            np.array([[1.0, 0], [2.0, 0], [1.0, 1]]),
            np.array([[0, 1, 2]]),
            np.array([1.0]),
            np.array([0, 2, 0]),
            1,
        )


@pytest.mark.parametrize("key", ["moving", "hold", "split", "compact"])
def test_birth_conservation_and_interpolation(key):
    p, r = load(key)
    xx = masks(r, 2)
    np.testing.assert_allclose(xx @ (-np.diff(r * r)), r[0] ** 2 / 2)
    assert (xx >= 0).all()
    assert (xx <= 1).all()
    assert fresh(p, np.inf)[0, 0].sum() == 0
    h = history(info("motion")[1]["records"])
    assert source_charge(h, 275, np.inf)[0] == pytest.approx(np.pi * r[0] ** 2)
    with pytest.raises(ValueError):
        fresh(p, -1)
    q = 1.34 * signature(p, 20)[0]
    dummy = (
        p.c * np.sin(20 * p.time[:, None])
        + np.array([2.0, 1.0, -1.0])
        + p.time[:, None] * np.array([-0.1, 0, 0.11])
    )
    got = reject(q + dummy, p.c, p.time)
    np.testing.assert_allclose(got, reject(q, p.c, p.time), atol=3.0e-11)
    lo, hi = timing(p, [1.0, 20.0, np.inf])
    assert lo[0] < lo[1] < 1.0 < hi[1] < hi[0]
    assert lo[2] == pytest.approx(1.0)
    assert hi[2] == pytest.approx(1.0)
    check = ident(p, CANONICAL)
    free, _ = load("moving")
    u = metric(free.c, free.deposited, trial(p, xx[0] - xx[1]))
    if key in ("hold", "moving"):
        np.testing.assert_allclose(u[0], check["effective"], atol=5.0e-9)
        np.testing.assert_allclose(u[1], check["clock"], atol=5.0e-9)
    direct = signature(p, 20)[0]
    s, w, e = readout(direct, p.c, p.time)
    assert np.sum(w * direct) == pytest.approx(1.0)
    assert e >= 1 / s


def test_table_search_and_stress():
    a = info("electrical")
    counts = [len(list(designs(m))) for m in range(2, 6)]
    assert counts == a["counts"] == [36, 216, 320, 126]
    assert len(data("joint")) == 698 * 16
    assert all(r["best"] == 276 for r in a["geometry"])
    assert len(a["geometry"]) == 23 and len(a["asym"]) == 11
    assert max(abs(r["gain"] - 1) for r in a["geometry"][:4]) < 0.0017
    assert a["asym"][-1]["gain"] == pytest.approx(0.869421, abs=1e-5)
    assert len(GRID) == 57
    assert np.isinf(GRID[-1])
    assert all(w["closed"] for w in info("continuous"))


def test_bounded_lp_and_unseen_density(tmp_path):
    p, r = load("hold")
    y = ingest(LAB / "metal-peel-opposite.csv", p)
    np.testing.assert_allclose(y, demo(p, 1, r=r, reverse=True), atol=1e-10)
    assert not bounds(p, r, y, [20], 0.005, 1)
    w = bounds(p, r, y, [20], 0.005, 2)[0]
    assert w["low"] < 0 < w["high"]
    with pytest.raises(ValueError):
        bounds(p, r, y, [20], -0.01, 1)
    with pytest.raises(ValueError):
        ingest(LAB / "metal-peel-moving.csv", p)
    bad = tmp_path / "invalid.csv"
    bad.write_text(
        (LAB / "metal-peel-example.csv").read_text().replace("80,0.0,", "80,nan,")
    )
    with pytest.raises(ValueError):
        ingest(bad, p)
    w, s = kernel(p, r, 20, 2)
    assert np.linalg.norm(w.mean(0), 1) == pytest.approx(32.08103, rel=0.00001)
    assert s[0] > s[1] > 0.09


@pytest.mark.parametrize("name", ["hold", "moving"])
def test_all_positive_times_and_chord_relaxation(name):
    p, r = load(name)
    v = Interval(p, r, demo(p, 0.05), 0.005, 1)
    for a, b in [(0.01, 0.03), (0.86, 0.89), (0.052, 0.057)]:
        for fun, dev in [(v.kernel, v.error), (v.polynomial, v.power_error)]:
            diff = fun((a + b) / 2) - 0.5 * (fun(a) + fun(b))
            assert np.max(abs(diff) - dev(a, b)) < 1.0e-12
    z = v.solve(all_rates=True)
    assert z["closed"]
    if name == "hold":
        assert 0 < z["outer_low"] <= z["low"] <= 0.05
        assert 0.67 < z["high"] <= z["outer_high"] < 0.68
        assert z["outer_high"] - z["high"] <= 0.001
        assert z["right_rate"] > 1
    else:
        assert (
            z["tail"] == "both"
            and np.isneginf(z["outer_low"])
            and np.isposinf(z["outer_high"])
        )


def test_integrator_with_and_without_clipping():
    p, _ = load("hold")
    p = replace(p, K=np.zeros((len(p.time), 3, 3)))
    y = amp.trace(p)
    a = amp.Amp()
    t, v = amp.response(p, y, a)
    fit, clips = amp.quantize(t, v, p.time, a)
    assert clips == 0
    err = fit - y + y[0] + p.time[:, None] * a.bias * 0.001
    assert abs(err).max() < 0.001
    assert amp.quantize(t, v * 100, p.time, a)[1] > 0
    assert len(data("amplifier")) == 11
    assert float(data("spice")[0]["volts"]) < 2.0e-9
    exe = shutil.which("ngspice")
    if exe:
        _, score = amp.spice(p, Path(exe))
        assert score["volts"] < 2.0e-9


@pytest.mark.skipif(
    not os.environ.get("PEEL_ORIGINALS"),
    reason="Original publisher files not in offline package",
)
def test_movie_input_when_present():
    from sim.peel_sources import CHECK, source, dataset, validate, verify_clock
    from sim.peel_frames import side_series

    root = Path(os.environ["PEEL_ORIGINALS"])
    for key in CHECK:
        source(root, key)
    if shutil.which("ffprobe"):
        for key in range(1, 7):
            assert verify_clock(root, key)["max_error_s"] < 1e-6
    a = validate(*dataset(source(root, "book")))
    np.testing.assert_allclose(a["mae"], info("evidence")["angle"]["mae"], atol=5.0e-8)
    for j, gap in ((1, 175), (2, 275), (3, 1545)):
        assert side_series(root, j)["firstGap"] == gap
