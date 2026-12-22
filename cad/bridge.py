"""Removable observation mask and geometry witnesses. No pressure rating.
This is the optical alignment study, not the wall of a pressure vessel.
"""

from pathlib import Path
import json
import sys

from shapely import box

from .folio import OUT, ROOT
from .reader import write_stack


def outline(w, d, r):
    return box(-w / 2 + r, -d / 2 + r, w / 2 - r, d / 2 - r).buffer(r, quad_segs=6)


def stack(gap=3.0):
    if gap not in (3.0, 9.0):
        raise ValueError("gap")
    glass = outline(39, 29, 1.1)
    face = outline(38.8, 28.8, 1.1)
    inner = box(-17.5, -12.5, 17.5, 12.5)
    opening = outline(16.4, 10.4, 2.4)
    base = outline(45.0, 35.0, 3.7)
    seat = outline(39.5, 29.5, 1.3)
    assert inner.area == 875.0
    yield "foot", "foot", outline(43.6, 33.6, 3.0), -5.0, 0.8
    yield "support", "carrier", base, -4.2, 1.2
    yield "rim", "rail", base.difference(seat), -3.0, 2.9
    yield "witness", "screen", inner.buffer(-0.3, join_style="mitre"), -3.0, 0.25
    yield "seat", "seat", glass.difference(inner), -3.0, 2.0
    yield "lower window", "floor", glass, -1.0, 1.0
    yield "spacer", "lid", face.difference(inner), 0.0, gap
    yield "upper window", "window", glass, gap, 1.0
    yield "removable aperture", "mask", face.difference(opening), gap + 1.0, 0.4
    yield (
        "reference line",
        "index",
        outline(17.4, 11.4, 2.9).difference(outline(17.12, 11.12, 2.76)),
        gap + 1.4,
        0.02,
    )


def drawing():
    # Printable scale on the surrounding card. The 4 crosses are registration
    # targets. Use on the outside of an optical fixture without the mask.
    lines = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
        '<rect width="210" height="297" fill="white"/>',
        '<g fill="#13191e" font-family="sans-serif"><text x="18" y="23" font-size="6">G / 03    ·    GLASS TRACK</text>',
        '<text x="18" y="30" font-size="3">External optical gauges    /    mm   /   100% scale, no fit-to-page</text>',
        '<text x="18" y="40" font-size="3">A    Registration card   ·   40 × 30 mm centre distances   ·   35 × 25 field</text></g>',
    ]
    for cy in (65, 111):
        for cx in (44, 105, 166):
            lines.extend(
                [
                    f'<g transform="translate({cx} {cy})">',
                    '<rect x="-25" y="-20" width="50" height="40" fill="none" stroke="#787878" stroke-width=".14"/>',
                    '<rect x="-17.5" y="-12.5" width="35" height="25" fill="none" stroke="#202020" stroke-width=".14" stroke-dasharray=".5 .4"/>',
                ]
            )
            for i in (-20, 20):
                for j in (-15, 15):
                    lines.append(
                        f'<path d="M{i - 1.55} {j}h3.1 M{i} {j - 1.55}v3.1" fill="none" stroke="#151515" stroke-width=".26"/>'
                    )
            lines.append("</g>")
    lines.append(
        '<text x="18" y="145" font-family="sans-serif" font-size="3">B    Removable frame   ·   16.4 × 10.4 window   /   C    Optical zones, free path 24 mm</text>'
    )
    for i, cx in enumerate((44, 105, 166)):
        lines.extend(
            [
                f'<g transform="translate({cx} 168)">',
                '<rect x="-19.4" y="-14.4" width="38.8" height="28.8" rx="1.1" fill="#141b21"/>',
                '<rect x="-8.2" y="-5.2" width="16.4" height="10.4" rx="2.4" fill="white"/></g>',
                f'<g transform="translate({cx} 210)" fill="none" stroke-width=".14" stroke="#141b21">',
                '<rect x="-17.5" y="-12.5" width="35" height="25"/>',
                '<path d="M-8 -11v22M8 -11v22M-16 0h32" stroke-dasharray=".8 .4"/>',
                '<circle cx="-12" cy="0" r="3.1"/><circle cx="12" cy="0" r="3.1"/>',
            ]
        )
        for x in range(-15, 16):
            lines.append(f'<path d="M{x} 10v{-2.5 if x % 5 == 0 else -1.1}"/>')
        lines.append("</g>")
    lines.extend(
        [
            '<g font-family="sans-serif" fill="#141b21" font-size="3">',
            '<text x="18" y="240">Check the 100 mm reference before measuring. Use a blank image pair to estimate noise.</text>',
            '<path d="M18 249h100 M18 247v4 M118 247v4" fill="none" stroke="#111" stroke-width=".25"/>',
            '<text x="121" y="250">100 mm</text>',
            '<text x="18" y="270">Paper guide for imaging only. No pressure rating. Keep outside the sample.</text></g></svg>',
        ]
    )
    (OUT / "metal-bridge.svg").write_text("\n".join(lines) + "\n")


def export(folder):
    d = json.loads((ROOT / "web/app/gallium/bridge.json").read_text())["shapes"][0]
    for key, gap in (("bridge", 3.0), ("bridge-free", 9.0)):
        point = d["floor"] if gap == 9 else d["rows"][10]
        radius = 0.5 * point["diameter"]
        assert radius + 12.0 < 17.5 and -12.0 + radius < -8.2 and radius < 5.2
        write_stack(folder, key, list(stack(gap)))
    drawing()


if __name__ == "__main__":
    export(Path(sys.argv[1]))
