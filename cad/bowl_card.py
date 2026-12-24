"""Ambient-light check with printed black targets only. All lengths in mm."""

import numpy as np
from matplotlib.patches import Circle
from .print_page import sheet, INK, GREY, ACCENT
from sim.bowl_aperture import Mirrors, position, copies
from sim.bowl_report import LAB
from sim.bowl_chord import steady

BLUE = "#096973"
PALE = "#bdcbd1"
M = Mirrors()
SUB = "A4   /   실제 크기 100%   /   페이지 맞춤 끔      오른쪽 선이 실제로 50 mm인지 자를 대어 확인합니다."


def dot(p, x, y, r, c):
    p.ax.add_patch(Circle((x, y), r, facecolor=c, edgecolor="none"))


def cradle():
    with sheet(LAB / "metal-bowl-cradle.pdf", "눈과 두 거울, 종이 표적의 위치") as p:
        p.heading("반사 오브제    /    01    관찰 위치", "두 거울을 60°로 놓기", SUB)
        p.txt(13, 40, "01     옆에서 본 길이", 3.9, INK, True)
        p.txt(105, 43, "02     정면에서 본 모양", 3.9, INK, True)
        p.txt(
            105, 50, "끝에서 보이는 두 반사면을 굵은 선과 나란히 맞춥니다.", 3.03, GREY
        )
        x, y = 46.0, 280.0
        # Position labels sit to one side so the scale remains usable.
        p.line(x, y - 235, x, y, PALE, 0.18)
        p.line(x, y - 166, x, y - 6, BLUE, 0.67)
        for i in range(0, 236, 5):
            p.line(x - (3 if i % 20 == 0 else 1.8), y - i, x, y - i, GREY, 0.17)
            if i % 20 == 0 and i >= 20:
                p.txt(x - 5, y - i, str(i), 2.93, GREY, False, "right")
        for n, msg in [
            (235, "눈 · 235 mm"),
            (166, "거울 앞끝 · 166 mm"),
            (6, "거울 뒤끝 · 6 mm"),
            (0, "표적 · 0 mm"),
        ]:
            p.line(x - 3.2, y - n, x + 12, y - n, ACCENT, 0.22)
            p.txt(x + 14, y - n, msg, 3.02, ACCENT, True)
        for n, h, span, text in [
            (235, 166, 69, "눈과 거울"),
            (166, 6, 160, "거울의 길이"),
        ]:
            p.line(19, y - n, 19, y - (n + h) / 2 - 6, BLUE, 0.18)
            p.line(19, y - (n + h) / 2 + 6, 19, y - h, BLUE, 0.18)
            for i in (n, h):
                p.line(16, y - i, 22, y - i, BLUE, 0.18)
            p.txt(19, y - (n + h) / 2 - 2.7, text, 2.8, GREY, False, "center")
            p.txt(19, y - (n + h) / 2 + 2.7, f"{span} mm", 3.35, BLUE, True, "center")
        for w, cx, v in [(26, 126, 89), (34, 173, 89)]:
            a = w * np.sqrt(0.75)
            p.line(cx - w / 2, v - a, cx + w / 2, v - a, PALE, 0.2)
            for side in (-1, 1):
                p.line(cx, v, cx + side * w / 2, v - a, BLUE, 0.62)
            p.txt(cx, v - a - 3, f"변 {w} mm", 2.93, INK, True, "center")
            p.txt(cx, v - 10, "60°", 2.67, GREY, False, "center")
        p.txt(105, 97, "거울 두 장을 V자로 고정합니다. 반사면은 안쪽입니다.", 3.04, INK)
        p.txt(105, 103, "윗면은 검은 종이로 가립니다. 거울을 자르지 마세요.", 3.04, INK)
        p.line(105, 112, 197, 112, PALE, 0.2)
        p.txt(105, 121, "03     맞춘 뒤 종이 표적을 바꿔 봅니다", 3.9, INK, True)
        for j, (num, line, more) in enumerate(
            [
                (
                    "1",
                    "끝을 감싼 안전거울 두 장과 종이를 씁니다.",
                    "실내의 고른 빛으로 봅니다. 햇빛을 향하지 마세요.",
                ),
                (
                    "2",
                    "다음 장의 A1을 뒤끝에서 6 mm 띄워 세웁니다.",
                    "검은 점 아래의 짧은 선을 V의 꼭짓점과 맞춥니다.",
                ),
                (
                    "3",
                    "앞끝에서 69 mm 떨어져 안쪽을 봅니다.",
                    "시작 높이는 꼭짓점 위 11 mm입니다. 양옆으로도 보세요.",
                ),
                (
                    "4",
                    "A1 → A4, 이어서 B1 → B4를 비교합니다.",
                    "여섯 원이 쌍으로 모이면 먼저 맞닿는 자리를 적습니다.",
                ),
                (
                    "5",
                    "C1부터 C4까지 인쇄물의 정렬을 확인합니다.",
                    "점이 흔들리면 뒷종이 위치와 거울 간격부터 고칩니다.",
                ),
            ]
        ):
            u = 132 + j * 17
            dot(p, 108, u, 2.7, BLUE)
            p.txt(108, u, num, 2.9, "white", True, "center")
            p.txt(114, u, line, 3.05, INK, True)
            p.txt(114, u + 5.8, more, 2.99, GREY)
        p.line(105, 217, 197, 217, PALE, 0.2)
        p.txt(105, 225, "관찰 기록", 3.92, INK, True)
        for j, s in enumerate(
            [
                "거울 한 장의 폭 / 길이",
                "여섯 원이 보인 위치",
                "가장 먼저 맞닿은 칸",
                "가장 늦게 맞닿은 칸",
            ]
        ):
            p.txt(105, 235 + j * 9, s, 3.1, GREY)
            p.line(149, 237 + j * 9, 197, 237 + j * 9, PALE, 0.22)
        p.txt(197, 284, "NEO NIXIE LAB", 2.8, GREY, True, "right")
        p.txt(
            105,
            277,
            "거울 규격이 다르면 각도만 유지하고 거리와 결과를 따로 적습니다.",
            2.75,
            GREY,
        )


def targets():
    _, d = steady()
    with sheet(LAB / "metal-bowl-card.pdf", "검은 종이 표적으로 보는 여섯 방향") as p:
        p.heading(
            "반사 오브제    /    02    표적 12개", "한 점이 여섯 개로 보이는 자리", SUB
        )
        p.txt(
            13,
            43,
            "그대로 세워서 칸을 옮기거나 옅은 테두리만 따라 자르세요. 실물 크기 2.15 mm 점입니다.",
            3.32,
            INK,
        )
        p.txt(
            13,
            49,
            "주황색 표시를 꼭짓점에 맞춥니다. 두 거울이 만나는 선은 관찰자와 표적을 잇는 방향입니다.",
            3.08,
            GREY,
        )
        for j, (letter, lag, angles) in enumerate(
            [
                ("A", 0, [0, 15, 27, 35]),
                ("B", 17.4, [15, 30, 44, 52]),
                ("C", 90, [0, 15, 30, 52]),
            ]
        ):
            t = 58 + j * 55
            title = ["바로 움직임", "17.4°까지 따라감", "처음 자리에 붙음"][j]
            p.txt(13, t, f"{letter}     {title}", 3.46, BLUE, True)
            for k, deg in enumerate(angles):
                left = 13 + 46 * k
                top = t + 5
                x = left + 23
                y = top + 32
                p.box(left, top, 46, 40, line=PALE, lw=0.16)
                p.txt(left + 3, top + 3.9, letter + str(k + 1), 3.0, INK, True)
                p.txt(left + 43, top + 3.9, f"{deg}°", 3.0, GREY, False, "right")
                for side in (-1, 1):
                    p.line(
                        x + side * 11,
                        y - 22.51666,
                        x + side * 15,
                        y - 22.51666,
                        PALE,
                        0.13,
                    )
                    p.line(x + side * 13, y - 21.2, x + side * 13, y - 23.8, PALE, 0.13)
                    p.line(x + side * 3, y, x + side * 8, y, ACCENT, 0.16)
                p.line(x, y + 2.8, x, y + 0.2, ACCENT, 0.19)
                q = position(M, deg, lag=lag)[1]
                dot(p, x + q[0], y - q[1], d / 2, "#070a0c")
        p.txt(
            13,
            224,
            "이상적인 정면 배열    /    왼쪽부터 A1, A2, A3, A4",
            3.5,
            INK,
            True,
        )
        for i, deg in enumerate([0, 15, 27, 35]):
            centers = position(M, deg)[1] @ copies()
            for u, v in centers:
                dot(p, 36 + i * 46 + 3.1 * u, 246 - 3.1 * v, d * 1.55, INK)
        p.txt(
            13,
            268,
            "위 배열은 중심만 거울로 펼친 확대도입니다. 거울 끝과 깊이, 실제 방울의 찌그러짐에 따라 틈이 달라집니다.",
            3.09,
            GREY,
        )
        p.footer(
            "배치·겹침 시험용     /     모양은 검은 원으로 고정했습니다. 금속의 접착력·전하·광량은 이 표로 측정할 수 없습니다."
        )


if __name__ == "__main__":
    cradle()
    targets()
