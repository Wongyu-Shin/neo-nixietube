"""Three A4 drawings for the air-core, USB-only measurement."""

from matplotlib.patches import Circle, Arc
from cad.print_page import sheet, INK, GREY, U
from . import PLANS
from .probeform import DRY, PICK, FEET, LEG, LENGTH, DEPTH, outer, FIT, FORM
from .pancake import trace

NAVY = "#164349"
PAD = "#e3e1db"
MOSS = "#246462"
COPPER = "#a5461d"


def circle(p, x, y, r, c=INK, w=0.16, fill="none"):
    p.ax.add_patch(Circle((x, y), r, edgecolor=c, facecolor=fill, linewidth=w * U))


def plate(p, cy, upper):
    cx = 81.0
    c = PICK if upper else DRY
    sign = -1 if upper else 1
    r = outer(c)
    x0 = cx - LENGTH / 2
    y0 = cy - DEPTH / 2
    p.box(x0, y0, LENGTH, DEPTH)
    p.box(x0 + 0.5, y0 + 0.5, 2.0, DEPTH - 1, COPPER if not upper else NAVY, "none", 0)
    for x, y in FEET:
        p.box(cx + x - LEG / 2, cy - y - LEG / 2, LEG, LEG, PAD, GREY, 0.13)
        if not upper:
            p.txt(cx + x, cy - y, "기둥", 2.7, INK, False, "center")
    p.line(cx - 42, cy, cx + 42, cy, GREY, 0.13)
    p.line(cx, cy - 25, cx, cy + 25, GREY, 0.13)
    p.txt(x0 + 9, cy - 11, "위판" if upper else "아래판", 4.1, NAVY, True)
    p.txt(x0 + 9, cy - 5, "W2" if upper else "W1", 3.3, GREY, True)
    p.txt(x0 + 9, cy + 6, "24회" if upper else "72회", 3.4, INK, True)
    p.txt(x0 + 9, cy + 11, "지름 24" if upper else "지름 42", 2.7, GREY)
    for x in [-10, 10] if upper else [-10, 0, 10]:
        pos = cx + x
        col = MOSS if x < 0 else COPPER if x > 0 else GREY
        circle(p, pos, cy, r, col, 0.19)
        p.line(pos, cy - 3, pos, cy + 3, col, 0.22)
        circle(p, pos, cy, 0.8, col, 0.16, col)
        p.line(pos, cy - r - 3, pos, cy - r - 0.5, col, 0.18)
        p.txt(pos, cy - r - 5.7, "+10" if x > 0 else "0" if x == 0 else "−10", 2.9, col, True, "center")
    # Anchor each group at the same horizontal coordinate as its axis.
    y = cy + sign * 32.0
    for d in [-10, 10] if upper else [-10, 0, 10]:
        p.box(cx + d - 3.8, y - 2.2, 7.6, 4.4, NAVY, "none", 0)
        p.txt(cx + d, y, "고정", 2.5, "white", True, "center")
    p.txt(cx - 17, y, "선 방향", 2.8, NAVY, False, "right")
    p.line(cx + 32, cy + 23, cx + 32, cy + 30, GREY, 0.2)
    p.line(cx + 32, cy + 30, cx + 33.8, cy + 28, GREY, 0.2)
    p.line(cx + 32, cy + 30, cx + 30.2, cy + 28, GREY, 0.2)
    p.txt(cx + 36, cy + 26, "앞", 3, INK, True)


def pattern(p, cx, cy, c, top):
    r = outer(c)
    if not top:
        circle(p, cx, cy, r)
        circle(p, cx, cy, 3.6)
        circle(p, cx, cy, FORM, GREY, 0.13)
    else:
        circle(p, cx, cy, r)
        circle(p, cx, cy, FORM + FIT)


def shapes():
    with sheet(PLANS / "probe.pdf", "두 코일의 좌우 이동 · 실물 배치판") as p:
        p.heading(
            "02   /   금속 분수   ·   상압 시험   1 / 3",
            "두 코일을 맞추는 종이 자",
            "A4 100%  /  단위 mm  /  두 판의 앞을 맞추고 절연판에 붙입니다. 금속 공구와 자석은 치워 둡니다.",
        )
        plate(p, 81, False)
        plate(p, 174, True)
        for c, y, d in [(DRY, 63, 44), (PICK, 151, 34)]:
            for i in range(2):
                pattern(p, 174, y + i * d, c, i == 1)
        p.txt(174, 131, "큰 틀  ·  밑판과 윗고리", 2.9, INK, True, "center")
        p.txt(174, 201, "작은 틀  ·  밑판과 윗고리", 2.9, INK, True, "center")
        p.txt(14, 223, "오른쪽의 원판은 감는 틀을 판지로 만들 때만 씁니다.", 3.45, NAVY, True)
        for i, row in enumerate(
            [
                "1   밑판 가운데 작은 원은 구멍입니다. 회색 원은 바깥지름 10.2의 절연관을 세울 자리입니다.",
                "2   밑판 위 절연관 높이는 7.6입니다. 두 층짜리 코일 세 개를 얹고 윗고리를 끼웁니다. 선을 누르지 마세요.",
                "3   큰 코일은 앞쪽, 작은 코일은 뒤쪽으로 선을 뺍니다. 각 축과 같은 쪽의 네모에 여섯 선을 묶어 고정합니다.",
                "4   회색 네 곳에 금속 없는 기둥을 세웁니다. 표시한 두 윗면 사이를 16.2로 맞추고, 마지막만 46.2로 바꿉니다.",
                "5   실제 두께와 판 사이 높이를 잽니다. 코일의 두께 중심 사이가 각각 16.2와 46.2가 되도록 기둥 높이를 정합니다.",
            ]
        ):
            p.txt(14, 232 + 8 * i, row, 3.1)
        p.footer(
            "점이 축입니다. 왼쪽은 녹색, 오른쪽은 주황색입니다. 판지의 흔들림과 눌림을 확인한 뒤 측정하세요."
        )


def spiral():
    with sheet(PLANS / "probe-spiral.pdf", "양쪽 끝이 바깥으로 나오는 두 층 코일") as p:
        p.heading(
            "02   /   금속 분수   ·   상압 시험   2 / 3",
            "한 줄의 가운데에서 시작합니다",
            "A4 100%  /  단위 mm  /  종이는 크기와 방향만 확인합니다. 선 사이에 종이를 끼우거나 위에서 누르지 않습니다.",
        )
        p.txt(
            14,
            43,
            "W1 한 쌍   ·   2.10 m로 자른 한 줄   ·   같은 쌍 세 개를 쌓아 총 72회",
            3.66,
            NAVY,
            True,
        )
        p.txt(
            14,
            137,
            "W2 한 쌍   ·   0.66 m로 자른 한 줄   ·   같은 쌍 세 개를 쌓아 총 24회",
            3.66,
            NAVY,
            True,
        )
        for n, cy in [(12, 70), (4, 203)]:
            main = trace(n, 120)
            flip = 1 if n == 12 else -1
            for j, cx in enumerate((49, 143)):
                q = main[len(main) // 2 :] if j else main[: len(main) // 2 + 1][::-1]
                x = cx + q[:, 1] * flip
                y = cy + q[:, 0] * flip
                col = COPPER if not j else MOSS
                circle(p, cx, cy, FORM, GREY, 0.19)
                p.ax.plot(x, y, color=col, lw=U * 0.34)
                circle(p, x[0], y[0], 0.49, col, 0.1, col)
                p.txt(cx, cy, "축", 3, GREY, True, "center")
                p.txt(
                    cx,
                    cy + flip * 57,
                    "윗층  ·  끝 b" if j else "아래층  ·  시작 a",
                    3.15,
                    col,
                    True,
                    "center",
                )
                p.txt(
                    cx + 11,
                    cy + flip * (30 if n == 12 else 21),
                    "반시계" if j else "시계",
                    3.25,
                    col,
                    True,
                )
                p.txt(cx + 11, cy + flip * (30 if n == 12 else 21) + 5.3, str(n) + "바퀴", 3.0, INK)
                k = 44
                p.ax.annotate(
                    "",
                    xy=(x[k], y[k]),
                    xytext=(x[k - 9], y[k - 9]),
                    arrowprops=dict(
                        arrowstyle="-|>", color=col, shrinkA=0, shrinkB=0, lw=0.8, mutation_scale=7
                    ),
                )
        p.line(14, 131, 196, 131, GREY, 0.13)
        p.line(14, 218, 196, 218, GREY, 0.13)
        p.txt(14, 225, "틀을 뒤집지 않고 위에서 본 모양입니다. 점이 선의 가운데입니다.", 3.6, NAVY, True)
        for i, line in enumerate(
            [
                "1   한 줄을 자르고 가운데에 표시합니다. 한쪽 절반은 시계 방향, 다른 절반은 반시계 방향으로 밖까지 감습니다.",
                "2   굽은 곳에서 피복이 벗겨지거나 눌리면 쓰지 않습니다. 옆에서 봐서 두 층이 되고 끝이 모두 밖으로 나와야 합니다.",
                "3   한 틀에 세 쌍을 같은 방향으로 쌓습니다. 아래부터 I, II, III으로 표시합니다. W2는 위의 그림처럼 선을 뒤로 뺍니다.",
                "4   USB를 빼고 절연 단자에서 I의 b와 II의 a, II의 b와 III의 a를 잇습니다. I의 a와 III의 b만 회로에 연결합니다.",
                "5   W1에서 남은 두 선은 1a, 1b입니다. W2는 2a, 2b입니다. 각 쌍의 두 끝과 접속부는 따로 절연하고 고정합니다.",
            ]
        ):
            p.txt(14, 233 + 8 * i, line, 3.0)
        p.footer(
            "자른 길이에는 단자에 연결할 여분이 포함됩니다. 측정용 공심 코일입니다. 구동 전원, 자석, 유리 용기와 합금은 사용하지 않습니다."
        )


def wiring(single=False):
    name = "coin" if single else "probe"
    with sheet(PLANS / f"{name}-circuit.pdf", "건식 권선 시험 · USB 측정 회로와 기록") as p:
        p.heading(
            "02   /   금속 분수   ·   동전 시험   3 / 3"
            if single
            else "02   /   금속 분수   ·   상압 시험   3 / 3",
            "저항 다섯 개와 코일 한 개" if single else "저항 다섯 개와 코일 두 개",
            "Uno R3 호환 ATmega328P 16 MHz  /  USB만 사용합니다. 다른 전원과 구동 보드는 모두 분리하고 선을 바꿀 때마다 USB를 뺍니다.",
        )

        def node(x, y, col=INK):
            circle(p, x, y, 0.97, col, 0.12, col)

        def resistor(x, y, z):
            p.line(x, y, x, z, INK, 0.32)
            m = (y + z) / 2
            p.box(x - 2.3, m - 5.5, 4.6, 11.0, "white", INK, 0.32)
            p.txt(x + 4, m, "680 Ω", 3.1)

        def coil(x, y, key):
            p.line(x, y - 9, x, y - 8, w=0.3)
            for i in range(4):
                p.ax.add_patch(
                    Arc(
                        (x, y - 6 + i * 4), 6, 4, theta1=90, theta2=270, color=COPPER, linewidth=0.43 * U
                    )
                )
            p.line(x, y + 8, x, y + 9, w=0.3)
            p.txt(x + 4, y, key, 3.4, COPPER, True)

        p.txt(14, 43, "점으로 연결된 두 지점 P와 X 사이에 세 갈래를 둡니다.", 3.65, NAVY, True)
        p.txt(30, 53, "5 V", 3.45, INK, True, "center")
        resistor(30, 56, 76)
        resistor(30, 76, 96)
        p.txt(30, 99, "GND", 3.45, INK, True, "center")
        p.line(30, 76, 160, 76, MOSS, 0.46)
        for x in [30, 70, 112, 160]:
            node(x, 76, MOSS)
        p.txt(19, 76, "P", 4.2, MOSS, True)
        if single:
            p.line(70, 76, 70, 92, w=0.3)
            coil(70, 101, "W1")
            p.line(70, 110, 70, 126, w=0.3)
            p.txt(73, 86, "1a", 3.2, MOSS, True)
            p.txt(73, 116, "1b", 3.2, COPPER, True)
        else:
            p.line(70, 76, 70, 81, w=0.3)
            coil(70, 90, "W1")
            p.line(70, 99, 70, 103, w=0.3)
            node(70, 101)
            coil(70, 112, "W2")
            p.line(70, 121, 70, 126, w=0.3)
        p.line(112, 76, 112, 99, w=0.3)
        p.line(112, 103, 112, 126, w=0.3)
        for y in (99, 103):
            p.line(105, y, 119, y, w=0.65)
        p.txt(121, 101, "220 nF", 3.2, INK, True)
        p.txt(121, 106, "필름 224", 2.94, GREY)
        resistor(160, 76, 126)
        p.line(70, 126, 160, 126, COPPER, 0.48)
        for x in [70, 112, 160]:
            node(x, 126, COPPER)
        p.txt(178, 126, "X", 4.2, COPPER, True)
        resistor(70, 126, 149)
        resistor(160, 126, 149)
        p.txt(70, 153, "D4", 3.6, INK, True, "center")
        p.txt(160, 153, "A0", 3.6, INK, True, "center")
        p.txt(122, 63, "모든 저항은 680 Ω, 1/4 W입니다.", 3.1, GREY, False, "center")
        p.txt(118, 143, "두 핀 모두 저항을 거칩니다.", 3.1, GREY, True, "center")
        p.txt(14, 115, "아래 첫 선에 a,", 3.0, INK)
        p.txt(14, 121, "맨 위 끝선에 b를 붙입니다.", 3.0, INK)
        if single:
            coin_log(p)
            return
        p.txt(
            14, 165, "P에 1a를 둔 채 W2의 두 선만 판에서 멀리 떨어진 단자에서 바꿉니다.", 3.5, NAVY, True
        )
        for j, (x, label) in enumerate(
            [(15, "명령"), (35, "W2 위치"), (73, "W1 끝 ↔ W2"), (119, "X"), (148, "배선 순서")]
        ):
            p.txt(x, 174, label, 3, GREY, True)
            for i in range(4):
                row = [
                    "ABCD"[i],
                    "오른쪽" if i < 2 else "왼쪽",
                    "1b ↔ 2a" if not i % 2 else "1b ↔ 2b",
                    "2b" if not i % 2 else "2a",
                    "처음 방향" if not i % 2 else "두 선 교대",
                ]
                p.txt(x, 183 + i * 8, row[j], 3.2, INK, j == 0)
        for k in range(5):
            p.line(14, 178 + 8 * k, 196, 178 + 8 * k, GREY, 0.13)
        p.txt(
            14,
            218,
            "한 행마다 A부터 D까지 네 묶음을 저장합니다. 매번 USB를 뽑고 배선을 바꿉니다.",
            3.38,
            NAVY,
            True,
        )
        p.txt(15, 227, "W1", 3.1, GREY, True)
        p.txt(57, 227, "중심 간 높이", 3.1, GREY, True)
        p.txt(94, 227, "저장 확인", 3.1, GREY, True)
        p.txt(148, 227, "실측 높이", 3.1, GREY, True)
        for j, txt in enumerate(["오른쪽 +10", "가운데 0", "왼쪽 −10", "오른쪽 +10"]):
            y = 235 + j * 9
            p.txt(15, y, txt, 3.1)
            p.txt(57, y, "16.2 mm" if j < 3 else "46.2 mm", 3.1)
            for k in range(4):
                p.box(94 + k * 12, y - 1.55, 3.1, 3.1)
                p.txt(99 + k * 12, y, "ABCD"[k], 2.9, GREY)
            p.line(148, y + 2.5, 183, y + 2.5, GREY, 0.13)
            p.txt(186, y, "mm", 3.05)
        p.footer(
            "저항과 배선 확인 전에는 USB를 꽂지 않습니다. BIAS, RANGE, STOP이 나오면 USB를 분리하고 원인을 확인하세요."
        )


def coin_log(p):
    p.txt(14, 165, "Q부터 U까지  /  선과 코일은 고정하고 동전과 기둥만 바꿉니다.", 3.75, NAVY, True)
    cols = [15, 38, 76, 123, 171]
    for x, v in zip(cols, ["명령", "100원", "윗면 사이 높이", "실측 높이", "저장"]):
        p.txt(x, 176, v, 3.15, GREY, True)
    for j, k in enumerate("QRSTU"):
        y = 186 + j * 10
        p.line(14, y - 5, 196, y - 5, GREY, 0.12)
        p.txt(15, y, k, 3.4, NAVY, True)
        p.txt(38, y, "두 장" if k in "RS" else "비움", 3.3, INK)
        p.txt(76, y, "47.2 mm" if k in "ST" else "17.2 mm", 3.3, INK)
        p.line(123, y + 2, 146, y + 2, GREY, 0.16)
        p.txt(148, y, "mm", 3.1, GREY)
        p.box(172, y - 1.6, 3.2, 3.2)
    p.line(14, 231, 196, 231, GREY, 0.12)
    for j, v in enumerate(
        [
            "동전은 위판의 원 안에만 둡니다. 절연 고정 덮개를 닫고, 선과 단자는 판에서 멀리 둡니다.",
            "먼저 회로를 확인합니다. USB를 꽂고 READY가 뜨면 해당 영문 한 글자를 보냅니다. 통신 속도는 115200입니다.",
            "COIN1부터 END까지 저장합니다. USB를 빼고 다음 행으로 옮깁니다. 선, 단자, 코일은 건드리지 않습니다.",
            "기록 다섯 개를 동전 시험의 판독기에 차례로 붙여 넣습니다. 위치와 높이를 바꾸지 않고 한 번 더 검사합니다.",
        ]
    ):
        p.txt(14, 240 + 8 * j, v, 3.16, INK, j == 0)
    p.footer(
        "BIAS, RANGE, STOP이 나오거나 냄새·발열이 있으면 즉시 분리합니다. 동전은 검사 직후 회수합니다."
    )


if __name__ == "__main__":
    shapes()
    spiral()
    wiring()
