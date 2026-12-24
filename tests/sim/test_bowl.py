"""Independent checks of the motion, images, electric loading and print geometry."""

from dataclasses import replace
import json
import os
from pathlib import Path
import shutil
import numpy as np
import pytest
from sim.bowl_sources import FILES, SIZES, time_ms, steps, fetch, frames, check_clock
from sim.bowl_report import APP, LAB
from sim.bowl_volume import inspect, mesh
from sim.bowl_energy import Setup, advance, G
from sim.bowl_switch import run, scales
from sim.bowl_net import probe
from sim.bowl_forecast import history, prepare
from sim.bowl_drive import drive, slow
from sim.bowl_depth import weights, by_lp, extreme
from sim.bowl_turn import accel_range, check_accel, need, warrant
from sim.bowl_reader import optimal, weights as reader
from sim.bowl_camera import exposures
from sim.bowl_centres import projected, angle, phase
from sim.bowl_aperture import Mirrors, copies, position, meeting, land, disk, R
from sim.bowl_clear import PHONE, query, verify
from sim.bowl_chord import hit, steady
from sim.bowl_gloss import coefficients, layout, evaluate
from sim.bowl_flex import sharpness
from sim.bowl_pair import worst, landmarks


def sample(key):
    return json.loads((APP / (key + ".json")).read_text())


def setup():
    model = sample("model")
    row = next(
        q
        for q in model["variants"]
        if q["case"] == "main" and q["law"] == "both" and q["until"] == 69
    )
    s = model["setup"]
    return Setup(**{field: s[field] for field in Setup.__annotations__}), np.asarray(
        row["pars"]
    )


def test_sequence_is_not_uniform_container_time():
    m = sample("arc")
    assert sum(n[0] for n in SIZES.values()) == 1352
    assert tuple(np.diff(steps(np.arange(5)))) == (1, 1, 2, 1)
    assert len(m["points"]) == 97
    for t in m["points"]:
        assert t["ms"] == time_ms(93, t["i"])
        assert t["tick"] * 2 == t["ms"] - 836
    assert m["clock"]["skips"] == 31
    assert m["clock"]["within"] < m["clock"]["between"]


@pytest.mark.skipif(
    not os.environ.get("BOWL_ORIGINALS"),
    reason="Six movies and one PDF remain with their publishers",
)
def test_six_sources_and_319_high_speed_counter_labels():
    root = Path(os.environ["BOWL_ORIGINALS"])
    for k in FILES:
        assert fetch(root, k).name == sample("sources")[str(k)]["name"]
        if k in (92, 93):
            a = np.stack([im[..., 1].copy() for im in frames(root, k)])
            m = check_clock(a, k)
            assert m["within"] < m["between"] and m["hz"] in (3600, 500)
        elif k in SIZES:
            assert sum(1 for _ in frames(root, k)) == SIZES[k][0]


def test_mesh_cross_sections_area_and_moments():
    lines = sample("arc")["points"]
    data = sample("shapes")
    for shape, actual in zip(data["forms"], lines, strict=True):
        values = inspect(shape)
        assert abs(values["volume"] - data["ul"]) < 2e-6
        assert values["wall"] < R + 1e-6
        np.testing.assert_allclose(
            values["center"], [actual["x_mm"], 0, actual["up_mm"]], atol=1e-8
        )
        assert values["depth"] < 1.4
    p, t = mesh(data["forms"][72])
    import trimesh

    s = trimesh.Trimesh(p, t)
    assert s.is_volume and s.euler_number == 2
    np.testing.assert_allclose(
        s.center_mass, inspect(data["forms"][72])["center"], atol=1.0e-8
    )


def test_volume_neutral_reweighting_is_extremal():
    rng = np.random.default_rng(3226)
    x = np.linspace(-1, 1, 31)
    for _ in range(5):
        q = np.c_[x, rng.uniform(1.5, 2.4, len(x)), np.sqrt(1 - x * x)]
        w = weights(q)
        for s in [1, -1]:
            for r in [0.0, 0.15, 0.5, 1.0]:
                answer, dist = extreme(q, w, r, s)
                assert (
                    abs(dist.sum() - 1) < 1.0e-12
                    and np.max(abs(dist - w) - r * w) < 1e-12
                )
                assert answer == pytest.approx(by_lp(q, w, r, s), abs=1e-7)


def test_minimax_direction_matches_separate_linear_program():
    d = sample("descent")
    t = np.asarray(d["t"])
    for trial in d["tracks"]:
        for x in np.asarray(trial["xy"]).T[:4]:
            for e in [0.2, 0.5, 1.0]:
                a, b = accel_range(t, x, e, d["gp"]), check_accel(t, x, e, d["gp"])
                if a is None:
                    assert b is None
                else:
                    np.testing.assert_allclose(a, b, atol=1e-7)
                    assert max(need(t, x, i, d["gp"]) for i in a) <= e + 1e-7
    assert d["simulation"]["largestFraction"] < 1.0


def test_return_requires_an_additional_force_in_one_fixed_error_model():
    d = sample("descent")
    pts = [v for v in sample("arc")["points"] if d["frame"] <= v["i"] <= d["last"]]
    observed = np.array([p["deg"] for p in pts])
    t = np.array([p["ms"] for p in pts])
    down = accel_range(d["t"], np.array(d["tracks"][2]["xy"])[:, 0], 0.5, d["gp"])[0]
    a = warrant(t, observed, down, 0.5)
    assert a["force"] == pytest.approx(0.408266, abs=2.0e-6)
    assert [pts[a[k]]["i"] for k in ("i", "j", "k")] == [67, 71, 78]
    assert warrant(t, observed, down, 3.0) is None
    assert warrant(t, observed, -5.797, 0.5)["force"] == 0


def test_preparation_never_depends_on_future_frames():
    arc = sample("arc")
    for stop in [59, 69, 83]:
        train = prepare(arc, stop)
        for p in arc["points"]:
            if p["i"] > stop:
                p.update(deg=1e25, radius_px=1e18, raw_ul=1e12, ms=0.0)
        modified = prepare(arc, stop)
        assert modified[0] == train[0]
        for a, b in zip(modified[1:], train[1:], strict=True):
            np.testing.assert_array_equal(a, b)
        arc = sample("arc")
    terms = np.array([0.3, 0.3, -0.5, 0.0])
    speed = 4.5
    _, retained = history(terms, np.ones(4), [0.0, 1.0, 0.0, speed])
    assert retained == pytest.approx(np.exp(-speed * np.abs(terms).sum()))
    assert history(terms, np.ones(4), [0.0, 1.0, 0.0, 0.0]) == pytest.approx((0.1, 1))


def test_moving_center_passivity_return_and_mirror_symmetry():
    par = sample("drive")["fits"][5]["pars"]
    y = drive(par, "reverse")
    z = drive(par, "reverse", amplitude=-30)
    assert y[-1, 0] == pytest.approx(4)
    np.testing.assert_allclose(y[:, 1:4], -z[:, 1:4], atol=1.0e-7)
    np.testing.assert_allclose(y[:, 4:6], z[:, 4:6], atol=1.0e-7)
    assert np.max(abs(y[:, 8])) < 1e-7
    assert np.min(np.diff(y[:, 10])) > -1.0e-8
    assert abs(y[150, 2] + y[300, 2]) > 0.1
    gentle = drive(par, speed=0.2)
    exact = slow(par[1], par[3], gentle[:101, 1])
    assert np.max(abs(gentle[:101, 2] - exact)) < 0.002
    with pytest.raises(ValueError):
        drive(par, speed=0)


def test_different_passive_networks_produce_identical_open_trajectories():
    s, p = setup()
    t = np.unique(np.r_[np.arange(0, 112, 0.5), 24.0, 24.00005, 112.0])
    ref = advance(s, p, t)
    k = p[1] * s.mass * G / s.length
    for portion in [0, 0.01, 0.1, 0.5, 1]:
        traj, stored, total = run(s, p, portion, t)
        np.testing.assert_allclose(traj[:3], ref, atol=5e-7)
        assert np.max(abs(traj[2] - traj[3])) < 1e-12
        assert np.all(np.diff(stored) < 1e-8)
        assert np.ptp(total) < 1.0e-7 and np.max(abs(traj[6])) == 0
        for c in [0.1, 1, 10]:
            conv = scales(s, p, portion, c)
            assert (conv["pCmm"] * 1e-9) ** 2 / (c * 1e-12) == pytest.approx(
                k * portion
            )
            np.testing.assert_allclose(
                0.5 * c * 1e-12 * (conv["volt"] * traj[3]) ** 2,
                0.5 * portion * p[1] * traj[2] ** 2 * s.energy,
                atol=1.0e-15,
            )


def test_resistor_creates_a_difference_only_after_switching():
    s, p = setup()
    time = np.array([0.0, 9.0, 19.0, 23.0, 24.0, 24.01, 26.0, 30.0, 36.0, 112.0])
    a, _, _ = run(s, p, 0, time)
    b, _, en = run(s, p, 0.1, time, 24.0)
    np.testing.assert_allclose(a[0, :5], b[0, :5], atol=1e-8)
    assert np.ptp(en) < 1e-7
    assert b[6, -1] * s.energy * 1e9 == pytest.approx(2.783435812, abs=1e-6)
    assert (b[0, -2] - a[0, -2]) * sample("twin")["px"] == pytest.approx(
        -2.1646165, abs=1e-5
    )
    assert np.min(np.diff(b[4:])) >= -1e-11
    for bad in [-0.1, 1.2]:
        with pytest.raises(ValueError):
            run(s, p, bad, time)
    with pytest.raises(ValueError):
        run(s, p, 0.1, [1, 2, 2])


@pytest.mark.skipif(
    shutil.which("ngspice") is None,
    reason="ngspice required for the independent transient",
)
def test_probe_in_si_units():
    s, p = setup()
    q = probe(s, p, 0.1, 1.0, 36.0, shutil.which("ngspice"))
    assert (
        q["um"] < 0.0005
        and q["mV"] < 3
        and q["maxV"] == pytest.approx(63.6244, abs=0.002)
    )


def test_discrete_and_adaptive_nonlinear_switch_solvers():
    s, p = setup()
    t = 36 + np.array(sample("camera")["offsets"])
    for control in [0.0, 0.5, -0.5]:
        states, noise = exposures(
            s,
            p,
            36,
            0.1,
            np.zeros((8, 1)),
            np.array([control]),
            np.zeros((1, 13)),
            refine=2,
        )
        y, _, _ = run(s, p, 0.1, t, 36 + 0.2 * control)
        np.testing.assert_allclose(states[0], y[0], atol=1e-7)
        assert not noise.any()


def test_readout_covariance_and_forbidden_modes():
    rng = np.random.default_rng(28)
    for row in sample("camera")["results"]:
        u = np.array(row["sensitivity"])
        v = np.array(row["rate"])
        for f in row["filters"]:
            w = np.array(f["wt"])
            assert w @ u == pytest.approx(1, abs=1e-6)
            if f["mode"] != "mix":
                np.testing.assert_allclose(reader(f["mode"], u, v), w, atol=1e-6)
        # Perturb in the equality-constraint plane. No feasible displacement may improve the cost.
        errors = rng.normal(size=(8, len(u)))
        w = optimal(u, errors)
        cov = errors.T @ errors + 0.08 * np.eye(len(u))
        for _ in range(10):
            a = rng.normal(size=len(u))
            z = w + a - u * (a @ u) / (u @ u)
            assert z @ u == pytest.approx(1.0) and z @ cov @ z > w @ cov @ w
    assert sample("camera")["opt"]["mix"] == 36


def test_reflectors_fold_six_images_and_critical_angles():
    m = Mirrors()
    shape, d = steady()
    for lag in [0, 2, 5, 10]:
        theta = meeting(m, lag, d)
        _, p = position(m, theta, lag=lag)
        v = p @ copies()
        distances = np.linalg.norm(v[:, None, :] - v[None, :, :], axis=-1)
        assert distances[np.tril_indices(6, -1)].min() == pytest.approx(d)
    for a in np.linspace(-30, 30, 13):
        center, b = position(m, a)
        q, entry, ok, j = land(m, b @ copies())
        valid = ok & (np.linalg.norm(q - b, axis=1) < 1e-6)
        assert np.sum(valid) >= 4
        assert np.all(hit(q, entry, center, shape, -5.726)[valid])
    assert query(PHONE)["r"] == pytest.approx(0.714389027)
    assert verify(PHONE, 5)["miss"] < 1e-10


def test_polarization_passivity_and_second_reflection_solver():
    rs, rp = coefficients(1.0, 1.49)
    assert rs**2 == pytest.approx(((1 - 1.49) / (1 + 1.49)) ** 2)
    assert rp == pytest.approx(-rs)
    assert abs(coefficients(np.cos(np.arctan(1.49)), 1.49)[1]) < 1e-10
    m = replace(Mirrors(), cover=0.0, side=0.0, eye=8.0, dist=256.0)
    base = layout(m, np.arange(-30, 31, 10), disk(7))
    rows, _, _, _ = evaluate(m, base)
    for key in ("weak", "black", "strong", "profile"):
        assert np.max(rows[key]) < 1 + 1e-9
    np.testing.assert_allclose(
        (rows["weak"] + rows["strong"]) * 0.5, rows["black"], atol=1.0e-9
    )
    second = sharpness(m, base, 0.0, (0.0, 0.0))
    np.testing.assert_allclose(second["profile"], rows["black"], atol=1.0e-10)


def test_six_line_pencils_survive_camera_homography():
    m = Mirrors()
    rng = np.random.default_rng(39)
    for beta in np.arange(0.0, 30.01, 3):
        target = projected(position(m, 30, lag=beta)[1])
        q = np.c_[target, np.ones(6)] @ np.array(
            [[12, 7, 0.021], [-20, 26, -0.034], [180, 170, 1.0]]
        )
        image = q[:, :2] / q[:, 2, None]
        truth = angle(image, 0.0)
        assert phase(30, truth[0]) == pytest.approx(beta, abs=1.0e-8)
        for k in range(10):
            rnd = rng.uniform(0, 2 * np.pi, 6)
            points = image + 0.5 * np.c_[np.sin(rnd), np.cos(rnd)]
            _, lo, hi, ok, _ = angle(points, 0.5)
            assert ok and lo - 1.0e-8 <= truth[0] <= hi + 1.0e-8


def test_both_signs_from_fixed_three_mark_plate():
    p = sample("paired")
    marks = landmarks(sample("inks")["choices"], disk(9))
    np.testing.assert_allclose(marks[:, 0], p["marks"], atol=1.0e-8)
    for r in p["fail"]:
        scores = worst(
            sample("shapes")["forms"],
            marks,
            sample("arc")["points"],
            r["params"],
            r["reg"],
        )[:, r["side"]]
        expected = scores.mean() if r["paired"] else scores[0]
        assert abs(expected - r["power"][1]) < 0.001
    assert min(r["mean"] for r in p["fail"] if r["reg"] == 0.2) > 0.13
    assert min(r["mean"] for r in p["fail"] if r["reg"] == 0.25) < 0


def test_inspectable_cad_and_no_collision_counts():
    import trimesh

    scene = trimesh.load_scene(LAB.parent / "optics" / "bowl-view.glb")
    p = sample("pack")
    parts = p["fixed"] + p["moving"]
    assert len(parts) == 81 and len(set(parts)) == 81
    assert set(scene.geometry) == {*parts, "bead"}
    assert all(x.is_volume for x in scene.geometry.values())
    assert p["count"] == len(parts) * (len(parts) - 1) // 2
    assert min(p["gaps"].values()) > 0.11
