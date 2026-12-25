"""A pair of identical 1:1 side alignment gauges for the no-glass optical trial."""

from math import radians, sin, cos, tan
from cad.print_page import sheet, INK, GREY, ACCENT
from .sheets import scale, disk, LIGHT
from . import PLANS


def side(p, x, y):
    a = radians(20.3)
    u, v = cos(a), sin(a)
    yc = -23.4
    zc = 75.0
    # The points mark the emitting aperture and the exit, not the diode body.
    p.box(x - 40, y - 108, 61, 108, line=GREY, lw=0.16)
    p.line(x, y - 96, x, y, c=LIGHT, w=0.12)
    for j in range(11):
        h = y - 10 * j
        p.line(x - 40, h, x - 38.2, h, c=GREY, w=0.14)
        if j not in [0, 10]:
            p.txt(x - 37.6, h, str(10 * j), 2.3, GREY)
    for sign in (-1, 1):
        p.line(
            x + yc + 8 * sign * u,
            y - zc - 8 * sign * v,
            x + yc - 26 * v + 8 * sign * u,
            y - zc - 26 * u - 8 * sign * v,
            c=LIGHT,
            w=0.12,
        )
    for z, tag in [(26, "S"), (0, "E")]:
        xx = x + yc - v * z
        yy = y - zc - u * z
        # The upstream 16-mm card would extend past the back margin at -40.
        p.line(xx - 8 * u, yy + 8 * v, xx + 8 * u, yy - 8 * v, c=INK, w=0.28)
        disk(p, xx, yy, 0.68, INK, "white", 0.18)
        p.txt(xx + 9 * u + 0.75, yy - 9 * v, tag, 2.65, INK, True)
    p.line(x + yc - 26 * v, y - zc - 26 * u, x + yc, y - zc, c=GREY, w=0.15)
    p.line(x + 13, y - 27, x + 13, y - 87, c=INK, w=0.32)
    for n in range(27, 88):
        p.line(x + 13, y - n, x + 13 + (2.1 if n % 5 == 0 else 0.83), y - n, c=GREY, w=0.11)
        if n % 10 == 0:
            p.txt(x + 16, y - n, str(n), 2.1, INK)
    for blue, angle, zmid, key in [(False, 2.54, 21.65, "A"), (True, -12.07, 18.74, "B")]:
        t = radians(angle)
        slope = tan(t)
        ya = (zc - zmid + yc / tan(a)) / (slope + 1 / tan(a))
        za = zmid + ya * slope
        zb = za + (13 - ya) / tan(a - 2 * t)
        col = GREY if blue else ACCENT
        p.line(x + yc, y - zc, x + ya, y - za, c=col, w=0.13)
        p.line(x + ya, y - za, x + 13, y - zb, c=col, w=0.13)
        p.line(
            x - 10 * cos(t),
            y - zmid + 10 * sin(t),
            x + 10 * cos(t),
            y - zmid - 10 * sin(t),
            c=col,
            w=0.32,
        )
        p.txt(
            x + 10.7,
            y - zmid - 10 * sin(t) - (1.9 if not blue else -2.0),
            key,
            2.85,
            col,
            True,
            "center",
        )
        disk(p, x + 13, y - zb, 0.55, col, col, 0.1)
    p.line(x - 12.5, y - 3.7, x + 12.5, y - 3.7, c=GREY, w=0.15)
    p.line(x, y - 6, x, y, c=GREY, w=0.15)
    p.txt(x - 10.8, y - 8.4, "0", 2.5, GREY)
    p.txt(x - 37, y - 6.3, "뒤", 3.0, INK, True)
    p.txt(x + 16, y - 6.3, "앞", 3.0, INK, True)
    p.txt(x - 11, y + 5, "이 변을 바닥에 맞춤", 3.0, GREY, False, "center")


def dry():
    with sheet(PLANS / "optics.pdf", "빛의 위치를 재는 종이 틀") as p:
        p.heading(
            "02 C   /   반사광 · 대기압",
            "빛의 위치를 재는 종이 틀",
            "A4 실제 크기   /   검사선 두 개를 잽니다. 유리, 합금, 코일, 레이저는 쓰지 않습니다. 단위는 mm입니다.",
        )
        p.txt(13, 44, "옆에서 본 배치   /   같은 방향으로 세우는 두 장", 3.75, INK, True)
        for x in (55.0, 146.0):
            side(p, x, 160.0)
        scale(p, 191, 64)
        p.line(13, 172, 197, 172, c=GREY, w=0.16)
        p.txt(13, 181, "가운데 구멍", 3.72, INK, True)
        for j in range(2):
            x = 14 + j * 24
            p.box(x, 188, 16, 16, line=INK, lw=0.16)
            p.box(x + 7.4, 195.8, 1.2, 0.4, INK, INK, 0.015)
            p.txt(x + 8, 209, ("S", "E")[j], 3.05, INK, True, "center")
        p.txt(66, 181, "옆판 사이의 폭 16   /   안쪽을 향하는 면이 기준입니다", 3.6, INK, True)
        for i, s in enumerate(
            [
                "S와 E 각각 가운데에 1.2 × 0.4의 틈을 둡니다. 긴 변이 좌우입니다.",
                "두 장을 26 떨어뜨립니다. S 뒤쪽에 약한 LED 조명을 놓습니다.",
                "앞쪽 세로선에는 반투명 종이 10 × 60을 좌우 중앙에 붙입니다.",
                "A 또는 B 한 곳에만 반사면 16 × 20을 둡니다. 두께만큼 받침을 내립니다.",
            ]
        ):
            p.txt(66, 190 + i * 7.0, s, 3.0, GREY)
        p.txt(13, 223, "화면의 아래 끝에서 잰 높이   /   단위 mm", 3.7, INK, True)
        for j, s in enumerate(["반사면", "중앙 높이", "앞쪽 기울기", "기대 중심", "1회", "2회", "3회"]):
            xx = 13 + j * 26.0
            p.txt(xx + 13, 232, s, 2.95, INK, True, "center")
            for k, nums in enumerate(
                [["A", "21.65", "+2.54°", "55.0"], ["B", "18.74", "−12.07°", "8.5"]]
            ):
                p.box(xx, 237 + 10 * k, 26, 10, line=GREY, lw=0.14)
                if j < 4:
                    p.txt(
                        xx + 13, 242 + k * 10, nums[j], 3.07, ACCENT if k == 0 else INK, True, "center"
                    )
        p.txt(
            13,
            264,
            "세로 눈금은 바닥 기준입니다. 기록할 때는 화면 아래 끝의 27을 뺍니다. 반사면의 중앙 높이는 바닥 기준입니다.",
            2.98,
            GREY,
        )
        p.txt(
            13,
            270,
            "두 옆판은 투명지에 인쇄하거나 복사해서 사용합니다. 두 상태에서 광원과 화면을 옮기지 않습니다.",
            2.98,
            GREY,
        )
        p.footer(
            "빛이 퍼지면 양 끝과 가장 밝은 위치를 함께 기록합니다. 직사광과 샌 빛을 가려 확인합니다."
        )


if __name__ == "__main__":
    dry()
