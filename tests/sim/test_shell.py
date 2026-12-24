"""Analytic, numerical and cross-model checks of the glass and metal cell."""

from dataclasses import replace
import json
import numpy as np
import pytest
from scipy.linalg import expm
from scipy.special import (
    eval_gegenbauer,
    eval_legendre,
    factorial2,
    gammaln,
    roots_legendre,
)
from sim.shell_field import EPS, Vessel, optimum, radial, rotation, grad
from sim.shell_cap import Pair, Basis, contact, moments
from sim.shell_stress import evaluate
from sim.shell_plane import Plane, Quad, plates
from sim.shell_trials import Cell, Resolution, COARSE, WIDE, EYES, contexts, STEP
from sim.shell_relay import transfer, port, fixed
from sim.shell_files import APP, K
from sim.shell_modes import RHO, inertia, match
from sim.shell_slit import image, field, Light, load
from sim.shell_sections import contour


def data(key):
    return json.loads((APP / (key + ".json")).read_text())


def test_rotation_compares_with_exponential_and_generator():
    for a in [0.21, -2.431, 3.04]:
        s = rotation(a, 74, 12, 8)
        for ell in [2, 5, 16, 37, 74]:
            j = np.arange(ell)
            g = np.sqrt((ell - j) * (ell + j + 1)) * 0.5
            g[0] *= np.sqrt(2)
            exact = expm(a * (np.diag(g, -1) - np.diag(g, 1)))
            np.testing.assert_allclose(
                exact[:13, :9].T, s[: ell + 1, : ell + 1, ell], atol=1e-11
            )
        x = (rotation(a + 1e-6, 74, 12, 8) - rotation(a - 1e-6, 74, 12, 8)) / 2.0e-6
        np.testing.assert_allclose(
            x[:, :-1], np.stack([grad(v)[:-1] for v in s]), atol=5e-7
        )


def test_singular_cap_moments_against_gauss_rule():
    x, w = roots_legendre(202)
    u = (x + 1) / 2
    for angle in [0.1, 0.4, 1.45]:
        a = moments(angle, 80, 6, 4)
        c = np.cos(angle)
        t = c + (1 - c) * u**2
        for m in [0, 1, 2, 4, 6]:
            ell = np.arange(m, 81)[:, None]
            f = (
                ((1 - t) * (1 + c)) ** m
                * np.sqrt(2 * ell + 1)
                * np.exp(0.5 * (gammaln(ell - m + 1) - gammaln(ell + m + 1)))
            )
            f *= (
                eval_gegenbauer(ell - m, m + 0.5, t)
                * (1 if not m else factorial2(2 * m - 1))
                / np.sin(angle) ** m
            )
            direct = [f @ (w * 0.5 * eval_legendre(2 * j, u)) for j in range(5)]
            np.testing.assert_allclose(direct, a[m, :, m:], atol=1e-10)


def test_grounded_ball_and_plane_match_image_solutions():
    for h in [0.02, 0.05, 0.2]:
        v = Vessel(gap=h, glass=1e10)
        mesh = Resolution(22, 4, 160, 7, Basis(70, 400, 4, 4, 3, 3000))
        f = Plane(v, EYES, 1.25, 0, mesh)
        a = np.arccosh(1 + h / v.a)
        c = (
            4
            * np.pi
            * EPS
            * v.a
            * np.sinh(a)
            * np.sum(1 / np.sinh(a * np.arange(1, 200)))
        )
        approx = 1 / f.field(f.shape(np.zeros(len(f.free)))).voltage[0]
        assert approx == pytest.approx(c, rel=1e-7)
        v = Vessel(gap=h, glass=1)
        q = 4 * np.pi * EPS * v.a
        c = 0
        x = d = v.orbit
        b = v.radius
        for _ in range(500):
            c += q
            num = b * b - d * x
            q *= v.a * b / num
            x = d + v.a**2 * x / num
        k = radial(v, 70, 328, 4)[1][0]
        cap = v.unit / (k.a @ k.drive)[0]
        assert cap == pytest.approx(c, rel=1.0e-12)
        assert max(abs((k.a @ k.drive)[1:])) < 1.0e-12


def test_coplanar_disks_against_arcsine_potential():
    u, wu = roots_legendre(90)
    phi, w = roots_legendre(120)
    for pair in [EYES, Pair(0.8, 0.07), Pair(1.3, 0.35)]:
        a = pair.arc
        d = 2 * a + pair.space
        r = a * np.sqrt(1 - u * u)[:, None]
        dist = np.sqrt(d * d + r * r - 2 * d * r * np.cos(np.pi * (1 + phi) / 2))
        cross = 0.25 * wu @ np.arcsin(a / dist) @ w / (4 * np.pi * EPS * a)
        plate = plates(Vessel(glass=1), pair, Basis(20, 80, 4, 3, 2, 100), Quad())[0]
        assert plate[0, 0] == pytest.approx(1 / (8 * EPS * a), rel=1.0e-13)
        assert plate[0, 12] == pytest.approx(cross, rel=1.0e-8)


def test_ideal_force_compares_with_angular_energy_derivative():
    v = Vessel()
    for a in [-0.52, 0.21, 0.02]:
        mid = optimum(v, -1.0, a)
        lo = optimum(v, -1.0, a - 1.0e-5)
        hi = optimum(v, -1.0, a + 1.0e-5)
        assert mid.force == pytest.approx(
            (hi.energy - lo.energy) / (0.00002 * v.orbit), rel=5e-7
        )
        assert mid.stiffness > 0


def test_short_pair_against_stress_and_sphere_reduction():
    v, pair = Vessel(), Pair()
    f = Cell(v, pair, mesh=COARSE)
    e = f.field(f.shape(np.zeros(len(f.free))))
    actual = contact(v, pair, 0.0, opts=COARSE.modes, shape=True)
    z = actual.clamp()
    assert (actual.matrix @ z)[1] == pytest.approx(e.voltage[0], rel=1.0e-11)
    mid = evaluate(v, actual.sphere @ z)
    assert mid.apex == pytest.approx(actual.pole @ z, rel=1.0e-10)
    samples = data("sweep")["entries"]
    assert len(samples) == 666
    assert max(abs(r["stressForce"] - r["force"]) for r in samples) < 6e-8


def test_hessian_holds_volume_and_centroid():
    b = Cell(WIDE, EYES, 1.25, -1.0, COARSE)
    f = contexts(b)[0]
    z = transfer(b, f, fixed(b, 80))
    s, e = f.residual(z, 0.0, True)
    assert f.w @ (s.radius**3) == pytest.approx(1.0, abs=1.0e-12)
    assert max(abs(f.h[f.fixed[1:]] @ (f.w * s.radius**4))) < 1.0e-12
    rhs, j = f.system(z, 0.0)
    rng = np.random.default_rng(927)
    for _ in range(4):
        d = rng.normal(size=len(z))
        step = 5.0e-8
        direct = (f.residual(z + d * step, 0.0) - f.residual(z - d * step, 0.0)) / (
            2 * step
        )
        np.testing.assert_allclose(j @ d, direct, atol=6.0e-8)


def hold(f, z, q, v=0.0, tol=1.0e-12):
    state = z[:-1].copy()
    for i in range(40):
        s = f.shape(state)
        e = f.field(s)
        sig = e.field[0] * q + e.field[1] * v
        pressure = 0.5e-3 * f.v.liquid * EPS * sig**2
        res = s.capillary - f.force / f.energy * (
            s.change.T @ (f.h @ (f.w * s.radius**2 * pressure))
        )
        if np.max(abs(res / f.normal)) < tol:
            return (q * e.charge[0] + v * e.charge[1]), state, s, e
        state -= res / f.normal
    raise ArithmeticError("No stable solution of pressure balance")


def test_slow_port_against_direct_shape_relaxation():
    mesh = Resolution(22, 4, 102, 8, Basis(48, 280, 7, 5, 4, 3072))
    for cls, v, pair, sd, q in [
        (Cell, Vessel(), Pair(), 0.4, 60),
        (Cell, WIDE, EYES, 1.25, 100),
        (Plane, replace(WIDE, wall=0.145), EYES, 1.25, 100),
    ]:
        base = cls(v, pair, sd, -1.0, mesh)
        z = fixed(base, q)
        main, lo, hi = contexts(base)
        s = transfer(base, main, z)
        ref = port(main, s, lo, hi)
        g = (hold(hi, s, q)[0] - hold(lo, s, q)[0]) / ((hi.theta - lo.theta) * v.orbit)
        c = (hold(main, s, q, 0.1)[0] - hold(main, s, q, -0.1)[0]) / 0.2
        assert c == pytest.approx(ref["slow"], rel=3.0e-7)
        assert g == pytest.approx(ref["relaxed"], rel=3.0e-7)


def test_free_sphere_inertial_mass_and_rayleigh_frequency():
    f = contexts(Cell(mesh=COARSE))[0]
    s = f.shape(np.zeros(len(f.normal)))
    m, b = inertia(f, s)
    ell = f.q[f.free]
    analytic = 4 * np.pi * RHO * 1.0e-3 * f.v.a**5 / ell
    np.testing.assert_allclose(m, np.diag(analytic), atol=1.0e-9)
    omega2 = f.energy * f.normal / np.diag(m)
    np.testing.assert_allclose(
        omega2,
        ell * (ell - 1) * (ell + 2) * f.gamma / (RHO * (f.v.a * 1e-3) ** 3),
        rtol=1.0e-10,
    )
    assert np.all(b > 0)


def test_rc_loading_is_passive_and_both_spring_signs_are_real():
    r, s = match("wide", Cell, WIDE, EYES, 1.25, 100.0, STEP, 0.00016)
    assert r["kt"] < 0 < r["ku"]
    assert abs(r["kt0"] - r["kt"]) < 0.05
    assert abs(r["ku0"] - r["ku"]) < 0.3
    assert abs(r["ku"] - r["kt"] - r["delta"]) < 0.4
    assert r["kn"] < 0
    for hz in (1.0, 15.0, 115.0, 150.0):
        for g in (0.0, 1.0, 10.0, 1000.0):
            test = s.response(hz, parallel=0.3, conductance=g)
            assert test["power"] >= 0
            assert test["power"] == pytest.approx(
                test["visc"] + test["joule"], rel=1e-9
            )


def test_slit_intersections_and_parseval():
    p = Light()
    for name in ["sheet0", "sheet60", "sheet100"]:
        x = np.linspace(-p.half, p.half, 45)
        np.testing.assert_allclose(contour(name, 0)(x), load(name)(x), atol=1.0e-7)
    beam, r = field(p, load("sheet100"))
    assert r["loss"] > 0 and r["err"] < 1.0e-11
    z, v = image(p, beam, 0.05, 0.0)
    assert image(p, beam, 0.05, 900)[1].sum() == pytest.approx(v.sum(), rel=1.0e-12)
    assert image(p, beam, 0.08, 900)[1].sum() > v.sum()
    assert abs(r["exit"] + r["loss"] - r["inlet"]) < 1.0e-9


def test_screen_rechecks_every_solution():
    screen = data("screen")["values"]
    valid = [
        (i, x)
        for i, x in enumerate(screen)
        if len(x) == 12 and x[4] >= 20 and min(x[5], x[6]) >= 0.5
    ]
    assert len(screen) == 768 and len(valid) == 669
    choices = [i for i, x in valid if x[8] ** 2 / x[7] >= 0.1 * K]
    rows = [r for r in data("retest")["rows"] if r["order"] == 60]
    assert len(choices) == 16 and choices == [r["i"] for r in rows]
    ok = [
        r
        for r in rows
        if r["ok"]
        and r["room"] >= 20
        and min(r["e"], r["odd"]) >= 0.5
        and r["eta"] >= 0.1
    ]
    assert len(ok) == 14
    assert [r["i"] for r in ok if r["added"] >= 0.02] == [46, 50]


def test_bend_has_stationary_charge_and_rigid_failure():
    d = data("fold")
    main = next(x for x in d["roots"] if x["name"] == "main")
    assert 40.65 < main["h"] < 40.67
    assert 68.80 < main["q"] < 68.81 and abs(main["minEig"]) < 1.0e-5
    assert all(
        (r["nominal"] < main["h"]) == (r["e"] > 0) and r["odd"] > 0 for r in d["curves"]
    )


def test_rendered_mesh_is_closed_and_matches_harmonic_height():
    from optics.shell_mesh import metal, patch
    import trimesh

    s = data("shapes")["wide100"]
    r = s["a"] + s["ell"] + s["gap"]
    for i, (v, f) in enumerate(
        [
            metal(s, 92, 78),
            patch(r, 1, 0.33, 0.006, r, True),
            patch(r, 0, 0, s["wall"], r, True, np.pi),
        ]
    ):
        faces = []
        for row in f:
            for j in range(1, len(row) - 1):
                faces.append([row[0], row[j], row[j + 1]])
        q = trimesh.Trimesh(v, faces)
        assert q.is_volume and q.euler_number == 2
        if not i:
            assert min(v[:, 2]) == pytest.approx(
                s["gap"] - s["depth"] * 0.001, abs=1.0e-9
            )


def test_fine_pressure_energy_and_frequency_limits():
    d = data("modes")
    primary = [row for row in d["cases"] if row["order"] == 60]
    assert len(primary) == 3
    for r in primary:
        for k in ["kt", "ku", "kn"]:
            assert r[k] == pytest.approx(r[k + "E"], rel=8e-5)
            if k != "kn":
                assert r[k] == pytest.approx(r[k + "0"], rel=1.0e-6)
        assert abs(r["ku"] - r["kt"] - r["delta"]) < 0.021
        assert r["traction"] == pytest.approx(r["force"], rel=6.0e-6)
        if r["critical"] is not None:
            assert r["kt"] + r["g0"] ** 2 / (r["critical"] + r["c"]) == pytest.approx(
                0.0, abs=0.01
            )
        dc = [v for v in d["signals"] if v[0] == r["name"] and v[2] == 0.0]
        assert len(dc) == 3
        for v in dc:
            assert v[3] == pytest.approx(r["kt0"], rel=1e-8)
            assert v[7] == pytest.approx(r["c"], rel=1e-8)
            assert v[5] == pytest.approx(r["g0"], rel=1e-8)


def test_free_boundary_derivative_and_constraint():
    from sim.shell_space import boundary, maximum, operator_norm, comparison
    from sim.shell_field import diffuse
    from scipy.linalg import block_diag

    s = boundary(Vessel(), 5, 17)
    # Retained energy Hessian before rotation; basis contains rows m=0..n+1.
    L = block_diag(*s.L)
    W = block_diag(*s.W)
    assert np.allclose(L @ L.T, np.eye(len(L)) + W)
    rng = np.random.default_rng(70509)
    sign, sd = -1.0, 0.4
    patch = sign * diffuse(s.vessel, sd, s.cut)[1:]
    g = np.zeros((len(L), len(L)))
    for m in range(s.order + 1):
        seq = np.sqrt(np.maximum(0.0, (s.degree - m) * (s.degree + m + 1))) * (
            0.5 if m else np.sqrt(0.5)
        )
        i = m * s.cut
        g[i + s.cut : i + 2 * s.cut, i : i + s.cut] = np.diag(seq)
    g = (g - g.T) / s.vessel.orbit
    src = np.zeros(len(L))
    src[: s.cut] = s.source
    dc = np.zeros_like(src)
    dc[: s.cut] = patch * s.direct
    feed = np.zeros_like(src)
    feed[: s.cut] = patch * s.scale

    # Rotate the polarizable sphere, hold the glass source in laboratory coordinates.
    def matrices(t):
        R = expm(g * t)
        u = R @ W @ R.T
        return np.eye(len(L)) + u, R @ src + dc + u @ feed

    a, y = s.drive(sign, sd)
    eps = 2.0e-6
    h, b = matrices(0)
    np.testing.assert_allclose(y.ravel(), -np.linalg.solve(L, b), atol=1.0e-13)
    for _ in range(3):
        x = rng.normal(size=y.shape)
        u = np.linalg.solve(L.T, x.ravel())

        def force(t):
            h, b = matrices(t)
            return np.linalg.solve(L, -h @ u - b)

        np.testing.assert_allclose(
            (force(eps) - force(-eps)) / (2 * eps),
            (a + s.matvec(x)).ravel(),
            atol=3.0e-9,
        )
    norm = operator_norm(s.B)
    opt, x, p = maximum(s, sign, sd, norm)
    comparison(s.B, norm * 1.0001)
    rhs = np.stack([x.ravel(), p.ravel()]).T

    # Optimize coordinates for a *fixed* admissible subspace, never rotate the electrodes.
    def slope(M):
        cols = np.linalg.solve(L.T, M)

        def short(t):
            h, b = matrices(t)
            z = -np.linalg.solve(cols.T @ h @ cols, cols.T @ b)
            return M @ z

        return (short(eps) - short(-eps)) / (2 * eps)

    np.testing.assert_allclose(slope(rhs), p.ravel(), atol=1.0e-8)
    assert np.linalg.norm(slope(rhs[:, :1])) < 1.0e-9
    for _ in range(4):
        sub = rng.normal(size=(len(L), 22))
        sub[:, 0] = x.ravel()
        assert np.linalg.norm(slope(sub)) ** 2 <= opt["upper"]


def test_relaxed_ceiling_survives_cutoff_and_includes_reference():
    d = data("space")
    assert len(d["cases"]) == 24 and len(d["steps"]) == 96
    for i, c in enumerate(d["cases"]):
        assert c["short"] == pytest.approx(c["independent"], abs=1.0e-10)
        assert c["short"] < c["lower"] <= c["upper"] <= c["fast"]
        assert c["multiplier"] > c["norm"] ** 2
        assert c["residual"] < 1.0e-9
        assert c["q"] == pytest.approx(
            [s["q"] for s in d["steps"] if s["n"] == 56][i], abs=1.0e-7
        )
    for t in d["curves"]:
        a = np.array(t["trace"])
        np.testing.assert_allclose(a, a[::-1] * np.array([1, 1, -1, -1]), atol=2.0e-10)
    for i, j in [(0, 55), (2, 166), (4, 499), (5, 610)]:
        assert data("sweep")["entries"][j]["stiffness"] < d["cases"][i]["upper"]


def test_wall_ratio_border_is_not_resolution_independent():
    src = data("fraction")
    assert len(src["values"]) == 420
    assert len(src["checks"]) == 96
    for v in src["values"] + src["checks"]:
        if not v["ok"]:
            assert "k" not in v
            continue
        assert v["k400"] == pytest.approx(
            v["k"] + v["g"] ** 2 / (v["c"] + 0.4), abs=5e-6
        )
        assert v["peakDensity"] == pytest.approx(
            abs(v["ratio"]) * v["q"] / (2 * np.pi * v["sd"] ** 2), abs=5e-8
        )
    near = data("guard")["rows"]
    a = [v for v in near if v["ratio"] == -0.45]
    b = [v for v in near if v["t"] == 0.14 and v["gap"] == 0.048]
    assert [v["order"] for v in a] == [36, 44, 60, 72]
    assert [v["k400"] > 0 for v in a] == [False, False, True, True]
    assert [v["e"] > 0.5 for v in b] == [True, False, False, False]
    assert all(v["room"] >= 20 for v in b)
    held = src["checks"]
    assert len([r for r in held if r["case"] == "interior"]) == 64
    assert len([r for r in held if r["e"] >= 0.5]) == 95
    assert sum(r["k400"] > 0 and r["k"] < 0 for r in held) == 96


def test_finite_lead_trial_energies_and_linear_program():
    from sim.shell_leads import upper, energy, interaction
    from scipy.integrate import quad

    out = data("leads")["rows"]
    assert len(out) == 90
    for q in out:
        l, d, a = q["length"], q["pitch"], q["radius"]
        # Direct integration over relative axial displacement.
        u = 2 * quad(lambda x: (1 - x) / np.hypot(l * x, d), 0.0, 1.0, epsabs=1e-12)[0]
        assert u == pytest.approx(interaction(l, d), abs=1.0e-9)
        lo, v = energy(l, d, a, n=68)
        assert q["low"] == pytest.approx(lo, abs=1e-8)
        assert q["low"] <= v <= q["high"]
        assert v == pytest.approx(q["trial"], abs=5e-7)
    for l, d, a in [(0.5, 0.75, 0.1), (2, 2.13, 0.05), (30.0, 8.0, 0.025)]:
        c = upper(l, d, a, n=36, parts=1105)
        b = upper(l, d, a, n=36, parts=2210)
        assert c >= b >= energy(l, d, a)[0]
    with pytest.raises(ValueError):
        upper(1, 0.2, 0.1)


def test_beam_differences_use_the_same_reference_for_each_channel():
    main = data("three")
    assert main["common"] == 324 and main["error"] < 1e-8
    assert len(main["cases"]) == 1944
    assert len(data("fan")["cases"]) == 216
    for rows in [main["cases"], data("fan")["cases"]]:

        def key(r):
            return tuple(
                r.get(k) for k in ["glass", "cone", "stop", "focus", "scale", "offset"]
            )

        ref = {key(r): r for r in rows if r["name"] == "sphere42"}
        for row in rows:
            d = 0.5 * (row["left"] + row["right"]) - row["mid"]
            assert row["difference"] == pytest.approx(d, abs=2e-10)
            assert row["base"] == ref[key(row)]["difference"]
            assert d / row["base"] == pytest.approx(row["ratio"], abs=6e-11)
            if not row.get("offset"):
                assert row["left"] == row["right"]
    sample = [t for t in main["cases"] if t["cone"] == 0.009]
    pick = lambda group: [t["ratio"] for t in sample if t["name"].startswith(group)]
    assert max(pick("sphere")) < min(pick("sheet100"))
    assert min(pick("sheet60")) < max(pick("sphere")) < 1.05
    seen = {
        tuple(t[k] for k in ["name", "cone", "focus", "stop"]): t
        for t in main["cases"]
        if t["glass"] == 1.497 and t["offset"] == 0 and t["scale"] == 1
    }
    for cone, tol, upper in [(0.009, 0.000066, 0.00319), (0.018, 0.00354, 0.1782)]:
        candidates = []
        for t in data("fan")["cases"]:
            if t["cone"] != cone:
                continue
            v = seen.get(tuple(t[k] for k in ["name", "cone", "focus", "stop"]))
            if v:
                candidates.append(t)
                assert abs(v["ratio"] - t["ratio"]) < tol
                assert max(abs(v[k] - t[k]) for k in ["mid", "left"]) < upper
        assert len(candidates) == 81
