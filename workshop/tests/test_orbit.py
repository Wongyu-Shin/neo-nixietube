"""Independent checks for the travelling crest, dry charge, and gas diagnostic."""

from copy import deepcopy
from dataclasses import replace
import json
from math import pi
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from workshop import DATA, PLANS
from workshop.orbit import Orbit, currents, projection
from workshop.orbitcheck import checks, input_check
from workshop.orbitpaths import Field, gain
from workshop.orbitpull import work
from workshop.orbitstudy import setup, attach
from workshop.quadrant import Surface, Barrel, Pickup, PER, R, check_linear, weight_check
from workshop.tworows import Around, fixed, sample, analyze


class OrbitTest(unittest.TestCase):
    def test_spectrum(self):
        t = np.arange(48) * 2 * pi / 48
        for direction in (-1, 1):
            for part in (0.0, 0.5, 1.0):
                signal = Orbit(reverse=direction, balance=part)
                f, i = signal.bands()
                np.testing.assert_allclose(np.linalg.norm(i, axis=0), 3.0)
                wave = np.exp(-1j * np.outer(t / signal.speed, f - signal.carrier)) @ i
                c = np.cos(t[:, None] - direction * np.arange(4) * pi / 2)
                exact = 3.0 * (np.sqrt(1 - part) + np.sqrt(2 * part) * np.exp(1j * signal.phase) * c)
                np.testing.assert_allclose(wave, exact, atol=1.0e-11)
        with self.assertRaises(ValueError):
            Orbit(reverse=0).bands()

    def test_induction_and_reflection(self):
        mesh = (5, 8, 24, 12, 96)
        with TemporaryDirectory() as folder:
            q = setup(Path(folder), mesh)
            attach(q, mesh)
            sig = Orbit()
            audit = checks(q, sig, mesh[-1])
            self.assertLess(audit["direct"], 1.0e-10)
            self.assertLess(audit["imbalance"], 1.0e-10)
            self.assertLess(input_check(q.base, sig)[4], 0.03)
            _, m = currents(q.base, sig)
            self.assertAlmostEqual(m["integral"], m["metal"], places=6)
            # One frequency cannot drive this 6.2 Hz difference force.
            c, _ = projection(q, replace(sig, balance=0))
            self.assertEqual(abs(c[1:]).max(), 0.0)

    def test_volume_and_travel(self):
        meta = json.loads((DATA / "orbit.json").read_text())["film"]
        s = Surface(126)
        data = np.loadtxt(PLANS / "orbit-wall.csv", delimiter=",", skiprows=1)
        np.testing.assert_allclose(data[:, 3].reshape(96, 63), s.wall[:, 1::2], atol=1.0e-6)
        r, h = s.r, s.h.mean(1)
        ml = (
            pi
            / 3
            * ((2 * r[:-1] + r[1:]) * h[:, :-1] + (r[:-1] + 2 * r[1:]) * h[:, 1:])
            @ np.diff(r)
            / 1000
        )
        np.testing.assert_allclose(ml, 20 / 6.44, rtol=1.0e-6)
        phase = np.unwrap(np.angle(s.wall @ np.exp(1j * s.phi)))
        self.assertTrue(np.all(np.diff(phase) > 0))
        np.testing.assert_allclose((phase[PER:] - phase[:-PER]) / (2 * pi), 1, atol=0.01)
        self.assertAlmostEqual(meta["turns"], 2, delta=0.01)
        self.assertGreater(s.h.min(), 3.0)

    def test_charge_and_probe(self):
        s = Surface(24)
        g = Barrel(s, 3, 0.6)
        high = s.wall[3 : PER + 4].max(0)
        np.testing.assert_allclose(s.coverage(3), high - s.wall[PER + 3])
        previous = np.full(s.n, np.inf)
        for tau in (np.inf, 0.1, 0.01, 0.001):
            row = g.deposit(tau)
            self.assertTrue((row >= 0).all())
            q = row.sum(1)
            np.testing.assert_allclose(q, s.coverage(3, tau) * R * s.step, rtol=2e-5, atol=1e-10)
            self.assertTrue((q <= previous + 1.0e-10).all())
            previous = q
        z, x, y = check_linear(g)
        self.assertLess(abs(z), 1.0e-8)
        self.assertLess(max(abs(x), abs(y)), 0.004)
        b = Pickup(g)
        self.assertLess(weight_check(b), 1.0e-6)
        bare, v = Pickup(g, 0).measure()
        self.assertLess(b.measure()[0]["volts"], bare["volts"])
        self.assertEqual(abs(v[:, g.metal]).max(), 0.0)
        self.assertLess(max(bare["err"], bare["work"]), 2.0e-6)

    def test_static_charge_also_creates_an_ac_signal(self):
        s = Surface(24)
        g, h = [Around(s, k, 0.6) for k in (0, 12)]
        self.assertAlmostEqual(fixed(g).sum(), fixed(h).sum())
        a, b = sample(g), sample(h)
        self.assertGreater(abs(a[4] - b[4]).max(), 0.01)
        np.testing.assert_allclose(a[0] + a[4], a[9])
        np.testing.assert_allclose(b[0] - b[4], b[10])
        t = 2 * pi * np.arange(48) / 48
        x, y, z = np.cos(t), np.sin(t), 0.17 * np.cos(2 * t)
        np.testing.assert_allclose(analyze(np.stack([x + z, y - z, z - x, -y - z], 1)), [1, 0.17, 0.17])

    def test_virtual_work(self):
        # Vary only the instantaneous mesh. Earlier retreat heights are fixed.
        s = Surface(48)
        g = Barrel(s, 0, 0.78, mechanics=True)
        _, v = Pickup(g, 0).measure()
        force = work(g, v, np.inf)
        x = s.r / R
        for shape in (x**2 * np.cos(s.phi)[:, None], 4 * x**2 * (1 - x**2) * np.sin(s.phi)[:, None]):
            delta = np.stack([np.interp(g.r[: force.shape[1]], s.r, a) for a in shape])
            # pJ/mm -> 1e-9 N. Positive work reduces field energy.
            prediction = (delta * force).sum() * 1.0e9
            u = []
            for sign in (1, -1):
                t = deepcopy(s)
                t.h[PER] += sign * 0.00005 * shape
                t.wall = t.h[:, :, -1]
                energy = Pickup(Barrel(t, 0, 0.78), 0).measure()[0]["energy"]
                u.append(energy)
            self.assertAlmostEqual((u[1] - u[0]) / 0.0001 / prediction, 1, delta=2.0e-5)

    def test_path_integral(self):
        # 1 mm uniform field in nitrogen. E/p = B maximises alpha/E.
        length = np.full((10, 1), 0.1)
        drop = 342.0 * 35.0 * length * 0.1
        a, upper, fraction = gain(dict(s=length, drop=drop), 35, 1)
        self.assertAlmostEqual(a[0], 12 * 35 * 0.1 / np.e)
        np.testing.assert_allclose(upper, a)
        self.assertAlmostEqual(fraction[0], 1.0)
        g = Barrel(Surface(24), 0, 0.6)
        _, v = Pickup(g, 0).measure()
        paths = Field(g, v).paths(9, 0.025)
        self.assertGreater(paths["landed"], 3)
        np.testing.assert_allclose(paths["V"], paths["drop"].sum(0), atol=1.0e-8)
        a, b, f = gain(paths, 35, 58)
        self.assertTrue((a <= b + 1.0e-8).all() and (f <= 1 + 1.0e-9).all())

    def test_feedback_log(self):
        groups = json.loads((DATA / "orbitPull.json").read_text())
        self.assertEqual(len(groups), 10)
        for row in groups:
            self.assertLess(row["error"], 0.001)
            self.assertLess(row["change"], 0.0002)
            self.assertGreater(row["stored"], 0)
            self.assertAlmostEqual(row["residual"], row["work"] + row["drain"], delta=1.0e-7)
            if row["ms"] == 0:
                self.assertEqual(row["drain"], 0)
            else:
                self.assertGreater(row["drain"], 0)


if __name__ == "__main__":
    unittest.main()
