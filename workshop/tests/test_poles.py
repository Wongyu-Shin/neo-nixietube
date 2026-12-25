"""Independent limits for a supported puddle, induction, and the dry loop."""

import csv
from dataclasses import replace
from math import pi
import unittest
import numpy as np
from workshop import PLANS
from workshop.meniscus import Glass
from workshop.sessile import profile
from workshop.swirl import RHO, MU0, ring
from workshop.under import Petal, horizontal
from workshop.poles import (
    field,
    rotate,
    panels,
    cloud,
    direct,
    field_normal,
    solve,
    normal_drive,
    potentials,
    linkage,
)
from workshop.poleflow import COIL, A, F
from workshop.poleseek import sample
from workshop.polereaction import Feedback, incident, gradient, return_map
from workshop.poleprobe import Coupling, coast, clamped, firmware, waveform, HZ, END, DURATION


class Poles(unittest.TestCase):
    def test_free_cap(self):
        # Zero gravity: spherical cap with angle measured through the liquid.
        for angle in (44.0, 90.0, 121.5, 146.8):
            q = profile(20.0, angle, gravity=0.0)
            t = np.deg2rad(angle)
            c = np.cos(t)
            r = (3 * 20.0e6 / RHO / (pi * (2 + c) * (1 - c) ** 2)) ** (1 / 3)
            np.testing.assert_allclose(
                [q.height, q.foot, q.radius, q.pressure],
                [
                    r * (1 - c),
                    r * np.sin(t),
                    r if angle > 90 else r * np.sin(t),
                    2 * Glass().sigma * 1000 / r,
                ],
                rtol=4.0e-8,
            )
        q = profile(20.0, 146.8, samples=2048)
        self.assertLess(abs(q.force_error), 1.0e-8)
        x, z = q.points.T
        self.assertAlmostEqual(-RHO * 1.0e-6 * np.trapezoid(pi * x * x, z), 20.0, places=4)
        self.assertLess(q.foot, q.radius)
        self.assertGreater(q.shoulder, 0.0)

    def test_winding_by_cartesian_sum(self):
        b = sample(8.0, 9.0, 4, 3)
        a = 2 * pi * np.arange(152) / 152
        unit = np.column_stack([np.cos(a), np.sin(a), np.zeros_like(a)])
        paths = Petal(layers=3, rows=2).wires(1, 7)
        for m in (1, -3, 5):
            h = horizontal(b, m, paths)
            for i in [0, b.cut[1] - 1, b.cut[2], len(b.r) - 1]:
                point = unit * b.r[i] + np.array([0.0, 0.0, b.z[i]])
                direction = unit if i < b.cut[1] else rotate(unit, 1)
                field = np.zeros_like(point, dtype=complex)
                for k in range(4):
                    x, v = [rotate(a, k) for a in paths]
                    field += 1j**k * ((1.0 / np.linalg.norm(point[:, None, :] - x, axis=2)) @ v)
                expected = (
                    np.mean(np.sum(field * direction, axis=1) * np.exp(-1j * m * a)) * MU0 / (4 * pi)
                )
                np.testing.assert_allclose(h[i] / b.sq[i], expected, atol=1.0e-19, rtol=2.0e-10)

    def test_pole_sheet_and_normal_field(self):
        c = replace(COIL, gap=6.0)
        g = panels(c, 10, 9, 3)
        d = normal_drive(g, c, False)
        self.assertLess(abs(g.area @ d), 1.0e-10)
        # The end faces equal the flux through a regular polygon. Integrate
        # H_z independently on a fine quadrature of that polygon.
        for sign in (1, -1):
            a = g.N[:, 2] * sign > 0.99
            points, wt = cloud(replace(g, points=g.points[a]), np.ones(sum(a)), 5)
            v = wt @ field(points, c, False)[:, 2] * sign
            np.testing.assert_allclose(g.area[a] @ d[a], v, rtol=5.0e-7)
        g, x, bias = solve(c, (10, 9, 3))
        self.assertLess(abs(g.area @ x), 2.0e-12)
        self.assertLess(bias, 2.0e-4)
        p = np.array([[0.0, 0.0, 0.0], [0.016, 0.0, 0.0], [-0.007, 0.005, 0.002]])
        v = np.array([[1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, 1.0, 0.0]])
        analytic = sum(
            1j**k * (field_normal(p, v, rotate(g.points, k), rotate(g.N, k)) @ x) for k in range(4)
        )
        quadrature = np.sum(direct(p, cloud(g, x, 5)) * v, axis=1)
        np.testing.assert_allclose(analytic, quadrature, rtol=3.0e-6, atol=1.0e-7)

    def test_projected_field(self):
        # Compare derivatives of the ring integral with finite differences.
        r, z, a = 0.012, 0.005, 0.009
        delta = 1.0e-8
        kernel = {m: ring(m, r, a, z) for m in range(9)}
        for m in range(8):
            e = (ring(m, r + delta, a, z) - ring(m, r - delta, a, z)) / (2 * delta)
            f = (ring(m, r, a, z + delta) - ring(m, r, a, z - delta)) / (2 * delta)
            np.testing.assert_allclose(gradient(r, z, a, m, kernel), [e, f], rtol=1.0e-8)
        b = sample(10.0, 16.0, 5, 4)
        g, x, _ = solve(COIL, (8, 8, 2))
        orders = (1, -3)
        _, v = potentials(b, COIL, orders, cloud(g, x), nt=64)
        for j, op in enumerate(return_map(b, g, orders, nt=64)):
            np.testing.assert_allclose(op @ x, v[:, j], rtol=5.0e-10, atol=2.0e-20)
        # Direct Biot-Savart integration over all azimuths of each discrete
        # source ring, without the Fourier kernel or its derivatives.
        t = 2 * pi * np.arange(136) / 136
        co, si = np.cos(t)[:, None], np.sin(t)[:, None]
        pos = np.stack([co * b.rc, si * b.rc, 0 * si + b.zc], -1)
        y = np.sin(np.arange(len(b.r)) * 0.93) * b.sq
        u, w, q = (b.T @ y).reshape(3, -1)
        vec = np.stack([co * u - si * q, si * u + co * q, 0 * co + w], -1)
        for m, op in zip(orders, incident(b, g, orders)):
            for j in range(0, len(g.area), 13):
                sep = g.xyz[j] - pos
                d = (np.cross(vec, sep) @ g.N[j]) / np.linalg.norm(sep, axis=2) ** 3
                check = np.mean((d @ b.vol) * np.exp(1j * m * t)) / (4 * pi)
                np.testing.assert_allclose(op[j] @ y, check, rtol=3.0e-8, atol=1.0e-14)

    def test_feedback_and_power(self):
        b = sample(13.0, 20.0, 8, 5)
        q = Feedback(b, replace(COIL, gap=5.0), res=(12, 12, 3))
        for speed in [0.0, 24.0]:
            err, diff = q.residual(F, speed)
            self.assertLess(err, 1.0e-3)
            self.assertLess(abs(diff), 1.0e-12)
            amps, volt, va = q.supply(F, 4 * COIL.R * A * A, speed)
            self.assertAlmostEqual(amps, A)
            self.assertGreater(volt, 10.0)
            self.assertLess(volt, 12.0)
            self.assertAlmostEqual(va, 2 * A * volt)
        # A single thin circular turn has a closed-form DC self term.
        c = replace(COIL, rows=1, layers=1)
        r, z = c.wind()
        value = linkage(c, r, z, offset=c.offset * 0.001, ring=False)
        self.assertAlmostEqual(value, MU0 * r[0] * (np.log(8 * r[0] / 0.00025) - 1.75), places=15)

    def test_passive_loop(self):
        self.assertEqual((PLANS / "RodLoop.ino").read_text(), firmware())
        self.assertNotIn("c=='4'", firmware())
        self.assertAlmostEqual(sum(dt for _, dt in waveform()) * HZ, 1.0)
        for core in (True, False):
            c = Coupling(5.0, core, res=(10, 10, 3), n=6)
            f, r = [clamped(c, mode=x) for x in "fr"]
            self.assertAlmostEqual(f["energy"], f["loss"].sum(), places=9)
            self.assertGreater(f["torque"], 0.0)
            self.assertAlmostEqual(f["torque"], -r["torque"], places=13)
            self.assertLess(abs(clamped(c, mode="a")["torque"]), 1.0e-15)
        # Constant torque in an undamped harmonic oscillator.
        from workshop.witness import Loop

        w = 2 * pi / 3
        first, stop, peak, t = coast(lambda x: Loop().inertia * w**2, remain=1.0)
        np.testing.assert_allclose(
            [first, stop, peak],
            np.rad2deg([1 - np.cos(w * DURATION), 1 - np.cos(w * END), 2 * np.sin(w * END * 0.5)]),
            rtol=2.0e-9,
        )
        self.assertAlmostEqual(t, (pi / w + END) / 2, places=8)

    def test_tables(self):
        with (PLANS / "rod-pressure.csv").open() as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), 54)
        for r in rows:
            self.assertEqual(int(r["nonnegative"]), int(float(r["min_edge_or_center_mm"]) > 0.0))
        self.assertEqual({int(r["radial"]) for r in rows if not int(r["nonnegative"])}, {20, 32, 48})
        with (PLANS / "rod-shear.csv").open() as stream:
            self.assertEqual(len(list(csv.DictReader(stream))), 9)
