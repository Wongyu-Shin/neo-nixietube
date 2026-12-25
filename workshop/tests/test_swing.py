"""Cross-check the air-core dry fixture with the same firmware and solids."""

import unittest
import csv
import json
from math import sqrt
import numpy as np
from workshop import PLANS, DATA
from workshop.pendulum import CLOCK, PER, FRAMES, TAKE, DUTY, Pair, signal, motion


class Swing(unittest.TestCase):
    def test_timer(self):
        data = json.loads((DATA / "swing.json").read_text())
        self.assertEqual(
            [data["clock"], data["per"], data["frames"], data["take"]], [CLOCK, PER, FRAMES, TAKE]
        )
        self.assertEqual(data["counts"], DUTY)
        for level in (1, 2, 4):
            u, h = np.array(list(signal(level))).T
            self.assertAlmostEqual(h.sum(), PER * 32 / CLOCK)
            self.assertAlmostEqual(u @ h, 0)
            self.assertTrue((h > 0).all())
        self.assertAlmostEqual(TAKE * PER / CLOCK, 0.2499)
        self.assertAlmostEqual(FRAMES * PER / CLOCK, 0.200015625)

    def test_reciprocity(self):
        data = json.loads((DATA / "swing.json").read_text())
        for pack in data["packs"]:
            pair = Pair(pack["pitch"])
            np.testing.assert_allclose(
                [pair.L1, pair.L2], np.array([pack["drive"]["L"], pack["ring"]["L"]]) * 1e-6
            )
            for d in (4.75, 6, 8, 12, 23.875):
                m, g = pair.m(d)
                self.assertGreater(m, 0)
                self.assertLess(m, sqrt(pair.L1 * pair.L2))
                self.assertLess(g, 0)
                np.testing.assert_allclose(pair.m(d, True), [m, g], rtol=1.0e-11, atol=0)
                slope = (pair.m(d + 0.0001)[0] - pair.m(d - 0.0001)[0]) / 2.0e-7
                self.assertAlmostEqual(g / slope, 1, places=8)
                np.testing.assert_allclose(
                    pack["values"][int(8 * (d - 4))], [m * 1e6, g * 1e3], rtol=1e-11
                )
                limit = (
                    1.0e-7
                    * pair.drive["length"]
                    * pair.ring["length"]
                    / ((4.7 - 4 * pair.pitch) * 0.001) ** 2
                )
                self.assertLess(abs(g), limit)

    def test_periodic_energy(self):
        pair = Pair()
        with (PLANS / "swing-check.csv").open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 30)
        for v in rows:
            d = float(v["separation_mm"])
            p = pair.fixed(d, int(v["level"]), float(v["joint_ohm"]))
            self.assertGreater(p["force_uN"], 0)
            np.testing.assert_allclose(
                list(p.values()), [float(x) for x in list(v.values())[3:-1]], rtol=1.0e-10
            )
        x = motion(pair)
        self.assertTrue(x(6) > x(8) > x(10) > x(12) > 0)
        self.assertAlmostEqual(x(8), 0.3843, places=3)

    def test_solids(self):
        import cadquery as cq
        import trimesh

        assembly = cq.importers.importStep(str(PLANS / "swing.step"))
        self.assertEqual(len(assembly.solids().vals()), 11)
        for key in ("back", "cheek", "foot", "form", "cap"):
            mesh = trimesh.load(PLANS / f"swing-{key}.stl")
            self.assertTrue(mesh.is_volume)
            self.assertAlmostEqual(mesh.bounds[0, 2], 0, places=5)
        with (PLANS / "swing-clearance.csv").open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 8)
        for r in rows:
            self.assertAlmostEqual(
                float(r["min_clearance_at_rest_mm"]), float(r["separation_mm"]) - 4.7, places=5
            )
