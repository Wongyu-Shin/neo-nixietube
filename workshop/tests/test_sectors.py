"""Symmetry, scale, independent Fourier inversion and charge reconstruction."""

import csv
import json
from math import pi
import unittest
import numpy as np

from workshop import DATA, PLANS, PHOTO
from workshop.singlelight import measure
from workshop.sectors import Wall, shares, ellipse
from workshop.sectorstudy import reconstruct
from workshop.sectorlight import track
from workshop.swirl import RHO


class Sectors(unittest.TestCase):
    def test_shared_angle(self):
        lo, hi = Wall().overlap
        self.assertAlmostEqual(np.degrees(np.arccos(hi)), 144.4)
        self.assertAlmostEqual(np.degrees(np.arccos(lo)), 146.8)
        for t in (0.125, 0.5, 0.875):
            start = np.cos(np.radians(Wall().effective(t))).mean()
            self.assertAlmostEqual(start, (1 - t) * lo + t * hi)
        with self.assertRaises(ValueError):
            Wall((143.0, 121.0)).effective()
        with self.assertRaises(ValueError):
            Wall((120.0, 135.0)).effective()
        with self.assertRaises(ValueError):
            Wall().effective(1)
        for m in (7, 31, 47, 63):
            phi = 2 * pi * (np.arange(m) + 0.5) / m
            for a in (0.0, 30.0, 89.0, 178.0, 216.0):
                for w in (0.0, 0.2, 60.0, 70.0, 170.0, 180.0):
                    s = shares(phi, a, w)
                    np.testing.assert_allclose(s, shares(phi, -a, w)[::-1], atol=1.0e-13)
                    self.assertAlmostEqual(s.sum() / m, w / 180.0)
                    # Approximate the area of every cell by subpixel counting.
                    theta = phi[:, None] + 2 * pi / m * ((np.arange(4000) + 0.5) / 4000 - 0.5)
                    u = np.mod(np.rad2deg(theta) - a + 90, 180) - 90
                    np.testing.assert_allclose(s, np.mean(abs(u) < w / 2, axis=1), atol=5.1e-4)

    def test_coordinates(self):
        m = np.arange(96) * 2 * pi / 48
        for sign in [-1, 0, 1]:
            xy = np.array([2 * np.cos(m), sign * 0.6 * np.sin(m)]).T
            r = ellipse(xy, 48)
            self.assertAlmostEqual(r["ratio"], sign * 0.3)
            self.assertEqual(r["turns"], sign * 2)
            p = track([dict(x=720 + 80 * x, y=400 - 82 * y) for x, y in xy])
            self.assertEqual(p["turns"], sign * 2)
            # A loop around the centroid need not wind around the tube axis.
            self.assertEqual(ellipse(xy + [2.5, 0], 48)["turns"], 0)

    def test_camera(self):
        # WebP and PNG may round slightly differently at the boundary.
        table = json.loads((DATA / "sectorsLight.json").read_text())
        self.assertNotIn("preview", table)
        self.assertEqual(len(table["frames"]), 96)
        for j in table["control"]:
            redetect = measure(PHOTO / f"sectors-film-{j}.webp")[-1]
            target = table["frames"][j]
            self.assertEqual(target["frame"], j)
            self.assertIsNotNone(redetect)
            for k in ("x", "y"):
                self.assertAlmostEqual(target[k], redetect[k], delta=1.0)
            self.assertFalse(any(measure(PHOTO / f"sectors-dark0-{j}.webp")))
        for k, metric in enumerate(table["metrics"]):
            with (PLANS / "sectors-light.csv").open() as fd:
                pts = [dict(x=float(r[4]), y=float(r[5])) for r in list(csv.reader(fd))[1 + k :: 3]]
            self.assertEqual(len(pts), 96)
            trace = track(pts)
            self.assertEqual(trace["turns"], metric["turns"])
            self.assertAlmostEqual(trace["repeat"], metric["repeat"], 6)
            np.testing.assert_allclose(trace["span"], metric["span"], atol=1.0e-6)

    def test_surface(self):
        src = json.loads((DATA / "sectors.json").read_text())
        coeff = np.fromfile(PLANS / "sectors-surface.f32", dtype="<f4").reshape(5, 96, 47, 97)
        a = np.arange(1, 24)
        phi = np.outer(2 * pi * (np.arange(47) + 0.5) / 47, a)
        basis = np.column_stack((np.ones(47), np.cos(phi), np.sin(phi)))
        for profile, rec in zip(coeff, src["tracks"]):
            h = profile[:, :, -1] @ basis.T
            np.testing.assert_allclose(h - rec["wall"], rec["rise"], atol=6e-7)
            V, xy = reconstruct(np.linspace(0, 11.5, 97), profile)
            np.testing.assert_allclose(V, 16.0e6 / RHO, atol=0.0002)
            np.testing.assert_allclose(xy, rec["xy"], atol=5e-8)

    def test_work(self):
        src = json.loads((DATA / "sectors.json").read_text())
        r = src["records"]
        self.assertEqual(len(r), 68)
        for k, v in r.items():
            self.assertAlmostEqual(
                v["work"], sum(v[j] for j in ["stored", "heat", "bias", "friction"]), places=5
            )
            self.assertLessEqual(v["total"], 1.250001)
            if v["peaks"]:
                self.assertLessEqual(v["peakA"], 3.00001)
                self.assertLessEqual(v["boundV"], 12.00001)
            self.assertLess(v["whole"], 1.0)
        for k in ("axis", "quarter", "glass", "coated"):
            self.assertLess(r[k]["minor"], 1e-8)
        for k in ("tilt", "long", "time", "refined"):
            self.assertEqual(r[k]["turns"], 2)
            self.assertLess(abs(r[k]["minor"] - r["tilt"]["minor"]), 0.003)
            self.assertLess(r[k]["repeat"], 0.0002)
        self.assertLess(r["low"]["peak"], 0.001)
        self.assertEqual(r["mirror"]["turns"], -2)
        self.assertAlmostEqual(r["mirror"]["ratio"], -r["tilt"]["ratio"])

    def test_charge(self):
        with (PLANS / "sectors-charge.csv").open() as f:
            data = list(csv.DictReader(f))
        self.assertEqual(len(data), 1872)
        for k in range(0, len(data), 4):
            block = {t["source"]: t for t in data[k : k + 4]}
            self.assertEqual(len(block), 4)
            for row in block.values():
                self.assertLess(float(row["error"]), 1e-6)
                self.assertAlmostEqual(
                    float(row["high_V"]) - float(row["low_V"]), float(row["gas_span_V"])
                )
            # Quadratic energy identity for adding and subtracting sources.
            E = {s: float(t["stored_pJ"]) for s, t in block.items()}
            self.assertAlmostEqual(E["same"] + E["opposite"], 2 * (E["glass"] + E["coat"]), places=9)
            for sign in ("same", "opposite"):
                self.assertAlmostEqual(float(block["glass"]["glass_pC"]), float(block[sign]["glass_pC"]))
                self.assertAlmostEqual(
                    float(block["coat"]["coating_pC"]), abs(float(block[sign]["coating_pC"]))
                )
