"""Print at actual size. No pressure, electrical or liquid parts."""

from math import cos, sin, pi
from cad.print_page import sheet, GREY, INK
from .linsize import LOW, HIGH, SHELL, STRIP, GAP, PAPER, ORANGE, TEAL
from . import PLANS


def marks(p, x, y, length, h, c):
    p.box(x, y, length, h, line=INK, lw=0.14)
    p.box(x + 0.7, y + 0.7, length - 1.4, 2.2, c, "none", 0)
    for j in range(1, int(length) + 1):
        if length - j < 0.6:
            continue
        p.line(x + j, y + h - 0.4, x + j, y + h - (2.6 if j % 5 == 0 else 1.25), c, 0.16)


def diagram(p, x, y):
    for j in range(360):
        a, b = j * pi / 180, (j + 1) * pi / 180
        p.line(x + 29 * cos(a), y + 29 * sin(a), x + 29 * cos(b), y + 29 * sin(b), INK, 0.72)
        if j % 180 in [0, 1, 178, 179]:
            continue
        p.line(
            x + 27 * cos(a),
            y + 27 * sin(a),
            x + 27 * cos(b),
            y + 27 * sin(b),
            TEAL if j < 180 else ORANGE,
            1.2,
        )
    for side in [-1, 1]:
        p.line(x + side * 14, y, x + side * 26.8, y, GREY, 0.18)
        p.txt(x + side * 9, y, "틈", 3.1, INK, True, "center")
    p.txt(x, y - 15, "A", 4, ORANGE, True, "center")
    p.txt(x, y + 15, "B", 4, TEAL, True, "center")


def build():
    with sheet(PLANS / "liner.pdf", "02 / 유리 대신 종이로 띠 맞추기") as p:
        p.heading(
            "02  /  원통  ·  안쪽 띠 두 조각",
            "두 이음새를 남기고 맞추기",
            "A4 100%  /  단위 mm  /  종이 두께 0.10 mm 기준입니다. 50 mm 선을 재서 인쇄 배율을 먼저 확인하세요.",
        )
        p.txt(13, 46, "실제 크기  ·  경계선 한가운데를 따라 자르세요", 3.9, INK, True)
        for y, length, h, col, msg in [
            (53, SHELL, HIGH, GREY, "바깥 고리   /   눈금이 바깥"),
            (74, STRIP, LOW, ORANGE, "안쪽 A   /   눈금이 안쪽"),
            (91, STRIP, LOW, TEAL, "안쪽 B   /   눈금이 안쪽"),
        ]:
            marks(p, 15, y, length, h, col)
            p.txt(109, y + h / 2, f"{msg}   ·   {length:.2f} × {h:.0f}", 3.25, col, True)
        p.line(13, 110, 197, 110, GREY, 0.15)
        p.txt(13, 120, "위에서 본 모양  ·  틈은 크게 그렸습니다", 3.9, INK, True)
        diagram(p, 49, 159)
        for j, t in enumerate(
            [
                "① 바깥 띠 두 끝을 겹치지 않고 맞댑니다.",
                "    바깥쪽 이음새에만 작은 테이프를 붙입니다.",
                "② A와 B를 각각 느슨하게 휘어서 고리 안에 놓습니다.",
                "    주황과 청록 눈금이 서로를 향하게 합니다.",
                "③ 두 띠의 아래쪽을 탁자에 붙인 채 틈을 나눕니다.",
                "    한쪽에 몰리거나 띠가 겹치면 사진과 치수를 남깁니다.",
                "④ 꺼냈다 넣으며 접힘과 기울어짐이 반복되는지 봅니다.",
                "    띠를 안으로 밀어 억지로 맞추지 않습니다.",
            ]
        ):
            p.txt(89, 130 + 7.7 * j, t, 3.1, INK if not j % 2 else GREY, not j % 2)
        p.line(13, 199, 197, 199, GREY, 0.15)
        p.txt(13, 209, "접히거나 들뜨는 위치를 기록합니다", 3.9, INK, True)
        p.txt(
            13,
            218,
            f"목표 안지름 26.00   /   종이 {PAPER:.2f}   /   두 틈 각각 {GAP:.2f}   /   두께가 바뀌면 웹 계산기에서 길이를 다시 확인하세요.",
            3.07,
            GREY,
        )
        for j, pair in enumerate(
            [
                ("검사선 실측", "열 장 두께 ÷ 10"),
                ("고리 안지름 두 방향", "이음새 A · B 틈"),
                ("바닥에서 들뜬 곳", "회수할 때 접힌 곳"),
            ]
        ):
            for i, t in enumerate(pair):
                x, y = 13 + 93 * i, 231 + 12 * j
                p.txt(x, y, t, 3.12, GREY)
                p.line(x + 36, y + 1, x + 86, y + 1, GREY, 0.15)
        p.txt(
            13,
            268,
            "종이의 틈과 계산에서 금속이 붙는 구간의 폭은 서로 다른 값입니다. 이 모형은 치수와 조립 순서만 보여 줍니다.",
            3.12,
            INK,
            True,
        )
        p.footer(
            "종이만 사용합니다. 실제 유리, 합금, 운모나 전원은 필요 없습니다. 시험 용기 안에 종이나 테이프를 넣지 마세요."
        )


if __name__ == "__main__":
    build()
