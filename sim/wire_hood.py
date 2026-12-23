"""Projected aperture and angular acceptance of a folded optical test mask.

The hood sits directly on the printed digit plane. For a real housing the
optical depth includes the setback of the luminous plane below the rim.
"""

import numpy as np
from .electron import raster
from .wire_runs import instrument
from .wire_report import output, save
from .wire_trace import glyphs

DEPTHS = [0, 14, 24, 36]
WIDTH = 60.0
HEIGHT = 44.0


def corner(u, v):
    # Integral of (1+x^2+y^2)^-2 / pi between 0 and u, 0 and v.
    a = 1 / np.sqrt(1 + u * u)
    b = 1 / np.sqrt(1 + v * v)
    return (u * a * np.arctan(v * a) + v * b * np.arctan(u * b)) / (2 * np.pi)


def aperture(x, y, depth, w=WIDTH, h=HEIGHT):
    if min(w, h) <= 0 or depth < 0:
        raise ValueError("viewing box")
    if not depth:
        return np.ones_like(x)
    u = (w / 2 - x) / depth
    v = (h / 2 - y) / depth
    l = (-w / 2 - x) / depth
    b = (-h / 2 - y) / depth
    return corner(u, v) - corner(u, b) - corner(l, v) + corner(l, b)


def acceptance(depth):
    bounds = np.array([g.bounds for g in glyphs()])
    dx = (instrument().spacing - 12) * (np.arange(10) % 5 - 2)
    margin = WIDTH / 2 - np.max(abs(bounds[:, [0, 2]] + dx[:, None]))
    height = HEIGHT / 2 - np.max(abs(bounds[:, [1, 3]]))
    return np.rad2deg(np.arctan2(min(margin, height), depth))


def study():
    rows = []
    a = instrument()
    angles = np.arange(0, 86, 5, dtype=int)
    table = []
    for d in range(10):
        y, x = np.nonzero(raster(d))
        x = a.groups[d % 5] + 0.1 * (x - 59.5)
        y = np.copysign(8.6, 4.5 - d) + 0.1 * (y - 71.5)
        for depth in DEPTHS:
            f = aperture(x, y, depth)
            point = (
                y[:, None] + depth * np.tan(np.deg2rad(angles)) <= HEIGHT / 2
            ).mean(0)
            row = dict(
                d=d,
                depth=depth,
                angle=acceptance(depth),
                sky=np.mean(f),
                low=np.min(f),
                high=np.max(f),
            )
            rows.append(dict(**row, sources=point))
            table.extend(
                dict(**row, elevation=angle, lamp=g) for angle, g in zip(angles, point)
            )
    output("hood", dict(angles=angles, rows=rows))
    save("hood", table)
    for l in DEPTHS:
        subset = [r["sky"] for r in rows if r["depth"] == l]
        print(l, acceptance(l), min(subset), max(subset))


def folded():
    from cad.print_page import sheet, INK, GREY, ACCENT, ORANGE
    from cad.comb_card import geometry
    from cad.folio import OUT

    with sheet(OUT / "p10-comb-hood.pdf", "P10 · 종이 차광판") as p:
        p.heading(
            "P10     /     1 : 1     /     반사광 시험",
            "빛이 들어오는 각도를 줄이기",
            "A4 · 100%로 인쇄    |    50 mm 검사선을 확인하세요. 흰 면이 밖으로 오게 접습니다.",
        )
        for j, (x, t) in enumerate(zip([13, 35, 67], DEPTHS[1:])):
            p.txt(x + t / 2, 43, f"{t} mm", 3.1, ACCENT, True, "center")
            p.box(x, 50, t, 216)
            k = 50
            for label, length in [
                ("위", 60),
                ("오른쪽", 44),
                ("아래", 60),
                ("왼쪽", 44),
                ("접착", 8),
            ]:
                p.txt(
                    x + t / 2,
                    k + length / 2,
                    label,
                    2.65 if j == 0 else 3.25,
                    GREY,
                    align="center",
                )
                k += length
                if k < 266:
                    p.line(x, k, x + t, k, ACCENT, 0.25)
        p.txt(114, 44, "시험할 숫자판", 4.2, INK, True)
        p.box(114, 50, 82, 60)
        p.box(125, 58, 60, 44, INK)
        for g in geometry():
            p.polygon(g, 155, 80, ORANGE)
        p.txt(114, 117, "검은 사각형   60 × 44 mm", 3.25, ACCENT, True)
        p.txt(114, 133, "무광 검은 종이를 안쪽에", 4.1, INK, True)
        for j, sentence in enumerate(
            [
                "① 종이 띠 세 개를 바깥선대로 자릅니다.",
                "② 뒷면에 얇은 검은 종이를 붙입니다.",
                "③ 주황 선 네 곳에서 직각으로 접습니다.",
                "④ 풀칠할 부분을 반대쪽 끝에 붙입니다.",
                "⑤ 검은 사각형 가장자리에 세워 놓습니다.",
            ]
        ):
            p.txt(114, 142 + 7 * j, sentence, 3.05, GREY)
        p.txt(114, 185, "반사와 가림을 따로 기록", 4.1, INK, True)
        for j, sentence in enumerate(
            [
                "조명과 거리를 고정한 채 한 개씩 바꿉니다.",
                "숫자 위쪽이 어두워지는지 먼저 살핍니다.",
                "좌우로 움직여 가장자리 획이 가려지는",
                "위치를 찾습니다. 조명이 꺼진 숫자판의",
                "기하와 반사만 비교하는 시험입니다.",
            ]
        ):
            p.txt(114, 194 + 6.7 * j, sentence, 3.04, GREY)
        p.box(114, 230, 82, 36, line=GREY)
        for j, msg in enumerate(
            [
                "깊이        반사광 변화            가려진 숫자",
                "14 mm",
                "24 mm",
                "36 mm",
            ]
        ):
            if j:
                p.line(114, 230 + 9 * j, 196, 230 + 9 * j, GREY, 0.12)
            p.txt(117, 234.5 + j * 9, msg, 3.0, INK, j == 0)
        p.footer(
            "마른 종이로만 시험하세요. 조명기구에 씌우거나 뜨거운 부품 가까이에 두지 않습니다."
        )


if __name__ == "__main__":
    study()
    folded()
