"""Independent fields, momentum, pressure and probe geometry checks."""

import json
from math import pi
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np
from scipy.special import j1, jn_zeros

from workshop import DATA
from workshop.column import BODY, C, F, REFERENCE
from workshop.circulate import Flow
from workshop.flowreport import ports
from workshop.swirl import Domain, Liquid, Series, driven
from workshop.transfer import centered, force, winding_field


class Transfer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scratch = TemporaryDirectory()
        cls.dir = Path(cls.scratch.name)
        cls.addClassCleanup(cls.scratch.cleanup)

    def test_uniform_transverse_field_and_signed_moments(self):
        b = Domain(BODY, 9)
        field = Series(b, 1, b.uniform(), steps=0, keep_vectors=True)
        _, _, B = centered(b, field.current_density(50) / b.sq, 1, 2 * pi * 50)
        self.assertLess(np.max(abs(B - np.array([1, 1j, 0])[:, None])), 1.0e-12)
        for m in (1, -3, 5):
            model = Series(b, m, driven(b, C, m), steps=5, keep_vectors=True)
            for omega in [0.0, 56.0]:
                torque, heat = force(b, model, 2.0, F, omega)[:2]
                self.assertTrue(np.all(heat >= 0))
                self.assertGreater(m * torque.sum(), 0)
                np.testing.assert_allclose(
                    [torque.sum(), heat.sum()], model.power(F, 2.0, omega), rtol=2.0e-12, atol=0.0
                )

    def test_rigid_rotation_and_momentum(self):
        b = Domain(BODY, 9)
        g = Flow(self.dir, b, winding_field(b), nu=0)
        g.state[2, g.cid] = 35 * b.rc**2
        rate, _ = g.project(g.state, g.idle)
        self.assertLess(np.max(abs(rate)), 1.0e-10)
        self.assertLess(np.ptp(g.p[g.cid] - 0.5 * (35 * b.rc) ** 2), 1.0e-12)
        g.state.fill(0.0)
        for time, _ in g.simulate(0.015, sample=100):
            self.assertAlmostEqual(g.state[2, g.cid] @ g.mass / (time * g.net), 1.0, places=11)
            self.assertLess(np.max(abs(g.divergence(g.state))), 1.0e-9)
        self.assertGreater(np.max(abs(g.state[:2])), 0.0)

    def test_viscous_spin_decay(self):
        # Bessel mode of azimuthal motion. No slip on side and bottom.
        # Project the initial acceleration onto that mode, excluding the
        # nonlinear radial response, and compare its viscous decay rate.
        k = jn_zeros(1, 1)[0] / 0.009
        z = pi / 0.036
        err = []
        for n in (8, 16, 32):
            b = Domain(Liquid(radius=9, height=18), n)
            g = Flow(self.dir, b, np.zeros((4, b.n)))
            shape = b.rc * j1(k * b.rc) * np.sin(z * b.zc)
            g.state[2, g.cid] = shape
            rhs = g.project(g.state, g.idle)[0][2, g.cid]
            ref = -g.nu * (k * k + z * z) * shape
            err.append(abs(rhs @ shape / (ref @ shape) - 1.0))
        self.assertLess(err[-1], 0.001)
        self.assertTrue(np.all(np.array(err[1:]) < 0.3 * np.array(err[:-1])))

    def test_pressure_probes(self):
        b = Domain(REFERENCE, 50)
        read = ports(b)
        # Linear axial gradient of 1 Pa/mm and uniform radial pressure.
        plane = (b.zc * 1000).reshape(-1, 50)
        np.testing.assert_allclose(read(plane)[:3], 0.0, atol=1.0e-10)
        self.assertAlmostEqual(read(plane)[3] - read(plane)[4], 1.0, delta=0.003)
        # For p(r)=r^2, averaging a circular disk adds the same constant
        # in both the central and offset cover ports. It cancels.
        field = ((b.rc * 1000) ** 2).reshape(-1, 50)
        np.testing.assert_allclose(read(field)[:3], np.square([5.0, 7.5, 10.0]), atol=0.02)

    def test_visible_share_and_traces(self):
        flow = json.loads((DATA / "transport.json").read_text())
        for shape in flow["shapes"]:
            bands = np.array(shape["bands"])
            fractions = bands[16:].sum(0) / bands.sum(0)
            np.testing.assert_allclose(fractions[[0, 2, 1]] * 100, shape["summary"][2:5], atol=3.0e-5)
        self.assertEqual(
            [(x["n"], x["ratio"]) for x in flow["checks"]], [(50, 1), (60, 1), (75, 1), (90, 1), (60, 2)]
        )
        # Both examples used in the pressure comparison must survive regeneration.
        self.assertEqual(round(100 * (flow["checks"][-2]["mean"][-1] / flow["measured"][-1] - 1)), 61)
        self.assertEqual(round(100 * (flow["checks"][-1]["mean"][0] / flow["measured"][0] - 1)), -44)
        for case in flow["cases"]:
            self.assertEqual(np.shape(case["grid"]), (37, 126))
            time, bottom, top, _ = np.array(case["trace"]).T
            np.testing.assert_allclose(time, np.arange(37) * 0.25)
            np.testing.assert_allclose((top / bottom)[[1, 12]], case["summary"][:2], atol=2.0e-6)
            DL, direct, net = case["summary"][2:5]
            self.assertAlmostEqual(DL, direct + net, places=5)
