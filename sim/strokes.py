"""R3. Optical mask experiment with 0.30 mm connected strokes.
Generate an A4 overlay sheet. The masks are not cutting or seal designs.
"""

from math import cos, sin, pi, radians, tan
from pathlib import Path
import random, json
from functools import lru_cache
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
folder = ROOT / "web/app/lab"
layers = [0, 1, None, 2, 3, 4, 5, 6, 7, 8, None, 9]


def arc(x, z, rx, rz, a, b):
    return [
        (
            x + rx * cos(radians(a + (b - a) * i / 64)),
            z + rz * sin(radians(a + (b - a) * i / 64)),
        )
        for i in range(65)
    ]


paths = [
    [arc(0, 0, 3.05, 5.4, 0, 360)],
    [[(-1.9, 3.6), (0.25, 5.3), (0.25, -5.2)], [(-2, -5.2), (2.35, -5.2)]],
    [arc(0, 2.65, 2.9, 2.75, 173, -37) + [(-3, -5.2), (3, -5.2)]],
    [arc(-0.15, 2.65, 2.8, 2.65, 150, -90) + arc(-0.15, -2.7, 3, 2.7, 90, -153)],
    [[(1.7, -5.4), (1.7, 5.3), (-3.25, -1.5), (3.2, -1.5)]],
    [[(2.75, 5.1), (-2.35, 5.1), (-2.72, 0.23)] + arc(0, -2.25, 3, 3.1, 140, -158)],
    [arc(0, -2.45, 2.9, 2.9, 0, 360), arc(0, -2.45, 2.9, 7.85, 180, 49)],
    [[(-3.1, 5.15), (3.05, 5.15), (-1.7, -5.25)]],
    [arc(0, 2.5, 2.53, 2.5, 0, 360), arc(0, -2.7, 3.12, 2.7, 0, 360)],
    [arc(0, 2.5, 2.85, 2.85, 0, 360), arc(0, 2.5, 2.85, 7.7, 0, -128)],
]


def curves(config):
    i, sx, sz, dx, dz = config
    return [[(x * sx + dx, z * sz + dz) for x, z in line] for line in paths[i]]


def design(scale, angles=(-15, 0, 15)):
    @lru_cache(3500)
    def mask(slot, config, angle):
        im = Image.new("1", (18 * scale, 14 * scale))
        draw = ImageDraw.Draw(im)
        offset = (slot - 5.5) * 1.5 * tan(radians(angle))

        def line(pts):
            draw.line(
                [
                    (round((9 + x + offset) * scale), round((7 - z) * scale))
                    for x, z in pts
                ],
                fill=1,
                width=round(0.3 * scale),
                joint="curve",
            )

        if config is None:
            for t in range(-11, 12, 2):
                line([(t, -8), (t, 8)])
            for t in range(-6, 7, 2):
                line([(-12, t), (12, t)])
        else:
            for pts in curves(config):
                line(pts)
        return int.from_bytes(im.tobytes(), "little")

    def evaluate(data):
        totals = []
        for angle in angles:
            cover = 0
            result = [0.0] * 10
            for j, index in enumerate(layers):
                config = data[index] if index is not None else None
                val = mask(j, config, angle)
                if config is not None:
                    result[config[0]] = round(
                        (val & ~cover).bit_count() / val.bit_count(), 5
                    )
                cover |= val
            totals.append(result)
        return totals

    return evaluate


def score(rows):
    values = sum(rows, [])
    return min(values) + 0.12 * sum(values) / len(values)


def search():
    rng = random.Random(1248)
    test = design(20)
    best = [(i, 1.0, 1.0, 0.0, 0.0) for i in range(10)]
    base = test(best)
    win = score(base)
    for _ in range(3000):
        case = best.copy()
        i, j = rng.sample(range(10), 2)
        if rng.random() < 0.35:
            case[i], case[j] = case[j], case[i]
        else:
            case[i] = (
                case[i][0],
                rng.choice([0.82, 0.91, 1.0, 1.09, 1.18]),
                rng.choice([0.93, 1.0, 1.07]),
                rng.choice([-0.55, -0.25, 0, 0.25, 0.55]),
                rng.choice([-0.5, -0.25, 0, 0.25, 0.5]),
            )
        s = score(test(case))
        if s > win:
            best, win = case, s
    return best


def sheet(data):
    content = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
        '<text x="15" y="20" font-size="5">NEO NIXIE LAB / R3   ·   OPTICAL MASKS   /   1:1</text>',
        '<text x="15" y="28" font-size="3.4">Print at 100% on transparent film. Align crosses in slot order, viewer at 01.</text>',
        '<path d="M15 43v-4m0 2h50m0-2v4" fill="none" stroke="black" stroke-width=".2"/>',
        '<text x="68" y="42" font-size="3">50 mm</text>',
    ]
    for slot, i in enumerate(layers):
        x, y = 39 + slot % 3 * 62, 69 + slot // 3 * 50
        name = "ANODE" if i is None else str(data[i][0])
        content.append(
            f'<g transform="translate({x} {y})"><text x="-18" y="-16" font-size="3">{slot + 1:02d} / {name}</text>'
        )
        content.append(
            '<path d="M-20 -14H20V14H-20Z M-17 0h4m-2-2v4m28-2h4m-2-2v4" fill="none" stroke="black" stroke-width=".14"/>'
        )
        lines = (
            curves(data[i])
            if i is not None
            else [[(t, -8), (t, 8)] for t in range(-9, 10, 2)]
            + [[(-10, t), (10, t)] for t in range(-8, 9, 2)]
        )
        for line in lines:
            pts = " ".join(f"{u:.3f},{-v:.3f}" for u, v in line)
            content.append(
                f'<polyline points="{pts}" fill="none" stroke="black" stroke-linejoin="round" stroke-width=".30"/>'
            )
        content.append("</g>")
    return "\n".join(content + ["</svg>"])


if __name__ == "__main__":
    best = search()
    validate = design(40)
    control = validate([(i, 1.0, 1.0, 0.0, 0.0) for i in range(10)])
    result = validate(best)
    for item in (control, result):
        print([min(a) for a in item])
    print(best)
    # Hold out intermediate angles and measure sensitivity to assembly errors.
    holdout = design(40, (-22.5, -7.5, 7.5, 22.5))(best)
    rng = random.Random(2659)
    trials = []
    for _ in range(100):
        perturbed = [
            (i, sx, sz, dx + rng.uniform(-0.15, 0.15), dz + rng.uniform(-0.15, 0.15))
            for i, sx, sz, dx, dz in best
        ]
        trials.append(min(map(min, validate(perturbed))))
    stats = [sorted(trials)[i] for i in (4, 49, 94)]
    print([min(row) for row in holdout], stats)
    geometry = [
        [[[round(x, 3), round(y, 3)] for x, y in line] for line in curves(cfg)]
        for cfg in best
    ]
    (folder / "glyphs.json").write_text(
        json.dumps(geometry, separators=(",", ":")) + "\n"
    )
    (folder / "strokes.json").write_text(
        json.dumps(
            dict(
                control=control,
                config=best,
                result=result,
                holdout=holdout,
                stats=stats,
            ),
            indent=2,
        )
        + "\n"
    )
    (ROOT / "web/public/lab/r3.svg").write_text(sheet(best) + "\n")
