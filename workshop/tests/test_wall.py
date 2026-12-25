"""Independent checks of wall location, polarization and end-to-end calibration."""

import csv
import json
import unittest
import numpy as np

from sim.interface import amplitude, Experiment
from workshop import DATA, PLANS
from workshop.wallray import camera, dot, scene, xy, film, rand, sample, fresnel
from workshop.wallstudy import SCOPES, screen


class Wetting(unittest.TestCase):
    def test_lamp_azimuth(self):
        for r in SCOPES:
            a = camera(r, r.aim, 0.0, 0.0, 0.0)
            paths = dict(scene(r, a, 633.0, "water"))
            # Analytical construction uses an invariant n*r*sin(theta)
            # whereas the implementation follows Cartesian intersections.
            for j, name in enumerate(("front", "inside1", "inside2", "through"), 3):
                t = r.polar(r.aim)[j]
                hit, ok = paths[name].lamp(r, t)
                self.assertTrue(ok[0])
                np.testing.assert_allclose(hit[0], r.lamp * xy(t), atol=2e-9)
                self.assertEqual(paths[name].lamp(r, r.beta)[1][0], name == "inside1")
            self.assertFalse(dict(scene(r, a, 633.0))["through"].valid[0])

    def test_normal_and_critical_incidence(self):
        for r in SCOPES:
            a = camera(r, 0.0, 0.0, 0.0, 0.0)
            mirror = a.bounce(r.outer, 1.0, r.n, reflection=True)
            np.testing.assert_allclose(mirror.field, a.field * (1 - r.n) / (1 + r.n), atol=1e-14)
            self.assertAlmostEqual(mirror.brightness(r, 0.0)[0, 0], ((1 - r.n) / (1 + r.n)) ** 2)
            c = np.sqrt(1 - (1 / r.n) ** 2) - 1.0e-5
            np.testing.assert_allclose(abs(np.array(fresnel(r.n, 1.0, c))), 1.0)
            x = Experiment(glass=r.n)
            theta = np.degrees(np.arcsin(1 / r.n))
            for p in ("s", "p"):
                for gap in (0.0, 40.0, 500.0):
                    close = film(gap, theta + np.array([-1.0e-8, 0.0, 1.0e-8]), p, 633.0, x)
                    self.assertTrue(np.isfinite(close).all())
                    self.assertLess(abs(close[0] + close[2] - 2 * close[1]), 1.0e-11)
                    angles = np.array([20.0, 39.0, 42.0, 45.0, 57.0, 68.0, 78.0, 88.0])
                    np.testing.assert_allclose(
                        film(gap, angles, p, 633.0, x), amplitude(gap, angles, p, 633.0, x), atol=1e-12
                    )

    def test_glass_power(self):
        for r in SCOPES:
            q = rand(9)
            a = sample(r, q, z=5.0, width=0.25)
            shell = a.bounce(r.outer, 1.0, r.n)
            front = a.bounce(r.outer, 1.0, r.n, reflection=True)

            def power(path):
                np.testing.assert_allclose(dot(path.field, path.v[:, None, :]), 0.0, atol=1.0e-12)
                return (abs(path.field) ** 2).sum(axis=2)

            np.testing.assert_allclose(power(shell) + power(front), 1.0, atol=1e-12)
            for liquid in (r.water, 1.0):
                t = shell.bounce(r.inner, r.n, liquid)
                b = shell.bounce(r.inner, r.n, liquid, reflection=True)
                np.testing.assert_allclose(
                    power(t) * t.valid[:, None] + power(b), power(shell), atol=1e-12
                )
                self.assertEqual(t.valid.all(), liquid == r.water)

    def test_calibration(self):
        doc = json.loads((DATA / "wall.json").read_text())
        with (PLANS / "wall-scan.csv").open() as f:
            table = list(csv.DictReader(f))
        for k, (rig, tube) in enumerate(zip(SCOPES, doc["tubes"], strict=True)):
            results = list(screen(rig, rand(11)))
            for detail, stored in zip(
                results, [s for s in tube["series"] if not s["angle"]], strict=True
            ):
                np.testing.assert_allclose(detail["signal"], stored["signal"], atol=1e-8)
            self.assertLess(tube["error"], 5.0e-6)
            for w, *worst in tube["calibration"]:
                rows = [r for r in table if int(r["tube"]) == k and int(r["width_mm"]) == w]
                self.assertEqual(len(rows), 15)
                values = [
                    [float(r[n]) for n in ("water_center", "water_scan", "alloy_center", "alloy_scan")]
                    for r in rows
                ]
                np.testing.assert_allclose(np.min(values, axis=0), worst, rtol=1.0e-6)
                self.assertGreaterEqual(worst[1], worst[0] - 0.005)


if __name__ == "__main__":
    unittest.main()
