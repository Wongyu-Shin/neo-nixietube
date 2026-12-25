"""Independent checks of the paper collar, wall reaction and additional copper loss."""

from dataclasses import replace
from math import pi
from tempfile import TemporaryDirectory
from pathlib import Path
import csv
import json
import unittest

import numpy as np

from workshop import DATA, PLANS
from workshop.liner import apparatus, observe, edge, R
from workshop.linsize import BORE, PAPER, SHELL, STRIP, GAP
from workshop.proximity import factors, locations, neighbouring, reaction, losses
from workshop.poles import direct, cloud
from workshop.orbit import Orbit
from workshop.swirl import CU
from workshop.clearance import MIDDLE


class LinerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = TemporaryDirectory()
        cls.q = apparatus(Path(cls.tmp.name), mesh=(5, 9, 32, 12, 96), gap=8, coil=MIDDLE)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_two_arcs(self):
        self.assertAlmostEqual(2 * STRIP + 2 * GAP, pi * (BORE - PAPER))
        self.assertAlmostEqual(SHELL, pi * (BORE + PAPER))
        self.assertAlmostEqual(BORE / 2 - 0.025, R)
        q = self.q
        rig, affected, limit = edge(q, 2, 2, phase=3)
        self.assertEqual(list(np.flatnonzero(affected)), [2, 3, 7, 8])
        np.testing.assert_allclose(q.E, rig.E / limit[:, None], atol=1e-12)
        self.assertIsNot(rig.E, q.E)
        with self.assertRaises(ValueError):
            edge(q, 3, 4)

    def test_change_of_variables(self):
        # Scaling every constraint row must match scaling the force window.
        q = self.q
        a, h, _ = observe(q, cycles=6, count=q.n, multiplier=1.3)
        b, g, _ = observe(q, cycles=6, window=1.3)
        self.assertAlmostEqual(a["power"], b["metal"] + b["copper"])
        np.testing.assert_allclose(h[0], g[0], atol=2e-12)
        np.testing.assert_allclose(h[1], g[1], atol=2e-11)
        self.assertGreater(a["mean"], 0.04)

    def test_uniform_field_limit(self):
        a = 0.0005
        for f in (1, 10, 60):
            ratio, c = factors(a, f)
            self.assertAlmostEqual(c / (pi * a**4 * (2 * pi * f) ** 2 / (4 * CU)), 1, delta=2e-6)
            self.assertAlmostEqual(ratio, 1, delta=1.0e-6)
        self.assertGreater(factors(a, 4500)[0], 1.001)
        for f in (2500, 4500, 8000):
            np.testing.assert_allclose(factors(a, f, 8), factors(a, f, 40), rtol=1.0e-12)

    def test_external_field_by_integrating_filaments(self):
        # Independent Biot-Savart quadrature with the evaluated turn omitted.
        c = replace(MIDDLE, rows=2, layers=3)
        p, t, ds = locations(c, 3)
        self.assertAlmostEqual(ds.sum(), c.copper)
        np.testing.assert_allclose(np.linalg.norm(t, axis=1), 1)
        a, z = c.wind()
        k = 512
        phi = 2 * pi * (np.arange(k) + 0.5) / k
        x, y, dz = np.cos(phi), np.sin(phi), np.zeros(k)
        points = [0, 5, 13]
        for phase in (0, 1):
            direct_field = np.zeros((3, 3), complex)
            for j, (cx, cy) in enumerate(((1, 0), (0, 1), (-1, 0), (0, -1))):
                for idx, (r, h) in enumerate(zip(a, z)):
                    pos = np.column_stack(
                        (r * x + cx * 0.001 * c.offset, r * y + cy * 0.001 * c.offset, h + dz)
                    )
                    dl = np.column_stack((-y, x, dz)) * 2 * pi * r / k
                    delta = p[points, None, :] - pos
                    field = (np.cross(dl, delta) / np.linalg.norm(delta, axis=2)[:, :, None] ** 3).sum(
                        1
                    ) / (4 * pi)
                    if not j:
                        field[np.array(points) // 3 == idx] = 0
                    direct_field += 1j ** (phase * j) * field
            np.testing.assert_allclose(
                neighbouring(p[points], c, phase), direct_field, rtol=1e-10, atol=1e-9
            )

    def test_reaction_by_integrating_liquid_current(self):
        # Directly integrate the azimuthal Fourier modes, independent of the ring potential.
        b = self.q.base.b
        p = locations(self.q.base.c, 8)[0][[0, 39, 351]]
        f = 3500
        t = 2 * pi * (np.arange(72) + 0.5) / 72
        c, s = np.cos(t), np.sin(t)
        source = np.stack(
            (b.rc[:, None] * c, b.rc[:, None] * s, np.broadcast_to(b.zc[:, None], (b.n, len(t)))),
            axis=-1,
        )
        for branch in self.q.base.circuits[:2]:
            v = [mode.current_density(f) for mode in branch.modes]
            actual = reaction(p, branch, f)
            current = sum(
                (b.T @ u).reshape(3, -1, 1) * np.exp(1j * m * t) for m, u in zip(branch.orders, v)
            )
            jr, jz, jt = current
            cart = np.stack((jr * c - jt * s, jr * s + jt * c, jz), axis=-1)
            target = direct(p, cloud(branch.g, branch.charge + branch.poles(v)), phase=branch.phase)
            for i, point in enumerate(p):
                d = point - source
                integrand = np.cross(cart, d) / np.linalg.norm(d, axis=-1)[:, :, None] ** 3
                target[i] += b.vol @ integrand.mean(axis=1) / (4 * pi)
            np.testing.assert_allclose(actual, target, rtol=1.0e-8, atol=1.0e-7)

    def test_drive_symmetry(self):
        b = self.q.base
        a = Orbit(speed=6.1, carrier=3500, current=1)
        values = losses(b, a, 8)
        self.assertAlmostEqual(values[0], 4 * b.c.R)
        self.assertGreater(values[2], values[1])
        np.testing.assert_allclose(losses(b, replace(a, current=2, reverse=-1), 8), 4 * values)

    def test_saved_data(self):
        data = json.loads((DATA / "liner.json").read_text())
        with open(PLANS / "liner-study.csv") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 219)
        for movie in data["movies"]:
            row = rows[movie["run"] - 1]
            n = int(row["sectors"])
            self.assertEqual(np.shape(movie["wall"]), (96, n))
            self.assertAlmostEqual(np.mean(np.array(movie["excursion"]) >= 0.5), movie["fraction"])
            self.assertAlmostEqual(min(movie["excursion"]), float(row["all_min_cycle_mm"]))
            self.assertAlmostEqual(
                sum(np.array(movie["excursion"]) < 1.0e-6), movie["count"] * movie["width"]
            )
        with open(PLANS / "clearance.csv") as f:
            c = list(csv.DictReader(f))
        self.assertEqual(sum(row["family"] == "quick" for row in c), 336)
        for row in c:
            pred = sum(
                float(row[k])
                for k in ("all_copper_W", "alloy_W", "extra_skin_W", "transverse_W", "longitudinal_W")
            )
            self.assertAlmostEqual(pred, float(row["projected_W"]), places=6)
            if row["adjust_current"] == "1":
                self.assertAlmostEqual(pred, float(row["target_W"]), places=6)
