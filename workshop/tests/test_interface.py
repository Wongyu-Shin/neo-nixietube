"""Charge balance and physics checks independent of the browser."""

import csv
import json
from math import e, pi, log1p
import unittest
import numpy as np
from workshop import DATA, PLANS
from workshop.contactbench import Test as Bench, EDGES, bead, mesh, elements, solve, disk
from workshop.interface import critical
from workshop.contactforce import vertical_stress
from workshop.contactsignal import trace
from workshop.swirl import RHO


class Contact(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = Bench()
        cls.m = mesh(cls.s)
        f = elements(cls.s, cls.m)
        cls.ring = solve(cls.m, f, "ring")
        cls.bare = solve(cls.m, f, "bare")

    def test_surface(self):
        p = bead(self.s.mass, self.s.angle)
        self.assertAlmostEqual(p.height, 4.331074918, 6)
        self.assertLess(abs(p.force_error), 2e-9)
        r, z = p.points.T
        self.assertLess(abs(-np.trapezoid(pi * r * r, z) * RHO * 1e-6 - self.s.mass), 6e-5)
        self.assertAlmostEqual(self.bare["base"][-1] - p.height, 2)

    def test_geometry(self):
        with self.assertRaises(ValueError):
            mesh(Bench(gap=0))
        with self.assertRaises(ValueError):
            mesh(Bench(glass=-1))
        with self.assertRaises(ValueError):
            mesh(Bench(hole=3))
        np.testing.assert_allclose(self.bare["area"], pi * np.diff(np.square(EDGES)))
        self.assertTrue(np.all(np.linalg.eigvalsh(self.bare["H"]) > 0))
        self.assertTrue(np.all(np.linalg.eigvalsh(self.ring["cap"]) > 0))
        np.testing.assert_allclose(self.ring["cap"], self.ring["cap"].T, atol=1e-9)

    def test_power_and_inverse(self):
        r = disk(self.ring)
        self.assertAlmostEqual(r["pickup"], 0.5744004, 4)
        w = np.array([[r["top"], r["mt"]], [r["bottom"], r["mb"]]])
        self.assertLess(np.linalg.cond(w), 1.72)
        rng = np.random.default_rng(34)
        pairs = rng.normal(size=(2, 18))
        np.testing.assert_allclose(np.linalg.solve(w, w @ pairs), pairs, atol=2e-14)
        self.assertGreater(disk(self.bare)["energy"], r["energy"])
        q = self.bare["area"].copy()
        q[4:] = 0
        # Reversing both charges leaves energy and mechanical force invariant.
        for sigma in (-3.0, 0.0, 4.0):
            self.assertAlmostEqual(
                (q * sigma) @ self.bare["H"] @ (q * sigma) / 2, disk(self.bare)["energy"] * sigma**2
            )

    def test_uniform_townsend_limit(self):
        for gamma in [0.001, 0.01, 0.05]:
            for mm in (0.55, 1.0, 4.0):
                z = np.linspace(-0.6, mm - 0.6, 23)
                p = critical(z, 17 * z, gamma)
                v = 342 * e * log1p(1 / gamma) / 12
                self.assertAlmostEqual(p["crit"] * 17 * mm, v, 6)
                self.assertAlmostEqual(p["torr"] * mm * 0.1, v / 342, 6)
        self.assertFalse(critical([0, 1, 2], [0, 1, 11]))
        self.assertFalse(critical([0, 1, 2], [0, 1, 0]))

    def test_free_force(self):
        h = bead(self.s.mass, self.s.angle).height
        result = vertical_stress(self.m, self.bare, h + np.linspace(0.65, 1.35, 7))
        np.testing.assert_allclose(result, 68.26, rtol=0.006)
        values = json.loads((DATA / "contactForce.json").read_text())
        self.assertTrue(all(abs(r[-1]) < 0.002 for r in values.values()))
        self.assertGreater(values["bare"][1], values["freeRing"][1])
        self.assertGreater(values["freeRing"][1], values["ring"][1])
        with (PLANS / "contact-force.csv").open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 16)

    def test_no_invented_cases(self):
        with (PLANS / "contact-fields.csv").open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 900)
        for r in rows:
            self.assertTrue(float(r["energy"]) > 0)
            if r["crit"]:
                self.assertGreaterEqual(float(r["low"]), 100 - 1e-8)
                self.assertLessEqual(float(r["high"]), 600 + 1e-8)
                self.assertGreaterEqual(
                    float(r["crit"]) * float(r["volt"]), 342 * e * log1p(100) / 12 - 1e-6
                )
            if r["electrodes"] in ("bare", "freeRing"):
                self.assertFalse(r["pickup"])
        with (PLANS / "contact-check.csv").open() as f:
            rows = list(csv.DictReader(f))
        self.assertLess(abs(float(rows[3]["ring_pickup"]) - float(rows[1]["ring_pickup"])), 0.001)

    def test_rc(self):
        t = np.linspace(0, 115, 2301)
        for duration in (3, 15, 100):
            v = trace(t, 123, 5, 5 + duration)
            self.assertAlmostEqual(2 * (v[-1] - v[0]) + np.trapezoid(v, t) / 10, 123.0, 4)
        self.assertAlmostEqual(trace(np.array([0]), 123, 5, 10)[0], 0)
