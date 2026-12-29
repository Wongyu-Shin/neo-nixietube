"""Geometric charge loss and offline readout fixtures."""

import csv
import json
import unittest
import shutil
import os
from workshop.icepail import Slot, bound
from workshop import DATA, PLANS
from workshop.pailcircuit import examine


class Pail(unittest.TestCase):
    def test_air(self):
        cell = Slot(eps=1)
        a = bound(cell, step=1.6)
        b = bound(cell, step=1.0)
        self.assertLess(abs(b["centre"] - b["exact"]), abs(a["centre"] - a["exact"]))
        self.assertLess(abs(b["centre"] - b["exact"]), 0.00002)
        self.assertLess(b["residual"], 1e-9)
        self.assertGreater(b["worst"], b["centre"])

    def test_slide(self):
        a = bound(Slot())
        data = json.loads((DATA / "pail.json").read_text())
        self.assertEqual(len(data), 24)
        for ep in (1, 4.6, 7, 10):
            y = [v["miss"] for v in data if v["eps"] == ep]
            self.assertTrue(all(a > b > 0 for a, b in zip(y, y[1:])))
        self.assertAlmostEqual(a["worst"], 0.00736, 4)
        self.assertLess(a["worst"], 0.008)
        with self.assertRaises(AssertionError):
            bound(Slot(depth=61))

    def test_published_grid(self):
        with (PLANS / "pail-loss.csv").open() as f:
            grid = list(csv.DictReader(f))
        ref = [float(v["loss_bound"]) for v in grid if v["eps"] == "7" and v["centre_depth_mm"] == "40"]
        self.assertEqual(len(ref), 4)
        self.assertLess(abs(ref[-1] - ref[-2]), 2e-6)

    @unittest.skipUnless(shutil.which(os.environ.get("NGSPICE", "ngspice")), "optional ngspice 47")
    def test_published_circuit(self):
        cases = json.loads((DATA / "pailCircuit.json").read_text())
        for k, opts in [("nominal", {}), ("both_10G", dict(leak=1e10, rck=1e10))]:
            trial = examine(k, **opts)
            result = next(t for t in cases if t["key"] == k)
            self.assertAlmostEqual(trial["read"], result["read"], 2)
            self.assertGreater(trial["rail"], 1900)
