"""Make the three-ink plate readable with a cut-out paper disk.

All drawing coordinates are page mm from top left. This flat chart is for
the occlusion test. It intentionally omits mirrors, optics and axial depth.
"""

from math import radians, cos, sin, pi
import json
from matplotlib.patches import Ellipse
from .bowl_card import sheet, LAB, GREY, INK, ACCENT, SUB, PALE, dot
from sim.bowl_report import APP, save

HEIGHT = 2.36
ORIGIN = [105.0, 54.0]
SCALE = 24.0
DARK = "#202831"
ORANGE = "#ff9420"
GREEN = "#00996a"
PINK = "#db3079"
BLUE = "#1947cd"
TAGS = [[25, 45], [185, 45], [185, 164], [25, 164], [45, 45]]
DISK = [45, 223]


def polar(a, r):
    x, y = ORIGIN
    return x + r * sin(radians(a)), y + r * cos(radians(a))


def layout():
    spec = json.loads((APP / "paired.json").read_text())
    tags = json.loads((APP / "inks.json").read_text())
    u = tags["choices"][1]
    assert (u["rx"], u["rz"], u["angle"]) == (0.2, 0.7, 25)
    marks = []
    for (x, z), angle in zip(spec["marks"], [0, 55, -55], strict=True):
        marks.append(
            dict(
                x=105 + SCALE * x,
                y=54 + SCALE * (HEIGHT - z),
                angle=angle,
                rx=0.2 * SCALE,
                ry=0.70 * SCALE,
            )
        )
    ul = json.loads((APP / "shapes.json").read_text())["ul"]
    return dict(
        marks=marks,
        origin=ORIGIN,
        scale=SCALE,
        radius=SCALE * (6 * ul / pi) ** (1 / 3) / 2,
        arm=SCALE * HEIGHT,
        blue=TAGS,
        center=DISK,
        diameter=4.8,
    )


def board():
    info = layout()
    r = info["radius"]
    length = info["arm"]
    save("sheet", info)
    with sheet(
        LAB / "metal-bowl-shutter.pdf", "한 장의 종이로 색이 바뀌는 원리 확인"
    ) as p:
        p.heading("반사 오브제    /    04    가림판", "손으로 옮기는 은빛 방울", SUB)
        p.box(13, 39, 184, 131, line=PALE)
        for i, (x, y) in enumerate(TAGS):
            dot(p, x, y, 2.4 if i < 4 else 1.8, BLUE)
        p.txt(
            52, 45, "위쪽      /      파란 점 다섯 개를 모두 담습니다.", 3.15, INK, True
        )
        p.txt(
            105,
            161.5,
            "숫자는 홈 안에서 방울이 이동한 각도입니다. 손잡이는 두 경우 모두 30°입니다.",
            2.97,
            GREY,
            False,
            "center",
        )
        for deg in [-30, -15, 15, 30]:
            color = GREY if abs(deg) == 30 else "#5a7891"
            tag = ("L" if deg < 0 else "R") + str(abs(deg))
            for q, h in [(length - r, length - r - 7), (length + r, length + r + 7)]:
                a, b = polar(deg, q)
                c, d = polar(deg, h)
                p.line(a, b, c, d, color, 0.45)
                a2, b2 = cos(radians(deg)) * 2.1, -sin(radians(deg)) * 2.1
                p.line(a - a2, b - b2, a + a2, b + b2, color, 0.32)
            a, b = polar(deg, length + r + 12)
            p.txt(a, b, tag, 3.35, color, True, "center")
        for i, mark in enumerate(info["marks"]):
            x = mark["x"]
            y = mark["y"]
            p.ax.add_patch(
                Ellipse(
                    (x, y),
                    2 * mark["rx"],
                    2 * mark["ry"],
                    angle=-mark["angle"],
                    facecolor=PINK if i else GREEN,
                    edgecolor="none",
                )
            )
        p.txt(105, 60, "홈의 중심", 2.7, GREY, False, "center")
        dot(p, 105, 54, 1.0, GREY)
        p.txt(26, 90, "왼쪽   L", 3.1, INK, True)
        p.txt(184, 90, "오른쪽   R", 3.1, INK, True, "right")
        p.txt(26, 102, "30     잘 흐름", 3.0, GREY)
        p.txt(26, 108, "15     따라감", 3.0, GREY)
        p.txt(184, 102, "잘 흐름     30", 3.0, GREY, False, "right")
        p.txt(184, 108, "따라감     15", 3.0, GREY, False, "right")
        p.txt(13, 179, "01    가림판", 3.8, INK, True)
        p.txt(84, 179, "02    색을 가리는 방법", 3.8, INK, True)
        p.line(13, 185, 197, 185, PALE, 0.18)
        x, y = DISK
        dot(p, x, y, r, DARK)
        p.line(x, y - r, x, y + r, "#fdf8ec", 0.55)
        dot(p, x, y, 3.8, "#fff9e4")
        p.ax.patches[-1].set_zorder(3)
        dot(p, x, y, 2.7, ORANGE)
        p.ax.patches[-1].set_zorder(4)
        p.txt(x, y + r + 6, f"지름 {2 * r:.1f} mm", 3.3, INK, True, "center")
        p.txt(x, y + r + 12, "진한 원의 바깥만 자릅니다.", 3.0, GREY, False, "center")
        for i, (s, t) in enumerate(
            [
                (
                    "1    기준 사진",
                    "원판을 올리기 전, 위쪽 직사각형 전체를 촬영합니다.",
                ),
                ("2    가림판 올리기", "원의 흰 선 양 끝을 위아래 짧은 선에 맞춥니다."),
                (
                    "3    같은 번호끼리",
                    "R30과 L30을 각각 찍고, R15와 L15도 같은 방식으로 찍습니다.",
                ),
                (
                    "4    눈으로 읽기",
                    "중앙의 초록과 가림판 쪽 분홍만 비교합니다. 반대쪽은 기준입니다.",
                ),
            ]
        ):
            p.txt(84, 193 + 17 * i, s, 3.32, INK, True)
            p.txt(84, 200 + 17 * i, t, 3.06, GREY)
        p.txt(
            84,
            262,
            "실내 확산광에서 그림자가 생기지 않게 위에서 촬영합니다.",
            3.09,
            ACCENT,
            True,
        )
        p.footer(
            "24배 확대해 정면에서 본 종이 실험    /    실제 합금과 거울 없이 가림만 확인합니다."
        )


if __name__ == "__main__":
    board()
