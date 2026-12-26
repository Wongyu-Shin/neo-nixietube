"""Cuttable A4 scale check for a bottle envelope, three paper tubes and a separate aperture."""

from matplotlib.patches import Circle

from cad.print_page import sheet, GREY, INK, U
from .bottlesize import (
    DIMS,
    INK as COLOURS,
    BOTTOM,
    SLOT,
    TOP,
    ORIGINS,
    CARD_ORIGIN,
    CARD,
    THROAT,
    printing,
    length,
)
from . import PLANS


def build():
    with sheet(PLANS / "bottle.pdf", "원통 네 개와 27 mm 입구 · 종이 모형") as p:
        p.heading(
            "02   /   금속 분수   ·   실물 크기",
            "병 입구를 지나는 종이 원통",
            "A4 100%  /  단위 mm  /  검사선 50 mm를 확인하세요. 두께 0.10 mm 종이용입니다. 유리병이나 금속은 쓰지 않습니다.",
        )
        for i, (x, y) in enumerate(ORIGINS):
            d, h = DIMS[i]
            width = length(d)
            col = COLOURS[i]
            p.box(x, y, width, h, line=INK, lw=0.14)
            for left, z, w, r in printing(i):
                p.box(x + left, y + h - z - r, w, r, col, "none", 0)
            if i == 0:
                mid = x + width / 2
                p.box(mid - SLOT / 2, y + h - TOP, SLOT, TOP - BOTTOM, line=INK, lw=0.14)
                for k, s in enumerate(
                    [
                        "이 창을 오려냅니다",
                        "바깥 원통   56 × 100",
                        f"감는 길이 {width:.2f}",
                        "안쪽 원통 구분",
                        "막대 하나   30 × 75",
                        "막대 둘      26 × 60",
                        "막대 셋      22 × 48",
                        "눈금 간격 5 mm",
                    ]
                ):
                    p.txt(
                        mid,
                        59 + 8 * k + (4 if k > 2 else 0),
                        s,
                        3.05,
                        col if k < 3 or k > 6 else COLOURS[k - 3],
                        k in [0, 3],
                        "center",
                    )
        u, v = CARD_ORIGIN
        p.box(u, v, CARD, CARD, line=INK, lw=0.14)
        cx, cy = u + CARD / 2, v + CARD / 2
        p.ax.add_patch(Circle((cx, cy), THROAT / 2, fill=False, edgecolor=INK, linewidth=0.14 * U))
        p.txt(cx, cy - 2, "지름 27", 3.05, INK, True, "center")
        p.txt(cx, cy + 3, "오리기", 3, INK, False, "center")
        for i, msg in enumerate(
            [
                "창과 구멍을",
                "먼저 오립니다.",
                "색이 바깥으로",
                "오게 말아 끝을",
                "맞댑니다.",
                "테이프는 안쪽에",
                "붙이세요.",
                "걸리면 더 밀지",
                "않습니다.",
            ]
        ):
            p.txt(173, 215 + 6.6 * i, msg, 2.8, INK if i in [0, 2, 5, 7] else GREY, i in [0, 2, 5, 7])
        p.footer(
            "치수 비교용입니다. 어깨와 마개, 바닥 형상은 표현하지 않았습니다. 이 종이로 실제 용기 허용 오차나 내압을 확인할 수 없습니다."
        )


if __name__ == "__main__":
    build()
