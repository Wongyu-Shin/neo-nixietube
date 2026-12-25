"""Regress physical balances independently of local PyGasMix inputs."""

import csv
import json
from math import log
import unittest

import numpy as np

from workshop import DATA, PLANS
from workshop.electricpull import loaded, LoadedPool, projected
from workshop.charge import EPS
from workshop.hepressure import DAY, GLASS, TIME, history


class GlassWall(unittest.TestCase):
    def test_helium_conservation(self):
        for material in GLASS:
            gas, wall, out = history(TIME, material)
            self.assertAlmostEqual(gas[0], 1.0)
            self.assertAlmostEqual(wall[0], 0.0)
            np.testing.assert_allclose(gas + wall + out, 1.0, atol=5.0e-8, rtol=0)
            self.assertTrue(np.all(np.diff(gas) < 0))
            self.assertTrue(np.all(np.diff(out) > -1.0e-10))
            np.testing.assert_allclose(history(TIME, material, n=64)[0], gas, atol=2.0e-6, rtol=0)

    def test_long_time_steady_resistance(self):
        a, b = 0.9, 1.1
        for tag, (k, D) in GLASS.items():
            time = (b - a) ** 2 / (np.pi**2 * D) / DAY
            p = history([time * 15, time * 16], tag, inner=a, outer=b)[0]
            slope = -np.log(p[1] / p[0]) / (time * DAY)
            self.assertAlmostEqual(slope / (2 * k / (a * a * log(b / a))), 1.0, delta=0.002)

    def test_projection_is_area_weighted(self):
        # Two annuli under fields of 1, 2 V/mm. Equal widths, unequal areas.
        data = dict(
            pos=np.array([[0.0, 0.0], [4.5, 0.0], [9.0, 0.0], [2.0, 1.0], [7.0, 1.0]]),
            tri=np.array([[1, 2, 4], [0, 1, 3]]),
            ng=2,
            metal=[0, 1, 2],
        )
        field = dict(pot=np.array([0.0, 0.0, 0.0, 1.0, 2.0]))
        np.testing.assert_allclose(
            projected(LoadedPool(n=1), data, field), 0.5 * EPS * 1.0e6 * (1 + 3 * 4) / 4.0
        )

    def test_charged_wall(self):
        base, _ = loaded(0)
        wet, info = loaded(58, scale=0.55)
        self.assertTrue(0.05 < base.delta - wet.delta < 0.10)
        self.assertAlmostEqual(base.hi, wet.hi)
        self.assertLess(info["error"], 2.0e-6)
        self.assertLess(info["centre"], 0.0)


class PublishedKernels(unittest.TestCase):
    def test_rebuild_return_matrix(self):
        data = json.loads((DATA / "helium.json").read_text())
        sums = [np.zeros((row["bins"], row["bins"])) for row in data["cases"]]
        with (PLANS / "he-return.csv").open() as f:
            stream = csv.reader(f)
            next(stream)
            for line in stream:
                idx, _, i = map(int, line[:3])
                row = data["cases"][idx]
                n = row["perBin"]
                self.assertEqual(int(line[5]), n)
                sums[idx][i] += np.array(line[7 : 7 + row["bins"]], float) / (n * row["blocks"])
        images = np.fromfile(PLANS / "he-births.bin", dtype="<u4").reshape(-1, 96, 96)
        for row, m in zip(data["cases"], sums):
            self.assertAlmostEqual(max(abs(np.linalg.eigvals(m))), row["rho"], places=7)
            self.assertAlmostEqual(m.sum() / len(m), row["ions"] * (1 - row["unassigned"]), places=7)
            if row["frame"] >= 0:
                self.assertEqual(images[row["frame"]].sum(), row["counted"])


if __name__ == "__main__":
    unittest.main()
