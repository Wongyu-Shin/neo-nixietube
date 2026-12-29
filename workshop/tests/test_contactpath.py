"""Capillary checks with an independent height integration and exact sphere."""

import unittest
from math import sin, cos, pi, radians
import numpy as np
from scipy.integrate import solve_ivp
from workshop.contactpath import Trial, solve, sweep, RHO, G


class Bridge(unittest.TestCase):
    def test_cylinder(self):
        a, h = 2.0, 3.0
        q = solve(pi * a * a * h * RHO / 1e6, a, a, 90, gravity=0)
        np.testing.assert_allclose(q.p, [1 / a, h], atol=1e-7)
        np.testing.assert_allclose(q.y[0], a, atol=1e-7)

    def test_sphere(self):
        # Horizontal cuts through a sphere of radius a, symmetric about z=0.
        a = 3.5
        t = radians(132)
        b = -a * cos(t)
        r = a * sin(t)
        mass = 2 * pi * (b * a**2 - b**3 / 3) * RHO / 1e6
        q = solve(mass, r, r, 132, gravity=0)
        np.testing.assert_allclose(q.p, [2 / a, 2 * b], rtol=2e-7)
        np.testing.assert_allclose(q.y[0] ** 2 + (2 * q.x - 1) ** 2 * b * b, a * a, rtol=1e-6)

    def test_meridian_in_arc_length(self):
        from workshop.contactpath import pose

        t = Trial()
        q, v = pose(t, t.radius, t.advancing)
        # Different independent variable and solver from the collocation problem.
        k, h = q.p

        def ode(_, state):
            r, z, theta, volume = state
            return [
                cos(theta),
                sin(theta),
                k - RHO * G * z * 1e-6 / t.tension - sin(theta) / r,
                pi * r * r * sin(theta),
            ]

        def stop(_, state):
            return state[1] - h

        stop.terminal = True
        p = solve_ivp(
            ode, (0, 30), [t.free.foot, 0, pi - radians(v["beta"]), 0], events=stop, rtol=1e-10, atol=1e-12
        )
        self.assertEqual(p.status, 1)
        np.testing.assert_allclose(
            p.y[:, -1], [t.radius, h, radians(t.advancing), t.mass * 1e6 / RHO], rtol=2e-7
        )

    def test_constraints(self):
        t = Trial()
        rows, v = sweep(t)
        self.assertAlmostEqual(v["compressed"], 3.75409, 4)
        self.assertGreater(v["margin"], 3.0)
        self.assertLess(max(x["error"] for _, x in rows), 1e-6)
        finer = sweep(t, step=0.01)[1]
        self.assertLess(abs(finer["low"] - v["low"]), 0.005)
        self.assertLess(abs(finer["release"] - v["release"]), 0.0004)
        _, old = sweep(Trial(0.32, 122))
        self.assertLess(old["margin"], -14.0)
        self.assertLess(old["low"], t.receding)
        self.assertGreater(old["high"], t.advancing)
        self.assertGreater(sweep(Trial(0.32, 142, 1.5))[1]["margin"], 3.0)
        self.assertLess(sweep(Trial(radius=2.75))[1]["margin"], -1)
