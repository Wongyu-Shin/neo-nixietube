"""Verify the winding reduction and the pressure-free appearance model."""

from dataclasses import replace
import json
from math import pi
import unittest
import numpy as np
from workshop import DATA
from workshop.induction import Reaction, Winding, DEFAULT, bound, power
from workshop.bandsearch import shape_matrix, combinations, bands, pick
from workshop.release import integrate
from workshop.ripple import Basin, Glass
from workshop.swirlcheck import sphere


class RoundWinding(unittest.TestCase):
    def test_analytic_sphere(self):
        b = Basin(24, metal=Glass(advance=90, recede=90), height=18, angle=90, round_end=False)
        a = Reaction(b, mask=lambda p: np.hypot(p[:, 0], p[:, 1] - 0.009) <= 0.009)
        a.factor(3500)
        f, h, _ = a.result(a.point[:, 0] * 0.5)
        # Uniform axial RMS field of 1 T has half the heating of a rotating
        # field with two unit RMS components. There is no net axial force.
        self.assertAlmostEqual(h / (sphere(3500) / 2), 1, delta=0.01)
        self.assertLess(abs(f[:, 1].sum()) / abs(f[:, 0]).sum(), 1.0e-9)

    def test_screening_against_direct(self):
        b = Basin(16)
        a = Reaction(b)
        c = Winding(turns=5, layers=3)
        m = shape_matrix(a, 3500, c)
        y = combinations(c.layers, c.turns)
        for signs in m.values():
            compact = pick(bands(signs, c), y)
            for i, (layers, up, j, k) in enumerate(zip(*y)):
                q = np.zeros((c.turns, c.layers))
                q[:up, :layers] = 1
                q[j:k, :layers] = -1
                self.assertAlmostEqual(compact[i], q.ravel() @ signs @ q.ravel(), places=12)
        z = np.ones(15)
        z[9:] = -1
        # In the vanishing beat-frequency limit the two fields are equal.
        d, ac, r = power(
            a,
            replace(c, turns=3),
            3500,
            s=0.0001,
            rms=1,
            reverse=replace(c, turns=2, top=c.top - 3 * c.pitch),
        )
        np.testing.assert_allclose(d, ac.real, atol=1e-14)
        self.assertLess(np.linalg.norm(ac.imag) / np.linalg.norm(d), 1.0e-6)
        self.assertAlmostEqual(z @ m["H"] @ z, r["heat"], places=12)
        self.assertAlmostEqual(z @ m["R"] @ z, r["wire"], places=12)
        self.assertAlmostEqual(z @ m["X"] @ z, -2 * pi * 3500 * r["effL"] * 1.0e-6, places=12)
        _, ratio = bound(b, ac, b.pinned[0] / (2 * pi))
        self.assertAlmostEqual(abs(z @ m["D"] @ z), ratio, places=11)
        layers, up, j, k = combinations(17, 33)
        self.assertEqual((len(up), int(np.sum(k == j))), (102289, 561))

    def test_work_and_sampling(self):
        b = Basin(16)
        field = Reaction(b)
        hz = 19.5
        mean, ac, v = power(field, DEFAULT, 3500, hz, 0.9)
        self.assertLess(abs(v["external_mN"] / v["fz_mN"] - 1), 0.16)
        damp = b.drag(2 * pi * hz, 0.005)
        samples = 120
        t = (np.arange(samples) + 0.5) * 2 * pi / samples
        loads = -np.real(ac[None, :] * np.exp(-1j * t[:, None]))
        u = 0.5 * np.linalg.solve(damp, loads.T).T
        bound_uJ, _ = bound(b, ac, hz)
        # Complete the square point by point. Equality holds for this u.
        gain = (loads * u - u * (u @ damp)).sum(1).mean() * 1e6 / hz
        self.assertAlmostEqual(gain, bound_uJ, places=10)
        last = np.empty((samples, b.n + 1))
        state = integrate(b, hz, samples, np.tile(loads + mean, (5, 1)), damp, profiles=last)
        np.testing.assert_allclose(last[:, [0, -1]], state[-samples:, 1:3], atol=1e-10)
        self.assertLess(state[-1, -1], 1e-8)
        self.assertLess(np.ptp(state[:, 2]), 1e-9)

    def test_physical_clearance_and_results(self):
        pod = json.loads((DATA / "pod.json").read_text())
        p = json.loads((DATA / "induction.json").read_text())
        self.assertEqual(len(p["cases"]), 41)
        self.assertEqual([r["pairs"] for r in [pod["check"], *pod["raised"]]], [3, 6, 10])
        self.assertAlmostEqual(pod["space"]["metal"], pi * 9**2 * 18 / 1000, places=5)
        self.assertAlmostEqual(pod["wall"], p["rest"][-1] - pod["rim"], places=5)
        self.assertEqual(len(p["profiles"]), 3)
        for profile, q in zip(p["profiles"], [p["cases"][i] for i in (1, -2, -1)]):
            d = np.array(profile)
            self.assertEqual(d.shape, (60, 65))
            self.assertLess(np.max(abs(d[:, -1])), 1.0e-6)
            self.assertAlmostEqual(np.ptp(d[:, 0]), q["center_pp"], delta=0.004)
        for i, row in enumerate(p["cases"][:5]):
            self.assertAlmostEqual(np.ptp(np.array(p["trace"][i])[:, 0]), row["center_pp"], delta=0.006)
        self.assertGreater(p["cases"][2]["span_pp"], 0.03)
        for q in p["cases"]:
            self.assertEqual(q["wall_pp"], 0)
        self.assertLess(p["cases"][1]["travel_um"], 4)
