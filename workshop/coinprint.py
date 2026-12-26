"""A4 alignment sheet and wiring for the single passive target test."""

from cad.print_page import sheet, INK, GREY
from . import PLANS
from .probeprint import pattern, wiring, FEET, LENGTH, DEPTH, LEG, DRY, PAD, COPPER, NAVY, MOSS, circle


def plate(p, y, upper):
    x = 81.0
    col = MOSS if upper else COPPER
    p.box(x - LENGTH / 2, y - DEPTH / 2, LENGTH, DEPTH)
    p.box(14.5, y - 38.5, 2.0, 77.0, col, "none", 0)
    for u, v in FEET:
        p.box(x + u - LEG / 2, y - v - LEG / 2, LEG, LEG, PAD, GREY, 0.13)
        if not upper:
            p.txt(x + u, y - v, "기둥", 2.65, INK, False, "center")
    p.line(x - 30, y, x + 30, y, GREY, 0.13)
    p.line(x, y - 27, x, y + 27, GREY, 0.13)
    for r in [16.0, 12.7, 12.0] if upper else [21.0, 3.6]:
        circle(p, x, y, r, col, 0.22)
    circle(p, x, y, 0.8, col, 0.16, col)
    p.txt(24, y - 8, "위판" if upper else "아래판", 4.3, col, True)
    p.txt(24, y + 1, "100원" if upper else "W1", 3.8, INK, True)
    p.txt(24, y + 9, "지름 24" if upper else "지름 42", 3.0, INK)
    p.txt(127, y - 4, "Q   R   S" if upper else "72회", 3.3, NAVY, True, "center")
    p.txt(127, y + 4, "T   U" if upper else "고정", 3.1, GREY, True, "center")
    if not upper:
        p.box(x - 4, y + 29.8, 8.0, 4.4, NAVY, "none", 0)
        p.txt(x, y + 32.0, "고정", 2.6, "white", True, "center")
        p.txt(x - 7, y + 32.0, "선 방향", 2.65, NAVY, False, "right")
    p.line(x + 32, y + 23, x + 32, y + 30, GREY, 0.2)
    for k in [-1, 1]:
        p.line(x + 32, y + 30, x + 32 + 1.8 * k, y + 28, GREY, 0.2)
    p.txt(x + 36, y + 26, "앞", 3.0, INK, True)


def main():
    with sheet(PLANS / "coin.pdf", "100원과 고정 코일 · 실물 배치판") as p:
        p.heading(
            "02   /   금속 분수   ·   동전 시험   1 / 3",
            "동전과 코일을 한 축에 둡니다",
            "A4 100%  /  단위 mm  /  검사선을 잰 다음 판지에 붙여 자릅니다. 위와 아래의 앞 표시를 같은 방향으로 돌립니다.",
        )
        plate(p, 81, False)
        plate(p, 174, True)
        for j in range(2):
            pattern(p, 174, 63 + 44 * j, DRY, j == 1)
        p.txt(174, 133, "밑판과 윗고리", 3.0, NAVY, True, "center")
        for r in [16.0, 12.7]:
            circle(p, 174, 171, r, MOSS, 0.20)
        p.txt(174, 193, "위판에 붙일 턱", 3.0, NAVY, True, "center")
        p.txt(174, 199, "4장 겹치기", 2.8, GREY, False, "center")
        p.txt(
            14,
            223,
            "위판 위와 아래판 위가 기준입니다. 두 판 모두 종이를 포함해 두께 1을 가정했습니다.",
            3.37,
            NAVY,
            True,
        )
        for j, t in enumerate(
            [
                "오른쪽 밑판의 회색 원 위에 바깥지름 10.2, 높이 7.6인 절연관을 세웁니다. 두 겹 나선 도안의 W1만 사용합니다.",
                "아래판 중앙에 큰 코일을 고정합니다. 선 여섯 개는 앞쪽으로 빼서 고정합니다. 단자와 보드는 판에서 멀리 둡니다.",
                "기둥 네 개는 높이 16.2와 46.2를 준비합니다. 종이를 붙인 위판의 두께를 더한 높이는 17.2와 47.2입니다.",
                "위판에 지름 25.4 구멍이 있는 판지 턱을 붙입니다. 100원 두 장이 들어가고, 턱이 동전보다 높은지 확인합니다.",
                "동전을 덮는 절연판은 턱에 고정합니다. 동전이 쏟아지면 안 됩니다. 옮기기 전에는 항상 USB부터 뺍니다.",
            ]
        ):
            p.txt(14, 232 + 8 * j, t, 3.07)
        p.footer(
            "위판이 휘면 높이를 다시 잽니다. 동전은 가공하지 않습니다. 물, 합금, 병, 외부 전원, 자석을 쓰지 않습니다."
        )
    wiring(True)


if __name__ == "__main__":
    main()
