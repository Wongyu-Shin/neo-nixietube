"""Full scale optical axis markings in the xz plane of the mounting wall."""

from pathlib import Path
from math import pi, cos, sin
import json
import argparse
import numpy as np
from sim.tilt_runs import LAB
from sim.tilt_bench import View

INK = ["#9baeb8", "#f0843a", "#f2ce68", "#566572", "#d0dfe6"]


def drawing():
    lines = []
    notes = []

    def line(a, b, width=0.18, ink=0):
        lines.append([ink, width, *a, *b])

    def text(x, z, size, s, ink=4):
        notes.append([ink, size, x, z, s])

    def ring(point, r, ink):
        last = point + [r, 0.0]
        for t in np.linspace(0, 2 * pi, 65)[1:]:
            b = point + r * np.array([cos(t), sin(t)])
            line(last, b, 0.25, ink)
            last = b

    frames = [(-154, 38), (286, 38), (286, -259), (-154, -259)]
    for a, b in zip(frames, frames[1:] + frames[:1]):
        line(a, b, 0.32)
    for x in range(-140, 281, 20):
        for z in range(-240, 21, 20):
            line((x - 1, z), (x + 1, z), 0.19, 3)
            line((x, z - 1), (x, z + 1), 0.19, 3)
    for x in range(-140, 281):
        level = 5 if x % 10 == 0 else 2 if x % 5 == 0 else 1.0
        line((x, -259), (x, -259 + level), 0.2)
        if x % 20 == 0:
            text(x - 2.9, -252, 3.0, str(x), 0)
    for index in [0, 1]:
        v = View(index)
        ink = index + 1
        for flip, p in [(1, v.exit), (-1, v.source_exit)]:
            u = v.axis * [flip, 1]
            n = v.normal * [flip, 1]
            length = (v.i + v.d - v.virtual) if flip == 1 else 137.0
            line(p, p + length * u, 0.74, ink)
            for tick in range(5, int(length), 5):
                x = p + tick * u
                line(
                    x - n * (3 if tick % 25 == 0 else 1.1),
                    x + n * (3 if tick % 25 == 0 else 1.1),
                    0.22,
                    ink,
                )
            line((0, 0.165), p, 0.4, ink)
        ring(v.lens, 21.0, ink)
        ring(v.lens + v.axis * v.focal, 16.0, ink)
        ring(v.sensor, 25.0, ink)
        ring(v.source_exit + v.axis * [-92, 92], 13.6, ink)
        ring(v.source_exit + v.axis * [-137, 137], 13.6, ink)
    text(-142, 19, 7, "NEO NIXIE   /   02", 4)
    text(-142, 10, 3.9, "SURFACE CHARGE   +   REFLECTION", 0)
    text(126, 20, 5.6, "A     611 nm     /     44.00 deg", 1)
    text(126, 8, 5.6, "B     588 nm     /     52.65 deg", 2)
    text(219, 19, 4.2, "GLASS    155 um", 0)
    text(219, 8, 4.2, "PITCH     200 um", 0)
    text(-138, -213, 4.6, "PRISM ORIGIN    0, 0", 4)
    text(-138, -222, 3.6, "HORIZONTAL     mm", 0)
    text(-138, -237, 3.6, "100 mm", 4)
    line((-138, -230), (-38, -230), 0.5, 4)
    for x in [-138, -38]:
        line((x, -232), (x, -228), 0.4, 4)
    return dict(lines=lines, notes=notes)


def main(folder):
    drawing_data = drawing()
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="452mm" height="309mm" viewBox="0 0 452 309">',
        "<title>Two-channel TIR optical centre lines on a 452 x 309 mm mounting back</title>",
        '<rect width="452" height="309" fill="#202a33"/>',
    ]
    for c, w, x, z, a, b in drawing_data["lines"]:
        out.append(
            f'<path d="M {160 + x:.5f} {44 - z:.5f} L {160 + a:.5f} {44 - b:.5f}" stroke="{INK[c]}" stroke-width="{w}"/>'
        )
    for c, h, x, z, s in drawing_data["notes"]:
        out.append(
            f'<text x="{160 + x}" y="{44 - z}" font-family="sans-serif" fill="{INK[c]}" font-size="{h}">{s}</text>'
        )
    (LAB / "metal-tilt-guide.svg").write_text("\n".join(out + ["</svg>", ""]))
    if folder:
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "tilt-lines.json").write_text(json.dumps(drawing_data))


if __name__ == "__main__":
    arg = argparse.ArgumentParser()
    arg.add_argument("folder", type=Path, nargs="?")
    main(arg.parse_args().folder)
