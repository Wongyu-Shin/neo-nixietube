"""Checks on the physical approximations and downloadable experimental files."""

import csv
import json
from pathlib import Path
import runpy
import sys
from types import SimpleNamespace

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "sim"), str(ROOT / "cad")]
from field import coefficients
from mesh_groups import groups
from refraction import rays
from review import assess, independent, stack

lab = ROOT / "web/app/lab"
files = ROOT / "web/public/lab"


def data(name):
    return json.loads((lab / (name + ".json")).read_text())


def test_independent_comparison_and_pressure_search():
    old = data("evidence")
    assert independent() == old["external"]
    assert np.mean([r["ape"] for r in independent()]) == pytest.approx(
        17.2765, abs=0.0001
    )
    for case, saved in zip(stack(), old["screens"], strict=True):
        assert case["peak"] == pytest.approx(saved["peak"])
        assert case["pressure"] == saved["pressure"]
        assert case["peak"] <= case["fixed"]


def test_insert_geometry_and_pin_export():
    e = data("evidence")
    assert len(assess(e["original"]["pins"])["collisions"]) == 6
    for rev, k in [("r1", "free"), ("r2", "split"), ("r4", "split")]:
        with (files / f"electrodes-{rev}.csv").open() as f:
            rows = list(csv.DictReader(f))
        pins = [int(r["pin_index"]) for r in rows]
        assert pins == e[k]["pins"]
        assert len(pins) == len(set(pins)) == len(set(r["electrode"] for r in rows))
        assert assess(pins)["clearance"] > 0.82
    parts = groups(files / "electrodes-r4.stl")
    assert parts == data("parts")
    assert [r["name"] for r in parts if r["name"].isnumeric()] == [
        str(c[0]) for c in data("strokes")["config"]
    ]


def test_electrostatic_reflection_and_sweep():
    q = coefficients([2, 9], 0.1)
    assert np.allclose(q, coefficients([1, 8], 0.1)[::-1], atol=1e-5)
    sweep = data("sweep")
    assert len(set(tuple(row["locations"]) for row in sweep)) == 66
    best = next(row for row in sweep if row["meanScreens"] <= 1)
    assert best["locations"] == [2, 9]
    assert min(q) / max(q) == pytest.approx(best["ratio"])


@pytest.mark.parametrize("angle", [-22.5, 0, 15])
def test_ray_transmission(angle):
    u = np.linspace(-9, 9, 121)
    outer, inner, d, t = rays(u, angle, 1.0)
    assert np.allclose(np.linalg.norm(outer, axis=1), 12.5)
    assert np.allclose(np.linalg.norm(inner, axis=1), 11.0)
    assert np.allclose(t, 1)
    assert np.allclose(d, [-np.sin(np.radians(angle)), np.cos(np.radians(angle))])
    _, p, d, t = rays(u, angle, 1.4714)
    assert np.allclose(np.linalg.norm(d, axis=1), 1)
    assert np.allclose(p[:, 0] * d[:, 1] - p[:, 1] * d[:, 0], u)
    assert np.allclose(t, t[::-1])
    assert t[60] == pytest.approx((1 - ((1.4714 - 1) / (1.4714 + 1)) ** 2) ** 2)


def test_sightline_holdout_and_convergence():
    s = data("strokes")
    assert np.min(s["result"]) > np.min(s["control"])
    assert np.min(s["holdout"]) < np.min(s["result"])
    r = data("refraction")
    assert np.max(np.abs(np.subtract(r["coarse"], r["glass"]))) < 0.0105
    i, j = np.unravel_index(np.argmin(r["glass"]), (7, 10))
    assert r["angles"][i] == 7.5 and j == 8


def test_reversal_hysteresis_and_fade(monkeypatch):
    pixels = {}

    class Image:
        def __init__(self, w, h):
            assert w == h == 5

        def set_pixel(self, x, y, b):
            assert 0 <= b <= 9
            pixels[x, y] = b

    monkeypatch.setitem(
        sys.modules,
        "microbit",
        SimpleNamespace(
            Image=Image,
            accelerometer=None,
            button_a=None,
            button_b=None,
            display=None,
            sleep=None,
        ),
    )
    fw = runpy.run_path(str(files / "afterglow.py"))
    step = fw["step"]
    assert step(340, 0, 0) == (0, 0)
    assert step(345, 0, 0) == (1, 0)
    assert step(-339, 1, 0) == (1, 0)
    side, glow = step(-341, 1, 0)
    assert (side, glow) == (-1, 18)
    fw["trail"](side, glow)
    assert pixels[0, 2] == 9
    for _ in range(18):
        side, glow = step(0, side, glow)
    fw["trail"](side, glow)
    assert glow == max(pixels.values()) == 0


def test_shifted_and_open_grids():
    comparisons = data("comparison")
    assert comparisons["fitA"] == data("refraction")["glass"]
    assert np.min(comparisons["fitB"]) > np.min(comparisons["fitA"])
    assert np.min(comparisons["testB"]) < np.min(comparisons["testA"])
    assert comparisons["open"][0] < comparisons["open"][1]
    view = sorted(
        comparisons["fit"] + comparisons["holdout"] + comparisons["outOfSample"]
    )
    assert len(set(view)) == 25 and np.allclose(np.diff(view), 1.875)
    for name in ("fit", "test", "check"):
        assert np.all(
            np.array(comparisons[name + "C"]) >= np.array(comparisons[name + "A"])
        )
    assert data("sparse") == groups(files / "electrodes-r4c.stl")
    assert [(r["pin"], r["name"]) for r in data("parts")] == [
        (r["pin"], r["name"]) for r in data("sparse")
    ]


def test_paper_masks_are_scaled_and_paired():
    from xml.etree.ElementTree import parse

    for code in ("ab", "ac"):
        root = parse(files / f"r4-{code}.svg").getroot()
        assert root.get("width") == "210mm" and root.get("height") == "297mm"
        panels = root.findall("{*}g")
        assert len(panels) == 14
        assert [p.find("{*}text").text[:2] for p in panels[-2:]] == ["03", "11"]
