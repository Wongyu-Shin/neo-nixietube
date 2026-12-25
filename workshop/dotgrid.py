"""A punch can reach the middle of a narrow strip. Eight independent
strips avoid a deep-throat press. Room-temperature alignment test only."""

import cadquery as cq
from . import PLANS
from .stack import box, export
from .sheets import sheet, disk, INK, GREY, LIGHT, ACCENT
import csv

PITCH = 8
SLOTS = range(8)
DOTS = [-28 + 8 * i for i in SLOTS]


def parts():
    for i, y in enumerate(reversed(DOTS)):
        strip = box(0, y, 0, 64, 8, 1)
        for x in DOTS:
            strip = strip.cut(cq.Solid.makeCylinder(3, 3, (x, y, -1.5)))
        yield f"strip-{i}", strip
    for i, y in enumerate(reversed(DOTS)):
        yield f"wire-row-{i}", cq.Solid.makeCylinder(0.2, 84, (-42, y, -0.7), (1, 0, 0))
    for i, x in enumerate(DOTS):
        yield f"wire-col-{i}", cq.Solid.makeCylinder(0.2, 84, (x, -42, 0.7), (0, 1, 0))


def printout():
    with sheet(PLANS / "pixels.pdf", "종이 점 배열") as p:
        p.heading(
            "03   /   점 배열  ·  무전원",
            "여덟 줄을 잘라 64칸으로",
            "A4 실제 크기   /   1 mm 보드   /   지름 6 mm 펀치   /   0.4 mm 선 16개를 84 mm씩 준비합니다.",
        )
        p.txt(14, 44, "1   /   잘라서 뚫기", 3.7, INK, True)
        for i in range(10):
            x = 16
            y = 55 + 10 * i
            p.box(x, y - 4, 64, 8, line=GREY)
            for j in SLOTS:
                u = x + 4 + j * 8
                disk(p, u, y, 3, LIGHT)
                p.line(u - 0.9, y, u + 0.9, y, ACCENT, 0.12)
                p.line(u, y - 0.9, u, y + 0.9, ACCENT, 0.12)
            p.txt(x + 68, y, str(i + 1) if i < 8 else "여분", 2.8, GREY)
        p.txt(105, 44, "2   /   선을 놓는 위치", 3.7, INK, True)
        x, y = 149, 97
        p.box(x - 32, y - 32, 64, 64, line=GREY)
        for i, q in enumerate(DOTS):
            for a in DOTS:
                disk(p, x + q, y + a, 3, LIGHT)
            p.line(x - 42, y + q, x + 42, y + q, INK, 0.4)
            p.line(x + q, y - 42, x + q, y + 42, ACCENT, 0.4)
            p.txt(103, y + q, str(i + 1), 2.7, INK)
            p.txt(x + q, 51, str(i + 1), 2.7, ACCENT, True, "center")
        p.txt(106, 148, "검정  ·  아래 가로선    /    주황  ·  위 세로선", 3.0, GREY)
        for j, (title, body) in enumerate(
            [
                (
                    "펀치는 한 줄씩",
                    "종이를 폭 8 mm로 먼저 자릅니다. 구멍 중심을 가장자리에서 4 mm 안쪽으로 맞춥니다.",
                ),
                (
                    "아랫면",
                    "오른쪽 본 위에 투명 필름을 놓습니다. 가로선 8개를 먼저 놓고 끝을 각각 테이프로 고정합니다.",
                ),
                (
                    "가운데와 윗면",
                    "띠 8개를 빈틈없이 나란히 놓은 뒤 세로선을 얹습니다. 테이프는 구멍 밖에서만 씁니다.",
                ),
                (
                    "검사",
                    "64곳의 중심을 확인하고 가로선과 세로선이 어디서도 닿지 않는지 무전원 도통 검사로 확인합니다.",
                ),
            ]
        ):
            p.txt(14, 168 + j * 22, title, 3.42, INK, True)
            p.txt(14, 176 + j * 22, body, 3.04, GREY)
        p.line(14, 260, 98, 260, INK, 0.4)
        for x in (14, 98):
            p.line(x, 258, x, 262, INK, 0.2)
        p.txt(104, 260, "선 한 가닥 84 mm   /   16개 합계 1.344 m", 3.04, ACCENT, True)
        p.footer(
            "종이 본과 조립물에는 전원을 연결하지 마세요. 프로그램은 5 V MAX7219 LED 모듈 전용입니다."
        )
    with (PLANS / "pixels-check.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["row_1", "col_1", "x_mm", "y_mm", "aligned", "isolated", "notes"])
        for i, y in enumerate(reversed(DOTS)):
            for j, x in enumerate(DOTS):
                w.writerow([i + 1, j + 1, x, y, "", "", ""])


if __name__ == "__main__":
    printout()
    print(export("pixels", list(parts())))
