"""Print, cut and select one of ten P10 numerals with two sliding apertures."""

from shapely import box
from shapely.affinity import translate
from .folio import OUT, plates
from .wirecomb import rows
from .print_page import sheet, INK, GREY, ACCENT, ORANGE

SPACE = 9.6
WHITE = "#ffffff"
SOFT = "#8197a3"


def geometry():
    faces = [
        translate(x[0], xoff=(SPACE - 12) * (i % 5 - 2)) for i, x in enumerate(plates())
    ]
    for i, g in enumerate(faces):
        x, y = (i % 5 - 2) * SPACE, 8.6 if i < 5 else -8.6
        # Both masks cover the entire base image for every setting.
        v = box(x - 4.4, -16, x + 4.4, 16)
        h = box(-24.4, y - 6.7, 24.4, y + 6.7)
        for j, f in enumerate(faces):
            if not box(x - 51, -23, x + 51, 23).contains(f) or not box(
                -31, y - 27, 31, y + 27
            ).contains(f):
                raise ArithmeticError("uncovered numeral")
            if i == j:
                if not v.intersection(h).contains(g):
                    raise ArithmeticError("window clips stroke")
            elif v.intersection(h).intersects(f):
                raise ArithmeticError("wrong digit")
    return faces


def build():
    file = OUT / "p10-comb-card.pdf"
    faces = geometry()
    with sheet(file, "P10 · 실제 크기 판독표") as p:
        p.heading(
            "P10     /     1 : 1     /     무전원 판독 시험",
            "두 장의 창으로 한 숫자 고르기",
            "A4 · 실제 크기 100% · 페이지 맞춤 끔     |     오른쪽 검사선이 49.5~50.5 mm일 때 사용합니다.",
        )
        p.txt(13, 43, "A    숫자판   88 × 64 mm", 3.75, INK, True)
        p.box(13, 50, 88, 64)
        x, y = 57, 82
        p.box(x - 25, y - 21, 50, 42, fill=INK)
        for i, g in enumerate(faces):
            p.polygon(g, x, y, ORANGE)
        for j in range(5):
            u = x + (j - 2) * SPACE
            for sign in (-1, 1):
                p.line(u, y + sign * 23, u, y + sign * 27, ACCENT, 0.32)
                p.txt(u, y + sign * 29, str(j + 1), 2.7, ACCENT, True, "center")
        for i, t in enumerate(["위", "아래"]):
            for side in (-1, 1):
                u = x + side * 38
                p.line(
                    u - 2, y + 17.2 * i - 8.6, u + 2, y + 17.2 * i - 8.6, ACCENT, 0.32
                )
                p.txt(u, y + 17.2 * i - 11.6, t, 2.4, GREY, align="center")
        p.txt(112, 43, "비교    이어진 금속판 두 장", 3.75, INK, True)
        p.txt(112, 51, "위와 아래를 따로 선택합니다. 밝은 획 뒤의", 3.1, GREY)
        p.txt(112, 56, "연결부와 가로 띠는 빛을 가려야 하는 구간입니다.", 3.1, GREY)
        for row in rows(SPACE):
            p.polygon(row, 153, 83, SOFT)
        for g in faces:
            p.polygon(g, 153, 83, INK)
        p.txt(112, 109, "숫자 간격 9.6 mm    /    행 간격 17.2 mm", 3.1, GREY)
        p.line(13, 120, 197, 120, c=GREY, w=0.12)
        p.txt(13, 127, "B    열을 고르는 창   102 × 46 mm", 3.75, INK, True)
        p.txt(128, 127, "C    행을 고르는 창   62 × 54 mm", 3.75, INK, True)
        p.box(13, 139, 102, 46, fill=INK)
        p.box(59.6, 146, 8.8, 32, fill=WHITE, line=WHITE, lw=0)
        for s in (-1, 1):
            p.line(64, 162 + s * 17, 64, 162 + s * 23, ORANGE, 0.42)
            for side in (-1, 1):
                p.line(
                    64 + side * 24,
                    162 + s * 8.6,
                    64 + side * 51,
                    162 + s * 8.6,
                    ORANGE,
                    0.3,
                )
        p.txt(18, 143, "B", 3.4, WHITE, True)
        p.txt(95, 181, "8.8 × 32", 3.0, WHITE)
        p.box(131, 135, 62, 54, fill=INK)
        p.box(137.6, 155.3, 48.8, 13.4, fill=WHITE, line=WHITE, lw=0)
        for side in (-1, 1):
            p.line(162 + side * 25.4, 162, 162 + side * 31, 162, ORANGE, 0.42)
        p.txt(136, 140, "C", 3.4, WHITE, True)
        p.txt(169, 184, "48.8 × 13.4", 3.0, WHITE)
        p.txt(
            13,
            196,
            "외곽선과 B·C의 흰 창만 자릅니다. 양면이 어두운 두꺼운 종이를 덧대면 비침이 줄어듭니다.",
            3.25,
            ACCENT,
            True,
        )
        p.line(13, 202, 197, 202, c=GREY, w=0.12)
        p.txt(13, 210, "숫자 6부터 연습해 보세요", 4.5, INK, True)
        for j, line in enumerate(
            [
                "① A에 B를 얹고 B의 세로 표시를 A 위아래의 2에 맞추면 1과 6이 함께 보입니다.",
                "② C를 맨 위에 놓고 가로 표시를 B의 아래 선에 맞춥니다. 흰 창 안에는 6만 남습니다.",
                "③ 다른 사람이 순서를 섞어 10개를 두 번씩 보여 줍니다. 정면과 좌우에서 오독한 숫자 쌍을 적습니다.",
                "④ 실제 발광·열·기밀은 이 종이로 판단할 수 없습니다. 빛이 없어도 읽기 힘든 획부터 고칩니다.",
            ]
        ):
            p.txt(13, 220 + 7 * j, line, 3.25, INK)
        p.box(13, 248, 184, 20, line=GREY)
        p.txt(
            17,
            253.8,
            "거리             cm        정면           / 20        왼쪽           / 20        오른쪽           / 20        준비 시간             분",
            3.15,
            GREY,
        )
        p.line(13, 258.5, 197, 258.5, GREY, 0.13)
        p.txt(17, 263.4, "혼동한 숫자와 이유", 3.1, GREY)
        p.footer(
            "무전원 종이 모형 전용    /    부품 가공이나 밀봉용 도면으로 사용하지 마세요."
        )
    print(file.name, len(faces))


if __name__ == "__main__":
    build()
