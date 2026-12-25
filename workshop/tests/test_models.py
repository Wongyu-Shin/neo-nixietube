"""Regression and independent reference cases. No physical measurements are inferred."""

import csv
import json
import unittest
from math import pi
import numpy as np
from scipy.interpolate import CubicSpline
from workshop import DATA, PLANS
from workshop import charge, column, ribbon, witness
from workshop.counter import pack, UPPER, LOWER
from workshop.elastic import check_bars
from workshop.meniscus import Pool, Glass
from workshop.ripple import Basin, reference_root
from workshop.ripplecheck import arm
from workshop.swirlcheck import fieldcheck, check_sphere


def data(name):
    return json.loads((DATA / f"{name}.json").read_text())


class Models(unittest.TestCase):
    def test_bending(self):
        _, theory, computed = check_bars().T
        np.testing.assert_allclose(computed, theory, rtol=5e-6)
        bank = data("bank")
        self.assertEqual(sorted(bank["order"]), list(range(10)))
        self.assertEqual(bank["order"][-3:], [8, 9, 6])
        for i in (6, 9):
            self.assertLessEqual(len(bank["rows"][i]["pegs"]), 9)

    def test_screening_and_cartesian_field(self):
        self.assertLess(fieldcheck(), 1e-8)
        _, _, frequency, ref, loss, _, err = check_sphere((32,))[2]
        self.assertEqual(frequency, 2500)
        self.assertLess(err, 1.0e-10)
        self.assertLess(abs(loss / ref - 1), 0.025)

    def test_volume_contact_and_slip(self):
        pool = Pool()
        np.testing.assert_allclose(pool.solve(0, s=0.0)["y"], 0.0, atol=1.0e-8)
        rest = pool.solve(0.0, s=pool.R)["edge"]
        held = pool.solve(30.0, pin=rest)
        self.assertAlmostEqual(held["edge"], rest, places=6)
        upswing = pool.solve(55.0, pin=rest)
        self.assertEqual(upswing["state"], "up")
        self.assertGreater(upswing["edge"] - rest, 1.0)
        self.assertAlmostEqual(np.average(upswing["y"], weights=pool.area), 0.0, places=8)
        self.assertAlmostEqual(column.critical(pool) * 30 / pi, 342.7, places=1)

    def test_cycle_coasting_and_motor_power_balance(self):
        self.assertAlmostEqual(column.fit()["mean"], 0.02251, places=4)
        b, modes = column.coupled(nr=30)
        u = column.cycle(b, modes, 15.0, on=3.0, off=6.0, dt=1 / 24)
        self.assertAlmostEqual(u["delta"], 1.060, places=3)
        self.assertAlmostEqual(u["sag"], 2.721, places=3)
        self.assertAlmostEqual(u["wire"], 5.0)
        self.assertTrue(np.all(np.diff(u["omega"][72:]) < 0.0))
        np.testing.assert_allclose(u["y"][0], u["y"][-1], atol=1.0e-5)
        fast = u["omega"][72]
        q = column.supply(column.C, column.L, modes, column.F, (15 / (4 * column.C.R)) ** 0.5, fast)
        self.assertAlmostEqual(q["input"], 15 + q["metal"] + fast * q["torque"])
        self.assertGreater(q["VA"], q["input"])
        self.assertLess(column.cycle(b, modes, 5.0)["delta"], 1.0e-5)
        self.assertLess(column.cycle(b, modes, 15.0, on=3.0, off=6.0, ratio=2.0)["delta"], 0.08)

    def test_ideal_oxygen_and_floating_conductor(self):
        self.assertAlmostEqual(charge.oxygen(ppm=209500)["nm"], 58.04, places=2)
        self.assertAlmostEqual(
            charge.oxygen()["max_air"] * 30, charge.oxygen(days=1)["max_air"], places=15
        )
        st = charge.case(2)
        model = charge.domain(st, scale=1.0)
        field = charge.solve(st, model)
        self.assertAlmostEqual(field["pC"], 2 * pi * 9 * st.delta, places=3)
        self.assertLess(abs(field["volts"] - 14.85), 0.06)
        # In this model the field stays under the local Townsend envelope.
        rows = data("track")["cases"][1]["lines"]
        for line in rows:
            x = charge.townsend(line, 16, 30)
            self.assertLessEqual(x["known"], x["optimistic"] + 1.0e-10)
            self.assertLessEqual(x["optimistic"], 12 * line["V"] * 30 / (np.e * 342) + 1.0e-4)

    def test_energy_per_cycle_and_cylinder_modes(self):
        water = Glass(radius=27.66, rho=998.0, sigma=0.0724, advance=90.0, recede=90.0)
        b = Basin(40, water, 38.0, round_end=False)
        self.assertAlmostEqual(
            b.pinned[0] / (2 * pi), reference_root(0.02766, 0.038, 998.0, 0.0724), delta=0.03
        )
        b = Basin(36)
        f = b.pinned[0] / (2 * pi)
        self.assertAlmostEqual(f, 19.5, delta=0.1)
        g = pack(UPPER, LOWER, b)
        raw, span, modal, _ = arm(g, f, 1.2, 0.0)
        self.assertLess(modal, raw)
        self.assertLess(raw, 2.5)
        self.assertLess(span, 0.28)
        u = g.solve(f)
        self.assertLess(u["wall"], 1e-8)
        self.assertGreater(u["middle"], 0.1)

    def test_optical_axis_and_full_trace(self):
        self.assertAlmostEqual(
            ribbon.pass_fraction(1.0, 1.0, ribbon.N), 1 - ((ribbon.N - 1) / (ribbon.N + 1)) ** 2
        )
        emit = ribbon.aperture(power=6, source=(1.0e-6, 1.0e-6), exit=(1.0e-6, 1.0e-6))
        u = data("column")["transient"][2]
        for index in (0, 24):
            face = CubicSpline(
                u["radii"], 21 + np.array(u["line"][index]), bc_type=((1, 0.0), "not-a-knot")
            )
            z, *_ = ribbon.axial(face, np.array([75.0]), np.array([np.radians(20.3)]))
            energy, centroid, *_ = ribbon.stats(ribbon.trace(face, emit, rough=0.0))
            self.assertAlmostEqual(z[0], centroid, places=3)
            self.assertGreater(energy, 0.0)
            self.assertLess(energy, emit["entering"])

    def test_sign_reversal(self):
        coeff = witness.linkage(samples=16, q=2, n=4)
        L = witness.Loop().self_L(n=48)
        torques = [witness.moment(coeff, L, 0.0, phase=p)["torque"] for p in (90, 0, -90)]
        self.assertGreater(torques[0], 0.0)
        self.assertAlmostEqual(torques[0], -torques[2], places=14)
        # With equal phases the loop can align. Only the complete angular average cancels.
        self.assertLess(torques[1], 0.0)
        angles = np.linspace(0.0, 2 * pi, 128, endpoint=False)
        alignment = witness.moment(coeff, L, angles, phase=0.0)["torque"]
        self.assertLess(abs(alignment.mean()), 1.0e-14)

    def test_return_matrix_and_excitation_maps(self):
        neon = data("neon")
        guard = data("guard")
        self.assertEqual(neon["count"] + guard["count"], 882)
        self.assertEqual(neon["total"] + guard["total"], 8552448)
        maps = np.fromfile(PLANS / "neon-map.bin", dtype="<u2").reshape(-1, 80, 64)
        self.assertEqual(len(maps), len(neon["main"]))
        for frame, r in zip(maps, neon["main"]):
            self.assertEqual(frame.sum(), round(r["excited"] * r["n"]))
        for name in ("neon", "guard"):
            with (PLANS / f"{name}.csv").open() as f:
                values = list(csv.DictReader(f))
            with (PLANS / f"{name}-kernel.csv").open() as f:
                rows = csv.reader(f)
                next(rows)
                for case in values:
                    size = int(case["bins"])
                    kernel = np.array([[int(x) for x in next(rows)[7 : 7 + size]] for _ in range(size)])
                    rho = np.max(abs(np.linalg.eigvals(kernel))) * size / int(case["primaries"])
                    self.assertAlmostEqual(rho, float(case["rho"]), delta=2.0e-6)
                self.assertIsNone(next(rows, None))
