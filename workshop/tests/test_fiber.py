"""Check the wetting, gas and light budgets independently of a graphics card."""

from collections import defaultdict
import csv
import json
from math import pi
import unittest

import numpy as np

from workshop import DATA, PLANS
from workshop.annulus import VOL, Section
from workshop.stemoptics import load, examine, boundary, elevation, rise, EYE
from workshop import PHOTO
from workshop.contact import A, R
from workshop.strand import dead, james
from workshop.stemfield import Field
from workshop.stemchance import recurrence
from workshop.stemflex import beam
from workshop.wetcharge import Trace, sources


def table(name):
    return json.loads((DATA / (name + ".json")).read_text())


def rows(name):
    with (PLANS / ("fiber-" + name + ".csv")).open(newline="") as f:
        yield from csv.DictReader(f)


class Stem(unittest.TestCase):
    def test_visibility_reconstruction_and_optical_cross_check(self):
        x, z, angles = load()
        pictures = table("fiberCheck")
        for ch in table("fiberSight")["runs"]:
            deg = ch["deg"]
            answer = examine(x, z, angles, deg)
            self.assertEqual(answer["clear"], ch["clear"])
            self.assertAlmostEqual(answer["span"], ch["span"], places=7)
            # No index change removes the bending at both interfaces.
            h = answer["vertical"]
            ray = elevation(x, z, EYE, h, 1.0)
            np.testing.assert_allclose(np.tan(ray), (h - z) / (EYE - x), rtol=1.0e-10)
            for i in (25, 73):
                r = answer["rows"][i]
                direction = np.deg2rad(r["sight"])
                upper = h - rise(x, direction)
                self.assertGreaterEqual(np.min(upper - z[i]), -1.0e-7)
                self.assertAlmostEqual(upper[r["index"]], z[i, r["index"]], places=6)
                self.assertAlmostEqual(upper[0] - 5, r["apparent"], places=7)
                measured = boundary(PHOTO / f"fiber-check{deg}-{i}.webp")
                ref = next(m for m in pictures if m["deg"] == deg and m["frame"] == i)
                self.assertEqual(measured, ref["web"])
                self.assertLess(max(abs(np.array(measured) - r["edge"])), 1.0)
        self.assertEqual(len(list(rows("visibility"))), 4 * 96)

    def test_meniscus_and_limit_of_a_thin_rod(self):
        self.assertLess(abs(dead(0.15) - (james(0.15, A) - james(0.15, R))), 0.00013)
        s = Section()
        self.assertAlmostEqual(s.vol @ s.rest, s.volume, places=7)
        np.testing.assert_allclose(s.ins.sum(), pi * s.a)
        np.testing.assert_allclose(s.out.sum(), pi * s.cup)
        rng = np.random.default_rng(510)
        direction = rng.normal(size=s.n)
        delta = 1.0e-6 * direction
        plus, _ = s.forces(s.rest + delta)
        minus, _ = s.forces(s.rest - delta)
        _, K = s.forces(s.rest)
        np.testing.assert_allclose((plus - minus) * 5.0e5, K @ direction, rtol=5.0e-6, atol=4.0e-8)
        self.assertAlmostEqual(beam(0.6)["k"] / beam()["k"], 16.0)

    def test_mesh_has_one_hole_and_keeps_16_grams(self):
        meta = np.fromfile(PLANS / "fiber-mesh.u32", "<u4").astype(int)
        n, a, b = meta[:3]
        wall = meta[3 : 3 + a]
        outer = meta[3 + a : 3 + a + b]
        cells = meta[3 + a + b :].reshape(-1, 3)
        self.assertEqual(len(np.unique(cells)), n)
        points = np.fromfile(PLANS / "fiber-surface.f32", "<f4").astype(float).reshape(-1, n)
        x, y = points[:2]
        h = points[2:]
        self.assertEqual(len(h), 96)
        np.testing.assert_allclose(np.hypot(x[wall] - 6, y[wall]), 0.15, atol=1.0e-6)
        np.testing.assert_allclose(np.hypot(x[outer], y[outer]), 11.5, atol=1.0e-6)
        self.assertGreater(h[:, wall].min(), 2)
        # Every boundary of this half model belongs to the cylinder, the
        # immersed rod, or the exact symmetry plane.
        edges = np.c_[cells.ravel(), np.roll(cells, -1, axis=1).ravel()]
        e, counts = np.unique(np.sort(edges, axis=1), axis=0, return_counts=True)
        self.assertEqual(counts.max(), 2)
        side = e[counts == 1]
        good = np.isin(side, wall).all(1) | np.isin(side, outer).all(1) | (abs(y[side]) < 1.0e-7).all(1)
        self.assertTrue(good.all())
        cross = x[cells] * np.roll(y[cells], -1, axis=1) - y[cells] * np.roll(x[cells], -1, axis=1)
        area = cross.sum(1)
        self.assertGreater(area.min(), 0)
        v = h[:, cells].mean(2) @ area + pi * 0.15**2 * 2
        np.testing.assert_allclose(v, VOL, rtol=1.0e-7)
        z = np.array(table("fiber")["path"]["level"])[::3]
        self.assertEqual((z.argmin(), z.argmax()), (25, 73))
        self.assertTrue((z > h[:, wall].min(1)).all() and (z < h[:, wall].max(1)).all())

    def test_constant_speed_with_decay_and_rewetting(self):
        # A triangular excursion with a 0.2 mm fall per 10 ms.
        t = np.arange(16) * 0.01
        h = np.abs(np.arange(16) % 8 - 4) * 0.2
        trace = Trace(h[:, None], np.zeros((16, 1)), t)
        s = Field(res=10)
        q0, q1 = sources(s, trace, 4, (0, 0.02))
        np.testing.assert_allclose(q0, s.charge(0.8), atol=1.0e-13)
        self.assertAlmostEqual(q1.sum(), 2 * pi * 0.15 * 0.4 * (-np.expm1(-2)))
        np.testing.assert_allclose(sources(s, trace, 6, (0,))[0], s.charge(0.4), atol=1.0e-13)
        # At full coverage, no exposed charge persists.
        self.assertEqual(sources(s, trace, 0, (0,))[0].sum(), 0)
        v, m = s.solve(q1)
        self.assertAlmostEqual(v.max(), m["peak"])
        self.assertAlmostEqual(m["pJ"], 0.5 * v @ (s.K @ v))
        np.testing.assert_allclose(v[s.metal], 0)
        v2, m2 = s.solve(q1 * 2)
        self.assertAlmostEqual(m2["pJ"], 4 * m["pJ"])
        np.testing.assert_allclose(v2, 2 * v, atol=1.0e-11)

    def test_energy_charge_and_direction_limits(self):
        data = table("fiber")
        runs = list(rows("cases"))
        self.assertEqual({a["case"] for a in runs}, set(data["cases"]))
        self.assertEqual(len(runs), 115)
        for item in runs:
            neg = sum(float(item[k + "_uJ"]) for k in ("heat", "friction", "energy", "change"))
            self.assertAlmostEqual(neg, float(item["work_uJ"]), delta=1.0e-5)
            self.assertLessEqual(float(item["boundA_A"]), float(item["peak_A"]) + 1.0e-7)
            self.assertLessEqual(float(item["boundV_V"]), float(item["volts_V"]) + 1.0e-7)
            self.assertLessEqual(float(item["total_W"]), float(item["watts_W"]) + 1.0e-7)
            if item["line_mm"]:
                self.assertAlmostEqual(
                    float(item["area_mm2"]),
                    2 * pi * float(item["a_mm"]) * float(item["line_mm"]),
                    places=7,
                )
        for item in table("fiberVolume"):
            self.assertLess(item["err"], 1.0e-6)
            self.assertLessEqual(item["cold"], item["vmean"])
            self.assertLessEqual(item["vmean"], item["hot"])
            self.assertAlmostEqual(item["hot"], max(item["profile"]))
        for r in rows("paths"):
            self.assertLessEqual(float(r["at_tabulated_E_p"]), float(r["alpha_ds"]))
            self.assertLessEqual(float(r["alpha_ds"]), float(r["ceiling"]) + 0.01)

    def test_return_tables_reconstruct_gain(self):
        # Reconstruct the full matrix starting with integer ion counts.
        positions = defaultdict(list)
        for r in rows("return"):
            positions[int(r["id"])].append(r)
        meta = table("fiberGas")
        self.assertEqual(len(positions), len(meta["items"]))
        images = np.fromfile(PLANS / "fiber-impact.u32", "<u4").reshape(-1, 80, 80)
        self.assertEqual(len(images), meta["maps"])
        total = 0
        for m in meta["items"]:
            rr = positions[m["id"]]
            width = 1 + max(int(r["zone"]) for r in rr)
            result = np.zeros((width, width + 1))
            count = np.zeros(width)
            for r in rr:
                i = int(r["zone"])
                count[i] += int(r["families"])
                result[i] += [*[int(r["to_" + str(j)]) for j in range(width)], int(r["off_track"])]
            self.assertEqual(count.sum(), m["count"])
            self.assertEqual(result.sum(), m["ions"])
            self.assertEqual(result[:, -1].sum(), m["miss"])
            gain = max(abs(np.linalg.eigvals(result[:, :-1] / count[:, None])))
            self.assertAlmostEqual(gain, m["gain"], delta=1.0e-6)
            if m["image"] >= 0:
                self.assertEqual(images[m["image"]].sum(), m["mapped"])
                self.assertLessEqual(m["mapped"], m["ions"])
            total += m["count"]
        self.assertEqual(total, meta["total"])

    def test_families_are_not_averaged_before_extinction(self):
        p = np.array([0.0, 0.01, 0.03])
        # Same expected return 100 but a different probability of survival.
        mixed = recurrence(np.array([[[0], [200]]]), p, (1,))
        steady = recurrence(np.array([[[100], [100]]]), p, (1,))
        np.testing.assert_allclose(mixed[:, 0], 0.5 * (1 - (1 - p) ** 200))
        np.testing.assert_allclose(steady[:, 0], 1 - (1 - p) ** 100)
        self.assertGreater(steady[1, 0], mixed[1, 0])
        # Zone 0 sends all its offspring to sterile zone 1.
        dead = recurrence(np.array([[[0, 1000]], [[0, 0]]]), p, (1, 2))
        self.assertGreater(dead[1, 0], 0.49)
        self.assertEqual(dead[:, 1].sum(), 0.0)
        np.testing.assert_array_equal(recurrence(np.zeros((3, 7, 3)), p), 0.0)
        # A deterministic chain has p**generation probability of survival.
        k = recurrence(np.ones((1, 1, 1)), p)
        np.testing.assert_allclose(k[:, :4], p[:, None] ** np.array([1, 4, 8, 16]), rtol=1.0e-10)

    def test_published_probability(self):
        meta = table("fiberGas")
        a = np.fromfile(PLANS / "fiber-chance.f32", "<f4").reshape(meta["maps"], 101, 6)
        self.assertTrue(np.isfinite(a).all() and a.max() <= 1 and a.min() >= 0)
        self.assertEqual(a[:, 0].sum(), 0)
        self.assertTrue((np.diff(a, axis=1) >= 0).all())
        self.assertTrue((np.diff(a[:, :, :4], axis=2) <= 0).all())
        self.assertTrue((a[:, :, 4] <= a[:, :, 3]).all() and (a[:, :, 3] <= a[:, :, 5]).all())
        for r in rows("chance"):
            k = meta["items"][int(r["id"])]["image"]
            j = round(1000 * float(r["gamma"]))
            np.testing.assert_allclose(
                a[k, j, :4], [float(r[n]) for n in ("p1", "p4", "p8", "p16")], rtol=2.0e-6, atol=1.0e-36
            )
