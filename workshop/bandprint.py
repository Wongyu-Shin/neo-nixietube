"""Full scale dry paper registration tests for a Ø30 mm mock cylinder."""

from math import pi
from cad.print_page import sheet, GREY, INK, ACCENT
from . import PLANS
from .sheets import scale, LIGHT
from .quadrant import OUT
from .tworows import WINDOWS


def strip(p, x, y, twin):
    circumference = 2 * pi * OUT
    width = circumference / 6
    length = circumference / 4
    p.box(x, y - 15, circumference, 15, line=GREY, lw=0.14)
    for k, direction in enumerate(["동", "북", "서", "남"]):
        cx = x + length * (k + 0.5)
        p.line(cx, y - 15, cx, y, LIGHT, 0.14)
        p.txt(cx, y - 11.7, direction, 2.6, INK, True, "center")
        if not twin or k % 2 == 0:
            for lo, hi in [WINDOWS[:2], WINDOWS[2:]] if twin else [(2, 7)]:
                p.box(cx - width * 0.5, y - hi, width, hi - lo, "#ece6df", INK, 0.16)
                p.line(
                    cx - width * 0.5,
                    y - (hi + lo) * 0.5,
                    cx + width * 0.5,
                    y - (hi + lo) * 0.5,
                    GREY,
                    0.11,
                )
    p.line(x, y, x + circumference, y, ACCENT, 0.25)
    p.txt(x + circumference + 3, y - 11, "경계선끼리 맞춤", 2.95, GREY)
    p.txt(x + circumference + 3, y - 5, "15 높이", 2.95, GREY)
    p.txt(x + circumference + 3, y + 1, "안쪽 바닥 0", 2.95, ACCENT, True)


def build():
    with sheet(PLANS / "orbit-gauge.pdf", "02 / 원통 주위 측정 위치") as p:
        p.heading(
            "02  /  원통  ·  전하가 남는 위치",
            "유리 바깥에서 볼 네 자리",
            "A4 실제 크기 100%  /  단위 mm  /  열린 빈 병에 종이만 대어 보는 치수 확인용입니다.",
        )
        scale(p, 193, 44)
        p.txt(13, 45, "한 줄로 네 방향  ·  둘레를 따라 한 칸씩", 3.9, INK, True)
        p.txt(
            13,
            53,
            "바깥지름 30.00  /  원주 94.25  /  칸 너비 15.71  /  안쪽 바닥 위 2~7  /  높이 5",
            3.1,
            GREY,
        )
        strip(p, 15, 76, False)
        p.txt(13, 87, "두 층으로 양쪽  ·  위치 오차를 비교할 때", 3.9, INK, True)
        p.txt(
            13, 95, "동쪽과 서쪽 두 곳에만 배치합니다. 아래 1~4  /  위 6~10  /  층간 간격 2", 3.1, GREY
        )
        strip(p, 15, 117, True)
        p.line(13, 126, 197, 126, GREY, 0.16)
        p.txt(13, 136, "바닥 기준을 찾기  ·  3배 확대", 3.9, INK, True)
        x, y = 15, 183
        p.box(x, y - 39, 90, 45, "#eff1ee", INK, 0.19)
        p.box(x + 6, y - 39, 78, 39, "#ffffff", INK, 0.19)
        p.line(x - 2, y, x + 96, y, ACCENT, 0.3)
        for dx in [-1, 91]:
            p.box(x + dx, y - 21, 1, 15, "#c37e52", INK, 0.1)
        p.txt(60, 156, "열린 빈 병", 3.5, INK, True, "center")
        p.txt(60, 179, "안쪽 바닥 면", 3.3, ACCENT, True, "center")
        p.txt(60, 196, "바깥 바닥에서 이 선까지는 실측", 3.1, GREY, False, "center")
        for j, t in enumerate(
            [
                "50 mm 선부터 자로 확인합니다.",
                "평평한 바깥 바닥이 기준면입니다.",
                "입구 높이에서 안쪽 깊이를 뺍니다.",
                "그 차이만큼 바깥 바닥에서 올린 곳이",
                "띠의 아랫선입니다. 병을 돌려 가며",
                "높이와 바닥의 곡률을 다시 확인합니다.",
                "원주가 맞지 않으면 늘여 붙이지 않습니다.",
            ]
        ):
            p.txt(116, 145 + 7.7 * j, t, 3.03, GREY)
        p.line(13, 203, 197, 203, GREY, 0.16)
        p.txt(13, 213, "종이 모형을 대어 본 결과", 3.9, INK, True)
        for j, (left, right) in enumerate(
            [
                ("검사선 실측", "원통 바깥지름"),
                ("입구까지 높이", "병 안쪽 깊이"),
                ("둘레 이음새 틈", "띠의 한쪽 기울어짐"),
                ("바닥이 둥근 구간", "위치 판정  /  보류 이유"),
            ]
        ):
            for k, v in enumerate([left, right]):
                a, b = 13 + 93 * k, 225 + 11 * j
                p.txt(a, b, v, 3.1, GREY)
                p.line(a + 36, b + 1, a + 86, b + 1, GREY, 0.15)
        p.txt(
            13,
            271,
            "종이는 위치만 확인합니다. 전극이나 절연재로 쓰지 않습니다. 금속 띠로 한 바퀴 연결하지 않습니다.",
            3.12,
            INK,
            True,
        )
        p.footer(
            "유리에 가공·가열·감압을 하지 않습니다. 전기 측정과 실제 합금 시험은 시험실의 별도 과제입니다."
        )


if __name__ == "__main__":
    build()
