"""A4 sight strips, depth recording and a dimensional check in both directions."""

from cad.print_page import sheet, INK, GREY, ACCENT
from . import PLANS

# Surface coordinates in millimetres from the top left of the sheet.
LEVELS = (6, 18, 30)
EDGE = (13.0, 28.0)
WIDTH = 12.0
HEIGHT = 36.0
ZERO = 83.0
TEAL = "#0e706c"
PAPER = "#f2f3f0"


def strip(p, left, index):
    mirror = index == 1
    edge = left + (WIDTH if not mirror else 0)
    p.box(left, ZERO - HEIGHT, WIDTH, HEIGHT, "white", INK, 0.14)
    sign = 1 if mirror else -1
    for h in range(1, 36):
        y = ZERO - h
        if h in LEVELS:
            level = LEVELS.index(h)
            p.line(edge, y, edge + sign * 4.3, y, TEAL, 0.34)
            p.txt(edge + sign * 7.8, y, ("A 6", "B 18", "C 30")[level], 2.45, TEAL, True, "center")
        else:
            p.line(edge, y, edge + sign * (2.7 if h % 5 == 0 else 1.1), y, GREY, 0.12)
    p.line(edge, ZERO, edge + sign * WIDTH, ZERO, ACCENT, 0.32)
    p.txt(left + WIDTH / 2, ZERO - 2.4, "바닥", 2.15, ACCENT, True, "center")


def write():
    PLANS.mkdir(exist_ok=True, parents=True)
    with sheet(PLANS / "gauge.pdf", "빈 유리컵의 치수와 물높이 기록지") as p:
        p.heading(
            "02   /   금속 분수   ·   상압 검사",
            "물로 재는 안지름",
            "A4 실제 크기 100%  /  단위 mm  /  물과 비어 있는 컵만 사용합니다. 가열하거나 감압하지 마세요.",
        )
        p.txt(13, 42, "잘라 쓸 두 눈금", 3.25, INK, True)
        for j, left in enumerate(EDGE):
            strip(p, left, j)
        p.line(48, 42, 48, 92, INK, 0.24)
        for k in range(11):
            x = 2.3 if k in (0, 10) else 0.7
            p.line(48 - x, 42 + 5 * k, 48 + x, 42 + 5 * k, INK, 0.2)
        p.txt(13, 90, "세로 검사선 50 mm   →", 2.7, GREY)
        p.txt(58, 44, "01    같은 높이에 두 장 붙이기", 4, TEAL, True)
        for i, t in enumerate(
            [
                "먼저 가로와 세로 검사선이 각각 50 mm인지 자로 확인하세요.",
                "눈금을 잘라 컵 바깥에 붙입니다. 주황색 밑선은 컵이 놓인 바닥,",
                "짧은 눈금 두 열은 서로 마주 보게 둡니다. 사이로 물이 보이게 하세요.",
                "마개와 내용물을 빼고 손상 없는 컵을 씁니다. 테이프까지 붙인 채",
                "저울의 영점을 맞춥니다. 갈륨 합금이나 진공 장치를 쓰지 않습니다.",
            ]
        ):
            p.txt(58, 52 + i * 6.35, t, 3.2, INK)
        p.line(13, 99, 197, 99, GREY, 0.15)
        p.txt(13, 107, "02    물의 무게 읽기", 4.1, TEAL, True)
        p.txt(93, 107, "날짜                            시편 번호", 3, GREY)
        p.txt(
            13,
            115,
            "수평으로 보며 오목한 물 표면의 가장 낮은 곳을 맞춥니다. A → B → C로 채웁니다. 중간에 영점을 다시 맞추지 않습니다.",
            3,
        )
        p.txt(
            13,
            121,
            "물방울이 겉면에 묻으면 닦고 기포가 사라지면 읽으세요. 비우고 같은 방향으로 다시 채워 세 번 기록합니다.",
            3,
        )
        cols = [13, 41, 78, 115, 152, 197]
        for j, key in enumerate(("회차", "A  /  6 mm", "B  /  18 mm", "C  /  30 mm", "물 온도")):
            w = cols[j + 1] - cols[j]
            p.box(cols[j], 127, w, 8, PAPER, GREY, 0.15)
            p.txt((cols[j] + cols[j + 1]) / 2, 131, key, 3.0, INK, True, "center")
        for i in range(3):
            y = 135 + i * 9
            for j in range(5):
                p.box(cols[j], y, cols[j + 1] - cols[j], 9, "none", GREY, 0.15)
                if j == 0:
                    p.txt(27, y + 4.5, str(i + 1), 3, INK, True, "center")
                else:
                    p.txt(cols[j + 1] - 2, y + 4.5, "g" if j < 4 else "°C", 2.65, GREY, False, "right")
        p.txt(
            13,
            169,
            "저울 오차  ±             g            수위 오차  ±             mm           세로 검사선                  mm           길이 오차  ±              mm",
            3,
        )
        p.line(13, 176, 197, 176, GREY, 0.15)
        p.txt(13, 184, "03    컵 안쪽 바닥과 받침 재기", 4.1, TEAL, True)
        p.txt(139, 184, "바깥지름                       mm", 3, GREY)
        p.txt(
            13,
            192,
            "물기를 제거한 뒤 둥근 플라스틱 막대를 세웁니다. 같은 입구 면부터 한가운데까지 깊이를 재고 좌우로 옮겨 반복합니다.",
            3,
        )
        p.txt(
            13,
            198,
            "막대를 힘으로 밀지 않습니다. 깊이와 바깥 높이는 같은 기준면에서 읽으세요. 종이 두께를 측정 정밀도로 간주하지 마세요.",
            3,
        )
        keys = ["바깥 높이 H", "왼쪽 깊이", "가운데 깊이 D", "오른쪽 깊이", "받침 간격 B"]
        at = [13, 50, 86, 124, 160, 197]
        for j, key in enumerate(keys):
            x = at[j]
            w = at[j + 1] - x
            p.box(x, 205, w, 8, PAPER, GREY, 0.15)
            p.txt(x + w / 2, 209, key, 3.0, INK, True, "center")
            p.box(x, 213, w, 11, "none", GREY, 0.15)
            p.txt(x + w - 2, 218.5, "mm", 2.65, GREY, False, "right")
        p.txt(
            13,
            231,
            "받침 간격 B는 막대 자성체의 윗면부터 컵이 놓이는 면까지입니다.  바닥 높이 = H − D,  한 겹의 자성체 간격 = B + H − D.",
            3,
        )
        p.box(13, 240, 184, 30, PAPER, "none", 0.0)
        p.txt(17, 246, "04    수치 입력과 보류 조건", 3.55, TEAL, True)
        p.txt(
            17,
            253,
            "‘물로 재는 안지름’에 같은 수온에서 잰 회차만 묶어 입력합니다. 두 구간의 지름이 오차 안에서 맞지 않거나",
            3,
        )
        p.txt(
            17,
            259,
            "바닥 높이가 다르면 원통 가정을 보류합니다. 이 기록지로 압력 정격, 기밀, 어닐링 품질은 판정할 수 없습니다.",
            3,
        )
        p.txt(17, 265, "wongyu-shin.github.io/neo-nixietube/fountain/measure/", 3.05, GREY, True)
        p.footer(
            "상압 · 빈 컵과 물 전용       |       가로 · 세로 50 mm 검사선 확인       |       치수 검사와 내압 검사는 별개입니다."
        )


if __name__ == "__main__":
    write()
