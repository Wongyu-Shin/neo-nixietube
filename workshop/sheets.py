"""A4 100% artwork for the unpowered stack. Printed dimensions in mm."""

from matplotlib.patches import Circle
import numpy as np
from cad.print_page import sheet, U, INK, ACCENT, GREY
from .stack import design, C
from . import PLANS

SOFT = "#82909c"
LIGHT = "#d7dde1"
WHITE = "#ffffff"


def trace(p, x, y, line, color=INK, w=0.4):
    v = np.array(line)
    p.ax.plot(x + v[:, 0], y - v[:, 1], color=color, lw=w * U, solid_capstyle="round")


def disk(p, x, y, r, edge=GREY, fill=WHITE, w=0.18):
    p.ax.add_patch(Circle((x, y), r, facecolor=fill, edgecolor=edge, linewidth=U * w))


def peg(p, x, y, n=None):
    disk(p, x, y, 1.5, ACCENT)
    p.line(x - 1, y, x + 1, y, c=ACCENT, w=0.11)
    p.line(x, y - 1, x, y + 1, c=ACCENT, w=0.11)
    if n is not None:
        p.txt(x, y, str(n), 2.2, INK, True, "center")


def scale(p, x, y):
    p.line(x, y, x, y + 50, w=0.22)
    for j in range(11):
        p.line(x - 1, y + 5 * j, x + 1, y + 5 * j, w=0.17)
    p.txt(x - 1.7, y + 53.5, "50", 2.5, GREY)


def bend(data):
    with sheet(PLANS / "bend.pdf", "01 · 선 구부리기") as p:
        p.heading(
            "01   /   적층형  ·  모양",
            "0.4 mm 선을 굽히는 자리",
            "실제 크기 100%   /   지름 3 mm 핀   /   검은 점에서 출발해 필요한 핀만 하나씩 꽂으세요.",
        )
        for i, row in enumerate(data["rows"]):
            x = 36 + (i % 4) * 46
            y = 78 + (i // 4) * 76
            p.box(x - 22, y - 37, 44, 74, line=LIGHT)
            p.txt(x - 19, y - 30, str(i), 6, ACCENT, True)
            p.txt(x + 19, y - 30, f"{row['length']:.1f} mm", 2.95, INK, True, "right")
            tip = row["blank"][0]
            trace(p, x, y, row["blank"])
            disk(p, x + tip[0], y - tip[1], 0.75, INK, INK)
            for j, q in enumerate(row["pegs"]):
                a, b = q["pin"]
                peg(p, x + a, y - b, j + 1)
            if i == 8:
                p.txt(x, y - 24, "긴 0 먼저", 2.8, GREY, False, "center")
        x, y = 128, 230
        p.box(x - 22, y - 37, 44, 74, line=LIGHT)
        p.txt(x - 19, y - 30, "8", 6, ACCENT, True)
        p.txt(x + 19, y - 30, "두 번째 작업", 2.8, INK, True, "right")
        trace(p, x, y, data["rows"][8]["points"])
        for a, b in data["press"]["posts"]:
            peg(p, x + a, y - b)
        for sign in [-1, 1]:
            a, b = [x + sign * data["press"]["steps"][i][2] for i in [0, -1]]
            p.line(a, y, b, y, ACCENT, 0.2)
            disk(p, a, y, 1.5, SOFT, "none")
            peg(p, b, y)
            p.line(a + sign * 6, y, a + sign * 2, y, ACCENT, 0.3)
            for k in [-1, 1]:
                p.line(a + sign * 2, y, a + sign * 3.8, y + k, ACCENT, 0.3)
        p.txt(x, y - 22.5, "위아래를 풀고 밀기", 2.65, ACCENT, True, "center")
        p.txt(155, 202, "90° 복원 시험", 3.45, INK, True)
        p.txt(155, 209, "양쪽에 직선 20 mm", 2.65, GREY)
        x, y = 164, 243
        pts = (
            [(0, 0), (0, 20)]
            + [(1.7 - 1.7 * np.cos(t), 20 + 1.7 * np.sin(t)) for t in np.linspace(0, np.pi / 2, 32)]
            + [(21.7, 21.7)]
        )
        trace(p, x, y, pts)
        peg(p, x + 1.7, y - 20)
        for a in [2, 4, 6]:
            # Released arm is tilted toward the original forward direction.
            p.line(x + 2, y - 21.7, x + 21.7, y - 21.7 - 20 * np.tan(np.radians(a)), SOFT, 0.12)
        scale(p, 194, 210)
        p.txt(155, 250, "42.7 mm 한 조각", 2.8, INK, True)
        p.txt(155, 257, "보조선  2° · 4° · 6°", 2.65, GREY)
        p.footer("표기 길이는 휜 선의 중심 기준입니다. 잠금 전 선 끝을 다듬고 눈을 보호하세요.")


def fit(data):
    with sheet(PLANS / "fit.pdf", "02 · 카드와 배치") as p:
        p.heading(
            "02   /   적층형  ·  고정",
            "숫자가 놓일 각도",
            "한 장은 46 × 68 mm입니다. 앞에서부터 읽습니다. 열린 쪽을 오른쪽으로 맞추세요.",
        )
        for rank, i in enumerate(data["order"]):
            x, y = 36 + 46 * (rank % 4), 75 + 75 * (rank // 4)
            r = data["rows"][i]
            p.box(x - 23, y - 34, 46, 68, line=SOFT)
            trace(p, x, y, C[2:6], INK, 0.25)
            for dx in [-23, 17]:
                p.box(x + dx, y - 34, 6, 68, line=SOFT, lw=0.12)
            p.txt(x - 14.5, y - 29 if i != 6 else y + 27, f"{rank + 1:02d}    /    {i}", 3.5, INK, True)
            p.txt(
                x + 14.5,
                y - 29 if i != 6 else y + 27,
                f"{r['tilt']:+.0f}°" if r["tilt"] else "0°",
                3.2,
                ACCENT,
                True,
                "right",
            )
            trace(p, x, y, r["points"])
            for d in [-1, 1]:
                p.line(x + d * 14, y, x + d * 17, y, SOFT, 0.15)
        x, y = 128, 225
        p.box(x - 23, y - 34, 46, 68, line=GREY)
        p.box(x - 15, y - 20, 30, 40, line=INK, lw=0.3)
        p.txt(x, y - 27, "앞 가림판", 3, INK, True, "center")
        p.txt(x, y, "이 안을 오립니다", 2.75, SOFT, True, "center")
        p.txt(x, y + 27, "30 × 40 mm", 2.8, GREY, False, "center")
        for i in range(6):
            p.box(155 + 6 * i, 191, 6, 68, line=GREY, lw=0.14)
        p.txt(174, 264, "간격띠  6 × 68 mm", 2.7, INK, True, "center")
        p.txt(
            13,
            270,
            "1 mm 판에서 ㄷ자 10개와 간격띠 20개를 자릅니다. 위의 띠 6개는 반복해 옮길 본입니다.",
            3.25,
            INK,
        )
        p.footer("긴 띠는 왼쪽과 오른쪽 가장자리에 붙입니다. 위로 뻗는 6만 윗변에 고정합니다.")


def reader():
    with sheet(PLANS / "photo.pdf", "03 · 단일 층 촬영 기준") as p:
        p.heading(
            "03   /   적층형  ·  검사",
            "한 층씩 촬영하기",
            "검은 네모 네 개와 위쪽 작은 원이 보이게 찍습니다. 한 번에 한 칸만 화면에 넣으세요.",
        )
        for x, y, tag in [(58, 91, "완성한 선"), (152, 91, "90° 교정용")]:
            p.txt(x, y - 50, tag, 3.1, GREY, True, "center")
            for a in [-36, 36]:
                for b in [-42, 42]:
                    p.box(x + a - 2.5, y + b - 2.5, 5, 5, "#111111", "#111111", 0)
            disk(p, x - 23, y - 42, 1.55, INK, INK, 0)
            for a in [-23, 23]:
                for b in [-34, 34]:
                    p.line(x + a, y + b + np.sign(b) * 0.3, x + a, y + b + np.sign(b) * 3, SOFT, 0.18)
                    p.line(x + a + np.sign(a) * 0.3, y + b, x + a + np.sign(a) * 3, y + b, SOFT, 0.18)
            if x > 100:
                for a, b in [(-10, 10), (-10, -10), (10, 10)]:
                    disk(p, x + a, y - b, 0.5, LIGHT, LIGHT, 0)
        p.txt(13, 148, "모서리의 짧은 선에 카드를 맞춥니다.", 3.6, INK, True)
        p.txt(13, 155, "오른쪽은 연한 점을 따라 굽힌 선을 둡니다.", 3, GREY)
        p.txt(13, 162, "배경은 흰색으로 두고 그림자를 줄이세요.", 3, GREY)
        p.txt(13, 169, "카메라를 수직으로 들고 한 칸을 채웁니다.", 3, GREY)
        p.txt(112, 148, "인쇄 크기 확인", 3.6, INK, True)
        p.txt(112, 155, "검은 네모 중심 사이  72 × 84 mm", 3, GREY)
        p.txt(112, 162, "아래 눈금에서 자로 선의 길이를 확인합니다.", 3, GREY)
        p.txt(112, 169, "위쪽 검사선이 50 mm인지 먼저 확인하세요.", 3, GREY)
        p.line(13, 181, 197, 181, SOFT, 0.2)
        p.txt(13, 190, "선 길이 재기", 4.4, INK, True)
        p.line(23, 211, 173, 211, w=0.2)
        for i in range(151):
            hh = 6 if i % 10 == 0 else 4 if i % 5 == 0 else 2
            p.line(23 + i, 211, 23 + i, 211 - hh, INK, 0.15)
            if hh == 6:
                p.txt(23 + i, 201, str(i), 2.6, GREY, False, "center")
        p.txt(179, 208, "mm", 2.8, GREY)
        p.txt(13, 224, "실제 측정", 3.55, INK, True)
        for j, label in enumerate(["선 지름", "핀 지름", "한 층 두께", "10층 두께", "복원각"]):
            x = 13 + 37 * j
            p.txt(x, 233, label, 3, GREY)
            p.line(x, 245, x + 31, 245, GREY, 0.16)
            p.txt(x + 31, 241, "mm" if j < 4 else "°", 2.7, SOFT, False, "right")
        p.txt(13, 259, "앞 → 뒤", 3, INK, True)
        for j in range(10):
            x = 42 + 15 * j
            p.box(x, 253, 13, 13, line=SOFT)
        p.footer("이 종이는 대기 중 조립 검사 전용입니다. 가열하거나 방전관 내부에 넣지 마세요.")


if __name__ == "__main__":
    doc = design()
    bend(doc)
    fit(doc)
    reader()
