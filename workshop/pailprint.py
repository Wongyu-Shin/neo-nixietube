"""Actual-size nets and a pin-by-pin connection sheet for the dry pail."""

from matplotlib.patches import Circle, Arc
from cad.print_page import sheet, INK, ACCENT, GREY
from . import PLANS
from .contactprint import TEAL, PALE


def dashed(p, x, y, u, v):
    p.ax.plot([x, u], [y, v], color=TEAL, lw=0.6, ls=(0, (4, 3)))


def net(p, width, depth, height, cy):
    a, b = 105 - width / 2, 105 + width / 2
    c, d = cy - depth / 2, cy + depth / 2
    loop = [
        (a, c),
        (a, c - height),
        (b, c - height),
        (b, c),
        (b + height, c),
        (b + height, d),
        (b, d),
        (b, d + height),
        (a, d + height),
        (a, d),
        (a - height, d),
        (a - height, c),
        (a, c),
    ]
    for pt, q in zip(loop, loop[1:]):
        p.line(*pt, *q, INK, 0.24)
    for x in (a, b):
        dashed(p, x, c, x, d)
    for y in (c, d):
        dashed(p, a, y, b, y)
    p.txt(105, cy - 3, "바닥", 3.55, TEAL, True, "center")
    p.txt(105, cy + 3, f"{width} × {depth}", 3.2, TEAL, True, "center")
    for sign in (-1, 1):
        p.txt(105, cy + sign * (depth + height) / 2, f"{width} × {height}", 3.32, GREY, False, "center")
        p.txt(105 + sign * (width + height) / 2, cy, f"{depth} × {height}", 3.32, GREY, False, "center")
    return a, c


def inside():
    with sheet(PLANS / "pail-inner.pdf", "전하 상자 · 안쪽과 종이 모형") as p:
        p.heading(
            "02 C   /   실척 1",
            "안쪽 상자 · 감지",
            "출력 배율 100%로 뽑고 50 mm를 재세요. 검은 선은 자르고 점선은 접습니다. 단위는 mm입니다.",
        )
        net(p, 40, 20, 70, 128)
        p.txt(156.5, 53, "옆 간격", 2.97, INK, True, "center")
        p.txt(156.5, 60, "8 mm", 3.1, INK, True, "center")
        p.box(152.5, 68, 8, 28, "none", TEAL, 0.19)
        p.txt(13, 219, "맨유리 대신 넣어 볼 종이 조각     76 × 26", 3.2, INK, True)
        p.box(13, 226, 76, 26)
        p.ax.add_patch(Circle((23, 239), 2.5, fill=False, color=ACCENT, lw=0.69))
        for d in (10, 20, 30, 40, 50):
            x = 23 + d
            p.line(x, 226, x, 230, TEAL, 0.24)
            p.txt(x, 234, str(d), 2.64, TEAL, True, "center")
        p.txt(84, 245, "손", 2.94, GREY, True, "center")
        for i, s in enumerate(
            [
                "왼쪽 끝부터 넣습니다. 원 중심은 끝에서 10 mm입니다.",
                "눈금은 원 중심이 안쪽 입구 아래로 내려간 거리입니다.",
                "40 눈금에서 끝은 바닥 위 20 mm, 바깥 입구 위로 21 mm입니다.",
                "실제 시료에는 그리거나 테이프를 붙이지 않습니다.",
            ]
        ):
            p.txt(94, 228 + 6.7 * i, s, 3.0, GREY)
        p.txt(
            13,
            261,
            "이음매에 틈이 없게 도통시키고 바닥과 네 면의 연결을 전지 없이 확인합니다. 배선은 안쪽 상자에서 R4로 갑니다.",
            3.08,
            INK,
        )
        p.txt(
            13,
            268,
            "종이 조각은 거리 확인용입니다. 이 조각이 닿지 않게 넣고 꺼내는 동작을 먼저 확인하세요.",
            3.08,
            INK,
        )
        p.footer(
            "neo-nixietube / contact / pail    ·    마른 모형과 교정 전용    /    상압에서 위를 연 채 사용"
        )


def outside():
    with sheet(PLANS / "pail-outer.pdf", "전하 상자 · 바깥 차폐") as p:
        p.heading(
            "02 D   /   실척 2",
            "바깥 상자 · 차폐",
            "56 × 36 × 80 mm입니다. 좌우 여백이 7 mm보다 넓은 프린터에서는 지정 치수를 자로 옮기세요.",
        )
        net(p, 36, 56, 80, 149)
        for x in (15, 134):
            for i in range(2):
                p.box(x + 35 * i, 48, 5, 16, "none", TEAL)
                p.box(x + 35 * i, 68, 8, 16, "none", TEAL)
        p.txt(15, 91, "5와 8 mm 간격 확인", 3, TEAL, True)
        p.txt(15, 98, "각 치수 네 장씩", 3, GREY)
        p.txt(133, 92, "안쪽과 닿지 않게", 3.24, ACCENT, True)
        p.txt(133, 100, "선은 R3을 거쳐 기준점으로", 3, INK)
        p.txt(
            13,
            265,
            "각 상자 안쪽 면을 도체로 만듭니다. 전기가 통하는 면끼리 맞붙여 연결하고 가장자리는 덮습니다.",
            3.13,
            INK,
        )
        p.txt(
            13,
            271,
            "안쪽 바닥은 바깥 바닥보다 5 mm 높게, 네 벽은 8 mm씩 띄웁니다. 두께와 접힘을 감안해 실측합니다.",
            3.13,
            INK,
        )
        p.footer(
            "배선을 떼고 두 상자 사이가 절연되는지 확인하세요. 전압계의 저항 범위로는 작은 누설까지 확인할 수 없습니다."
        )


def wiring():
    with sheet(PLANS / "pail-wire.pdf", "전하 상자 · 단자와 관측표") as p:
        p.heading(
            "02 E   /   배선과 기록",
            "전지식 전하계",
            "MCP6002-I/P를 위에서 보고, 홈을 위로 둡니다. 7번이 측정 기준점입니다. 배선은 전지를 뺀 상태에서 합니다.",
        )
        p.box(74, 44, 62, 48, "#edf2f1", INK, 0.3)
        p.ax.add_patch(Arc((105, 44), 10, 9, theta1=0, theta2=180, color=INK))
        p.ax.add_patch(Circle((79, 48), 1.0, color=INK))
        p.txt(105, 65, "MCP6002-I/P", 3.56, INK, True, "center")
        p.txt(105, 71, "위에서 본 8핀", 2.87, GREY, False, "center")
        for i, (left, right) in enumerate(
            zip(
                ["출력 · 전압계 V", "입력 · R4", "기준점 B", "전지 음극 N"],
                ["전원 P · R0 뒤", "기준점 B · COM", "7번과 연결", "10 kΩ 두 개 사이"],
            )
        ):
            y = 53 + 11 * i
            p.txt(67, y, left, 3.48, INK, True, "right")
            p.txt(143, y, right, 3.48, INK, True)
            for x, n, s in [(74, i + 1, -1), (136, 8 - i, 1)]:
                p.line(x, y, x + s * 5, y, INK, 0.55)
                p.txt(x - s * 5, y, str(n), 3.4, TEAL, True, "center")
        p.txt(13, 102, "단자 사이를 잇는 부품", 4.1, INK, True)
        for i, (a, b) in enumerate(
            [
                ("전지 양극 → R0 220 Ω → P (8번)", "C0 100 nF를 P와 N (4번) 사이에"),
                ("P → R1 10 kΩ → 5번 → R2 10 kΩ → N", "6 · 7 · 3번을 연결해 B로 사용. B와 N을 잇지 않음"),
                ("바깥 상자 → R3 1 kΩ → B", "안쪽 상자 → R4 1 MΩ → 2번"),
                ("1번과 2번 사이에 Cf 1 nF", "같은 두 핀에 영점 접점 병렬. 읽는 동안 열어 둠"),
                ("안쪽 상자 → Ccal 1 nF → U → R5 1 kΩ → B", "U → R6 22 kΩ → 선택선. 평소 끝을 비워 둠"),
                ("교정 때만 선택선을 P 또는 N 한 곳에 연결", "전압계 COM은 B, V는 U 변화 확인 후 1번으로"),
            ]
        ):
            y = 111 + i * 8.3
            p.txt(13, y, a, 3.10, INK)
            p.txt(103, y, b, 3.10, INK)
            p.line(13, y + 4, 197, y + 4, PALE, 0.17)
        p.txt(
            13,
            164,
            "AA 알카라인 3개만 씁니다. 전지식 멀티미터의 직류 전압 단자만 연결합니다. 충전선과 USB를 빼세요.",
            3.05,
            ACCENT,
            True,
        )
        p.txt(
            13,
            176,
            "기록마다 영점 접점을 닫고 시작합니다. 0.1초에 열고, 0.9초에 넣고, 2.9초에 꺼냅니다. 교정은 같은 시각에 연결·해제합니다.",
            2.88,
            INK,
        )
        p.txt(
            13,
            184,
            "Ccal                nF        U 변화    +                   /   −                  mV       한 눈금                 mV      한계    ±                     mV",
            3.28,
            GREY,
        )
        for x, t in zip(
            [13, 48, 85, 121, 158], ["출력 mV", "0.5초  밖", "1.5초  안", "2.5초  안", "4.5초  밖"]
        ):
            p.txt(x, 194, t, 3.16, TEAL, True)
        for i, label in enumerate(["양의 교정", "음의 교정", "대조 전", "대조 후", "시료 전", "시료 후"]):
            y = 203 + 9 * i
            p.txt(13, y, label, 3.11, INK, True)
            p.line(13, y + 4.5, 197, y + 4.5, PALE, 0.22)
        p.txt(
            13,
            261,
            "시료 번호                                           습도 / 온도                                     분리 후 지연                                        초",
            3.17,
            INK,
        )
        p.txt(
            13,
            269,
            "1.5초와 2.5초를 비교해 누설을 확인합니다. 한 번에 모두 읽기 어려우면 표시창을 촬영하고 갱신 주기를 확인합니다.",
            3,
            GREY,
        )
        p.footer(
            "B는 전원 중간의 기준 전압입니다. 접지, 전지 음극, 외부 전원에 연결하지 마세요. 회로 동작은 계산 단계입니다."
        )


if __name__ == "__main__":
    inside()
    outside()
    wiring()
