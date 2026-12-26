"""Geometry, contact-line statistics and heat accounting in the smaller open cup."""

from itertools import combinations
from math import pi
import csv
import json
import unittest

from workshop import DATA, PLANS
from workshop.bottlesize import (
    T,
    CARD,
    CARD_ORIGIN,
    THROAT,
    ORIGINS,
    DIMS,
    SLOT,
    BOTTOM,
    TOP,
    length,
    printing,
)
from workshop.bore import CASES, DRIVE, FOCUS
from workshop.liner import FOIL
from workshop.retune import ORIGINAL, BUDGETS


def files(name):
    with (PLANS / (name + ".csv")).open() as f:
        table = list(csv.DictReader(f))
    data = json.loads((DATA / (name + ".json")).read_text())
    return data, table


class BottleTest(unittest.TestCase):
    def test_a4_clearances(self):
        self.assertLess(THROAT, CARD)
        boxes = [(*CARD_ORIGIN, CARD, CARD)]
        self.assertEqual(len(ORIGINS), len(DIMS))
        for i, ((d, h), origin) in enumerate(zip(DIMS, ORIGINS)):
            L = length(d)
            self.assertAlmostEqual(L / pi + T, d)
            boxes.append((*origin, L, h))
            for x, y, w, r in printing(i):
                self.assertTrue(0 <= x < x + w <= L and 0 <= y < y + r <= h)
                if not i:
                    self.assertTrue(
                        y >= TOP or y + r <= BOTTOM or x + w <= (L - SLOT) / 2 or x >= (L + SLOT) / 2
                    )
        self.assertEqual([(THROAT - d) / 2 for d, h in DIMS[1:]], [-1.5, 0.5, 2.5])
        for x, y, w, h in boxes:
            self.assertTrue(0 < x < x + w < 210 and 0 < y < y + h < 297)
        for (x, y, w, h), (s, t, u, v) in combinations(boxes, 2):
            self.assertTrue(x + w <= s or s + u <= x or y + h <= t or t + v <= y)

    def test_saved_trials(self):
        for name in ("bore", "retune"):
            data, table = files(name)
            self.assertEqual(len(table), data["rows"])
            for row in table:
                s = {k: float(v) for k, v in row.items() if k not in ["family", "material"]}
                r = s.get("cup_inner_mm", FOCUS[0]) / 2
                seams = row["material"] == "muscovite"
                self.assertAlmostEqual(s["radius_mm"], r - seams * FOIL)
                self.assertEqual(s["seams"], 2 * seams)
                self.assertEqual(s["carrier_Hz"], DRIVE)
                self.assertEqual(s["turns"], 100)
                self.assertGreater(s["min_depth_mm"], 0)
                self.assertGreater(s["min_edge_mm"], 0)
                self.assertLessEqual(s["all_min_cycle_mm"], s["mean_mm"] + 1e-9)
                self.assertLessEqual(s["mean_mm"], s["peak_mm"] + 1e-9)
                self.assertAlmostEqual(
                    s["swept_mm2"], 2 * pi * s["radius_mm"] * s["mean_mm"], delta=2e-6
                )
                self.assertAlmostEqual(
                    s["projected_W"],
                    sum(
                        s[k]
                        for k in (
                            "all_copper_W",
                            "alloy_W",
                            "extra_skin_W",
                            "transverse_W",
                            "longitudinal_W",
                        )
                    ),
                )
                self.assertAlmostEqual(s["projected_W"], s["target_W"])
                self.assertLess(s["relative_energy_error"], 1e-6)
                self.assertLess(s["relative_slip_error"], 1e-7)
                if seams:
                    self.assertLess(s["all_min_cycle_mm"], 1e-6)

    def test_diameter_selection(self):
        data, table = files("bore")
        self.assertEqual([(q["bore"], q["grams"], q["wall"]) for q in data["cases"]], CASES)
        for q in data["cases"]:
            d, m, w = q["bore"], q["grams"], q["wall"]
            self.assertEqual(len(q["detail"]), 5)
            self.assertEqual(
                [q["peak"]["speed"], q["peak"]["mean"]], max(q["detail"], key=lambda a: a[1])
            )
            self.assertEqual(q["comparison"]["speed"], data["reference"])
            target = (d, m) == FOCUS
            self.assertEqual([p["gap"] for p in q["gaps"]], [6, 8, 10, 12] if target else [])
            if target:
                self.assertEqual(q["peak"]["speed"], ORIGINAL[w])
                self.assertEqual(q["peak"], q["gaps"][1])
                self.assertEqual(len(q["checks"]), 7)
                for g in q["gaps"]:
                    rows = [
                        row
                        for row in table
                        if row["material"] == w
                        and row["family"] == "detail"
                        and (float(row["cup_inner_mm"]), float(row["grams"])) == FOCUS
                        and float(row["gap_mm"]) == g["gap"]
                    ]
                    self.assertEqual(len(rows), 5)
                    self.assertEqual(max(float(r["mean_mm"]) for r in rows), g["mean"])
        for f in data["reach"]:
            self.assertGreaterEqual(f["spread"], f["foot"])
            self.assertLess(abs(f["residual"]), 1e-5)

    def test_lower_power(self):
        b, _ = files("bore")
        data, table = files("retune")
        self.assertEqual((data["bore"], data["grams"]), FOCUS)
        self.assertEqual(
            [(q["wall"], q["watts"]) for q in data["groups"]],
            [(wall, w) for wall in ORIGINAL for w in BUDGETS],
        )
        for q in data["groups"]:
            w = q["watts"]
            self.assertAlmostEqual(q["mean"], max(x[1] for x in q["detail"]), delta=1.1e-8)
            self.assertIn([q["fixed"], q["original"]], q["detail"])
            self.assertIn([q["speed"], q["mean"]], q["detail"])
            self.assertGreaterEqual(q["mean"] + 1.1e-8, q["original"])
            seen = [
                row
                for row in table
                if row["material"] == q["wall"]
                and float(row["target_W"]) == w
                and row["family"] == "duration"
            ]
            self.assertEqual(len(seen), 1)
            self.assertEqual(float(seen[0]["speed_Hz"]), q["speed"])
            self.assertEqual(int(seen[0]["cycles"]), 72)
            self.assertEqual(float(seen[0]["mean_mm"]), q["extended"])
            if w != 1.25:
                anchor = next(
                    a for a in b["cases"] if (a["bore"], a["grams"]) == FOCUS and a["wall"] == q["wall"]
                )
                fixed = next(a for a in anchor["checks"] if a["total"] == w)
                self.assertAlmostEqual(q["original"], fixed["mean"], delta=1e-8)
