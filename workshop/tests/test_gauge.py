"""Independent statics, millimetres on the printed ruler and the displayed limits."""

import json
from math import pi, sin, radians, sqrt
from pathlib import Path
import subprocess
from shutil import which
from tempfile import TemporaryDirectory
import unittest

import numpy as np
from scipy.integrate import quad
from PIL import Image

from workshop import DATA, PLANS
from workshop.contact import A, R, MID, L, GAMMA, ring
from workshop.gauge import rounded, water, density
from workshop.sessile import profile
from workshop.swirl import G, RHO


class Gauge(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((DATA / "gauge.json").read_text())

    def test_immersion(self):
        # Independently integrate the full body in physical coordinates.
        for a, section in zip((R, MID, A), self.data["sections"], strict=True):
            state, top, lower = ring(16, 23, a)
            r, z = top.sample(5001)[:2] * L
            h = state["height"]
            volume = np.trapezoid(pi * r * r, z) + pi * 11.5**2 * state["depth"]
            self.assertAlmostEqual(r[-1], 11.5, 8)
            self.assertAlmostEqual(h - z[-1], section["body"]["edge"], 6)
            self.assertAlmostEqual(state["pressure"], section["body"]["pressure"], 5)
            self.assertAlmostEqual(top.final[2], radians(a - 90), 10)
            if a > 135:
                self.assertIsNotNone(lower)
                q, y = lower.sample(1025)[:2] * L
                self.assertAlmostEqual(y[-1], h, 9)
                self.assertAlmostEqual(q[0], 11.5, 9)
                self.assertAlmostEqual(lower.final[2], radians(a), 10)
                v = np.trapezoid(pi * q * q, y)
                volume += v
                self.assertAlmostEqual(pi * 11.5**2 * (y[-1] - y[0]) - v, state["pocket"], 5)
                foot = q[-1] * 0.001
                slope = a
            else:
                self.assertIsNone(lower)
                foot = 0.0115
                slope = a - 90
            self.assertAlmostEqual(RHO * volume * 1.0e-6, 16, 6)
            # Hydrostatic support minus the vertical surface tension on the contact ring.
            self.assertAlmostEqual(
                pi * foot**2 * state["pressure"] - 2 * pi * foot * GAMMA * sin(radians(slope)),
                0.016 * G,
                9,
            )
            # At equilibrium dE/dV must equal the pressure jump at the floor.
            dm = 0.001
            e0, e1 = [ring(m, 23, a)[0]["energy"] for m in (16 - dm, 16 + dm)]
            self.assertAlmostEqual((e1 - e0) * 1.0e-6 * RHO / (2 * dm * 0.001), state["pressure"], 4)

    def test_first_contact(self):
        tab = np.array(self.data["checks"])
        self.assertEqual(tab.shape, (41, 4))
        self.assertTrue((np.diff(tab, axis=0) > 0).all())
        self.assertTrue((np.diff(tab[:, 1:], axis=1) > 0).all())
        for d, *masses in tab[[0, 20, 32, 40]]:
            for m, a in zip(masses, (R, MID, A), strict=True):
                p = profile(m, a, rtol=2.0e-11)
                self.assertAlmostEqual(d, 2 * p.radius, 6)
                self.assertLess(p.foot, p.radius)
                self.assertGreater(p.shoulder, 0)
                self.assertLess(abs(p.force_error), 1.0e-7)
        self.assertTrue((tab[20, 1:] < 16).all())
        self.assertLess(tab[32, 1], 16)
        self.assertGreater(tab[32, 3], 16)

    def test_quarter_round(self):
        r = 11.5
        for f, v, dz in self.data["radii"]:
            # At height z the actual radius is r-f plus a circular segment.
            def missing(z):
                return pi * (r * r - (r - f + sqrt(f * f - (f - z) ** 2)) ** 2)

            want = quad(missing, 0, f)[0]
            self.assertAlmostEqual(rounded(r, f), want, 7)
            self.assertAlmostEqual(v, want, 6)
            self.assertAlmostEqual(pi * r * r * dz, want, 6)
            for s in self.data["sections"]:
                self.assertGreater(s["body"]["plain"] + dz, f)

    def test_mass_differences(self):
        self.assertAlmostEqual(density(20.0), 998.204254, 5)
        with self.assertRaises(ValueError):
            density(45)
        for row in self.data["water"]:
            self.assertAlmostEqual(water(row["angle"], 576)["lip"], row["lip"], delta=0.015)
            delta = np.diff(row["masses"])
            d = np.sqrt(4.0e6 * delta / (density(20) * pi * 12))
            np.testing.assert_allclose(d, [23, 23], atol=1.0e-6)
        self.assertGreater(self.data["water"][0]["masses"][1] - self.data["water"][2]["masses"][1], 0.2)

    @unittest.skipUnless(which("pdftoppm"), "Poppler is required to rasterise the scale")
    def test_printed_strips(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "page"
            subprocess.run(
                ["pdftoppm", "-singlefile", "-png", "-scale-to", "2970", PLANS / "gauge.pdf", path],
                check=True,
            )
            with Image.open(path.with_suffix(".png")) as img:
                self.assertLessEqual(abs(img.width - 2100), 1)
                self.assertEqual(img.height, 2970)
                a = np.array(img.convert("RGB"), float)
        for x in (230, 300):
            red, green, blue = a[:, x].T
            teal = np.where((green - red > 50) & (blue - red > 50))[0]
            accent = np.where((red - green > 55) & (red - blue > 80))[0]
            base = accent[np.abs(accent - 830) < 5].mean()
            self.assertAlmostEqual(base, 830, delta=1)
            for h in (6, 18, 30):
                y = teal[np.abs(teal - (830 - 10 * h)) < 5].mean()
                self.assertAlmostEqual((base - y) / 10, h, delta=0.11)
        # Both reference lines must cover 50 mm.
        self.assertGreater((a[198:202, 1470:1970, 0].min(axis=0) < 200).sum(), 497)
        self.assertGreater((a[420:920, 478:482, 0].min(axis=1) < 200).sum(), 497)
