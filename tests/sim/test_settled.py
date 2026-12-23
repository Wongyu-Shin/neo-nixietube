"""Analytic, geometric and flow checks on the stationary oil film."""

import math
from collections import Counter

import numpy as np
import pytest

from optics.settled import profile_mesh
from sim.orbit_cap import outer, limit
from sim.orbit_rest import Seat, solve
from sim.orbit_stop import rigid, bands, crossing


def test_spherical_limit_and_gravity_load():
    phi = math.pi - math.asin(0.7)
    r, z, angle, v = outer(0.0, 2.0, 0.7)
    assert (r, z, angle, v) == pytest.approx(
        (0.7, 1 - math.cos(phi), phi, z * z * (1 - z / 3)), abs=1e-9
    )
    sc = Seat().scales()
    assert sc["force"] == pytest.approx(0.00174335, rel=1e-6)
    assert sc["clock"] == pytest.approx(0.45)
    cap = limit(1.5 * sc["load"])
    assert cap["k"] * cap["r"] ** 2 / 2 == pytest.approx(sc["load"], rel=1e-9)
    assert cap["volume"] == pytest.approx(4 / 3)
    with pytest.raises(ValueError):
        Seat(d=0).scales()


def test_time_and_band_bounds():
    tau = rigid(Seat(), 100, 1)
    assert tau == pytest.approx(1.94190, rel=1e-6)
    assert rigid(Seat(mobile=True), 100, 1) == pytest.approx(tau / 4)
    curve = [dict(time=1.0, gap=10.0), dict(time=100.0, gap=0.1)]
    assert crossing(curve, 1.0) == pytest.approx(10.0)
    assert crossing(curve, 0.01) is None
    r = np.array([0.0, 0.2, 0.4, 0.6, 0.8])
    p = np.array([1.0, 3.0, 1.0, 3.0, 1.0])
    assert np.allclose(bands(r, p, 2.0), [[0.0, 0.1], [0.3, 0.5], [0.7, 0.8]])
    assert bands(r, p, 0.5).shape == (0, 2)


def test_pressure_and_conserved_volume():
    f, sol = solve(Seat(), n=280, times=(0.0, 0.5, 1.0, 60.0, 28800.0))
    bo = f.cap.bo
    for row, h, p in sol:
        assert h.min() > 0
        assert f.v @ p == pytest.approx(2 * bo / 3, abs=1e-9)
        assert abs(row["volumeError"]) < 1e-10
        assert abs(row["edgeError"]) < 1e-10
        k, flux, _, _, volume, top, z, H = f.cap.boundary(h, f.v)
        rcut, depth, theta, vol = outer(bo, top, f.b)
        assert vol == pytest.approx(volume, abs=2.0e-8)
        assert rcut * np.sin(theta) == pytest.approx(flux, abs=2.0e-8)
        assert H + depth == pytest.approx(z, abs=2.0e-8)
        assert top + bo * z == pytest.approx(k, abs=2.0e-8)
        assert vol + f.b**2 * H - 2 * f.v @ h == pytest.approx(4 / 3, abs=2.0e-8)
    row = sol[-1][0]
    assert row["gap"] == pytest.approx(0.56, abs=0.008)
    assert row["center"] > 17 * row["gap"]
    assert row["r"] == pytest.approx(0.932, abs=0.003)


def test_mobile_surface_is_four_times_as_fast():
    _, a = solve(Seat(), n=160, times=(0.0, 12.0, 480.0))
    _, b = solve(Seat(mobile=True), n=160, times=(0.0, 3.0, 120.0))
    for (_, h, p), (_, other, t) in zip(a, b, strict=True):
        assert np.max(abs(h - other)) < 0.00003
        assert np.max(abs(p - t)) < 0.002


def test_mesh_is_closed_and_outward():
    ang = np.linspace(-math.pi / 2, math.pi / 2, 100)
    vertices, faces = profile_mesh(
        np.column_stack((np.cos(ang), 1 + np.sin(ang))), 48, 2
    )
    edges = Counter((i, j) for face in faces for i, j in zip(face, face[1:] + face[:1]))
    assert all(edges[i, j] == edges[j, i] == 1 for i, j in edges)
    pts = np.array(vertices)
    volume = 0
    for f in faces:
        a, b, c = pts[list(f[:3])]
        assert np.dot(np.cross(b - a, c - a), a - [0, 0, 1]) > 0
        for i in range(1, len(f) - 1):
            volume += np.linalg.det(pts[[f[0], f[i], f[i + 1]]]) / 6
    assert volume == pytest.approx(4 * math.pi / 3, rel=0.006)
