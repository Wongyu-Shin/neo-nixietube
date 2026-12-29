"""Life-size unpressurised silhouette for the 250 mL comparison.

The paper envelope measures the maximum OD, never the neck, wall or closure.
The insert is a printed cross-section, not a glass or a bending template.
"""

from math import pi
from cad.print_page import sheet, INK, GREY, ACCENT, U
from . import PLANS

MINT = "#e8f2ed"
TEAL = "#0d6966"
BRASS = "#f7e6d7"
LIGHT = "#b2c4c6"
SIZE = 70.0
H = 138.0
L = pi * SIZE
GLUE = 8.0
LEFT = 13.0
TOP = 44.0


def band(p):
    def text(y, z, msg, size=3.0, color=GREY, bold=False, anchor="left"):
        p.ax.text(
            LEFT + z,
            TOP + y,
            msg,
            ha=anchor,
            va="center",
            fontsize=size * U,
            color=color,
            fontproperties=p.fonts[int(bold)],
            rotation=-90.0,
        )

    # Rotate the cutout counterclockwise; the left edge becomes the floor.
    p.box(LEFT, TOP, H, L, "white", INK)
    p.box(LEFT, TOP + L, H, GLUE, MINT, INK)
    p.box(LEFT, TOP, 6, L, BRASS, "none")
    for z, c in ((0, INK), (6, ACCENT), (100, ACCENT), (113.43, TEAL), (138, INK)):
        p.line(LEFT + z, TOP, LEFT + z, TOP + L, c, 0.20 if z in (0, 138) else 0.14)
    for sector in range(4):
        start = sector * L / 4.0
        for z in [0, 138]:
            h = 1 if z == 0 else -1
            p.line(LEFT + z, TOP + start, LEFT + z + 3 * h, TOP + start, INK, 0.33)
    for i in range(0, 139):
        k = 4 if i % 10 == 0 else 2.6 if i % 5 == 0 else 1.35
        p.line(LEFT + i, TOP + 12 - k, LEFT + i, TOP + 12, INK if k == 4 else GREY, 0.15)
        if i % 10 == 0 and i:
            p.txt(LEFT + i, TOP + 15, str(i), 2.35, GREY, False, "center")
    p.txt(
        LEFT + 54, TOP + 3.3, "이 변을 맞은편 붙임 띠의 검은 선에 맞춥니다", 2.75, TEAL, False, "center"
    )
    text(28, 83, "70 mm", 4, INK, True)
    text(28, 75, "외경을 따라 말기", 2.9)
    text(28, 36, "몸통만 비교", 3, TEAL, True)
    text(28, 28, "어깨와 마개 생략", 2.8)
    text(L / 2, 127, "250 mL   /   몸통 상단    138", 3.8, INK, True, "center")
    text(L / 2, 119.5, "그림의 덮개 위 여유    24.57 mm", 2.75, GREY, False, "center")
    text(L / 2, 107, "덮개 끝    113.43", 3.3, TEAL, True, "center")
    text(L / 2, 94, "100 mL 병의 상단    100", 3.5, ACCENT, True, "center")
    text(L / 2, 53, "세로 원통", 8, INK, True, "center")
    text(L / 2, 41.5, "01       /       받침 위의 비례", 3, TEAL, True, "center")
    text(L / 2, 12, "금속 바닥    6", 3, ACCENT, True, "center")
    text(L / 2, 3, "바닥", 2.6, INK, True, "center")
    text(L - 46, 80, "간격 8 mm를 가정한 위치", 3, TEAL, True)
    text(L - 46, 71, "실물에서 다시 재야 합니다.", 2.85)
    text(L - 46, 51, "이 종이는 최대 외경을 나타냅니다.", 2.8)
    text(L - 46, 44, "병목과 내부 공간은 다릅니다.", 2.8)
    text(L - 46, 27, "무전원  ·  대기압  ·  종이 전용", 2.7, ACCENT, True)
    p.txt(
        LEFT + 69,
        TOP + L + GLUE * 0.5,
        "붙일 부분    8 mm    ·    말았을 때 안으로 넣기",
        2.7,
        TEAL,
        True,
        "center",
    )


def section(p):
    y = TOP + H
    x = 177.0
    p.box(x - 20, TOP, 40, H, "white", INK)
    p.box(x - 20, y - 138, 40, 24.57, MINT, "none")
    p.txt(x, TOP + 8, "02    /    단면자", 3.25, INK, True, "center")
    p.txt(x, TOP + 16, "높이 138 mm", 2.95, TEAL, False, "center")
    p.box(x - 13, y - 64, 26, 60, "white", GREY)
    p.box(x - 13, y - 6, 26, 2, BRASS, "none")
    p.box(x - 11.5, y - 12, 23, 6, LIGHT, "none")
    p.line(x - 11.5, y - 6, x + 11.5, y - 6, ACCENT, 0.18)
    p.box(x - 11.9, y - 113.43, 23.8, 49.43, "none", TEAL)
    p.box(x - 11.9, y - 66.5, 23.8, 2.5, MINT, TEAL)
    p.box(x - 9.4, y - 92.0, 9.4, 23, MINT, "none")
    p.txt(x - 4.7, y - 87, "보호", 2.5, TEAL, True, "center")
    p.txt(x - 4.7, y - 81, "덮개", 2.5, TEAL, True, "center")
    p.txt(x - 5.0, y - 49, "내컵", 3, GREY, True, "center")
    p.txt(x - 5.0, y - 42, "60", 2.9, GREY, False, "center")
    p.txt(x - 5.0, y - 26, "봉", 2.85, TEAL, True, "center")
    p.line(x - 3.0, y - 26, x + 5.0, y - 26, TEAL, 0.14)
    p.line(x + 6, y - 108, x + 6, y - 8, TEAL, 0.30)
    for z in (8, 108):
        p.line(x + 4, y - z, x + 8, y - z, TEAL, 0.2)
    p.line(x - 20, y - 100, x + 13, y - 100, ACCENT, 0.2)
    p.txt(x - 8.0, y - 96.5, "기존 병 끝", 2.4, ACCENT, True, "center")
    for z in (108, 100, 64, 8):
        p.txt(x + 19, y - z, str(z), 2.45, ACCENT if z == 100 else INK, True, "right")
    p.txt(x, y - 2, "외병 바닥에 맞춤", 2.3, GREY, True, "center")
    p.box(x - 20, TOP, 40, H, "none", INK)


def write():
    PLANS.mkdir(parents=True, exist_ok=True)
    with sheet(PLANS / "fiber.pdf", "세로 원통의 높이와 유리봉 길이") as p:
        p.heading(
            "02    /    액체금속   +   실물 비례",
            "긴 봉이 들어가는 높이",
            "A4에 실제 크기로 인쇄하세요. 가로와 세로 검사선이 모두 50 mm인지 확인하세요.",
        )
        band(p)
        section(p)
        p.line(193, 207, 193, 257, INK, 0.24)
        for k in range(0, 51, 5):
            p.line(190 if k % 50 == 0 else 191.7, 207 + k, 194.5, 207 + k, INK, 0.20)
        p.txt(157, 191, "01    원통", 3.6, INK, True)
        for j, s in enumerate(
            ["큰 직사각형을 오려", "종이를 왼쪽으로 90°", "돌립니다. 가로로 말아", "붙입니다."]
        ):
            p.txt(157, 199 + 5.4 * j, s, 2.95, GREY)
        p.txt(157, 226, "02    높이", 3.6, INK, True)
        for j, s in enumerate(
            ["단면자와 원통을", "바닥부터 맞대세요.", "긴 봉 끝이 주황선을", "8 mm 넘습니다."]
        ):
            p.txt(157, 234 + 5.4 * j, s, 2.95, GREY)
        p.txt(197, 264, "세로 검사선   50 mm", 2.8, TEAL, True, "right")
        p.footer(
            "마개와 실제 두께는 실측해야 합니다. 종이 외형으로 밀봉이나 내압 성능을 판단할 수 없습니다."
        )


if __name__ == "__main__":
    write()
