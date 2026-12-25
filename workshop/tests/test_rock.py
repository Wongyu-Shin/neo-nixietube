"""Independent limits for sloshing and the lateral witness."""

from dataclasses import replace
import json
from math import pi
from pathlib import Path
import tempfile
import unittest

import numpy as np

from workshop import DATA, PLANS
from workshop.meniscus import Glass
from workshop.rock import Slosh, MASS, RADIUS
from workshop.rim import Rim, grid
from workshop.lateral import Suspension, Reading
from workshop.polebeat import Base
from workshop.modulate import Signal, analyze, synthesize, drive
from workshop.rockcheck import audit


class Rock(unittest.TestCase):
    def test_cylinder(self):
        for m in (1, 2, 3):
            w = Slosh(56, m, Glass(radius=RADIUS, advance=90.0, recede=90.0), angle=90.0)
            np.testing.assert_allclose(w.freq[:3], w.theoretical()[:3], rtol=0.007)
            # Cauchy interlacing is non-strict. A mode with zero trace can be shared.
            tol = 64 * np.finfo(float).eps
            self.assertTrue(np.all(w.freq[:-1] <= w.pinned * (1 + tol)))
            self.assertTrue(np.all(w.pinned <= w.freq[1:] * (1 + tol)))
            self.assertLess(w.err, 1e-9)
            self.assertTrue(np.all(np.linalg.eigvalsh(w.drag(40.0)) > 0))
            _, amp = w.fixed(np.ones(w.n), 6.4)
            self.assertLess(abs(amp[-1]), 1e-10)
        water = np.loadtxt(PLANS / "rock-water.csv", delimiter=",", skiprows=1)
        self.assertLess(np.max(abs(water[:, 4])), 0.64)
        self.assertLess(np.max(abs(water[:, 7])), 7.0)

    def test_tones(self):
        x = np.linspace(-pi, pi, 700)
        for kind in ["shift", "two", "same"]:
            s = Signal(kind=kind)
            k, c = s.fourier()
            self.assertAlmostEqual(np.linalg.norm(c), 1.0, places=8)
            np.testing.assert_allclose(np.exp(-1j * np.outer(x, k)) @ c, s.envelope(x), atol=2e-5)
        with self.assertRaises(ValueError):
            Signal(kind="unknown").fourier()

    def test_projection_contact_and_energy(self):
        with tempfile.TemporaryDirectory() as d:
            q = Rim(Path(d), 6, 8, 24)
            q.attach(Base(q.ref, 5.0, 12))
            # Same two tones, by frequency convolution and by time-domain synthesis.
            signal = Signal(kind="two")
            f = signal.carrier
            q.loads(f + signal.speed, signal.speed)
            coeff, _ = analyze(q, signal, nt=16)
            x = np.arange(31) * 2 * pi / 31
            np.testing.assert_allclose(
                synthesize(coeff, x),
                q.dc + (np.exp(-1j * x)[:, None, None] * q.beat).real,
                rtol=1.0e-8,
                atol=1.0e-14,
            )
            a, b = audit(q.base, az=10)
            self.assertLess(abs(a / b - 1), 0.025)
            base, monitor = analyze(q, replace(signal, kind="same"), nt=16)
            self.assertLess(np.linalg.norm(base[1:]), 1e-14)
            self.assertGreater(monitor["metal"], 0)
            # Friction must stop a small drive locally, and dissipate at the slip bound.
            frozen = drive(q, coeff * 0.001, signal, per=72, cycles=2)
            self.assertLess(abs(q.trace(frozen[0])).max(), 1.0e-9)
            hist, reaction, stats = drive(q, coeff, signal, per=96, cycles=9)
            disp = q.trace(hist)
            self.assertGreater(np.ptp(disp, axis=0).max(), 0.1)
            slips = np.diff(disp, axis=0, prepend=0.0) * 0.001
            np.testing.assert_allclose(slips * reaction, abs(slips) * q.limit, atol=1.0e-15)
            self.assertLess(abs(reaction).max(), 1.00001 * q.limit)
            np.testing.assert_allclose(
                np.cumsum(stats[:, 1] - stats[:, 2] - stats[:, 3]), stats[:, 0], atol=5e-12
            )
            self.assertTrue(np.all(stats[:, 2:4] > -1e-14))

    def test_movie(self):
        q = json.loads((DATA / "rock.json").read_text())["reference"]
        film = q["film"]
        h = np.fromfile(PLANS / "rock-surface.f32", dtype="<f4").reshape(96, 32, 121).astype(float)
        np.testing.assert_allclose(
            np.cos(np.outer(grid(32), np.arange(32))) @ h[:, :, -1].T,
            np.array(film["exposed"]).T,
            atol=4e-7,
        )
        r = np.arange(120)
        volume = (
            2
            * pi
            * (RADIUS / 120) ** 2
            * (h[:, 0, :-1] @ (0.5 * r + 1 / 6) + h[:, 0, 1:] @ (0.5 * r + 1 / 3))
        )
        np.testing.assert_allclose(volume, MASS * 1.0e6 / Glass().rho, atol=1.0e-4)
        self.assertAlmostEqual(q["area"], 2 * pi * RADIUS * np.mean(film["width"]), places=6)
        self.assertEqual(2 * sum(x >= 1 for x in film["width"]), 8)
        self.assertEqual(2 * sum(x < 0.01 for x in film["width"]), 20)
        self.assertLess(q["peak"], q["surface"])
        self.assertAlmostEqual(q["work"], q["heat"] + q["friction"] + q["energy"], places=5)

    def test_witness(self):
        q = Reading(5.0, 7, (10, 14, 3))
        f, m, _ = q.get()
        r, t, _ = q.get("r")
        self.assertAlmostEqual(f, -r, places=15)
        self.assertAlmostEqual(m, -t, places=15)
        self.assertLess(f, 0.0)
        self.assertGreater(q.get("s")[0], 0.0)
        self.assertEqual(q.get("a")[0], 0.0)
        self.assertEqual(q.get("b")[0], 0.0)
        T, trace = Suspension().response(f, m, np.array([0, 0.5, 500]))
        self.assertAlmostEqual(T[0], 1.56709, places=5)
        self.assertTrue(0.00008 < -trace[1, 0] < 0.00009)
        np.testing.assert_allclose(trace[[0, 2]], 0.0, atol=1.0e-12)
