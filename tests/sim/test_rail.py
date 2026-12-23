"""Independent checks for drop equilibrium, optical rejection and photo scale."""

import csv
import json
from copy import copy

import numpy as np
import pytest

from sim.rail_cap import Spec, Tracks, fourier, lobatto
from sim.rail_cases import APP, LAB
from sim.rail_law import law, pinned, reference, slide, support
from sim.rail_shape import shell, measures, validation
from sim.rail_strength import held, stability
from sim.rail_light import Hood, collect, loss, patch, paths
from sim.rail_guard import allowance, height_bound, shield
from sim.rail_mask import stack, masks, POS
from sim.rail_probe import evaluate
from sim.rail_water import water, equivalent


def data(s):
    return json.loads((APP / (s + ".json")).read_text())


def test_quadrature_exact_for_mixed_modes_and_invalid_geometry():
    s, w, d = lobatto(12)
    t, b = fourier(48)
    assert np.max(abs(d @ (s**9) - 9 * s**8)) < 1e-11
    assert w @ s**21 == pytest.approx(1 / 22, abs=1e-14)
    assert np.max(abs(b @ np.sin(9 * t) - 9 * np.cos(9 * t))) < 1e-11
    with pytest.raises(ValueError):
        Tracks(Spec(pitch=2.0))
    with pytest.raises(ValueError):
        Tracks(n=10, m=19)


def test_energy_gradient_including_wet_patch_height_constraint_and_tilt():
    rng = np.random.default_rng(7318)
    g = Tracks(Spec(tilt=5.0))
    g.subspace(6, 16)
    x = g.initial()[:7, :16].flatten() + rng.normal(size=112) * 0.017
    g.height = 2.082
    g.dc = law(g, g.expand(x)[0][0], "af", 0.3)
    v, gx = g.eval(x)
    assert np.isfinite(v)
    # Hold the constitutive traction fixed for each virtual displacement.
    for start, end in ((0, 16), (16, 96), (96, 112), (0, 112)):
        direction = np.zeros_like(x)
        direction[start:end] = rng.normal(size=end - start)
        direction /= np.linalg.norm(direction)
        e = 2e-6
        dv = (g.eval(x + e * direction)[0] - g.eval(x - e * direction)[0]) / (2 * e)
        assert gx @ direction == pytest.approx(dv, abs=5e-8)


@pytest.fixture(scope="module")
def level():
    g = Tracks(n=20, m=56)
    z = g.solve(cycles=48)
    return g, z


def test_vertical_force_and_volume(level):
    g, z = level
    a, c = g.audit(z), g.check(z)
    assert a["vol"] == pytest.approx(0.22e6 / 6440, rel=2e-8)
    assert a["comz"] == pytest.approx(2.077014, abs=1e-5)
    assert c["Krms"] < 0.002
    assert np.linalg.norm(c["residual"]) < 0.0006
    assert abs(c["surface"][0]) < 1e-10
    assert c["surface"][1] > 2.60 and c["line"][1] < -0.44
    d = measures(g, z)
    assert d["clear"] > -1e-8 and d["turns"] == pytest.approx(1.0)
    assert 2.27 < d["swept"] < 2.28
    assert g.p.bond == pytest.approx(0.47864, abs=1e-5)


def test_contact_angle_endpoints_and_horizontal_balance(level):
    g, z = level
    for mode in ("onset", "linear", "round"):
        h = copy(g)
        if mode == "onset":
            a, t = pinned(h, "af")
            assert 2.56 < t < 2.60
            assert np.allclose(a[0], z[0], atol=1e-10)
            assert abs(support(h.check(a)["angles"], "af")) < 1e-5
        else:
            a, t = slide(h, "af", None if mode == "linear" else 0.3)
            assert t == pytest.approx(
                2.66026 if mode == "linear" else 3.71486, abs=1e-4
            )
            assert abs(h.audit(a)["comy"]) < 1e-8
        line = h.check(a)["line"][0]
        truth = -g.p.mass * g.p.gravity * np.sin(np.deg2rad(t))
        assert line == pytest.approx(truth, abs=2e-5)
        # One independent quadrature along the closed unrolled trace.
        s = a[0] * h.dir[:, 0]
        angle = np.deg2rad(h.check(a)["angles"])
        force = -2 * h.p.gamma * np.cos(angle) @ (h.dt @ s) * h.step
        assert force == pytest.approx(line, abs=1e-6)


def test_mesh_connected_winding_and_moment(level):
    g, z = level
    v, t = shell(g, z, 36, 144, 12)
    edges = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    assert len(set(map(tuple, edges))) == len(edges)
    assert set(map(tuple, edges)) == set(map(tuple, edges[:, ::-1]))
    assert len(v) - len(edges) // 2 + len(t) == 2
    info = validation(g, z, 36, 144, 12)
    assert abs(info["err"]) < 0.0011
    assert info["height"] == pytest.approx(g.audit(z)["comz"], abs=0.001)


def test_height_continuation_distinguishes_loss_of_symmetric_support():
    for height, sign in [(1.55, 1.0), (1.30, -1.0)]:
        g, z = held(reference("af", pitch=3.6), height, 8, 20)
        before = g.eval(g.a0)[1]
        e = stability(g)
        assert g.height == height and np.allclose(before, g.eval(g.a0)[1])
        assert np.sign(e["XY"]) == sign and e["reciprocity"] < 1.0e-6
        assert min(e["Xy"], e["xY"], e["xy"]) > 0
        assert abs(g.audit(z)["comz"] - height) < 1.0e-5
    for mat, window in (("af", (3.81, 3.82)), ("soda", (3.6, 3.61))):
        rows = [r for r in data("load")["peaks"] if r["material"] == mat]
        crossing = next(i for i, r in enumerate(rows) if r["maxLoad"] < 1)
        assert (rows[crossing - 1]["pitch"], rows[crossing]["pitch"]) == window


def test_window_transmission_and_channel_endwalls(level):
    assert loss(1.0, 1.51) == pytest.approx((0.51 / 2.51) ** 2)
    s = patch(*level, n=76, m=296)
    assert s[2].sum() == pytest.approx(level[0].audit(level[1])["free"], rel=0.001)
    assert np.allclose(np.linalg.norm(s[1], axis=1), 1.0)
    rays = paths(s)
    select = np.array(
        [
            [-44.96, -44.95, 13, 1],
            [-39.02, -39.01, 13, 2],
            [14, 16, 13, 3],
            [44.96, 44.98, 13, 4],
        ]
    )
    assert np.array_equal(collect(select)[0], [1, 0, 4])
    assert sum(collect(select, step=0.0)[0]) == 10
    values = [sum(collect(shield(rays, k))[0]) for k in ("none", "twin", "single")]
    assert 0.07 > values[0] > values[1] > values[2] > 0.015
    assert len(shield(rays, "none")) == len(rays)
    with pytest.raises(ValueError):
        shield(rays, "other")


def test_guard_formula_bounds_refracted_tangents():
    g = Hood()
    rows, limits = allowance()
    assert 0.072 < limits["gapLow"] < 0.073 and 0.075 < limits["gapHigh"] < 0.076
    assert rows[70]["gapLow"] > 0 > rows[80]["gapLow"]
    # Direct tangent in each corner of the independent error box,
    # including nonnormal incidence q on the rear wall.
    rng = np.random.default_rng(783)
    for top in (12.5, 15):
        for u in (0.0, 0.07, 0.12, 0.2):
            d, h, r, f, zc, lip, origin = rng.choice([-u, u], size=(7, 2048))
            q = rng.uniform(0.35, 1, 2048)
            n = rng.uniform(1.47, 1.53, 2048)
            distance = (
                g.rear
                + origin
                + 1.5
                + f
                - (g.glass + d) * (1 - q / np.sqrt(n * n - 1 + q * q))
            )
            radius = 1 + r
            rise = top + h - zc
            angle = np.arctan2(rise, distance) - np.arcsin(
                radius / np.hypot(rise, distance)
            )
            intercept = top + h - (g.rear + origin - g.lip - lip) * np.tan(angle)
            assert max(intercept) < height_bound(top, u) + 1e-11


def test_cumulative_mask_matches_direct_aperture(level):
    a = paths(patch(*level, n=64, m=240), 20, 16)
    out = stack(a)
    for u in (0, 0.07, 0.2, 0.35):
        for i, j, d in list(masks(u))[::5]:
            direct = a[(a[:, 2] < d["top"]) & (a[:, 7] > d["sill"])]
            for k in (0, 1, 30, 60, 83, 120):
                assert np.allclose(collect(direct, POS[k])[0], out[k, i, j], atol=1e-11)
    choices = data("mask")
    assert len(choices) == 151
    best = max(
        (
            r
            for r in choices
            if r["tol"] == 0.2 and r["match"] >= 0.90 and r["core"] >= 0.95
        ),
        key=lambda r: r["minimum"],
    )
    assert (best["top"], best["sill"]) == (11.5, 6.4)


def test_integrals_use_pixel_centres_and_linear_values():
    s = np.ones((864, 1728)) * 0.3
    d = evaluate(s)
    assert d["all"] == pytest.approx(16 * 8 * 0.3)
    assert d["top"] == pytest.approx(4.8 * 2.4 * 0.3, rel=0.005)
    assert d["rails"] == pytest.approx((16 - 5.2) * 3.6 * 0.3, rel=0.005)
    assert d["maxRails"] == pytest.approx(0.3)
    doc = data("probe")
    assert np.shape(doc["maps"]) == (4, 108, 216)
    a, b, c, d, e, f = doc["rows"]
    assert b["rails"] < 0.03 * a["rails"] and d["rails"] < 0.03 * c["rails"]
    assert d["top"] > 0.5 * c["top"] and f["top"] < e["top"]
    with (LAB / "metal-rail-probe.csv").open() as source:
        assert [float(r["rails"]) for r in csv.DictReader(source)] == [
            r["rails"] for r in doc["rows"]
        ]


def test_water_match_and_off_grid_residuals():
    x = equivalent()
    w = water(x["volume"], x["pitch"], 108)
    assert w.bond == pytest.approx(Spec().bond)
    assert w.diameter != x["diameter"]
    assert x["diameter"] / x["pitch"] == pytest.approx(2 / 3)
    trial = data("interpolate")
    assert len(trial) == 81
    assert max(abs(r["diffAbove"]) for r in trial) < 0.01106
    assert max(abs(r["diffLength"]) for r in trial) < 0.00545
    assert len(data("water")["data"]) == 162


def test_colour_demixing_known_input_and_unique_crossings():
    from sim.rail_frames import AXIS, levels, scores, cross

    p = np.array(
        [[[50, 160, 120], [233, 45, 43], [231, 225, 235], [10, 26, 225]]],
        dtype=np.uint8,
    )
    assert list(scores(p, (0, 0, 4, 1))[1]) == [191, 180, 32]
    assert np.array_equal(scores(p, (0, 0, 1, 1))[:, 2], [37, 32, 26, 20])
    x = AXIS
    b = np.clip((-x - 10.0) / 10.0, 0.0, 1.0)
    g = np.clip((x - 10.0) / 10.0, 0.0, 1.0)
    weights = np.stack((b, 1 - b - g, g), axis=1)
    base = np.array([[84, 12, 5], [6, 130, 0], [30, 0, 40]], float)
    observed = weights @ base
    matrix, norm = levels(observed)
    assert np.allclose(base, matrix)
    assert np.allclose(norm, weights)
    assert cross(norm) == pytest.approx([-15.0, 15.0])
    assert cross(observed)[1] > 17.0
    observed[29] = base[1]
    observed[30] = base[0]
    with pytest.raises(ArithmeticError):
        cross(observed)
    observed[30] = 0
    with pytest.raises(ArithmeticError):
        levels(observed)


def test_saved_frame_scores_and_source_agree():
    from sim.rail_frames import RECT, THRESHOLD, cross, levels, AXIS
    import shutil

    p = data("frame")
    assert len(p["series"]) == 12 and np.array_equal(RECT, p["areas"])
    for item in p["series"]:
        d = np.array(item["data"])
        assert d.shape == (121, 6) and item["threshold"] in THRESHOLD
        ref, q = levels(d[:, :3])
        assert np.allclose(q, d[:, 3:]) and np.allclose(ref, item["ref"])
        assert cross(d[:, :3]) == pytest.approx([item["rawLeft"], item["rawRight"]])
        assert cross(q) == pytest.approx([item["left"], item["right"]])
        assert max(abs(item["left"] + 15), abs(item["right"] - 15)) < 1.2
        assert item["rawRight"] > 17
    movie = LAB.parent / "optics/rail-flow.mp4"
    if shutil.which("ffprobe") and movie.exists():
        from subprocess import check_output

        stream = json.loads(
            check_output(
                [
                    "ffprobe",
                    "-loglevel",
                    "error",
                    "-select_streams",
                    "v:0",
                    "-show_streams",
                    "-of",
                    "json",
                    str(movie),
                ]
            )
        )["streams"][0]
        assert int(stream["nb_frames"]) == len(AXIS)
        assert (stream["width"], stream["height"], stream["r_frame_rate"]) == (
            1346,
            756,
            "25/1",
        )
        assert float(stream["duration"]) == pytest.approx(len(AXIS) / 25)
