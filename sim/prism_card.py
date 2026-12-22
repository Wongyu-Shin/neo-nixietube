"""Choose a printable passive stripe card behind a single prism.
Design for moving glints, using only the first transmitted light. The
metric is an engineering choice, not a psychophysical metal classifier.
"""

import json
import csv
from argparse import ArgumentParser
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter

if __package__:
    from .prism_drop import Pinned, rays, ROOT
else:
    from prism_drop import Pinned, rays, ROOT

PITCHES = np.arange(2.5, 26.0, 1.25)
SLOPES = [0.0, 0.08, 0.15, 0.25, 0.35, 0.60, 1.0, 1.5, 2.0]
PHASES = np.arange(0.0, 1.0, 0.125)


def sample(radius, volume, angles, resolution, distance=30.0, n=32):
    body = Pinned(radius, n)
    body.solve(volume)
    result = [
        rays(body, angle, resolution=resolution, distance=distance) for angle in angles
    ]
    values = np.stack(
        [np.stack([r["X"], r["Z"], r["card"] * r["energy"]]) for r in result], axis=1
    )
    bundle = np.where(values[2][None] > 0, values, 0.0)
    # Approximate a fixed observer resolving a 1 arcminute FWHM spot
    # at 500 mm. Includes vertical foreshortening on the 45 degree prism.
    rms = 500 * np.tan(np.radians(1 / 60)) / np.sqrt(8 * np.log(2))
    field = np.zeros((len(angles), resolution, resolution))
    u = (np.arange(resolution) + 0.5) * 2 / resolution - 1
    inside = np.hypot(*np.meshgrid(u, u)) < 1
    blur = rms * resolution / (2 * radius)

    def filtered(array):
        field[:, inside] = array
        out = np.empty_like(array)
        for i, a in enumerate(angles):
            ratio = (
                (1 - np.tan(np.arcsin(np.sin(np.radians(a)) / 1.49)))
                * np.cos(np.radians(a))
                / np.sqrt(2)
            )
            f = gaussian_filter(field[i], (blur, blur / ratio), mode="constant")
            out[i] = f[inside]
        return out

    return bundle, filtered


def pattern(c, pitch, slope, phase):
    return (
        0.5
        + 0.5 * np.cos((c[1] + slope * c[0]) * (2 * np.pi / pitch) + phase * 2 * np.pi)
    ) ** 3


def measure(data, phi):
    array, filtered = data
    weighted = filtered(array[2] * (0.035 + 0.9 * phi))
    contrast = np.std(weighted, axis=1)
    shift = np.abs(np.diff(weighted, axis=0)).mean(axis=1)
    lit = (weighted > 0.55).mean(axis=1)
    # Maximise the weaker of spatial and angular changes. A minimum
    # highlight area avoids rewarding almost black images.
    score = min(contrast.min(), shift.min()) * min(1.0, lit.min() / 0.12)
    return dict(
        score=round(float(score), 7),
        contrast=round(float(contrast.min()), 6),
        change=round(float(shift.min()), 6),
        lit=round(float(lit.min()), 6),
    )


def search(data):
    c = data[0]
    trials = []
    for p in PITCHES:
        for slope in SLOPES:
            for phase in PHASES:
                result = measure(data, pattern(c, p, slope, phase))
                trials.append(
                    dict(pitch=float(p), slope=slope, phase=float(phase), **result)
                )
    return sorted(trials, key=lambda r: -r["score"])


def evaluate(data, choice):
    x, _z, _energy = data[0]
    return [
        measure(data, pattern(data[0], **choice)),
        measure(data, np.ones_like(x)),
        measure(data, np.clip(0.5 + x / 84, 0, 1)),
    ]


def ramp(pitch, slope, phase):
    # Coordinates on the rear card x = -42 ... 42, z = 0 ... 64 mm.
    # Blender reads exact linear diffuse reflectance. SVG uses sRGB grays.
    def gray(v):
        y = 0.035 + 0.9 * (0.5 + 0.5 * np.cos(2 * np.pi * v)) ** 3
        c = round((1.055 * y ** (1 / 2.4) - 0.055) * 255)
        return "#" + ("%02x" % c) * 3

    stops = "".join(
        f'<stop offset="{i / 64:.6f}" stop-color="{gray(i / 64)}"/>' for i in range(65)
    )
    a, b = 14 + 42, 100 + phase * pitch
    return f'<linearGradient id="mirror" gradientUnits="userSpaceOnUse" spreadMethod="repeat" x1="{a}" y1="{b}" x2="{a + pitch * slope / (1 + slope**2)}" y2="{b - pitch / (1 + slope**2)}">{stops}</linearGradient>'


def sheet(choice):
    top = ROOT / "web/public/lab/prism-print.svg"
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">
<defs>{ramp(**choice)}</defs>
<rect width="210" height="297" fill="white"/>
<g font-family="sans-serif" font-size="3.5" fill="#182028">
<text x="14" y="15" font-size="6" font-weight="bold">ONE PRISM  /  GLINT TEST</text>
<text x="14" y="23">100% scale · A4 · all lengths in mm</text>
<path d="M144 18h50m0-2v4m-50-4v4" fill="none" stroke="#252a31" stroke-width=".22"/>
<text x="162" y="24">50 mm</text>
<text x="14" y="33">A  /  reflected stripes · 84 x 64</text>
<rect x="14" y="36" width="84" height="64" fill="url(#mirror)"/>
<path d="M14 100h84v16h-84zM56 101v5" stroke="#363636" fill="none" stroke-dasharray="1 1" stroke-width=".2"/>
<text x="20" y="111">FOLD BACK  /  support on the dry side</text>
<text x="112" y="33">B  /  unprinted white control</text>
<rect x="112" y="36" width="84" height="64" fill="none" stroke="#464646" stroke-width=".15"/>
<path d="M112 100h84v16h-84zM154 101v5" stroke="#363636" fill="none" stroke-dasharray="1 1" stroke-width=".2"/>
<text x="118" y="111">FOLD BACK  /  support on the dry side</text>
<text x="14" y="129">C  /  black floor</text>
<rect x="14" y="133" width="60" height="55" fill="#0a0b0d"/>
<text x="88" y="129">D  /  water footprint guide</text>
<g fill="none" stroke-width=".12" stroke="#15171a">
{"".join(f'<circle cx="{94 + j * 14}" cy="142" r="{d / 2}"/>' for j, d in enumerate([2.0, 2.4, 2.8, 3.2, 3.6, 4.0, 4.4]))}
</g>
{"".join(f'<text x="{94 + j * 14}" text-anchor="middle" y="151">{d:.1f}</text>' for j, d in enumerate([2.0, 2.4, 2.8, 3.2, 3.6, 4.0, 4.4]))}
<text x="88" y="164">Compare from the normal to the sloping face.</text>
<text x="88" y="172">Keep the guide dry. Water only on the prism.</text>
<text x="88" y="180">Use room light away from direct sunlight.</text>
<text x="14" y="203">E  /  side profile at full scale</text>
<path d="M22 263V213l50 50zM17 263h60M77 263v-64" fill="none" stroke="#212629" stroke-width=".4"/>
<circle cx="47" cy="238" r="1.4" fill="#208299"/>
<path d="M47 238v36m30-11v11M47 271h30" fill="none" stroke="#364141" stroke-width=".17" stroke-dasharray=".7 .7"/>
<text x="51" y="277">30 mm</text><text transform="translate(83 249) rotate(-90)">CARD</text>
<text x="97" y="220">1. Black floor under the square base.</text>
<text x="97" y="230">2. Vertical print faces the prism.</text>
<text x="97" y="240">3. Use a tray and a tiny water bead.</text>
<text x="97" y="250">4. Look through the vertical face.</text>
<text x="97" y="260">5. Compare A and B without moving the prism.</text>
<text x="97" y="271">Dry parts before storage. No power required.</text>
<text x="14" y="287">NEO NIXIE LAB   /   SINGLE PRISM · P1</text></g></svg>"""
    top.write_text(svg)


def export(folder):
    train = sample(1.4, 4.0, [0, 3, 6, 9, 12, 15], 76)
    trials = search(train)
    choice = {k: trials[0][k] for k in ["pitch", "slope", "phase"]}
    confirm = []
    for radius, volume, distance in [
        (1.4, 4.0, 30.0),
        (1.2, 2.5, 30.0),
        (1.6, 6.0, 30.0),
        (1.4, 4.0, 27.0),
        (1.4, 4.0, 34.0),
    ]:
        c = sample(
            radius, volume, [1.5, 4.5, 7.5, 10.5, 13.5, 16.5], 144, distance, n=44
        )
        confirm.append(
            dict(
                diameter=2 * radius,
                volume=volume,
                distance=distance,
                metrics=evaluate(c, choice),
            )
        )
    sheet(choice)
    print(trials[0], confirm[0])
    with (ROOT / "web/public/lab/prism-patterns.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(trials[0]))
        w.writeheader()
        w.writerows(trials)
    result = dict(
        count=len(trials), design=choice, train=evaluate(train, choice), confirm=confirm
    )
    (ROOT / "web/app/prism/stripe.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )
    # Rasterised diffuse reflectance of the print at 20 samples / mm.
    from PIL import Image

    z, x = np.mgrid[0:1280, 0:1680]
    phi = pattern([(x + 0.5) / 20 - 42, 64 - (z + 0.5) / 20], **choice)
    Image.fromarray(np.round(255 * (0.035 + 0.9 * phi)).astype(np.uint8)).save(
        folder / "stripes.png"
    )


if __name__ == "__main__":
    p = ArgumentParser()
    p.add_argument("folder", type=Path)
    export(**vars(p.parse_args()))
