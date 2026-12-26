"""Independent checks of the load, displayed shape, electrostatics and optics."""

import csv
import json
from math import pi
from pathlib import Path
from shutil import which
import subprocess
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from workshop import DATA, PHOTO, PLANS
from workshop.single import pulse, setup, field_bands, slow_force, tip
from workshop.singleload import resultant, independent
from workshop.singleq import measured, Vessel
from workshop.singlelight import mark, measure, THRESHOLDS
from workshop.quadrant import Pickup, check_linear
from workshop.poles import Winding
from workshop.swirl import RHO


class Single(unittest.TestCase):
    def test_nozzle(self):
        from workshop.nozzle import PANELS, LEVELS, contrasts, band
        from PIL import Image
        from statistics import median

        d = json.loads((DATA / "nozzle.json").read_text())
        self.assertEqual([f["ms"] for f in d["frames"]], [1, 2, 3, 4, 5, 6, 7, 8, 10])
        with Image.open(PHOTO / "chao-5.png") as img:
            rgb = img.convert("RGB")
        for (t, x), f in zip(PANELS, d["frames"]):
            # Recompute the 31 measured pixels from the PNG independently of numpy.
            measure = []
            for y in range(d["top"], d["bottom"]):
                ref = [rgb.getpixel((x + j, y)) for j in range(-28, 29) if abs(j) >= 19]
                background = list(map(median, zip(*ref)))
                pts = [rgb.getpixel((x + j, y)) for j in range(-15, 16)]
                measure.append(sorted(max(abs(a - b) for a, b in zip(p, background)) for p in pts)[-2])
            self.assertEqual(measure, f["score"])
            for k, limit in enumerate(LEVELS):
                gaps = [
                    len(s)
                    for s in "".join("x" if v >= limit else "-" for v in measure).strip("-").split("x")
                ]
                self.assertEqual(f["rows"][k]["count"], max(gaps))
        self.assertEqual(band(contrasts(np.asarray(rgb), 315), 50)[0], 14)
        self.assertEqual([v["count"] for v in d["frames"][7]["rows"][:3]], [16, 17, 19])
        self.assertEqual([v["count"] for v in d["frames"][8]["rows"][:3]], [18, 19, 19])

    def test_detached_reference(self):
        from workshop.singlelift import budget
        from workshop.swirl import G

        data = json.loads((DATA / "singleLift.json").read_text())
        with (PLANS / "single-lift.csv").open() as fp:
            rows = list(csv.DictReader(fp))
        self.assertEqual(len(rows), 96)
        for row in rows:
            cfg = data["cases"][int(row["case"])]
            R = cfg["radius"] * 1e-3
            c = cfg["cosine"]
            sigma = cfg["sigma"]
            d, h = float(row["sphere_mm"]), float(row["rise_mm"])
            v = 4 * pi * (d / 2000) ** 3 / 3
            H = 0.016 / (RHO * pi * R**2)
            # Independent gravity integral on a curved surface translated
            # at constant slope. The circumference also loses a strip of wall.
            u, w = np.polynomial.legendre.leggauss(5)
            r = R * (u + 1) * 0.5
            z = H + 0.002 * (0.5 - (r / R) ** 2)

            def energy(drop):
                profile = z - drop / (pi * R**2)
                grav = 0.5 * pi * R * RHO * G * (w @ (r * profile**2))
                return grav - 2 * pi * R * sigma * c * (H - 0.001 - drop / (pi * R**2))

            delta = (
                energy(v) - energy(0) + 4 * pi * (d / 2000) ** 2 * sigma + RHO * G * v * (H + h / 1000)
            )
            self.assertAlmostEqual(delta * 1e6, float(row["lower_bound_uJ"]), places=6)
        for d, h in [(-1, 8), (5, 10), (1, 0), (3, 40)]:
            with self.assertRaises(ValueError):
                budget(d, h, 11.5, -0.68, 0.535, RHO)

    def test_wave_work(self):
        data = json.loads((DATA / "singleLift.json").read_text())
        with (PLANS / "single-work.csv").open() as fp:
            rows = list(csv.DictReader(fp))
        self.assertEqual(len(rows), 288)
        for i, cfg in enumerate(data["cases"]):
            for kind in ("rings", "wire", "peak"):
                block = [a for a in rows if a["model"] == kind and int(a["case"]) == i]
                self.assertEqual([int(a["cycle"]) for a in block], list(range(1, 25)))
                stored = 0.0
                for row in block:
                    stored += float(row["work_uJ"]) - float(row["drag_uJ"]) - float(row["wall_uJ"])
                    self.assertAlmostEqual(stored, float(row["end_uJ"]), places=7)
                    self.assertLessEqual(float(row["end_uJ"]), float(row["peak_uJ"]))
                self.assertAlmostEqual(
                    max(float(a["peak_uJ"]) for a in block), cfg[kind]["peak"], places=7
                )
                self.assertLess(cfg[kind]["error"], 1e-7)

    def test_drive(self):
        for order in (1, 2, 4, 8):
            k, x = pulse(order)
            a = 2 * pi * (np.arange(63) + 0.37) / 63
            s = (np.exp(1j * np.outer(a, k)) @ x) / x.sum()
            np.testing.assert_allclose(s, np.cos(a / 2) ** order, atol=5e-14)
            self.assertAlmostEqual(x @ x, 1.0)
            self.assertAlmostEqual(
                2 * np.mean(np.cos(a) * abs(s * x.sum()) ** 2), 2 * order / (order + 1)
            )
        with self.assertRaises(AssertionError):
            pulse(0)

    def test_integration(self):
        with TemporaryDirectory() as tmp:
            mesh = (6, 9, 28, 10, 84)
            q = setup(Path(tmp), "glass", mesh, cut=4, nt=26, samples=6, res=(8, 8, 2))
            self.assertFalse(q.base.ring)
            b, w, m, r = field_bands(q, 8.0, 4500.0, 4)
            self.assertGreater(m, 0)
            self.assertAlmostEqual(w.sum() + m, r)
            self.assertAlmostEqual(w[0], q.base.c.R)
            F = resultant(q, b)
            for phase in [0.0, 0.427, 1.73, pi, 4.39]:
                direct = independent(q, b, phase)
                total = (np.exp(-1j * phase * np.arange(len(F))) @ F).real
                np.testing.assert_allclose(direct, [total[0], 0, total[1]], atol=1e-13)
            for core in [Winding(mu=1.0), Winding(shift=0.0)]:
                q = setup(Path(tmp), "glass", mesh, coil=core, cut=4, nt=26, samples=6, res=(8, 8, 2))
                b = field_bands(q, 8.0, 4500.0, 2)[0]
                if not core.shift:
                    np.testing.assert_allclose(slow_force(q, b)[:, 1:], 0, atol=1e-12)
                    np.testing.assert_allclose(resultant(q, b)[:, 0], 0, atol=1e-14)
                else:
                    self.assertEqual(tip(q.base, 4500), 0j)

    def test_geometry_and_tracks(self):
        for i in range(4):
            s = measured(i, 48)
            # Closed-form quadrature of piecewise linear profiles. The
            # angular mean cancels non-axisymmetric Fourier coefficients.
            a, b = s.r[:-1], s.r[1:]
            h = s.h.mean(axis=1)
            vol = (pi / 3) * np.diff(s.r) @ ((2 * a + b) * h[:, :-1] + (a + 2 * b) * h[:, 1:]).T
            np.testing.assert_allclose(vol, 16e6 / RHO, rtol=3.0e-7)
            for j in (0, 12, 21, 36, 47):
                u, v, w = (s.coverage(j, tau) for tau in (0.001, 0.01, np.inf))
                self.assertTrue(np.all((u <= v + 1e-10) & (v <= w + 1e-10)))
                np.testing.assert_allclose(
                    w, s.wall[j : j + 49].max(axis=0) - s.wall[j + 48], atol=1e-10
                )
            fine = measured(i, 96)
            np.testing.assert_allclose(fine.wall[:, ::2], s.wall)
        report = json.loads((DATA / "singleCharge.json").read_text())["tracks"]
        for idx, j in ((0, 12), (3, 36)):
            g = Vessel(measured(idx), j, 0.9)
            self.assertLess(max(abs(check_linear(g))), 0.001)
            p = Pickup(g, 0.0)
            d, v = p.measure()
            ref = next(r for r in report if r["frame"] == j and r["case"] == idx and not r["tau"])
            for key in ("pC", "energy"):
                self.assertAlmostEqual(d[key] / ref[key], 1.0, places=6)
            mult, u = p.solve(7 * g.deposit())
            np.testing.assert_allclose(u, 7 * v, atol=1e-7)
            self.assertAlmostEqual(mult["energy"] / d["energy"], 49, places=6)
            self.assertLess(max(mult["err"], mult["work"]), 2e-6)

    def test_tables(self):
        for name, count in [
            ("single-scan", 728),
            ("single", 139),
            ("single-load", 32),
            ("single-timing", 156),
            ("single-light", 288),
        ]:
            with (PLANS / (name + ".csv")).open() as f:
                keys, *rows = csv.reader(f)
            self.assertEqual(len(rows), count)
            self.assertTrue(all(len(r) == len(keys) for r in rows))
        report = json.loads((DATA / "singleLoad.json").read_text())
        for r in report:
            self.assertLessEqual(r["maxZ"], r["upperZ"] + 1.0e-7)
            self.assertLessEqual(r["upperZ"] / r["weight"], 0.06)
            self.assertAlmostEqual(r["watts"] + r["lead"] + r["reserve"], r["total"], places=6)
            self.assertAlmostEqual(r["lead"], r["extra"] * r["amps"] ** 2, places=6)
            self.assertEqual(bool(r["motion"]), r["fine"])
            if r["key"] == "peak":
                self.assertLessEqual(r["boundV"], 12.0)
                self.assertLessEqual(r["peakA"], 3.0)
                if r["fine"]:
                    self.assertLess(r["motion"][1], 1.0e-6)

    def test_lit_and_dark_pairs(self):
        trace = json.loads((DATA / "singleLight.json").read_text())
        for i in trace["control"]:
            off = measure(PHOTO / f"single-dark0-{i}.webp")
            on = measure(PHOTO / f"single0-film-{i}.webp")
            self.assertFalse(any(off))
            self.assertTrue(all(on))
            for k in ("x", "y"):
                self.assertLess(abs(on[-1][k] - trace["frames"][i][k]), 2.0)
        rgb = np.zeros((800, 1424, 3), np.uint8)
        for box, ok in [((330, 360, 600, 660), True), ((380, 411, 765, 830), False)]:
            y, z, x, u = box
            rgb[y:z, x:u] = 255
            self.assertEqual(mark(rgb, THRESHOLDS[-1]) is not None, ok)

    @unittest.skipUnless(which("ffmpeg"), "ffmpeg not installed")
    def test_compressed_highlights(self):
        ref = json.loads((DATA / "singleLight.json").read_text())["frames"]
        for ext in ("mp4", "webm"):
            with subprocess.Popen(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    PHOTO / ("single0." + ext),
                    "-f",
                    "rawvideo",
                    "-pix_fmt",
                    "rgb24",
                    "-",
                ],
                stdout=subprocess.PIPE,
            ) as p:
                x = []
                for point in ref:
                    frame = np.frombuffer(p.stdout.read(1424 * 800 * 3), np.uint8).reshape(800, 1424, 3)
                    d = mark(frame, 245)
                    self.assertIsNotNone(d)
                    x.append(d["x"])
                    self.assertLess(np.hypot(d["x"] - point["x"], d["y"] - point["y"]), 6.0)
                self.assertFalse(p.stdout.read(1))
                self.assertEqual(p.wait(), 0)
                self.assertLess(abs(np.ptp(x) - 167), 3.0)
