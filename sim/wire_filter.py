"""Signal one way, ambient twice. Compare actual neon lines and six gels.

Only integrated results and the Ne contribution per line are exported.
Download the manufacturer's public product pages with the filters stage.
"""

from pathlib import Path
import argparse
import hashlib
import json
import re
import numpy as np

from .wire_charge import native
from .wire_runs import resolve
from .wire_report import save, output
from .electron import WEB


GELS = {
    "019": "15a4833cf605bf24",
    "104": "392c20b4e47e89cd",
    "105": "d8d0806be383337d",
    "134": "6b86c8958f40c568",
    "135": "c3d9fa1923a7c536",
    "158": "5ec65766721dcab7",
}
CIE = {
    "leds": "6147313bd1ec570ef308df222e1fe1e58115fde1ad0a7d4ba91fb9dcb776b267",
    "d65": "e76f210bffff3d552ef7113025da5f325d5dfec200dd4b878b1a2f3a507032cb",
    "xyz": "fa663e3535a7e0763a745993a1f0a192eb0275ac46ad2d1befd7626841e713c1",
}


def transmission(inputs, name):
    # The product graph contains 61 unrounded vertices. Check position
    # against the numeric tooltips and the original ordinate hash.
    html = (inputs / f"nx-{name}.html").read_text()
    block = html.split("the grid lines")[-1].split("the tooltips")[0]
    m = re.search(r'<path d="M (.*?)"', block)
    if m is None:
        raise ValueError("missing gel diagram")
    z = np.array([row.split() for row in m[1].split(" L ")], float)
    y = 100.0 - z[:, 1]
    digest = hashlib.sha256(np.rint(1000 * y).astype("<i4").tobytes()).hexdigest()
    if not digest.startswith(GELS[name]) or not np.allclose(
        z[:, 0], np.linspace(15, 232, 61)
    ):
        raise ValueError(f"updated curve {name}")
    check = np.array(
        re.findall(r"<span>([0-9]+)</span>Colour:&nbsp;<b>([0-9.]+)</b>", html), float
    )
    nm = np.arange(400, 701, 5)
    if len(check) < 58 or not np.allclose(
        check[:, 1], np.interp(check[:, 0], nm, y), atol=0.001
    ):
        raise ValueError(f"uncalibrated wavelength axis {name}")
    return nm, y / 100.0


def ambient(inputs):
    def cie(key):
        f = inputs / f"nx-{key}.csv"
        if hashlib.sha256(f.read_bytes()).hexdigest() != CIE[key]:
            raise ValueError(key)
        return np.loadtxt(f, delimiter=",").T

    nm, _, V, _ = cie("xyz")
    led = cie("leds")
    sky = cie("d65")
    keep = (nm >= 380) & (nm <= 780)
    nm, V = nm[keep], V[keep]
    lamps = {"D65": np.interp(nm, *sky)}
    for j in (1, 3, 5):
        lamps["B" + str(j)] = np.interp(nm, led[0], led[j])
    for key, val in lamps.items():
        z = V * val
        z[[0, -1]] *= 0.5
        lamps[key] = z / z.sum()
    return nm, lamps


def light(folder, d, values):
    b, e, c = resolve(folder, "cross-" + str(d))
    v = c.project()
    # Bin cached conditional photometric weights at the drawn energy.
    bins = np.floor(100 * c.events[:, 3]).astype(int)
    S = np.bincount(bins, weights=v.flux * v.core, minlength=3200)
    x = native(folder)[1][:3200, 6:16]
    y = x @ c.levels[6:16]
    if np.sum(S[y == 0]) > 1.0e-6:
        raise ArithmeticError("energy rounding")
    levels = np.divide(S, y, where=y > 0, out=np.zeros_like(y)) @ x
    z = np.array([levels[l["level"]] * l["lm_A"] for l in values])
    if not np.isclose(z.sum(), e["records"][-1]["core"], rtol=1.0e-6):
        raise ArithmeticError("core spectrum")
    return z / z.sum()


def compare(folder, inputs):
    catalog = json.loads((WEB / "spectrum.json").read_text())["lines"]
    lines = np.array([s["air_nm"] for s in catalog])
    neon = np.stack([light(folder, d, catalog) for d in range(10)])
    grid, ambientY = ambient(inputs)
    filters = []
    curves = []
    coeff = []
    for name in GELS:
        x, y = transmission(inputs, name)
        visible = np.interp(lines, x, y)
        ambientT = np.interp(grid, x, y)
        parts = neon @ visible
        lamps = []
        for key, w in ambientY.items():
            lamps.append(dict(name=key, single=w @ ambientT, double=w @ ambientT**2))
        # Bound unknown transmission outside 400..700, separately for
        # Ne and reflected light. Hold the endpoint in the central value.
        beyond = np.max(neon[:, (lines < 400) | (lines > 700)].sum(axis=1))
        outside = max(w[(grid < 400) | (grid > 700)].sum() for w in ambientY.values())
        filters.append(
            dict(code=name, signal=parts, lamps=lamps, missing=outside, other=beyond)
        )
        for d, s in enumerate(parts):
            for lamp in lamps:
                coeff.append(
                    dict(
                        code=name,
                        d=d,
                        neon=s,
                        light=lamp["name"],
                        once=lamp["single"],
                        twice=lamp["double"],
                    )
                )
        curves.append(visible)
    for item in filters:
        print(
            item["code"],
            np.round(
                [
                    min(item["signal"]),
                    max(item["signal"]),
                    *(z["double"] for z in item["lamps"]),
                    item["missing"],
                    item["other"],
                ],
                5,
            ),
        )
    output("filter", dict(wavelengths=lines, neon=neon, filters=filters))
    save("filter", coeff)
    save(
        "lines",
        [
            dict(digit=d, nm=x, share=neon[d, j])
            for d in range(10)
            for j, x in enumerate(lines)
        ],
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("folder", type=Path)
    cli.add_argument("inputs", type=Path)
    arg = cli.parse_args()
    compare(arg.folder, arg.inputs)
