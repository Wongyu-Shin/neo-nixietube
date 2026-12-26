"""Two independent A4 sheets. Print the silhouette even without a 3-D printer."""

from math import pi
from matplotlib.patches import Circle
from cad.print_page import sheet, INK, GREY, U
from .probeprint import circle, NAVY, PAD, COPPER, MOSS
from .sole import SHIFT, RIM, WING, SLIT, WELL, RADIUS, REST, ROOF, coordinates, double, TIP
from . import PLANS

TAB = 7.0
PAPER = 0.1


def roll():
    with sheet(PLANS / "sole-paper.pdf", "세로 원통과 받침 · 종이 한 장") as p:
        p.heading(
            "02   /   금속 분수   ·   종이 외관",
            "세워 보는 원통",
            "A4 100%  /  단위 mm  /  점선은 중심 맞춤선입니다. 회색은 안에 겹쳐 붙이고 빗금은 잘라 냅니다.",
        )
        x0 = 13.5
        w = pi * (56.0 - PAPER)
        h = 100.0
        y0 = 43.0
        p.box(x0 + w, y0, TAB, h, PAD, "none", 0)
        p.box(x0, y0, w + TAB, h)
        p.line(x0 + w, y0, x0 + w, y0 + h, GREY, 0.11)
        p.box(x0 + w * 0.5 - 0.45, y0 + h - 8.9, 0.9, 8.8, MOSS, "none", 0)
        p.txt(x0 + w * 0.5, y0 - 3.4, "윗변   ·   175.62 + 이음 7", 2.85, GREY, False, "center")
        p.txt(x0 + w * 0.5, y0 + h + 3.1, "앞 표시   ·   높이 100", 2.85, GREY, False, "center")
        half = pi * (RADIUS - 0.5 * PAPER)
        for idx, y in enumerate([156.0, 202.0]):
            total = 34.75
            p.box(x0 + half, y, TAB, total, PAD, "none", 0)
            p.box(x0, y, half + TAB, total)
            p.line(x0 + half, y, x0 + half, y + total, GREY, 0.12)
            for j in range(6):
                x = x0 + (j + 0.5) * half / 6.0
                p.line(x - 4, y, x - 3, y - 5.0)
                p.line(x - 3, y - 5.0, x + 3, y - 5.0)
                p.line(x + 3, y - 5.0, x + 4, y)
                p.line(x - 3.8, y, x + 3.8, y, PAD, 0.12)
            m = x0 + half * 0.5
            if idx == 0:
                z = y + 3.0 - SLIT
                p.box(m - WING, z, 2 * WING, y + total - z, "none", COPPER, 0.19)
                for k in range(6):
                    p.line(m - WING, z + 4 * k, m + WING, z + 4 * k + 1.0, GREY, 0.11)
            else:
                p.line(m, y, m, y + 2.7, MOSS, 0.34)
            p.txt(129.6, y + (18 if idx else 5), "뒤" if idx == 0 else "앞", 2.9, NAVY, True)
        x, y = 163.0, 193.0
        circle(p, x, y, RADIUS)
        p.ax.add_patch(
            Circle(
                (x, y), 28.0, edgecolor=GREY, facecolor="none", linestyle=(0, (2, 4)), linewidth=U * 0.14
            )
        )
        p.line(x, y + 28, x, y + 33, MOSS, 0.28)
        p.txt(x, y + 38, "윗판   ·   바깥 원만 자릅니다", 2.75, GREY, False, "center")
        p.txt(13, 244, "조립 순서    /    접는 발 12개와 회색 이음 3개를 남겨 둡니다", 3.55, NAVY, True)
        for i, row in enumerate(
            [
                "1    앞뒤 띠를 이은 뒤 발을 모두 안쪽으로 접고, 양 끝을 둥글게 잇습니다. 뒤의 빗금 자리는 비워 둡니다.",
                "2    둥근 윗판의 짧은 표시를 앞쪽 띠의 표시와 맞춥니다. 접은 발 위에 윗판을 올리고 가볍게 붙입니다.",
                "3    큰 종이를 돌돌 말아 회색 띠에 붙입니다. 맨 아래 표시를 앞에 맞춰 점선 원 위에 테이프로 고정합니다.",
                "4    빈 원통만 올리고 책상에서 모양을 살핍니다. 병과 금속을 지지할 수 없습니다. 전원도 연결하지 마세요.",
            ]
        ):
            p.txt(13, 251 + i * 6.2, row, 3.05)
        p.footer(
            "두께 0.10 mm 종이 기준   /   지름 56 · 받침 지름 68 · 전체 높이 약 135   /   인쇄할 때 페이지 맞춤 해제"
        )


def print_plan():
    with sheet(PLANS / "sole.pdf", "하단 코일과 선 출구 · 무전원 맞춤") as p:
        p.heading(
            "02   /   금속 분수   ·   받침 단면",
            "선이 빠질 자리를 확인합니다",
            "A4 100%  /  단위 mm  /  왼쪽이 뒤입니다. 코일을 감을 때는 별도 W1 도안을 쓰고 이 종이로 조립 치수를 비교합니다.",
        )
        p.txt(13, 43, "01    받침을 위에서 본 모습", 3.55, NAVY, True)
        x, y = 61.0, 84.0
        circle(p, x, y, RADIUS)
        circle(p, x, y, WELL, GREY, 0.16)
        p.box(x - RADIUS - 1.0, y - WING, 5.0, 2 * WING, "white", "none", 0)
        for k in [-1, 1]:
            p.line(x - RADIUS, y + k * WING, x - WELL, y + k * WING, GREY, 0.2)
        circle(p, x + SHIFT, y, RIM, GREY, 0.17)
        circle(p, x + SHIFT, y, 5.3, NAVY, 0.18)
        q = double(0)
        for a, c in [(q[: len(q) // 2 + 1], MOSS), (q[len(q) // 2 :], COPPER)]:
            p.ax.plot(x + a[:, 0], y - a[:, 1], color=c, linewidth=0.132 * U)
        for xx in (x, x + SHIFT):
            p.line(xx, y - 1.55, xx, y + 1.55, INK, 0.21)
            p.line(xx - 1.55, y, xx + 1.55, y, INK, 0.21)
            p.line(xx, y + 22.0, xx, y + 26.0, GREY, 0.14)
        p.line(x, y + 24, x + SHIFT, y + 24, GREY, 0.14)
        p.txt(x + SHIFT / 2, y + 27.3, "10", 2.8, INK, True, "center")
        p.txt(14, 76, "뒤", 2.8, INK, True)
        p.txt(104, 43, "02    위아래 고리 각 한 장", 3.55, NAVY, True)
        for cx in [126.0, 173.0]:
            for r in [RIM, 5.3]:
                circle(p, cx, 71.0, r)
            p.line(cx - 1, 71, cx + 1, 71, GREY, 0.14)
            p.line(cx, 70, cx, 72, GREY, 0.14)
        p.txt(104, 98, "바깥지름 39.5  /  구멍 10.6  /  두께 1씩", 3.1, INK, True)
        for i, row in enumerate(
            [
                "이전에 쓴 지름 7.2 구멍의 감기 틀은 여기서 뺍니다.",
                "선이 나가는 쪽으로 나선 중심을 0.18 옮긴 모양입니다.",
                "지름 10.5 검사봉이 무리 없이 들어가는지 봅니다.",
            ]
        ):
            p.txt(104, 105 + i * 6, row, 2.94)
        p.line(13, 124, 197, 124, GREY, 0.14)
        p.txt(13, 131, "03    끝선 여섯 개   ·   옆에서 본 중심선", 3.55, NAVY, True)
        for ratio, x, y in [(1.0, 58.0, 151.0), (2.0, 116.0, 177.0)]:

            def xx(v):
                return x + v * ratio

            def yy(v):
                return y - v * ratio

            p.box(xx(-34.0), yy(-2.45), ratio * (34 - WELL), ratio * (-2.45 - SLIT), PAD, GREY, 0.15)
            p.line(xx(-34.0), yy(SLIT), xx(-34.0), yy(SLIT) + ratio * 11.0, GREY, 0.09)
            p.line(xx(-WELL), yy(SLIT), xx(-WELL), yy(SLIT) + ratio * 11.0, GREY, 0.09)
            for j in range(6):
                q = coordinates(j)
                p.ax.plot(
                    xx(q[:, 0]), yy(q[:, 2]), color=COPPER if j % 2 else MOSS, linewidth=U * 0.26 * ratio
                )
                p.line(
                    xx(-15.0),
                    yy(q[0, 2]),
                    xx(-9.7),
                    yy(q[0, 2]),
                    COPPER if j % 2 else MOSS,
                    0.26 * ratio,
                )
            p.txt(xx(-42.0), yy(-18.4), "실물" if ratio == 1.0 else "2배 확대", 2.9, INK, True)
        p.txt(58, 148, "왼쪽 끝부터 8 정도가", 2.98, NAVY, True)
        p.txt(58, 155, "뒷벽 밖으로 나옵니다.", 2.98, NAVY, True)
        p.txt(114, 143, "뒤쪽 벽을 지날 때", 3.3, NAVY, True)
        for i, row in enumerate(
            [
                "처음 굽히는 곳은 막대 중심에서 뒤로 25입니다.",
                "방향을 45° 내리고 2만큼 직진한 뒤 되돌립니다.",
                "여섯 선의 중심은 모두 7.13 내려갑니다.",
                "통로 폭 8.4, 윗변은 고리 받침보다 2.10 높습니다.",
                "가장 가까운 선과 통로 윗변의 설계 틈은 1.64입니다.",
                "실제 선이 위나 옆에 닿으면 밀어 넣지 않습니다.",
            ]
        ):
            p.txt(114, 152 + i * 7, row, 2.94)
        p.txt(114, 201, "고리 받침을 높이 0으로 잡습니다", 3.3, NAVY, True)
        p.txt(
            114,
            208,
            f"막대 끝 {TIP - REST:.2f}    /    윗판 안쪽 {ROOF - REST:.2f}    /    틈 {ROOF - TIP:.2f}",
            3.1,
        )
        p.line(13, 221, 197, 221, GREY, 0.14)
        p.txt(
            13,
            229,
            "04    얹어 본 뒤의 높이와 틈    /    실제 치수를 사이트에 옮겨 적습니다",
            3.55,
            NAVY,
            True,
        )
        for j, txt in enumerate(
            [
                "막대 길이",
                "구멍 깊이",
                "밑판 조각 두께",
                "윗판 안쪽 높이",
                "고리와 선 높이",
                "막대 지름",
                "띠를 감은 지름",
                "구멍 지름",
                "출구 옆 최소 틈",
                "출구 위 최소 틈",
            ]
        ):
            xx = 13.0 + 37.2 * (j % 5)
            yy = 239 + (j // 5) * 17.0
            p.txt(xx, yy, txt, 2.97, GREY)
            p.line(xx, yy + 9, xx + 32, yy + 9, GREY, 0.15)
        p.footer(
            "조립 치수 확인용   /   종이·수지와 마른 선만 사용합니다. 병과 액체를 올리거나 전원을 연결하지 않습니다."
        )


if __name__ == "__main__":
    PLANS.mkdir(exist_ok=True, parents=True)
    roll()
    print_plan()
