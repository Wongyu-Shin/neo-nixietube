"""Check the fixed low-frequency work budget, bounded drive, shape and charge."""

from math import pi
import csv
import json
import unittest
import numpy as np

from workshop import DATA, PLANS
from workshop.basepulse import pulse, ceiling
from workshop.worklimit import sweep_wall
from workshop.meniscus import Glass


def table(key):
    return json.loads((DATA / (key + ".json")).read_text())


class Cup(unittest.TestCase):
    def test_waveforms_and_peak_bound(self):
        t = (np.arange(60101) + 0.5) * 2 * pi / 60101
        x = np.cos(t)
        for key, analytic in [
            ("original", ((1 + x) * 0.5) ** 2),
            ("cosine", (1 + x) * 0.5),
            ("soft", 0.5 + (3 * x - x**3) / 4),
        ]:
            a = pulse(key)
            k = np.arange(len(a)) - len(a) // 2
            mat = np.exp(-1j * np.outer(t, k))
            np.testing.assert_allclose(mat @ a, analytic, atol=1e-13)
            # A complex load, including a phase shift between current and voltage.
            u = a * (0.27 - 1j * (4.25 + 0.015 * k)) * np.exp(0.3281j * k)
            low, high = ceiling(k, u)
            dense = np.sqrt(2) * abs(mat @ u).max()
            self.assertLessEqual(low, dense + 1.0e-8)
            self.assertGreaterEqual(high, dense)
            self.assertLess(high / dense, 1.001)

    def test_low_frequency(self):
        tab = table("workLimit")
        self.assertEqual(len(tab), 24)
        self.assertAlmostEqual(sweep_wall(Glass(radius=11.5)) * 8.2e6, 99.61905, 4)
        for row in tab:
            self.assertLessEqual(row["rest"], 4 * row["power"] + 1.0e-7)
            self.assertAlmostEqual(row["power"] / row["dry"], row["width"], 7)
            self.assertAlmostEqual(row["mass"], 16.0, delta=0.11)
            if row["rings"] is not None:
                self.assertEqual([row["offset"], row["mu"]], [0, 1])
                self.assertAlmostEqual(row["rings"], row["power"] * 4, 6)
            if row["wall"] == "glass":
                self.assertLess(row["width"], 0.020)
        # Mechanical output = net work of incident E minus loss.
        # Even the best possible current cannot exceed the completed square.
        e = np.array([0.3, 0.45, -0.7])
        j = np.array([0.05, 0.4, 0.19])
        for current in (j, e / 2):
            self.assertAlmostEqual(
                (e - current) @ current, e @ e / 4 - (e / 2 - current) @ (e / 2 - current)
            )

    def test_budget_across_trials(self):
        d = table("cup")["records"]
        with (PLANS / "cup-drive.csv").open() as fd:
            rows = list(csv.DictReader(fd))
        self.assertEqual(len(rows), 118)
        self.assertEqual({r["id"] for r in rows}, set(d))
        for r in rows:
            x = d[r["id"]]
            self.assertLessEqual(x["peakA"], x["boundA"])
            self.assertLessEqual(x["boundA"], x["limitA"] + 1e-7)
            self.assertLessEqual(x["peakV"], x["boundV"])
            self.assertLessEqual(x["boundV"], x["limitV"] + 1e-7)
            self.assertLessEqual(x["total"], float(r["heat_cap_W"]) + 1e-7)
            loss = x["copper"] + x["pool"] + x["ohm"] * x["rms"] ** 2
            self.assertAlmostEqual(loss, x["total"], 7)
            self.assertAlmostEqual(x["work"] - x["heat"] - x["friction"], x["stored"], delta=2.0e-5)
            self.assertLess(abs(x["balance"]), 1.0e-6)
            self.assertAlmostEqual(x["area"], x["mean"] * 23 * pi, 6)
            self.assertLess(x["peakZ"], 2.0)
        self.assertEqual(d["main"], d["near8150"])
        self.assertEqual(d["far"], d["outer8150"])
        self.assertGreater(d["main"]["mean"], d["g4old"]["mean"])
        self.assertLess(d["matchedsoft"]["mean"], d["matchedoriginal"]["mean"])

    def test_geometry_and_exposed_wall(self):
        d = table("cup")
        t = d["track"]
        main = d["records"]["main"]
        h = np.fromfile(PLANS / "cup-surface.f32", dtype="<f4").reshape(96, 24, 97)
        shape = np.cos(pi * np.outer((np.arange(48) + 0.5) / 24, np.arange(24))) @ h
        wall = shape[:, :, -1]
        exact = np.loadtxt(PLANS / "cup-wall.csv", delimiter=",", skiprows=1)
        np.testing.assert_allclose(
            exact[:, 1], t["start"] + np.arange(96) / (48 * main["speed"]), atol=1.0e-12
        )
        np.testing.assert_allclose(wall[:, :24], exact[:, 2:], atol=4.0e-7, rtol=0)
        np.testing.assert_allclose(wall[:, ::-1], wall, atol=1.0e-10)
        np.testing.assert_allclose(wall[:, :24], np.array(t["line"]) + t["height"], atol=4.0e-7, rtol=0)
        motion = np.array(t["span"])
        self.assertEqual(np.sum(motion >= 0.01) * 2, 8)
        self.assertAlmostEqual(motion.mean(), main["meanAgain"], 8)
        self.assertAlmostEqual(motion.max(), main["peakAgain"], 8)
        # For unit surface density, 1 mm^2 carries exactly 1 pC.
        held = [
            r
            for r in table("cupCharge")
            if r["arcs"] == 48 and r["scale"] == 0.9 and not r["shell"] and not r["tau"]
        ]
        self.assertEqual(len(held), 48)
        w = exact[:, 2:]
        for j, row in enumerate(held):
            area = (w[j : j + 49].max(axis=0) - w[j + 48]).sum() * pi * 23 / 24
            self.assertAlmostEqual(area, row["pC"], 7)

    def test_leak_and_sampling(self):
        coarse = table("cupCharge")
        dense = table("cupTiming")
        self.assertEqual(len(dense), 864)
        for row in coarse + dense:
            self.assertAlmostEqual(row["high"] - row["low"], row["span"], 7)
            self.assertGreaterEqual(row["pJ"], 0)
            self.assertLess(row["error"], 1.0e-6)
        maxima = []
        for tau in [0, 0.01, 0.001]:
            main = [
                r
                for r in coarse
                if r["tau"] == tau and not r["shell"] and r["arcs"] == 48 and r["scale"] == 0.9
            ]
            full = [r for r in dense if r["tau"] == tau]
            self.assertEqual(len(main), 48)
            self.assertEqual(len(full), 288)
            peak = max(x["span"] for x in full)
            self.assertLess(abs(peak / max(x["span"] for x in main) - 1), 0.03)
            maxima.append(peak * 30)
        np.testing.assert_allclose(maxima, [29.574, 13.226, 1.573], atol=0.006)
