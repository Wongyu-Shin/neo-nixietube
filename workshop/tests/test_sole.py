"""Dry stand geometry and the field from the actual exit path."""

from tempfile import TemporaryDirectory
from pathlib import Path
import unittest
import json

import cadquery as cq
import numpy as np
import trimesh
from workshop import PLANS, DATA
from workshop.sole import RAW, END, SHIFT, gauge, coordinates, double
from workshop.solefield import apply, binary
from workshop.solewire import enclosure, stations, surface
from workshop.pancake import min_distance
from workshop.poles import Winding


class Sole(unittest.TestCase):
    def test_three_wires(self):
        model = json.loads((DATA / "soleWire.json").read_text())
        chords = []
        rmax = 0.0
        for i, row in enumerate(model["wires"]):
            path = stations(i)
            bank, a, t = surface(path)
            q, r, e, length = enclosure(bank, t)
            chords.append(q)
            rmax = max(rmax, r + e)
            # Crossing a pair of adjacent segments from *different* coils
            # must not be ignored as neighbourhood of a single curve.
            np.testing.assert_allclose([r, e, length], [row[5], row[4], row[1]], atol=1e-6)
            self.assertLess(abs(row[3] / (np.pi * length * RAW**2) - 1), 0.00001)
            p = double(i)
            np.testing.assert_allclose(p[[0, -1], 0], SHIFT - END)
            for j in (0, 1):
                end = coordinates(i * 2 + j)
                np.testing.assert_allclose(end[-1], p[-j])
            self.assertTrue(a.IsUClosed())
            for arclength, v in zip(t[::31], path[::31]):
                for u in np.arange(16) / 4:
                    self.assertAlmostEqual(
                        np.linalg.norm(np.asarray(a.Value(u, arclength).Coord()) - v), RAW, places=6
                    )
        self.assertAlmostEqual(min_distance(*chords) - 2 * rmax, model["lower"], places=6)
        self.assertGreater(model["lower"], 0.027)
        self.assertAlmostEqual(
            min_distance(
                np.array([[0.0, 0.0, 0.0], [1.0, 0.0, 0.0]]),
                np.array([[1.0, 0.7, 0.0], [1.0, 1.7, 0.0]]),
            ),
            0.7,
        )

    def test_assembly(self):
        obj = json.loads((DATA / "sole.json").read_text())
        mesh = trimesh.load(PLANS / "sole.stl")
        self.assertTrue(mesh.is_volume and mesh.is_watertight)
        objs = mesh.split()
        self.assertEqual(len(objs), 7)
        for s in objs:
            self.assertAlmostEqual(s.bounds[0, 2], 0.0)
        np.testing.assert_allclose(mesh.extents, obj["stl"][1:])
        # Nominal axial tip to sample and winding to sample distances.
        c = Winding()
        self.assertAlmostEqual(9.0 - obj["front"], c.gap)
        self.assertAlmostEqual(9.0 - obj["top"], c.gap + c.setback)
        self.assertAlmostEqual(obj["shift"], c.offset)
        solids = cq.importers.importStep(str(PLANS / "sole-wound.step")).solids().vals()
        self.assertEqual(len(solids), 11)
        for o, row in zip(solids[-3:], json.loads((DATA / "soleWire.json").read_text())["wires"]):
            self.assertTrue(o.isValid())
            self.assertAlmostEqual(o.Volume(), row[3], places=5)
        for d, lng in ((9.2, 24.6), (9.5, 25.4), (9.8, 26.2)):
            r = gauge(d, lng)
            self.assertAlmostEqual(r[8], 0.55)
            self.assertAlmostEqual(r[2] + lng, 26.6)

    def test_closed_loop(self):
        # Independent Biot-Savart expression along the axis of a loop.
        r = 0.019
        z = np.array([0.0, -0.009, 0.013, 0.075])
        a = 2 * np.pi * np.arange(1200) / 1200
        q = r * np.column_stack((np.cos(a), np.sin(a), a * 0))
        targets = np.column_stack((np.zeros_like(z), np.zeros_like(z), z))
        segments = np.stack([q, np.roll(q, -1, axis=0)], axis=1)
        with TemporaryDirectory() as d:
            exe = binary(Path(d))
            H = apply(exe, segments, targets)
            back = apply(exe, segments[:, ::-1, :], targets)
        np.testing.assert_allclose(H, -back, atol=1.0e-10)
        np.testing.assert_allclose(H[:, :2], 0.0, atol=1.0e-10)
        np.testing.assert_allclose(H[:, 2], 0.5 * r**2 / (r * r + z * z) ** 1.5, rtol=6.0e-6)
