"""A4 sleeves for the bubble optics test. Shares side polygons with Cycles."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "web/public/lab"


def clip(poly, fn):
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        a, b = fn(*p), fn(*q)
        if a >= 0:
            out.append(p)
        if (a < 0 < b) or (a > 0 > b):
            out.append(tuple(u + (v - u) * a / (a - b) for u, v in zip(p, q)))
    return out


def levels(mode):
    model = json.loads((ROOT / "web/app/prism/bubble.json").read_text())
    patches = model["levels"]
    if mode == "bands":
        y = range(-24, 25, 2)
        patches = [float(2 <= v <= 14) for v in y] + [float(6 <= v <= 10) for v in y]
    if mode == "white":
        patches = [1.0] * 50
    return patches, model["tilt"]


def polygons(mode):
    patches, tilt = levels(mode)
    for i, level in enumerate(patches):
        if level < 0.001:
            continue
        y = -25 + (i % 25) * 2
        shape = [(-25.0, 0.0), (25.0, 0.0), (25.0, 90.0), (-25.0, 90.0)]
        shape = clip(shape, lambda a, b: a + tilt * (b - 40) - y)
        shape = clip(shape, lambda a, b: y + 2 - a - tilt * (b - 40))
        if len(shape) > 2:
            yield -1 if i < 25 else 1, i, level, shape


def ink(v):
    # Initial sRGB printer code. Paper and toner set the white and black points.
    c = 12.92 * v if v < 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
    n = max(0, min(255, round(c * 255)))
    return "#" + f"{n:02x}" * 3


def make():
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
        "<title>기포의 은빛 반사 시험 · 50 mm 정사각형 가림판 A와 B</title>",
        '<rect width="210" height="297" fill="white"/>',
        '<g font-family="Apple SD Gothic Neo,Malgun Gothic,sans-serif" fill="#222">',
    ]

    def label(x, y, text, size=3, weight=400):
        svg.append(
            f'<text x="{x}" y="{y}" font-weight="{weight}" font-size="{size}">{text}</text>'
        )

    def line(x, y, u, v, dash=""):
        svg.append(
            f'<path d="M{x},{y} L{u},{v}" fill="none" stroke="#111" stroke-width=".2" {dash}/>'
        )

    label(17, 14, "P0   /   기포에 맺히는 빛", 5, 700)
    label(17, 21, "A4 · 배율 100% · 맞춤 해제     오른쪽 선이 50 mm인지 확인하세요.")
    line(143, 15, 193, 15)
    for x in (143, 193):
        line(x, 13.5, x, 16.5)
    for i, (title, mode, top) in enumerate(
        [
            ("A   /   농도 25칸 × 2면", "fit", 36),
            ("B   /   흰색 두 줄 대조군", "bands", 151),
        ]
    ):
        label(17, top - 7, title, 3.7, 700)
        label(92, top - 7, "뒤쪽", 3, 600)
        label(176, top - 7, "위 ↑")
        svg.append(f'<rect x="17" y="{top}" width="176" height="90" fill="black" />')
        for side, _, level, points in polygons(mode):
            coords = " ".join(
                f"{(55 + y if side < 0 else 155 - y):.5f},{top + 90 - z:.5f}"
                for y, z in points
            )
            svg.append(f'<polygon points="{coords}" fill="{ink(level)}"/>')
        for x in [30, 80, 130, 180]:
            line(x, top - 4, x, top)
            line(x, top + 90, x, top + 94)
        # Outside the pattern, ticks show heights every 5 mm.
        for z in range(0, 91, 5):
            t = top + 90 - z
            line(194, t, 196 if z % 10 == 0 else 195, t)
            if z % 10 == 0:
                label(197, t + 0.9, str(z), 2.6)
        label(17, top + 99, "앞날개 13", 2.65)
        for x, txt in [
            (44, "왼쪽 50"),
            (91, "뒤쪽 50"),
            (142, "오른쪽 50"),
            (179, "앞날개 13"),
        ]:
            label(x, top + 99, txt, 2.65)
    label(
        17,
        262,
        "1     검은 직사각형의 위아래 표시 네 쌍에 맞춰 먼저 접고 바깥 둘레를 오리세요.",
        3.2,
    )
    label(
        17,
        269,
        "2     인쇄한 면이 안쪽입니다. 모서리는 직각, 앞쪽 틈은 24 mm로 맞추세요.",
        3.2,
    )
    label(
        17,
        276,
        "3     받침 위에 병을 세우고 가운데에 고정하세요. 빛의 방향과 거리는 그대로 두고 A와 B를 바꿔 보세요.",
        3.2,
    )
    label(
        17,
        284,
        "NEO   /   P0   •   176 × 90 mm   •   y + 0.30 (z − 40)   •   무광 흑백",
        2.8,
    )
    svg.append("</g></svg>")
    return "\n".join(svg) + "\n"


if __name__ == "__main__":
    (DEST / "prism-bubble.svg").write_text(make())
