"""The fixture is a reciprocal inductive sensor, not a drop actuator."""

from math import pi
import csv
import json
import unittest

import numpy as np

from workshop import PLANS, DATA
from workshop.coin import target, derivative, difference, STAND, Rig, spectrum, RIM, HZ
from workshop.diffusion import links, WON, couple, primary, passive, METAL
from workshop.swirl import RHO


def read(name):
    with (PLANS / (name + ".csv")).open() as f:
        reader = csv.reader(f)
        next(reader)
        return np.array([[float(v) if v else np.nan for v in row] for row in reader])


class CoinTest(unittest.TestCase):
    def test_volume_and_outer_envelope(self):
        for count in [0, 1, 2, 5]:
            sec, offset = target(count, 36)
            cell = sec.cells
            cc = 2 * pi * np.dot(cell.r, cell.area) * 1.0e6
            self.assertAlmostEqual(
                cc * (8.90 if count else RHO / 1000), 5.42 * count if count else 16.0, places=6
            )
            if count:
                self.assertAlmostEqual(offset * 2 + WON.depth, RIM)
                self.assertAlmostEqual(
                    0.5 * (cell.z.min() + cell.z.max()) + 0.001 * offset, 0.0005 * count * RIM
                )
            else:
                self.assertGreater(cell.z.max(), 0.001 * METAL.depth)
                self.assertGreater(cell.z.min(), 0.0)

    def test_force_units_sign_and_power(self):
        a = primary(1)
        for count in (0, 2):
            b, offset = target(count, 31)
            z = STAND + offset
            q = couple(a, b, z, order=18)
            direct = derivative(a.cells, b.cells, z)
            finite = difference(a.cells, b.cells, z)
            np.testing.assert_allclose(direct, finite, rtol=2.0e-6, atol=2.0e-14)
            for hz in HZ:
                s = 2j * pi * hz
                x, y, pc, pt = q.currents(s)
                force = (x.conj() @ (direct @ y)).real
                self.assertGreater(force, 0.0)
                self.assertAlmostEqual(force, (x.conj() @ (finite @ y)).real, places=10)
                self.assertAlmostEqual(q.net.impedance(s).real, pc + pt, places=10)

    def test_direct_complex_linear_solve(self):
        # Independently retain every loop, enforcing per-turn current by
        # Lagrange multipliers. This tests reduction, including complex phase.
        a = primary(1)
        b = passive(rows=15, count=2)
        c = b.cells.moved(0.001 * STAND)
        n = len(a.cells)
        m = len(c) + n
        L1 = links(a.cells)
        L2 = links(c)
        M = links(a.cells, c)
        inductance = np.block([[L1, M], [M.T, L2]])
        R = np.r_[a.cells.R, c.R]
        k = len(a.normal)
        link = np.zeros((k, m))
        link[:, :n] = np.repeat(np.eye(k), n // k, axis=1)
        model = couple(a, b, STAND, order=24)
        for f in HZ:
            s = 2j * pi * f
            system = np.block([[np.diag(R) + s * inductance, -link.T], [link, np.zeros((k, k))]])
            exact = np.linalg.solve(system, np.r_[np.zeros(m), np.ones(k)])
            current, load, pc, pt = model.currents(s)
            np.testing.assert_allclose(exact[:m], np.r_[current, load], rtol=1.0e-6, atol=1.0e-8)
            np.testing.assert_allclose(exact[m:].sum(), model.net.impedance(s), rtol=1.0e-9)

    def test_uniform_field_peak_scaling(self):
        base = spectrum(12, WON.depth, 3.1e6, 36)
        new = spectrum(12, WON.depth, 6.2e6, 36)
        self.assertAlmostEqual(2 * new[0], base[0], places=5)
        self.assertAlmostEqual(new[1], base[1], places=8)
        info = json.loads((DATA / "coin.json").read_text())
        for val in info["source"][:2]:
            self.assertLess(abs(val["observed"] - val["reduced"]), abs(val["observed"] - val["full"]))
        self.assertIsNone(info["source"][-1]["observed"])
        self.assertAlmostEqual(info["source"][-1]["reduced"], base[0], delta=0.1)

    def test_export_and_ranking(self):
        d = json.loads((DATA / "coin.json").read_text())
        allrows = read("coin")
        np.testing.assert_allclose(allrows, d["table"])
        self.assertEqual(allrows.shape, (77, 14))
        stress = read("coin-sensitivity")
        self.assertEqual(stress.shape, (84, 17))
        for col, key in [(5, "rankHz"), (7, "rankForce")]:
            counts = np.zeros(6)
            for gap in [8.6, 9.6, 10.6]:
                at = stress[stress[:, 4] == gap]
                for measured in at[at[:, 0] == 0, col]:
                    for sig, rim in set(map(tuple, at[at[:, 0] > 0][:, [1, 3]])):
                        group = at[(at[:, 1] == sig) & (at[:, 3] == rim)]
                        self.assertEqual(len(group), 6)
                        best = group[np.argmin(abs(group[:, col] - measured)), 0]
                        counts[int(best) - 1] += 1
            np.testing.assert_array_equal(counts, d[key])
        fine = read("coin-mesh")
        mid = fine[fine[:, 0] == 2]
        np.testing.assert_allclose(fine[fine[:, 0] == 3, 5], mid[:, 5], rtol=0.003)
        np.testing.assert_allclose(fine[fine[:, 0] == 3, 7], mid[:, 7], rtol=0.0002)
        q = Rig(1, 12).measure(target(2, 36), STAND)
        np.testing.assert_allclose(fine[1, 5:], q, rtol=1.0e-7)


if __name__ == "__main__":
    unittest.main()
