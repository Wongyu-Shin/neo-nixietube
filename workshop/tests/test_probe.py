"""Geometric and electrical cross-checks for the open USB winding fixture."""

from dataclasses import replace
import json
import unittest

import numpy as np
from scipy.linalg import expm

from workshop import DATA
from workshop.diffusion import couple, decay, joined, passive, primary, wire
from workshop.pancake import PITCH, SKIN, FORM, position, trace, mutual
from workshop.probereport import DRY, PICK, four
from workshop.ringbench import Circuit


class ProbeTest(unittest.TestCase):
    def test_layout(self):
        self.assertEqual((DRY.turns, PICK.turns), (72, 24))
        form = json.loads((DATA / "probeForm.json").read_text())
        self.assertEqual(len(form["checks"]), 8)
        for x, y, extra, gap, parts, comparisons, space in form["checks"]:
            self.assertEqual(2 * comparisons, parts * (parts - 1))
            self.assertAlmostEqual(
                space, form["height"] + extra - form["board"] - 2 * form["flange"] - form["build"]
            )
            self.assertGreater(space, 0.0)
            lower = max(q[:, 2].max() for q in position(12, x=x))
            upper = min(q[:, 2].min() for q in position(4, True, x=y, floor=form["height"] + extra))
            self.assertAlmostEqual(upper - lower - PITCH, gap)
        for n in (12, 4):
            p = trace(n)
            self.assertGreater(np.hypot(*p[:, :2].T).min() - SKIN / 2, FORM)
            self.assertAlmostEqual(np.ptp(p[:, 2]), PITCH)
            np.testing.assert_allclose(p[0], p[-1] * [1, -1, -1], atol=1.0e-12)
        coil = json.loads((DATA / "spirals.json").read_text())
        for pack in coil["wire"]:
            self.assertGreater(pack["separation"], SKIN)
            self.assertAlmostEqual(pack["length"] + 2 * pack["tail"], pack["cut"], places=4)
        low, mid, high = coil["trials"][0]["runs"]
        self.assertAlmostEqual(mutual(10, 10, res=48), low, places=7)
        self.assertLess(abs(high - mid), 0.30 * abs(mid - low))

    def test_sign_and_reciprocity(self):
        for x in (-10.0, 0.0, 10.0):
            right, left = four(x)
            for v in (right, left):
                self.assertAlmostEqual(v["mutual"], v["reverse"], places=9)
                self.assertAlmostEqual(v["plus"] - v["minus"], 4 * v["mutual"])
                self.assertAlmostEqual(
                    (v["plus"] - v["minus"]) / (v["plus"] + v["minus"]), v["contrast"]
                )
            self.assertEqual(np.sign(right["contrast"] - left["contrast"]), np.sign(x))
        for off in (0.0, 20.0):
            p, m = joined(0, distance=off, nt=48)
            self.assertAlmostEqual(
                1.0e6 * (p.inductance - m.inductance) / 4, four(10.0)[int(off > 0)]["mutual"], places=9
            )

    def test_open_release(self):
        L = 92.3e-6
        t = np.array([0.0, 1.0, 17.0, 46.0, 180.0]) * 1.0e-6
        case = Circuit(series=2.415)
        initial = np.array([0.0, 0.0, 1.0])
        for i in range(7):
            initial = expm(case.width * case.matrix(L, i % 2 == 0)) @ initial
        np.testing.assert_allclose(initial, case.release(L), atol=1.0e-14)
        exact = [(expm(x * case.matrix(L, False)) @ initial)[0] + case.base for x in t]
        np.testing.assert_allclose(case.free(L, t), exact, atol=1.0e-13)
        self.assertGreater(np.ptp(case.free(L, t)), np.ptp(replace(case, cycles=1).free(L, t)))

    def test_modal_reduction_and_power(self):
        self.assertEqual(len(wire(2)), 20)
        a = primary(1)
        b = passive(rows=20)
        result = couple(a, b, order=16)
        z = result.net
        p = Circuit()
        lam, curve = decay(z, p)
        self.assertLess(lam.real, 0.0)
        self.assertTrue(32000 < lam.imag / (2 * np.pi) < 40000)
        on, off = z.state(p)
        ref = p.stimulus(on, off)
        for t in np.array([0.0, 1.0, 17.0, 100.0]) * 1.0e-6:
            point = expm(t * off) @ ref
            self.assertAlmostEqual(point[0] + p.base, curve(t), places=9)
            self.assertAlmostEqual(point[1], curve(t, 1), places=9)
        for hz in (4500, 35000):
            s = 2j * np.pi * hz
            coil, disk, pc, pt = result.currents(s)
            np.testing.assert_allclose(np.sum(coil.reshape(DRY.turns, -1), axis=1), 1, atol=1.0e-10)
            loss = np.dot(abs(coil) ** 2, a.cells.R) + np.dot(abs(disk) ** 2, b.cells.R)
            self.assertAlmostEqual(loss, z.impedance(s).real, places=10)
            self.assertGreater(pt, 0.0)
            self.assertGreater(pc, a.resistance)
            self.assertLess(z.impedance(s).imag / s.imag, a.inductance)


if __name__ == "__main__":
    unittest.main()
