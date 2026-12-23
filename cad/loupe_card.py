"""Full size paper-only optics trial. No alloy, oil or electricity."""

import os
from math import cos, sin, radians
import numpy as np
from matplotlib.patches import Circle, Polygon

from .print_page import sheet, INK, GREY, ACCENT
from sim.loupe_rays import Lens, NG, NO
from sim.transit_run import LAB

TINT = "#f0f4f5"
BLUE = "#13656b"
SUB = "A4   /   실제 크기 100%   /   페이지 맞춤 끔     ·     오른쪽 선의 양 끝이 자로 50 mm인지 먼저 확인하세요."
TARGET = 8.3 + 44.0 + 2 / NG + 7 / NO


def line(p, a, b, c=INK, w=0.18):
    p.line(*a, *b, c, w)


def dot(p, x, y, r, col=INK):
    p.ax.add_patch(Circle((x, y), r, fc=col, ec="none"))


def wall():
    with sheet(
        LAB / "metal-loupe-bench.pdf", "책상용 반사 확대경 · 옆에서 본 1:1 배치"
    ) as p:
        p.heading("은빛 방울    /    01    배치 확인", "옆에서 본 관찰대", SUB)
        x0, y0 = 22.0, 194.0

        def Q(y, z):
            return np.array([x0 + z, y0 + y])

        p.txt(
            13,
            42,
            "용지의 왼쪽 긴 선을 책상 면으로 봅니다. 아래쪽이 물체 쪽입니다. 치수는 모두 mm입니다.",
            3.05,
            GREY,
        )
        line(p, Q(-144, 0), Q(66, 0), INK, 0.42)
        for h in range(0, 166, 5):
            line(p, Q(66, h), Q(66 + (3.2 if not h % 20 else 1.7), h), GREY, 0.16)
            if h % 20 == 0:
                p.txt(x0 + h, 266.9, str(h), 2.7, GREY, False, "center")
        for k in range(-140, 65, 5):
            line(p, Q(k, -(2.5 if k % 20 == 0 else 1.3)), Q(k, 0), GREY, 0.17)
        p.txt(14, 154, "책상", 2.95, INK, True, "center")
        a = radians(33.5)
        y, z = -65.0, 40.0
        t = np.array([-sin(a), cos(a)])
        n = np.array([cos(a), sin(a)])
        m = Q(y, z)
        line(p, m - 50 * t, m + 50 * t, INK, 0.93)
        line(p, m - 50 * t - 2.5 * n, m + 50 * t - 2.5 * n, GREY, 0.21)
        line(p, Q(-65, 0), m, GREY, 0.16)
        p.txt(43, 125.4, "높이 40", 3.0, GREY, True, "center")
        line(p, m, m - [0.0, 40.0], GREY, 0.15)
        alpha = np.linspace(0.0, a, 22)
        p.ax.plot(m[0] + 17 * np.sin(alpha), m[1] - 17 * np.cos(alpha), lw=0.45, c=GREY)
        p.txt(65.4, 105.2, "33.5°", 3.2, INK, True)
        p.txt(87, 123, "학습용 거울", 3.6, INK, True)
        p.txt(87, 128.7, "테두리를 포함해 짧은 변 100", 2.88, GREY)
        a = radians(67.0)
        axis = np.array([sin(a), -cos(a)])
        sheet_mid = m + 80 * axis
        sheetdir = np.array([cos(a), sin(a)])
        line(p, sheet_mid - 50 * sheetdir, sheet_mid + 50 * sheetdir, BLUE, 0.86)
        line(p, m, m + 133 * axis, ACCENT, 0.39)
        for base in [m + 120 * axis]:
            for k in [-1.0, 1.0]:
                line(p, base, base - 4 * axis + k * sheetdir * 1.3, ACCENT, 0.43)
        p.txt(124, 61, "편광판 100", 3.45, BLUE, True)
        p.txt(124, 67, "거울에서 80", 3.08, BLUE)
        p.txt(158, 93.4, "눈으로", 3.52, ACCENT, True)
        p.txt(158, 99.3, "시선 67°", 3.14, ACCENT)
        p.txt(158, 105.2, "경로 450 기준", 2.92, GREY)
        for x in (m, sheet_mid):
            dot(p, *x, 1.42, ACCENT)
            dot(p, *x, 0.52, "white")
        line(p, Q(0, 40), m, ACCENT, 0.39)
        line(p, Q(-65, 48), Q(-65, 61), GREY, 0.15)
        line(p, Q(0, 48), Q(0, 61), GREY, 0.15)
        line(p, Q(-65, 57), Q(0, 57), GREY, 0.2)
        p.txt(82, 159.3, "65", 3.33, ACCENT, True)
        lens = Lens()
        r = np.linspace(-25.0, 25.0, 81)
        face = lens.profile(r)
        poly = [Q(v, 40 + h) for h, v in zip(r, face[:, 0])] + [
            Q(v, 40 + h) for h, v in zip(r[::-1], face[::-1, 1])
        ]
        p.ax.add_patch(Polygon(poly, closed=True, fc=TINT, ec=BLUE, lw=0.71))
        line(p, Q(0, 40), Q(TARGET, 40), ACCENT, 0.26)
        line(p, Q(TARGET, 0), Q(TARGET, 66), INK, 0.61)
        line(p, Q(TARGET, 40), Q(TARGET, 44), ACCENT, 1.64)
        for y in [0.0, 8.3, TARGET]:
            line(p, Q(y, 67), Q(y, 82), GREY, 0.16)
        line(p, Q(8.3, 78), Q(TARGET, 78), GREY, 0.26)
        p.txt(102, 226.9, "50.31", 3.2, INK, True)
        p.txt(43, 212.4, "지름 50 렌즈", 3.08, BLUE, True)
        p.txt(27.5, 246.8, "종이 표적 중심 높이 42", 3.15, INK, True)
        bbox = [
            (140, "고정 기준"),
            (149, "렌즈 양쪽에서 가장 튀어나온"),
            (154.5, "면의 중앙을 꼭짓점이라 부릅니다."),
            (164, "거울 중심과 앞 꼭짓점은 책상에서"),
            (169.5, "40만큼 높습니다. 렌즈는 수직입니다."),
            (179, "뒤 꼭짓점에서 종이까지 50.31을"),
            (184.5, "둡니다. 앞에서는 58.61입니다."),
            (194, "거울과 필름은 받침대에 고정하고"),
            (199.5, "움직이지 않을 때만 관찰합니다."),
            (211, "실내 확산광만 사용"),
            (220, "햇빛이 들지 않는 곳에서 시험하고"),
            (225.5, "다 쓴 렌즈는 불투명한 상자에 보관합니다."),
            (236, "표시선은 자를 대는 위치입니다."),
            (241.5, "종이에 유리 부품을 기대지 마세요."),
        ]
        for yy, title in bbox:
            p.txt(
                119,
                yy,
                title,
                3.6 if yy in (140, 211) else 2.96,
                ACCENT if yy == 211 else INK,
                yy in (140, 211),
            )
        p.txt(104, 272, "책상에서 잰 높이     /     mm", 2.75, GREY, False, "center")
        p.footer(
            "모델 치수   ·   지름 50, 중심 두께 8.3, 초점거리 100인 대칭 유리 렌즈를 가정했습니다."
        )


def cards():
    with sheet(LAB / "metal-loupe-cards.pdf", "편광과 위치를 확인하는 종이 표적") as p:
        p.heading(
            "은빛 방울    /    02    금속 없이 보는 표적", "종이로 먼저 보기", SUB
        )
        p.txt(
            13,
            42,
            "네모 외곽을 따라 종이만 자릅니다. 아래쪽을 책상에 세워 책이나 종이 받침으로 지지합니다.",
            3.15,
            GREY,
        )
        for i, title in enumerate(
            ["지름 4 mm", "위아래 끝점", "겹쳐 보이는 선", "뒤집힘 확인"]
        ):
            x = 14 + 47 * i
            p.box(x, 49, 42, 70, line=GREY)
            p.txt(x + 21, 55, title, 3.05, INK, True, "center")
            p.box(x + 2, 65, 38, 24, INK, INK, 0.0)
            cx, cy = x + 21, 77.0
            p.line(cx - 10, cy - 4.5, cx + 10, cy - 4.5, "#718790", 0.12)
            p.line(cx - 10, cy + 4.5, cx + 10, cy + 4.5, "#718790", 0.12)
            if i == 0:
                dot(p, cx, cy, 2.0, "white")
            elif i == 1:
                dot(p, cx, cy - 2.4, 2.0, "white")
                dot(p, cx, cy + 2.4, 2.0, "#e8aa78")
            elif i == 2:
                for j in [-1, 0, 1]:
                    line(
                        p,
                        (cx - 7 + j * 2, cy + 3 * j),
                        (cx + 7 - j * 2, cy + 3 * j),
                        "white",
                        0.30,
                    )
            elif i == 3:
                verts = np.array(
                    [
                        [-0.7, -3.6],
                        [0.7, -3.6],
                        [0.7, 0.4],
                        [2.55, 0.4],
                        [0.0, 3.5],
                        [-2.55, 0.4],
                        [-0.7, 0.4],
                    ]
                )
                p.ax.add_patch(Polygon(verts + [cx, cy], fc="white", ec="none"))
                dot(p, cx + 4.2, cy - 2.2, 0.75, "white")
            for sign in (-1, 1):
                x1 = cx + sign * 14
                line(p, (x1 - 1.0, cy), (x1 + 1.0, cy), ACCENT, 0.3)
            p.txt(cx, 96.2, "중심 높이   42 mm", 3.0, INK, True, "center")
            p.txt(cx, 102.3, "가로선 간격   9 mm", 2.68, GREY, False, "center")
            p.txt(cx, 112.4, "↓     책상에 닿는 면     ↓", 2.9, ACCENT, True, "center")
        p.txt(13, 128, "종이 앞면의 위치     /     위에서 본 실제 길이", 3.7, INK, True)
        p.txt(
            13,
            135,
            "왼쪽 진한 세로선은 렌즈 뒤 꼭짓점입니다. 오른쪽 눈금 위에 카드를 세웁니다.",
            3.12,
            GREY,
        )
        p.box(13, 141, 184, 42, TINT, TINT)
        x0 = 52.0
        p.line(x0, 146, x0, 177, BLUE, 0.55)
        p.txt(17, 152, "렌즈 뒤", 3.3, BLUE, True)
        p.txt(17, 158, "기준점 0", 3.0, BLUE)
        for i in range(0, 76):
            p.line(x0 + i, 165, x0 + i, 156 if i % 5 == 0 else 161, INK, 0.14)
            if i % 5 == 0 and not i % 10:
                p.txt(x0 + i, 169.5, str(i), 2.65, GREY, False, "center")
        p.line(x0, 165, x0 + 75, 165, INK, 0.29)
        for u, c in [(46.31, GREY), (50.31, ACCENT), (54.31, GREY)]:
            p.line(x0 + u, 149, x0 + u, 164, c, 0.43 if c == ACCENT else 0.18)
        p.txt(x0 + 50.31, 146, "50.31", 3.25, ACCENT, True, "center")
        p.txt(138, 151, "카드 위치 세 곳", 3.15, INK, True)
        p.txt(138, 158.8, "46.31   ·   50.31   ·   54.31", 3.14, ACCENT, True)
        p.txt(138, 166, "가운데 위치부터 확인", 2.95, INK)
        p.txt(138, 173, "앞뒤 4 mm씩 비교", 2.95, INK)
        p.txt(13, 193, "1   렌즈를 끼우기 전", 3.75, INK, True)
        p.txt(
            13,
            200,
            "실내에서 종이의 흰 점을 봅니다. 같은 위치에서 렌즈를 넣어 커진 정도와 색 테두리를 비교합니다.",
            3.15,
        )
        p.txt(13, 211, "2   위아래 끝점과 겹상", 3.75, INK, True)
        p.txt(
            13,
            218,
            "양눈을 번갈아 가려 위아래 점이 잘리는지 확인합니다. 거울을 넣어 가는 선 옆에 흐린 선이 생기는지 봅니다.",
            3.15,
        )
        p.txt(
            13,
            225,
            "필름 한 장을 거울과 눈 사이에서 돌려 흐린 선이 가장 약한 방향을 표시합니다. 주영상도 어두워집니다.",
            3.15,
        )
        p.txt(13, 236, "3   마지막 화살표", 3.75, INK, True)
        p.txt(
            13,
            243,
            "거울 한 장을 거치면 화살표가 위로 향하고 작은 점은 여전히 오른쪽에 있어야 합니다.",
            3.15,
        )
        p.txt(13, 254, "중단할 때", 3.58, ACCENT, True)
        p.txt(
            13,
            261,
            "받침이 흔들리거나 유리가 깨졌거나 빛이 눈부시면 사용을 멈춥니다. 햇빛은 렌즈에 절대 들이지 않습니다.",
            3.13,
        )
        p.footer(
            "가정용 종이 시험   ·   인쇄선 굵기와 점의 지름은 출력 배율에 따라 달라집니다. 축척부터 확인하세요."
        )


if __name__ == "__main__":
    os.environ.setdefault("SOURCE_DATE_EPOCH", "1767225600")
    wall()
    cards()
